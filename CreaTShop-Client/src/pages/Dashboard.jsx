import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {Bar} from 'react-chartjs-2';
import {Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip} from 'chart.js';
import {
	FiArrowRight, FiBarChart2, FiCalendar, FiCheckCircle, FiChevronDown, FiCreditCard,
	FiFileText, FiInfo, FiPackage, FiRotateCcw, FiTruck,
} from 'react-icons/fi';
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
const compactBoard = '(max-width: 700px)';
const chartColor = token => ({chart}) => getComputedStyle(chart.canvas).getPropertyValue('--admin-' + token).trim();

const Dashboard = () => {
	const {user} = useAuth();
	const {t, formatCurrency, language} = useLanguage();
	const [range, setRange] = useState(() => dashboardRange(30));
	const [draft, setDraft] = useState(range);
	const [preset, setPreset] = useState('30');
	const [disclosure, setDisclosure] = useState(null);
	const [metric, setMetric] = useState('paidOrderValue');
	const [result, setResult] = useState(null);
	const [failedRange, setFailedRange] = useState(null);
	const [refresh, setRefresh] = useState(0);
	const [workFirst, setWorkFirst] = useState(() => window.matchMedia(compactBoard).matches);
	const board = useRef(null);
	const resizeFocus = useRef(null);
	const periodButton = useRef(null);
	const helpButton = useRef(null);
	const helpPanel = useRef(null);
	const filterPanel = useRef(null);

	useEffect(() => {
		const query = window.matchMedia(compactBoard);
		const update = event => {
			resizeFocus.current = board.current?.contains(document.activeElement) ? document.activeElement : null;
			setWorkFirst(event.matches);
		};
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	}, []);
	useLayoutEffect(() => {
		resizeFocus.current?.focus({preventScroll: true});
		resizeFocus.current = null;
	}, [workFirst]);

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
		if (!disclosure) return;
		const trigger = disclosure === 'filters' ? periodButton : helpButton;
		const panel = disclosure === 'filters' ? filterPanel : helpPanel;
		const dismissOutside = event => {
			if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setDisclosure(null);
		};
		const dismissOnEscape = event => {
			if (event.key !== 'Escape' || event.defaultPrevented) return;
			setDisclosure(null);
			if (panel.current?.contains(document.activeElement)) trigger.current?.focus();
		};
		document.addEventListener('pointerdown', dismissOutside);
		document.addEventListener('keydown', dismissOnEscape);
		return () => {
			document.removeEventListener('pointerdown', dismissOutside);
			document.removeEventListener('keydown', dismissOnEscape);
		};
	}, [disclosure]);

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
		['dash.paidValue', 'dash.paidHint', data?.paidOrderValue, kpiCurrency, FiCreditCard],
		['dash.createdOrders', 'dash.createdHint', data?.ordersCreated, count, FiFileText],
		['dash.paidOrders', 'dash.paidCountHint', data?.paidOrders, count, FiCheckCircle],
		['dash.average', 'dash.averageHint', data?.averagePaidOrderValue, kpiCurrency, FiBarChart2],
	];
	const operations = [
		['work', 'dash.work', 'dash.manageOrders', '/admin/orders', [
			['dash.refund', backlog?.refundRequired, 'is-critical', undefined, FiRotateCcw],
			['dash.cod', backlog?.codUncollected, 'is-warning', undefined, FiCreditCard],
			['dash.ready', backlog?.readyToShip, undefined, undefined, FiPackage],
			['dash.shipped', backlog?.shipped, undefined, undefined, FiTruck],
		]],
		['stock', 'dash.stock', 'dash.manageProducts', '/admin/products', [
			['dash.outStock', catalog?.outOfStockVariants, 'is-critical'],
			['dash.lowStock', catalog?.lowStockVariants, 'is-warning'],
			['dash.withoutVariants', catalog?.productsWithoutVariants, 'is-warning'],
			['dash.totalStock', catalog?.totalStockUnits, '', number => <>{count(number)}<span className='dashboard-unit'>{t('dash.stockUnits')}</span></>],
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
	const operationPanels = operations.map(([id, title, action, route, rows]) => (
		<section key={id} className={'dashboard-panel dashboard-queue dashboard-' + id} aria-labelledby={'dashboard-' + id + '-title'} aria-busy={currentLoading}>
			<header className='dashboard-panel-heading'>
				<h2 id={'dashboard-' + id + '-title'}>{t(title)}</h2>
				<p className='dashboard-caption'>{t('dash.currentScope')}</p>
			</header>
			<dl className='dashboard-rows'>
				{rows.map(([label, number, severity, format, Icon]) => (
					<div key={label} className={number > 0 ? severity : undefined}>
						<dt>{Icon && <span className='dashboard-icon'><Icon aria-hidden='true' /></span>}{t(label)}</dt>
						<dd className='dashboard-count'>{display(number, format, currentLoading)}</dd>
					</div>
				))}
			</dl>
			<footer className='dashboard-panel-footer'><Link to={route} className='dashboard-link'>{t(action)}<FiArrowRight aria-hidden='true' /></Link></footer>
		</section>
	));

	const report = (
		<section key='report' className='dashboard-report' aria-labelledby='dashboard-report-title' onBlur={event => {
			if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setDisclosure(null);
		}}>
			<div className='dashboard-report-heading'>
				<div>
					<h2 id='dashboard-report-title'>{t('dash.report')}</h2>
					<p className='dashboard-caption'>{t('dash.reportBasis')}</p>
				</div>
				<div className='dashboard-toolbar'>
					<button type='button' ref={periodButton} className='dashboard-control dashboard-period'
						aria-label={t('dash.period') + ' ' + rangeLabel}
						aria-controls='admin-dashboard-filters' aria-expanded={disclosure === 'filters'}
						onClick={() => setDisclosure(open => open === 'filters' ? null : 'filters')}>
						<FiCalendar aria-hidden='true' />
						<span id='dashboard-applied-range'>{rangeLabel}</span>
						<FiChevronDown aria-hidden='true' />
					</button>
					<form id='admin-dashboard-filters' className='dashboard-panel dashboard-filters' ref={filterPanel} hidden={disclosure !== 'filters'}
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

					<button type='button' ref={helpButton} className='dashboard-control dashboard-help-button'
						aria-controls='dashboard-metric-help' aria-expanded={disclosure === 'help'}
						onClick={() => setDisclosure(open => open === 'help' ? null : 'help')}>
						<FiInfo aria-hidden='true' />
						<span>{t('dash.calculation')}</span>
					</button>
				</div>
			</div>
			<div id='dashboard-metric-help' className='dashboard-panel dashboard-help' ref={helpPanel} hidden={disclosure !== 'help'}>
				<dl>
					{kpis.map(([label, hint]) => <div key={label}><dt>{t(label)}</dt><dd>{t(hint)}</dd></div>)}
				</dl>
				<p>{t('dash.moneyHint')}</p>
			</div>
		</section>
	);

	const kpiPanel = (
		<section key='kpis' className='dashboard-kpis' aria-label={t('dash.summary')} aria-busy={loading}>
			{kpis.map(([label, , value, format, Icon]) => (
				<article key={label} className='dashboard-panel'>
					<span className='dashboard-icon'><Icon aria-hidden='true' /></span>
					<h3>{t(label)}</h3>
					<p className='dashboard-value'>{display(value, format)}</p>
				</article>
			))}
		</section>
	);

	const trend = (
		<section key='trend' className='dashboard-panel dashboard-trend' aria-labelledby='dashboard-trend-title' aria-busy={loading}>
			<header className='dashboard-panel-heading dashboard-chart-heading'>
				<div>
					<h2 id='dashboard-trend-title'>{t('dash.trend')}</h2>
					<p className='dashboard-caption'>{moneyChart ? currency : t('dash.orderUnit')}</p>
				</div>
				<select className='dashboard-control dashboard-metric' aria-label={t('dash.metric')}
					value={metric} onChange={event => setMetric(event.target.value)}>
					<option value='paidOrderValue'>{t('dash.paidValue')}</option>
					<option value='ordersCreated'>{t('dash.createdOrders')}</option>
				</select>
			</header>
			<div className='dashboard-chart'>
				{data && (
				<Bar aria-label={t('dash.trend') + ' · ' + metricLabel} aria-describedby='dashboard-table-toggle' role='img'
						data={{
							labels: data.days.map(day => day.date),
							datasets: [{
								label: metricLabel,
								data: data.days.map(day => day[metric]),
								backgroundColor: chartColor('chart'),
								hoverBackgroundColor: chartColor('accent-hover'),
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
								}, backgroundColor: chartColor('text'), padding: 10, displayColors: false},
							},
							scales: {
								x: {
									grid: {display: false},
									border: {color: chartColor('divider')},
									ticks: {
										maxTicksLimit: 7,
										maxRotation: 0,
										color: chartColor('text-muted'),
										callback(position) {
											return shortDate.format(vietnamDate(this.getLabelForValue(position)));
										},
									},
								},
								y: {
									beginAtZero: true,
									border: {display: false},
									grid: {color: chartColor('quiet')},
									ticks: {
										precision: 0,
										maxTicksLimit: 6,
										color: chartColor('text-muted'),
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
	);

	const catalogPanel = (
		<section key='catalog' className='dashboard-panel' aria-labelledby='dashboard-catalog-title' aria-busy={currentLoading}>
			<header className='dashboard-panel-heading'>
				<h2 id='dashboard-catalog-title'>{t('dash.catalog')}</h2>
				<p className='dashboard-caption'>{t('dash.currentScope')}</p>
			</header>
			<dl className='dashboard-catalog'>
				{system.map(([label, value, route]) => (
					<div key={label}>
						<dt>{route ? <Link to={route} className='dashboard-link'>{t(label)}<FiArrowRight aria-hidden='true' /></Link> : t(label)}</dt>
						<dd>{display(value, count, currentLoading)}</dd>
					</div>
				))}
			</dl>
		</section>
	);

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
			<div className='dashboard-board' ref={board}>
				{workFirst ? [...operationPanels, report, kpiPanel, trend, catalogPanel]
					: [report, kpiPanel, trend, ...operationPanels, catalogPanel]}
			</div>
		</main>
	);
};

export default Dashboard;
