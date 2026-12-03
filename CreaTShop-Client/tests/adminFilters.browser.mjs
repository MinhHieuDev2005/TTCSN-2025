import assert from 'node:assert/strict';
import {translations} from '../src/i18n/translations.js';
import {dashboardRange} from '../src/utils/dashboard.js';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({channel: 'chrome', headless: true});
try {
 const page = await browser.newPage({viewport: {width: 1440, height: 1000}, hasTouch: true});
 await page.clock.install();
 const errors = [];
 const requests = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.addInitScript(() => {
  localStorage.setItem('CreaT_auth', JSON.stringify({token: 'mock', roles: ['ROLE_ADMIN'], idUser: 'admin', firstName: 'Admin'}));
 });
 const categories = Array.from({length: 13}, (_, index) => ({id: index + 1, name: `Category ${index + 1}`, type: 'MEN', productCount: 0}));
 const products = categories.map(category => ({id: category.id, name: `Product ${category.id}`, categoryId: 1, price: 100000, variants: [{id: category.id, color: 'black', size: 'M', quantity: 2}]}));
 const users = categories.map(category => ({id: String(category.id), username: `Buyer${category.id}`, email: `buyer${category.id}@example.test`, role: 'ROLE_USER', status: 'ACTIVE', createdAt: '2026-11-14'}));
 const orders = categories.map(category => ({id: category.id, status: 'Processing', total: 100000, createdAt: '2026-11-14T10:00:00',
  user: {username: 'Buyer', phoneNumber: '0901234567'}, address: {firstName: 'Buyer', lastName: String(category.id)},
  orderItems: [{id: 1, productName: 'Purchased shirt '.repeat(12).trim(), unitPrice: 10000, quantity: 2},
   {id: 2, productName: 'Purchased trousers', unitPrice: 20000, quantity: '3'}, {id: 3, productName: 'Purchased hat', quantity: 1}],
  payment: {id: category.id, provider: 'COD', status: 'PENDING'}}));
 orders[11].orderItems = [{id: 1, quantity: 4, product: {name: 'Changed current product'}}];
 orders[10].orderItems = [];
 orders[9].status = 'Canceled'; orders[9].payment.status = 'REFUND_REQUIRED'; orders[9].payment.provider = 'VNPAY';
 orders[8].payment = null;
 orders[7].status = 'Shipped';
 orders[6].status = 'Delivered'; orders[6].payment.status = 'COMPLETED';
 let failDashboard = false;
 let emptyDashboard = false;
 let holdDashboard;
 await page.route('**/api/v1/**', async route => {
  assert.equal(route.request().method(), 'GET', 'Filter interactions must not write data');
  const url = new URL(route.request().url());
  requests.push(url);
  let data = url.pathname.endsWith('/products') ? products : url.pathname.endsWith('/categories') ? [{categories}] : url.pathname.endsWith('/users') ? users : url.pathname.endsWith('/orders/admin') ? orders : [];
  if (url.pathname.endsWith('/admin/dashboard')) {
   if (failDashboard) return route.fulfill({status: 503, json: {}});
   const pending = holdDashboard;
   holdDashboard = null;
   if (pending) await pending;
   const fromDate = url.searchParams.get('fromDate');
   const toDate = url.searchParams.get('toDate');
   const createdPerDay = emptyDashboard ? 0 : 2;
   const paidPerDay = emptyDashboard ? 0 : 100000;
   const days = [];
   for (const date = new Date(`${fromDate}T00:00:00Z`); date <= new Date(`${toDate}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + 1)) {
    days.push({date: date.toISOString().slice(0, 10), ordersCreated: createdPerDay, paidOrderValue: paidPerDay});
   }
   data = {fromDate, toDate, days, ordersCreated: days.length * createdPerDay, paidOrders: emptyDashboard ? 0 : days.length,
    paidOrderValue: days.length * paidPerDay, averagePaidOrderValue: paidPerDay,
    backlog: {readyToShip: 2, shipped: 0, codUncollected: 1, refundRequired: 0},
    catalog: {customers: 22, activeCustomers: 15, products: 13, categories: 9, lowStockVariants: 13, outOfStockVariants: 0, totalStockUnits: 26, productsWithoutVariants: 2}};
  }
  await route.fulfill({json: {data}});
 });
 for (const language of ['vi', 'en']) {
  await page.addInitScript(value => localStorage.setItem('creatshop_language', value), language);
  const t = key => translations[language][key];
  const dashboardSection = id => page.locator(`section[aria-labelledby="dashboard-${id}-title"]`);
  const dashboardSummary = page.getByRole('region', {name: t('dash.summary'), exact: true});
  const dashboardTrend = dashboardSection('trend');
  const dashboardChart = metric => page.getByRole('img', {name: t('dash.trend') + ' · ' + t(metric), exact: true});
  const currency = amount => `${amount.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')} ${t('common.currency')}`;
  let productDetailButtonClass;
  for (const screen of ['dashboard', 'products', 'categories', 'orders', 'users']) {
   await page.goto(`${process.env.BASE_URL || 'http://localhost:5173'}/admin/${screen}`);
   if (screen === 'dashboard') await dashboardChart('dash.paidValue').waitFor();
   else await page.getByRole('button', {name: t('pagination.page').replace('{{page}}', '2'), exact: true}).waitFor();
   const titleKeys = {dashboard: 'admin.dashboard', products: 'adminProduct.title', categories: 'adminCategory.title', orders: 'orders.adminOrders', users: 'adminUser.title'};
   assert.equal(await page.getByTestId('admin-page-title').innerText(), t(titleKeys[screen]));
   if (screen === 'users') {
    const row = page.getByRole('row').nth(1);
    await row.getByRole('cell', {name: t('profile.notProvided'), exact: true}).waitFor();
    await row.getByRole('button', {name: new RegExp(t('directory.details'))}).click();
    const detail = page.getByRole('dialog');
    await detail.getByText(t('profile.notProvided'), {exact: true}).waitFor();
    await detail.getByRole('button', {name: t('orders.closeDetail'), exact: true}).click();
   }
   if (screen === 'dashboard') {
    const cards = dashboardSummary.getByRole('article');
    for (const [key, value] of [['paidValue', currency(3000000)], ['createdOrders', '60'], ['paidOrders', '30'], ['average', currency(100000)]]) {
     const card = cards.filter({has: page.getByText(t(`dash.${key}`), {exact: true})});
     await card.getByText(value, {exact: true}).waitFor();
    }
    await page.emulateMedia({reducedMotion: 'reduce'});
    assert.ok((await cards.evaluateAll(elements => elements.map(element => getComputedStyle(element).animationName))).every(name => name === 'none'), 'Reduced motion must disable card animation');
    await page.emulateMedia({reducedMotion: 'no-preference'});

    const sections = [
     ['work', {'dash.ready': '2', 'dash.shipped': '0', 'dash.cod': '1', 'dash.refund': '0'}, ['/admin/orders']],
     ['stock', {'dash.totalStock': t('dash.stockUnits').replace('{{count}}', '26'), 'dash.outStock': '0', 'dash.lowStock': '13', 'dash.withoutVariants': '2'}, ['/admin/products']],
     ['catalog', {'dash.customers': '22', 'dash.activeCustomers': '15', 'admin.totalProducts': '13', 'admin.totalCategories': '9'}, ['/admin/users', '/admin/products', '/admin/categories']],
    ];
    for (const [id, expectedValues, expectedLinks] of sections) {
     const section = dashboardSection(id);
     const values = await section.locator('dl dt + dd').evaluateAll(descriptions => Object.fromEntries(descriptions.map(value => [value.previousElementSibling.textContent.trim(), value.textContent.trim()])));
     assert.deepEqual(values, Object.fromEntries(Object.entries(expectedValues).map(([key, value]) => [t(key), value])), `${id} values`);
     const links = await section.getByRole('link').evaluateAll(elements => elements.map(element => element.getAttribute('href')));
     assert.deepEqual(links.sort(), expectedLinks.sort(), `${id} links`);
    }

    const help = page.getByRole('button', {name: t('dash.calculation'), exact: true});
    const helpPanel = page.locator('#dashboard-metric-help');
    assert.equal(await help.getAttribute('aria-controls'), 'dashboard-metric-help');
    assert.equal(await help.getAttribute('aria-expanded'), 'false');
    assert.equal(await helpPanel.isVisible(), false);
    await help.press('Enter');
    assert.equal(await help.getAttribute('aria-expanded'), 'true');
    assert.ok((await helpPanel.innerText()).includes(t('dash.moneyHint')));
    assert.equal(await helpPanel.locator('dt').count(), 4);
    await page.keyboard.press('Escape'); await helpPanel.waitFor({state: 'hidden'});
    await help.click(); await helpPanel.waitFor({state: 'visible'});
    await page.getByRole('heading', {name: t('dash.title'), exact: true}).click();
    await helpPanel.waitFor({state: 'hidden'});

    const tableToggle = dashboardTrend.getByText(t('dash.table'), {exact: true});
    await tableToggle.press('Enter');
    const dataTable = dashboardTrend.getByRole('table');
    assert.deepEqual(await dataTable.getByRole('columnheader').allTextContents(), [t('dash.day'), t('dash.createdOrders'), t('dash.paidValue')]);
    assert.deepEqual(await dataTable.locator('tbody').getByRole('row').first().getByRole('cell').allTextContents(), ['2', currency(100000)]);
    await tableToggle.press('Enter');
    const metric = dashboardTrend.getByRole('combobox', {name: t('dash.metric')});
    await metric.selectOption('ordersCreated');
    await dashboardChart('dash.createdOrders').waitFor();
    await metric.selectOption('paidOrderValue');
   }
   if (screen === 'products') {
    assert.equal(await page.getByRole('combobox', {name: t('pagination.itemsPerPage'), exact: true}).inputValue(), '5');
    assert.equal(await page.locator('tbody tr').count(), 5);
    productDetailButtonClass = await page.locator('tbody tr').first().locator('td').last().getByRole('button').getAttribute('class');
   }

   if (screen === 'orders') {
    const table = page.getByRole('table', {name: t('orders.adminOrders'), exact: true});
    const rows = table.locator('tbody tr');
    const first = rows.first();
    const viewDetail = first.getByRole('button', {name: `${t('orders.viewDetail')} #13`, exact: true});
    assert.equal(await viewDetail.getAttribute('class'), productDetailButtonClass, 'Order and product detail actions must use identical styling');
    assert.equal(await viewDetail.locator('svg').getAttribute('width'), '20');
    assert.equal(await viewDetail.locator('svg').getAttribute('height'), '20');
    assert.equal(await viewDetail.locator('svg').getAttribute('focusable'), 'false');
    const summary = t('orders.itemSummary').replace('{{lines}}', '3').replace('{{quantity}}', '6');
    assert.ok((await first.locator('td').nth(2).innerText()).includes(summary), 'Show numeric line and unit totals');
    assert.doesNotMatch(await table.innerText(), /\{(?:lines|quantity)\}/, 'Interpolation tokens must never reach the table');
    assert.ok((await first.locator('td').nth(2).innerText()).includes('Purchased shirt'));
    assert.ok((await first.locator('td').nth(2).innerText()).includes('Purchased trousers'));
    assert.ok((await rows.nth(1).innerText()).includes(t('orders.historyUnavailable')));
    assert.equal((await table.innerText()).includes('Changed current product'), false, 'Never present live catalog details as historical purchases');
    assert.ok((await rows.nth(2).innerText()).includes(t('orders.noItems')));
    assert.ok((await rows.nth(3).innerText()).includes(t('orders.refundRequired')));
    assert.equal(await first.locator('td').nth(3).evaluate(element => getComputedStyle(element).textAlign), 'right');
    await first.getByRole('button', {name: `${t('orders.viewDetail')} #13`, exact: true}).click();
    const detail = page.getByRole('dialog');
    assert.equal(await detail.isVisible(), true);
    assert.ok((await detail.getByRole('heading').innerText()).includes('#13'));
    await page.keyboard.press('Escape'); assert.equal(await detail.count(), 0);
    await first.getByRole('button', {name: '#13', exact: true}).press('Enter');
    await detail.waitFor({state: 'visible'});
    await detail.getByRole('button', {name: t('common.closeModal'), exact: true}).click();
    await rows.nth(1).getByRole('button', {name: `${t('orders.viewDetail')} #12`, exact: true}).click();
    assert.equal((await detail.innerText()).includes('Changed current product'), false);
    await page.keyboard.press('Escape');
   }
   const toggle = screen === 'dashboard'
    ? page.getByRole('button', {name: new RegExp(`^${t('dash.period')} `)})
    : page.getByRole('button', {name: t('common.filters'), exact: true});
   const defaultPeriod = screen === 'dashboard' ? await toggle.innerText() : '';
   if (screen === 'dashboard') assert.match(defaultPeriod, /\d.*\d/, 'The applied dates stay visible with filters closed');
   const panel = page.locator(`#admin-${screen}-filters`);
   assert.equal(await toggle.getAttribute('aria-controls'), `admin-${screen}-filters`);
   assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
   assert.equal(await panel.isVisible(), false);
   assert.equal(await page.getByRole('button', {name: t('common.reset'), exact: true}).count(), 0);
   assert.equal(await page.getByRole('button', {name: t('common.refresh'), exact: true}).count(), 0);
   await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 100)));
   const beforeToggle = requests.length;
   await toggle.focus(); await page.keyboard.press('Enter');
   assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
   assert.equal(await panel.isVisible(), true);
   assert.equal(requests.length, beforeToggle, 'Opening filters must not reload data');
   await page.clock.resume();
   const reset = panel.getByRole('button', {name: t('common.reset'), exact: true});
   if (screen === 'dashboard') {
    const preset = panel.getByRole('combobox', {name: t('dash.period'), exact: true});
    const presetResponse = page.waitForResponse(response => response.url().includes('/admin/dashboard?') && response.status() === 200);
    await preset.selectOption('7');
    await presetResponse;
    const presetRequest = requests.findLast(url => url.pathname.endsWith('/admin/dashboard'));
    assert.equal((Date.parse(presetRequest.searchParams.get('toDate')) - Date.parse(presetRequest.searchParams.get('fromDate'))) / 86400000, 6);
    const chart = dashboardChart('dash.paidValue');
    await chart.waitFor();
    await dashboardSummary.getByText(currency(700000), {exact: true}).waitFor();
    const weekPeriod = await toggle.innerText();
    assert.notEqual(weekPeriod, defaultPeriod, 'Choosing a preset changes the applied period');
    await toggle.click();
    assert.equal(await panel.isVisible(), false);
    assert.equal(await toggle.innerText(), weekPeriod, 'Closing filters keeps the applied dates visible');
    await toggle.click();

    const dates = panel.locator('input[type="date"]');
    const apply = panel.getByRole('button', {name: t('dash.apply'), exact: true});
    await dates.nth(0).fill('2026-11-15'); await dates.nth(1).fill('2026-11-14');
    assert.equal(await apply.isDisabled(), true);
    assert.equal(await panel.getByRole('alert').innerText(), t('dash.invalidRange'));
    await toggle.click(); assert.equal(await panel.isVisible(), false);
    await toggle.click(); assert.equal(await dates.nth(0).inputValue(), '2026-11-15');
    await dates.nth(1).fill('2026-11-17');
    assert.equal(await panel.getByRole('status').innerText(), t('dash.pendingRange'));
    assert.equal(await toggle.innerText(), weekPeriod, 'Editing valid dates keeps the applied range until submission');
    const customResponse = page.waitForResponse(response => {
     const url = new URL(response.url());
     return url.pathname.endsWith('/admin/dashboard') && url.searchParams.get('fromDate') === '2026-11-15'
      && url.searchParams.get('toDate') === '2026-11-17' && response.status() === 200;
    });
    await apply.click();
    await customResponse;
    await chart.waitFor();
    assert.notEqual(await toggle.innerText(), weekPeriod, 'Applying custom dates updates the displayed range');
    await dashboardSummary.getByText(currency(300000), {exact: true}).waitFor();
    await dashboardSection('work').locator('dd').filter({hasText: /^2$/}).waitFor();

    const defaults = dashboardRange(30);
    const resetResponse = page.waitForResponse(response => {
     const url = new URL(response.url());
     return url.pathname.endsWith('/admin/dashboard') && url.searchParams.get('fromDate') === defaults.fromDate
      && url.searchParams.get('toDate') === defaults.toDate && response.status() === 200;
    });
    await reset.click();
    await resetResponse;
    await chart.waitFor();
    assert.equal(await preset.inputValue(), '30');
    assert.equal(await dates.nth(0).inputValue(), defaults.fromDate);
    assert.equal(await dates.nth(1).inputValue(), defaults.toDate);
    assert.equal(await toggle.innerText(), defaultPeriod);
    assert.equal(await panel.getByRole('alert').count(), 0);
    assert.equal(await apply.isDisabled(), true, 'The applied period cannot be submitted again without changes');
   } else {
    const previous = page.getByRole('button', {name: t('common.previous'), exact: true});
    await page.getByRole('button', {name: t('pagination.page').replace('{{page}}', '2'), exact: true}).click();
    assert.equal(await previous.isDisabled(), false);
    await reset.click(); assert.equal(await previous.isDisabled(), true);
    for (const select of await panel.locator('select').all()) await select.selectOption(await select.locator('option').last().getAttribute('value') || await select.locator('option').last().innerText());
    for (const input of await panel.locator('input').all()) {
     const type = await input.getAttribute('type');
     await input.fill(type === 'date' ? '2026-11-14' : type === 'number' ? '99' : 'no-matching-entry');
    }
    const activeCount = await toggle.locator('span').innerText();
    assert.ok(Number(activeCount) > 0);
    await toggle.click(); assert.equal(await panel.isVisible(), false);
    assert.equal(await page.getByRole('status').filter({hasText: t('common.activeFilters').replace('{{count}}', activeCount)}).isVisible(), true);
    await toggle.click(); assert.equal(await panel.locator('input[type="search"]').inputValue(), 'no-matching-entry');
    await reset.click();
    for (const input of await panel.locator('input').all()) assert.equal(await input.inputValue(), '');
    for (const select of await panel.locator('select').all()) assert.equal(await select.inputValue(), screen === 'products' && (await select.getAttribute('aria-label')) === t('adminProduct.sort') ? 'newest' : '');
    assert.equal(await previous.isDisabled(), true);
    assert.equal(await page.locator('tbody tr').count(), 5);
   }
   if (screen !== 'dashboard') assert.equal(await toggle.locator('span').count(), 0, 'Reset must clear the active filter badge');
   for (const width of [320, 390, 768, 1024, 1280, 1440, 1920]) {
    if (width === 320 && screen !== 'dashboard') continue;
    await page.setViewportSize({width, height: 900});
    if (screen === 'dashboard') await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth, null, {timeout: 3000});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${language}/${screen}: overflow at ${width}`);
    if (screen === 'orders') {
     const region = page.getByRole('region', {name: t('orders.adminOrders'), exact: true});
     const table = region.getByRole('table', {name: t('orders.adminOrders'), exact: true});
     const actionBox = await table.getByRole('columnheader', {name: t('common.actions'), exact: true}).boundingBox();
     assert.ok(actionBox.width <= 85, 'The icon action column should not consume unused space');
     const rowHeights = await table.locator('tbody tr').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().height));
     assert.ok(Math.max(...rowHeights) - Math.min(...rowHeights) <= 1, 'Short and long orders should maintain a consistent row rhythm');
     for (const row of await table.locator('tbody tr').all()) {
      const amountGap = await row.evaluate(element => {
       const amount = document.createRange(); amount.selectNodeContents(element.cells[3]);
       return element.cells[4].firstElementChild.getBoundingClientRect().left - amount.getBoundingClientRect().right;
      });
      assert.ok(amountGap >= 55, 'Total and order status must have a clear visual gap');
      const statusCell = await row.locator('td').nth(4).boundingBox();
      const orderStatus = await row.locator('td').nth(4).locator('span').boundingBox();
      assert.ok(Math.abs(orderStatus.x + orderStatus.width / 2 - statusCell.x - statusCell.width / 2) < 1, 'Order status must align with its centered header');
      const payment = row.locator('td').nth(5).locator('div > span');
      const method = await payment.nth(0).boundingBox();
      const status = await payment.nth(1).boundingBox();
      assert.ok(Math.abs(method.y + method.height / 2 - status.y - status.height / 2) < 1, 'Payment method and status must share one centered row');
      assert.ok(status.x >= method.x + method.width + 7, 'Payment labels need breathing room');
      assert.ok(status.height <= 25, 'Known payment statuses must not wrap');
      const paymentCell = await row.locator('td').nth(5).boundingBox();
      assert.ok(Math.abs((method.x + status.x + status.width) / 2 - paymentCell.x - paymentCell.width / 2) < 1, 'Payment groups must align with their centered header');
     }
     const preview = table.locator('tbody tr').first().locator('td').nth(2).locator('p').first();
     assert.ok((await preview.boundingBox()).height <= 41, 'Long product previews must be limited to two lines');
     for (const cell of await table.locator('tbody td').all()) {
      assert.ok(await cell.evaluate(element => element.scrollWidth <= element.clientWidth), 'Cell content must not overlap adjacent columns');
     }
     if (width < 1280) {
      assert.ok(await region.evaluate(element => element.scrollWidth > element.clientWidth), 'Small screens should scroll inside the table');
      await region.evaluate(element => {element.scrollLeft = element.scrollWidth;});
      const action = table.locator('tbody tr').first().getByRole('button', {name: `${t('orders.viewDetail')} #13`, exact: true});
      await action.click(); assert.equal(await page.getByRole('dialog').isVisible(), true);
      await page.keyboard.press('Escape');
      await region.evaluate(element => {element.scrollLeft = 0;});
     }
    }
    if (screen === 'dashboard') {
     const filtersBox = await panel.boundingBox();
     assert.ok(filtersBox.x >= 0 && filtersBox.x + filtersBox.width <= width + 1, 'Date filters must fit within the viewport');
     await toggle.press('Escape');
     assert.equal(await panel.isVisible(), false);
     if (width === 320) {
      const tableToggle = dashboardTrend.getByText(t('dash.table'), {exact: true});
      await tableToggle.press('Enter');
      const table = dashboardTrend.getByRole('region', {name: t('dash.table'), exact: true});
      assert.equal(await table.evaluate(element => element.scrollWidth <= element.clientWidth), true, 'All three table columns fit at 320 px');
      await tableToggle.press('Enter');
     }
     const help = page.getByRole('button', {name: t('dash.calculation'), exact: true});
     const helpPanel = page.locator('#dashboard-metric-help');
     const heading = page.getByRole('heading', {name: t('dash.title'), exact: true});
     if (width === 390) {
      await help.tap(); await helpPanel.waitFor({state: 'visible'});
      await heading.tap(); await helpPanel.waitFor({state: 'hidden'});
     }
     await help.press('Enter');
     await helpPanel.waitFor({state: 'visible'});
     const helpBox = await helpPanel.boundingBox();
     assert.ok(helpBox.x >= 0 && helpBox.x + helpBox.width <= width + 1, 'Metric help must fit within the viewport');
     await page.keyboard.press('Escape');
     const regions = {
      report: dashboardSection('report'), summary: dashboardSummary, trend: dashboardTrend,
      work: dashboardSection('work'), stock: dashboardSection('stock'), catalog: dashboardSection('catalog'),
     };
     const compact = width <= 700;
     const order = compact
      ? ['work', 'stock', 'report', 'summary', 'trend', 'catalog']
      : ['report', 'summary', 'trend', 'work', 'stock', 'catalog'];
     const elements = await Promise.all(order.map(key => regions[key].elementHandle()));
     assert.ok(await page.evaluate(nodes => nodes.every((node, index) =>
      index === 0 || Boolean(nodes[index - 1].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)
     ), elements), 'Reading and focus order follow the dashboard layout');
     const [report, summary, trend, work, stock, catalog] = await Promise.all(
      Object.values(regions).map(region => region.boundingBox())
     );
     const after = (next, previous) => next.y >= previous.y + previous.height - 1;
     assert.ok(after(summary, report) && after(trend, summary), 'Applied dates precede KPIs and the sales chart');
     const cardBackgrounds = await dashboardSummary.getByRole('article').evaluateAll(cards =>
      cards.map(card => getComputedStyle(card).backgroundColor));
     assert.deepEqual(cardBackgrounds, Array(4).fill('rgb(255, 255, 255)'), 'All four KPI cards use the white Admin surface');
     if (compact) {
      assert.ok(after(stock, work) && after(report, stock), 'On mobile, current work and inventory appear first');
      assert.ok(after(catalog, trend), 'System data follows the sales chart on mobile');
     } else {
      assert.ok(work.x >= trend.x + trend.width - 1 && Math.abs(work.y - trend.y) <= 1, 'Sales chart and work queue share a row');
      const reportShare = trend.width / (trend.width + work.width);
      assert.ok(Math.abs(reportShare - (width >= 1280 ? .65 : .62)) < .02, 'Sales chart has the approved share of the row');
      assert.ok(after(stock, trend) && after(catalog, work), 'Inventory and system data sit below chart and work');
      const cards = await dashboardSummary.getByRole('article').evaluateAll(items => items.map(item => item.offsetTop));
      assert.equal(cards.length, 4);
      assert.ok(cards.every(top => top === cards[0]), 'Four KPIs share the top row');
     }
     await toggle.click();
    }
   }
   await toggle.click(); assert.equal(await panel.isVisible(), false);
   console.log(`PASS: ${language}/${screen}: initially hidden, keyboard toggle, persistent values, reset and responsive layout`);
  }
 }
 const t = key => translations.en[key];
 failDashboard = true;
 await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 100)));
 await page.goto(`${process.env.BASE_URL || 'http://localhost:5173'}/admin/dashboard`);
 const summary = page.getByRole('region', {name: t('dash.summary'), exact: true});
 const paidValue = summary.getByRole('article').filter({has: page.getByRole('heading', {name: t('dash.paidValue'), exact: true})});
 const loadError = page.getByRole('alert').filter({hasText: t('dash.error')});
 await loadError.waitFor();
 const zero = paidValue.getByText(`0 ${t('common.currency')}`, {exact: true});
 assert.equal(await zero.isVisible(), false, 'A failed request must not claim a zero paid total');
 emptyDashboard = true;
 failDashboard = false;
 await loadError.getByRole('button', {name: t('dash.retry'), exact: true}).click();
 await page.getByText(t('dash.noOrders'), {exact: true}).waitFor();
 await zero.waitFor();
 await loadError.waitFor({state: 'hidden'});

 failDashboard = true;
 await page.clock.runFor(10050);
 const stale = page.getByRole('status').filter({hasText: t('common.syncDelayed')});
 await stale.waitFor();
 assert.equal(await zero.isVisible(), true, 'Background failure keeps the latest result visible');
 emptyDashboard = false;
 failDashboard = false;
 await page.clock.runFor(10050);
 await paidValue.getByText(`3,000,000 ${t('common.currency')}`, {exact: true}).waitFor();
 await stale.waitFor({state: 'hidden'});

 const period = page.getByRole('button', {name: new RegExp(`^${t('dash.period')} `)});
 await period.click();
 const filters = page.locator('#admin-dashboard-filters');
 let releaseDashboard;
 holdDashboard = new Promise(resolve => { releaseDashboard = resolve; });
 await filters.getByRole('combobox', {name: t('dash.period'), exact: true}).selectOption('7');
 const work = page.getByRole('region', {name: t('dash.work'), exact: true});
 assert.deepEqual(await work.locator('dd').allTextContents().then(values => values.sort()), ['0', '0', '1', '2'], 'Period requests keep current work visible');
 const weekPeriod = await period.innerText();
 const from = filters.locator('input[type="date"]').first();
 await from.fill('2026-11-15');
 await filters.locator('input[type="date"]').last().fill('2026-11-17');
 const apply = filters.getByRole('button', {name: t('dash.apply'), exact: true});
 assert.equal(await apply.isDisabled(), true, 'The request remains pending while dates are edited');
 assert.equal(await period.innerText(), weekPeriod, 'The draft cannot replace the applied period');
 releaseDashboard();
 await paidValue.getByText(`700,000 ${t('common.currency')}`, {exact: true}).waitFor();
 assert.equal(await from.inputValue(), '2026-11-15');
 assert.equal(await period.innerText(), weekPeriod);
 assert.equal(await apply.isDisabled(), false);
 await filters.getByRole('status').filter({hasText: t('dash.pendingRange')}).waitFor();
 console.log('PASS: dashboard distinguishes errors from empty results, retries, preserves stale data and keeps drafts during requests');
 assert.deepEqual(errors, []);
} finally {await browser.close();}
