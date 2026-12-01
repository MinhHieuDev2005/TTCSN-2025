import assert from 'node:assert/strict';
import {catalogData} from './catalogMock.mjs';
import {translations} from '../src/i18n/translations.js';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({channel: 'chrome', headless: true});
const base = process.env.BASE_URL || 'http://localhost:5173';
const text = key => translations.en[key];
const customerId = 'customer-fixture';
const customerName = 'Fixture Customer';
const product = {id: 1, name: 'Fixture Sneakers', price: 150000,
    variants: [{id: 11, color: 'black', size: 'M', quantity: 10}]};
const received = {id: 1, fromShop: true, text: 'Welcome to the shop.', customerId, customerName,
    sentAt: '2026-12-01T08:00:00Z'};

async function pageFor(admin, width = 1440) {
    const page = await browser.newPage({viewport: {width, height: 900}});
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(({admin, customerId}) => {
        localStorage.setItem('creatshop_language', 'en');
        localStorage.setItem('CreaT_auth', JSON.stringify({token: 'chat-fixture', idUser: admin ? 'admin' : customerId,
            firstName: 'Fixture', roles: [admin ? 'ROLE_ADMIN' : 'ROLE_USER']}));
        const originalFetch = window.fetch;
        window.__chatConnections = 0;
        window.__activeChatConnections = 0;
        window.fetch = (url, options) => {
            if (!String(url).endsWith('/chat/events')) return originalFetch(url, options);
            window.__chatConnections++;
            window.__activeChatConnections++;
            const body = new ReadableStream({start(controller) {
                controller.enqueue(new TextEncoder().encode('event:ready\ndata:fixture\n\n'));
                options.signal.addEventListener('abort', () => {
                    window.__activeChatConnections--;
                    controller.close();
                }, {once: true});
            }});
            return Promise.resolve(new Response(body, {headers: {'content-type': 'text/event-stream'}}));
        };
    }, {admin, customerId});
    const sent = [];
    await page.route('**/api/v1/**', route => {
        const request = route.request();
        const url = new URL(request.url());
        const chat = url.pathname.split('/chat/')[1];
        if (chat === 'unread') return route.fulfill({json: {messageCount: 0, threadCount: 0}});
        if (chat === 'threads') {
            const q = url.searchParams.get('q');
            const firstPage = url.searchParams.get('page') === '0';
            const thread = {...received, fromShop: false};
            const items = q ? (q === 'fixture' && firstPage ? [thread] : [])
                : firstPage ? [{...thread, customerId: 'another', customerName: 'Another Customer'}] : [thread];
            return route.fulfill({json: {items, hasMore: !q && firstPage}});
        }
        if (chat === 'read') return route.fulfill({status: 204});
        if (chat === 'messages') {
            if (request.method() === 'POST') {
                sent.push(request.postDataJSON());
                return route.fulfill({json: {...received, id: 2, fromShop: admin, text: sent.at(-1).text}});
            }
            return route.fulfill({json: url.searchParams.has('afterId') ? [] : [{...received, fromShop: !admin}]});
        }
        let data = [];
        if (url.pathname.endsWith('/products/search')) data = catalogData(request, [product]);
        if (url.pathname.endsWith('/products/1')) data = product;
        if (url.pathname.endsWith('/admin/dashboard')) data = {
            fromDate: url.searchParams.get('fromDate'), toDate: url.searchParams.get('toDate'), days: [],
            ordersCreated: 12, paidOrders: 10, paidOrderValue: 4200000, averagePaidOrderValue: 420000,
            backlog: {readyToShip: 2, shipped: 1, codUncollected: 1, refundRequired: 0},
            catalog: {customers: 18, activeCustomers: 18, products: 24, categories: 3, lowStockVariants: 2,
                outOfStockVariants: 0, totalStockUnits: 96, productsWithoutVariants: 0},
        };
        return route.fulfill({json: {data}});
    });
    return {page, panel: page.locator('#floating-chat'), sent, errors};
}

try {
    {
        const {page, panel, sent, errors} = await pageFor(false);
        await page.goto(base + '/shop?q=sneakers');
        const launcher = page.locator('button[aria-controls="floating-chat"]').first();
        await launcher.click();
        assert.equal(new URL(page.url()).search, '?q=sneakers');
        const input = panel.getByRole('textbox');
        await panel.getByRole('log').getByText(received.text).waitFor();
        const connections = await page.evaluate(() => window.__chatConnections);
        await input.fill('Do you have my size?');
        await page.getByRole('link', {name: product.name, exact: true}).click();
        await page.waitForURL('**/product/1');
        assert.equal(await input.inputValue(), 'Do you have my size?');
        await panel.getByRole('button', {name: text('chat.minimize')}).click();
        await panel.getByRole('log').waitFor({state: 'hidden'});
        await launcher.click();
        assert.equal(await input.inputValue(), 'Do you have my size?');
        await panel.getByRole('button', {name: text('chat.send')}).click();
        await panel.getByRole('log').getByText('Do you have my size?').waitFor();
        assert.equal(sent.length, 1);
        assert.equal(await page.getByRole('log', {name: text('chat.history')}).count(), 1);
        assert.equal(await page.evaluate(() => window.__activeChatConnections), 1);
        assert.equal(await page.evaluate(() => window.__chatConnections), connections);
        assert.deepEqual(errors, []);
        await page.close();
    }
    {
        const {page, panel, sent, errors} = await pageFor(true, 390);
        await page.goto(base + '/admin/dashboard');
        const header = page.getByTestId('admin-header');
        const launcher = header.locator('button[aria-controls="floating-chat"]');
        const dashboardUrl = page.url();
        await launcher.click();
        await panel.getByRole('button', {name: /Another Customer/}).waitFor();
        await panel.getByRole('button', {name: text('chat.next')}).click();
        await panel.getByRole('button', {name: new RegExp(customerName)}).waitFor();
        const search = panel.getByRole('searchbox', {name: text('chat.searchThreads')});
        await search.fill('missing');
        await panel.getByText(text('chat.noMatchingThreads')).waitFor();
        await search.fill('fixture');
        await panel.getByRole('button', {name: new RegExp(customerName)}).click();
        await panel.getByRole('log').getByText(received.text).waitFor();
        const connections = await page.evaluate(() => window.__chatConnections);
        await page.getByTestId('admin-page-title').click();
        assert.equal(await panel.isVisible(), true);
        assert.equal(page.url(), dashboardUrl);
        const bounds = await panel.boundingBox();
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390 && bounds.y >= 0 && bounds.y + bounds.height <= 900);
        await panel.getByRole('textbox').fill('Yes, how can we help?');
        await panel.getByRole('button', {name: text('chat.send')}).click();
        await panel.getByRole('log').getByText('Yes, how can we help?').waitFor();
        assert.equal(sent.length, 1);
        assert.equal(sent[0].customerId, customerId);
        assert.equal(page.url(), dashboardUrl);
        assert.equal(await page.getByTestId('admin-page-title').innerText(), text('admin.dashboard'));
        assert.equal(await page.evaluate(() => window.__activeChatConnections), 1);
        await panel.getByRole('link', {name: text('chat.openFull')}).click();
        await page.waitForURL('**/admin/chat');
        await panel.waitFor({state: 'hidden'});
        await page.getByRole('searchbox', {name: text('chat.searchThreads')}).fill('fixture');
        await page.getByRole('button', {name: new RegExp(customerName)}).click();
        await page.getByRole('log', {name: text('chat.history')}).waitFor();
        assert.equal(await page.getByRole('log', {name: text('chat.history')}).count(), 1);
        assert.equal(await page.evaluate(() => window.__activeChatConnections), 1);
        assert.equal(await page.evaluate(() => window.__chatConnections), connections);
        assert.deepEqual(errors, []);
        await page.close();
    }
    console.log('PASS: floating chat, inbox search, page preservation, draft, responsive bounds and shared SSE');
} finally {
    await browser.close();
}
