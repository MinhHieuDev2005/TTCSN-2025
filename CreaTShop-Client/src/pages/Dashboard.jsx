import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {Bar} from 'react-chartjs-2';
import {Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip} from 'chart.js';
import {FiArrowRight, FiCalendar, FiChevronDown, FiInfo, FiRotateCcw} from 'react-icons/fi';
import axios from 'axios';
import SyncNotice from '../components/SyncNotice';
import useAuth from '../hook/useAuth';
import useBackgroundRefresh from '../hook/useBackgroundRefresh';
import {useLanguage} from '../i18n/LanguageContext';
import {dashboardRange, validDashboardRange} from '../utils/dashboard';
import './Dashboard.css';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip);

const vietnamTime = 'Asia/Ho_Chi_Minh';
const vietnamDate = date => new Date(date + 'T00:00:00+07:00');

const Dashboard = () => {
	const {user} = useAuth();
	const {t, formatCurrency, language} = useLanguage();
	const [range, setRange] = useState(() => dashboardRange(30));
	const [draft, setDraft] = useState(range);
	const [preset, setPreset] = useState('30');
	const [showFilters, setShowFilters] = useState(false);
	const [showHelp, setShowHelp] = useState(false);
	const [metric, setMetric] = useState('paidOrderValue');
	const [result, setResult] = useState(null);
	const [failedRange, setFailedRange] = useState(null);
	const [refresh, setRefresh] = useState(0);
	const periodButton = useRef(null);
	const helpButton = useRef(null);
	const helpPanel = useRef(null);

	const current = result?.token === user?.token ? result : null;
	const data = current?.range === range ? current.data : null;
	const error = failedRange === range;
	const loading = !data && !error;
	const currentLoading = !current && loading;
	const valid = validDashboardRange(draft);
	const pendingRange = draft.fromDate !== range.fromDate || draft.toDate !== range.toDate;

	const loadDashboard = useCallback(async (signal, background = false) => {
		if (!background) setFailedRange(null);
		try {
			const response = await axios.get(import.meta.env.VITE_API_URL + '/admin/dashboard', {
				params: range, headers: {Authorization: 'Bearer ' + user?.token}, signal,
			});
			if (!signal.aborted) {
				setResult({range, data: response.data.data, token: user?.token});
				setFailedRange(null);
			}
		} catch (error) {
			if (signal.aborted) return;
			if (background) throw error;
			setFailedRange(range);
		}
	}, [range, user?.token]);

	useEffect(() => {
		const controller = new AbortController();
		loadDashboard(controller.signal);
		return () => controller.abort();
	}, [loadDashboard, refresh]);
	const syncDelayed = useBackgroundRefresh(signal => loadDashboard(signal, true), Boolean(user?.token) && !loading);

	useEffect(() => {
		if (!showHelp) return;
		const dismissOutside = event => {
			if (!helpPanel.current?.contains(event.target) && !helpButton.current?.contains(event.target)) setShowHelp(false);
		};
		const dismissOnEscape = event => {
			if (event.key !== 'Escape' || event.defaultPrevented) return;
			setShowHelp(false);
			if (helpPanel.current?.contains(document.activeElement)) helpButton.current?.focus();
		};
		document.addEventListener('pointerdown', dismissOutside);
		document.addEventListener('keydown', dismissOnEscape);
		return () => {
			document.removeEventListener('pointerdown', dismissOutside);
			document.removeEventListener('keydown', dismissOnEscape);
		};
	}, [showHelp]);

	const selectPreset = value => {
		setPreset(value);
		if (value !== 'custom') {
			const dates = dashboardRange(Number(value));
			setDraft(dates);
			setRange(dates);
		}
	};

	const locale = language === 'vi' ? 'vi-VN' : 'en-US';
	const {count, compact, date, shortDate} = useMemo(() => ({
		count: new Intl.NumberFormat(locale).format,
		compact: new Intl.NumberFormat(locale, {notation: 'compact', maximumFractionDigits: 1}).format,
		date: new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeZone: vietnamTime}),
		shortDate: new Intl.DateTimeFormat(locale, {month: 'short', day: 'numeric', timeZone: vietnamTime}),
	}), [locale]);

	const currency = t('common.currency');
	const kpiCurrency = value => <>{count(value)} <span className='dashboard-unit'>{currency}</span></>;
	const moneyChart = metric === 'paidOrderValue';
	const metricLabel = t(moneyChart ? 'dash.paidValue' : 'dash.createdOrders');
	const rangeLabel = date.formatRange(vietnamDate(range.fromDate), vietnamDate(range.toDate));
	const {backlog, catalog} = current?.data ?? {};
	const kpis = [
		['dash.paidValue', 'dash.paidHint', data?.paidOrderValue, kpiCurrency],
		['dash.createdOrders', 'dash.createdHint', data?.ordersCreated, count],
		['dash.paidOrders', 'dash.paidCountHint', data?.paidOrders, count],
		['dash.average', 'dash.averageHint', data?.averagePaidOrderValue, kpiCurrency],
	];
	const operations = [
		['work', 'dash.work', 'dash.manageOrders', '/admin/orders', [
			['dash.refund', backlog?.refundRequired, 'is-critical'],
			['dash.cod', backlog?.codUncollected, 'is-warning'],
			['dash.ready', backlog?.readyToShip],
			['dash.shipped', backlog?.shipped],
		]],
		['stock', 'dash.stock', 'dash.manageProducts', '/admin/products', [
			['dash.outStock', catalog?.outOfStockVariants, 'is-critical'],
			['dash.lowStock', catalog?.lowStockVariants, 'is-warning'],
			['dash.withoutVariants', catalog?.productsWithoutVariants, 'is-warning'],
			['dash.totalStock', catalog?.totalStockUnits, '', number => t('dash.stockUnits', {count: count(number)})],
		]],
	];
	const system = [
		['dash.customers', catalog?.customers, '/admin/users'],
		['dash.activeCustomers', catalog?.activeCustomers],
		['admin.totalProducts', catalog?.products, '/admin/products'],
		['admin.totalCategories', catalog?.categories, '/admin/categories'],
	];
	const display = (value, format = count, waiting = loading) => {
		if (waiting) return <span className='dashboard-skeleton' aria-hidden='true' />;
		return value == null ? '—' : format(value);
	};
	const emptyMessage = data?.ordersCreated === 0 ? t('dash.noOrders')
		: moneyChart && data?.paidOrders === 0 ? t('dash.noPaidOrders') : '';

	return (
		<main className='admin-dashboard'>
			<header className='dashboard-heading'><h1>{t('dash.title')}</h1></header>
			<SyncNotice stale={Boolean(current) && (syncDelayed || error)} />
			{loading && <p role='status' className='sr-only'>{t('common.loading')}</p>}
			{error && (
				<div role='alert' className='dashboard-panel dashboard-notice'>
					<p>{t('dash.error')}</p>
					<button type='button' className='dashboard-control' onClick={() => setRefresh(value => value + 1)}>{t('dash.retry')}</button>
				</div>
			)}
			<section className='dashboard-section' aria-labelledby='dashboard-operations-title'>
				<div className='dashboard-section-heading'>
					<h2 id='dashboard-operations-title'>{t('dash.operations')}</h2>
					<p className='dashboard-caption'>{t('dash.currentScope')}</p>
				</div>
				<div className='dashboard-operations' aria-busy={currentLoading}>
					{operations.map(([id, title, action, route, rows]) => (
						<section key={id} className='dashboard-panel dashboard-queue' aria-labelledby={'dashboard-' + id + '-title'}>
							<h3 id={'dashboard-' + id + '-title'}>{t(title)}</h3>
							<dl className='dashboard-rows'>
								{rows.map(([label, number, severity, format]) => (
									<div key={label} className={number > 0 ? severity : undefined}>
										<dt>{t(label)}</dt>
										<dd className='dashboard-count'>{display(number, format, currentLoading)}</dd>
									</div>
								))}
							</dl>
							<Link to={route} className='dashboard-link'>{t(action)}<FiArrowRight aria-hidden='true' /></Link>
						</section>
					))}
				</div>
			</section>

			<section className='dashboard-section' aria-labelledby='dashboard-report-title' onKeyDown={event => {
				if (event.key === 'Escape' && showFilters && !showHelp) {
					setShowFilters(false);
					periodButton.current?.focus();
				}
			}}>
				<div className='dashboard-section-heading dashboard-report-heading'>
					<div>
						<h2 id='dashboard-report-title'>{t('dash.report')}</h2>
						<p className='dashboard-caption'>{t('dash.reportBasis')}</p>
					</div>
					<div className='dashboard-toolbar'>
						<button type='button' ref={periodButton} className='dashboard-control dashboard-period'
							aria-label={t('dash.period') + ' ' + rangeLabel}
							aria-controls='admin-dashboard-filters' aria-expanded={showFilters}
							onClick={() => setShowFilters(open => !open)}>
							<FiCalendar aria-hidden='true' />
							<span id='dashboard-applied-range'>{rangeLabel}</span>
							<FiChevronDown aria-hidden='true' />
						</button>
						<button type='button' ref={helpButton} className='dashboard-control dashboard-help-button'
							aria-controls='dashboard-metric-help'
							aria-expanded={showHelp} onClick={() => setShowHelp(open => !open)}>
							<FiInfo aria-hidden='true' />
							<span>{t('dash.calculation')}</span>
						</button>
					</div>
				</div>

				<form id='admin-dashboard-filters' className='dashboard-panel dashboard-filters' hidden={!showFilters}
					aria-label={t('common.filters')} onSubmit={event => {
						event.preventDefault();
						if (valid && pendingRange) setRange({...draft});
					}}>
					<div className='dashboard-filter-fields'>
						<label>
							{t('dash.period')}
							<select className='dashboard-control' value={preset} onChange={event => selectPreset(event.target.value)}>
								<option value='1'>{t('dash.today')}</option>
								<option value='7'>{t('dash.seven')}</option>
								<option value='30'>{t('dash.thirty')}</option>
								<option value='custom'>{t('dash.custom')}</option>
							</select>
						</label>
						{['fromDate', 'toDate'].map(field => (
							<label key={field}>
								{t('orders.' + field)}
								<input type='date' className='dashboard-control' required min='1970-01-01' max='9999-12-31'
									aria-invalid={!valid} aria-describedby={valid ? undefined : 'dashboard-invalid-range'}
									value={draft[field]} onChange={event => {
										setPreset('custom');
										setDraft(previous => ({...previous, [field]: event.target.value}));
									}} />
							</label>
						))}
						<div className='dashboard-filter-actions'>
							<button type='submit' className='dashboard-control is-primary' disabled={!valid || !pendingRange || loading}>{t('dash.apply')}</button>
							<button type='button' className='dashboard-control' onClick={() => selectPreset('30')}>
								<FiRotateCcw aria-hidden='true' />{t('common.reset')}
							</button>
						</div>
					</div>
					<p className='dashboard-caption'>{t('dash.rangeHint')}</p>
					{valid && pendingRange && <p role='status' className='dashboard-feedback is-warning'>{t('dash.pendingRange')}</p>}
					{!valid && <p id='dashboard-invalid-range' role='alert' className='dashboard-feedback is-critical'>{t('dash.invalidRange')}</p>}
				</form>

				<div id='dashboard-metric-help' className='dashboard-panel dashboard-help' ref={helpPanel} hidden={!showHelp}>
					<dl>
						{kpis.map(([label, hint]) => <div key={label}><dt>{t(label)}</dt><dd>{t(hint)}</dd></div>)}
					</dl>
					<p>{t('dash.moneyHint')}</p>
				</div>

				<section className='dashboard-panel dashboard-kpis' aria-label={t('dash.summary')} aria-busy={loading}>
					{kpis.map(([label, , value, format], index) => (
						<article key={label} className={index === 0 ? 'is-primary' : undefined}>
							<h3>{t(label)}</h3>
							<p className='dashboard-value'>{display(value, format)}</p>
						</article>
					))}
				</section>

				<section className='dashboard-panel dashboard-trend' aria-labelledby='dashboard-trend-title' aria-busy={loading}>
					<div className='dashboard-chart-heading'>
						<div>
							<h3 id='dashboard-trend-title'>{t('dash.trend')}</h3>
							<p className='dashboard-caption'>{moneyChart ? currency : t('dash.orderUnit')}</p>
						</div>
						<select className='dashboard-control dashboard-metric' aria-label={t('dash.metric')}
							value={metric} onChange={event => setMetric(event.target.value)}>
							<option value='paidOrderValue'>{t('dash.paidValue')}</option>
							<option value='ordersCreated'>{t('dash.createdOrders')}</option>
						</select>
					</div>
					<div className='dashboard-chart'>
						{data && (
						<Bar aria-label={t('dash.trend') + ' · ' + metricLabel} aria-describedby='dashboard-table-toggle' role='img'
								data={{
									labels: data.days.map(day => day.date),
									datasets: [{
										label: metricLabel,
										data: data.days.map(day => day[metric]),
										backgroundColor: '#3965a8',
										hoverBackgroundColor: '#224b87',
										borderRadius: 3,
										maxBarThickness: 32,
									}],
								}}
								options={{
									responsive: true,
									maintainAspectRatio: false,
									animation: false,
									locale,
									interaction: {mode: 'index', intersect: false},
									plugins: {
										legend: {display: false},
										tooltip: {callbacks: {
											title: ([item]) => date.format(vietnamDate(item.label)),
											label: item => moneyChart ? formatCurrency(item.parsed.y) : count(item.parsed.y),
										}},
									},
									scales: {
										x: {
											grid: {display: false},
											border: {color: '#dedfe2'},
											ticks: {
												maxTicksLimit: 7,
												maxRotation: 0,
												color: '#526075',
												callback(position) {
													return shortDate.format(vietnamDate(this.getLabelForValue(position)));
												},
											},
										},
										y: {
											beginAtZero: true,
											border: {display: false},
											grid: {color: '#e9e9e8'},
											ticks: {
												precision: 0,
												maxTicksLimit: 6,
												color: '#526075',
											callback: value => value < 1_000_000 ? count(value) : compact(value),
											},
										},
									},
								}}
							/>
						)}
						{loading && <div className='dashboard-chart-loading' aria-hidden='true' />}
						{(emptyMessage || error) && <p className='dashboard-chart-empty' role='status'>{emptyMessage || t('dash.noData')}</p>}
					</div>
					{data && (
						<details className='dashboard-table'>
						<summary id='dashboard-table-toggle'>{t('dash.table')}<FiChevronDown aria-hidden='true' /></summary>
							<div className='dashboard-table-scroll' role='region' aria-label={t('dash.table')} tabIndex={0}>
								<table>
									<thead>
										<tr><th scope='col'>{t('dash.day')}</th><th scope='col'>{t('dash.createdOrders')}</th><th scope='col'>{t('dash.paidValue')}</th></tr>
									</thead>
									<tbody>
										{data.days.map(day => (
											<tr key={day.date}>
												<th scope='row'><time dateTime={day.date}>{date.format(vietnamDate(day.date))}</time></th>
												<td>{count(day.ordersCreated)}</td>
												<td>{formatCurrency(day.paidOrderValue)}</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</details>
					)}
					{!data && <div className='dashboard-table dashboard-table-placeholder' aria-hidden='true' />}
				</section>
			</section>

			<section className='dashboard-section' aria-labelledby='dashboard-catalog-title'>
				<div className='dashboard-section-heading'><h2 id='dashboard-catalog-title'>{t('dash.catalog')}</h2></div>
				<dl className='dashboard-panel dashboard-catalog' aria-busy={currentLoading}>
					{system.map(([label, value, route]) => (
						<div key={label}>
							<dt>{route ? <Link to={route} className='dashboard-link'>{t(label)}<FiArrowRight aria-hidden='true' /></Link> : t(label)}</dt>
							<dd>{display(value, count, currentLoading)}</dd>
						</div>
					))}
				</dl>
			</section>
		</main>
	);
};

export default Dashboard;
