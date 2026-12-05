import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { makeApp } from './app.mjs';
import { insert, migrate, openDatabase } from './database.mjs';

async function fixture(t) {
    const db = openDatabase({ filename: ':memory:' });
    await migrate(db);
    const server = makeApp(db).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(async () => {
        await new Promise((done) => server.close(done));
        await db.destroy();
    });
    const category = await insert(db, 'categories', { name: 'Monitoring', slug: 'monitoring' });
    const product = await insert(db, 'products', { name: 'Patient Monitor', slug: 'patient-monitor', sku: 'TEST-1',
        description: 'A test fixture', price: 1045, status: 'active', category_id: category });
    await db('inventory').insert({ product_id: product, quantity: 7 });
    const shipping = await insert(db, 'shipping_methods', { name: 'Standard', base_cost: 50, is_active: true });
    function client() {
        let cookie = '';
        let token;
        return {
            async open(path, opts = {}) {
                const headers = { accept: opts.json ? 'application/json' : 'text/html', cookie };
                if (opts.csrf !== false && token) headers['x-csrf-token'] = token;
                const result = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
                    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
                    body: opts.body ? new URLSearchParams(opts.body) : undefined, headers, redirect: 'manual',
                });
                if (result.headers.get('set-cookie')) cookie = result.headers.get('set-cookie').split(';')[0];
                if (path === '/storefront-session') token = (await result.clone().json()).token;
                return result;
            },
        };
    }
    return { db, client, product, shipping };
}

test('catalog, CSRF, cart, checkout and private invoice work on Express', async (t) => {
    const { db, client, product, shipping } = await fixture(t);
    const guest = client();
    const data = await (await guest.open('/storefront-data/products?q=MONITOR', { json: true })).json();
    assert.equal(data.products[0].name, 'Patient Monitor');
    assert.equal((await guest.open('/storefront-session', { json: true })).status, 200);

    assert.equal((await guest.open('/cart/add', { body: { product_id: product }, csrf: false, json: true })).status, 419);
    const added = await guest.open('/cart/add', { body: { product_id: product, quantity: 2 }, json: true });
    assert.equal((await added.json()).cart_count, 2);
    const item = await db('cart_items').first();
    const updated = await guest.open(`/cart/item/${item.id}/update`, { body: { quantity: 3 }, json: true });
    assert.equal((await updated.json()).cart_count, 3);
    const removed = await guest.open(`/cart/item/${item.id}/remove`, { body: {}, json: true });
    assert.equal((await removed.json()).cart_count, 0);
    assert.equal((await guest.open('/checkout')).headers.get('location'), '/cart');
    await guest.open('/cart/add', { body: { product_id: product, quantity: 2 }, json: true });
    const checkoutPage = await guest.open('/checkout');
    assert.equal(checkoutPage.status, 200);
    assert.match(await checkoutPage.text(), /<dd data-total>2,140\.00 NGN<\/dd>/);
    assert.equal((await guest.open('/express-assets/checkout.js')).status, 200);

    const checkout = {
        guest_name: 'Test Customer', email: 'customer@example.test', guest_phone: '08000000000',
        shipping_method_id: shipping, shipping_address: 'Sample Street', shipping_city: 'Ikeja', shipping_state: 'Lagos',
        shipping_country: 'Nigeria', payment_method: 'bank_transfer',
    };
    const ordered = await guest.open('/checkout', { body: checkout });
    assert.equal(ordered.status, 303);
    const location = ordered.headers.get('location');
    assert.match(location, /^\/checkout\/success\/ORD-/);
    assert.equal(Number((await db('inventory').where('product_id', product).first()).quantity), 5);
    assert.equal((await guest.open(location)).status, 200);
    assert.equal((await guest.open('/checkout', { body: checkout })).status, 422);

    const orderNumber = location.split('/').at(-1);
    const wrongGuest = client();
    await wrongGuest.open('/storefront-session');
    assert.equal((await wrongGuest.open(location)).status, 404);
    assert.equal((await wrongGuest.open(`/orders/${orderNumber}/pdf`)).status, 404);
    const validPdf = await guest.open(`/orders/${orderNumber}/pdf`);
    assert.equal(validPdf.headers.get('content-type'), 'application/pdf');
    assert.match(Buffer.from(await validPdf.arrayBuffer()).subarray(0, 10).toString(), /^%PDF/);
});

test('catalogue and cart agree on minimum orders, reserved stock and backorders', async (t) => {
    const { db, client, product } = await fixture(t);
    const guest = client();
    await db('products').where({ id: product }).update({ minimum_order_quantity: 2 });
    await db('inventory').where({ product_id: product }).update({ reserved_quantity: 6 });
    await guest.open('/storefront-session');

    const invalidSort = await guest.open('/storefront-data/products?sort=constructor', { json: true });
    assert.equal(invalidSort.status, 200);
    const catalogue = await invalidSort.json();
    assert.equal(catalogue.sort, 'newest');
    assert.equal(catalogue.products[0].minimum, 2);
    assert.equal(catalogue.products[0].maximum, 1);
    assert.equal((await guest.open('/cart/add', { body: { product_id: product, quantity: 2 }, json: true })).status, 422);

    await db('inventory').where({ product_id: product }).update({ reserved_quantity: 7, allow_backorder: true });
    const inStock = await (await guest.open('/storefront-data/products?in_stock=1', { json: true })).json();
    assert.equal(inStock.total, 0);
    const { product: detail } = await (await guest.open('/storefront-data/products/patient-monitor', { json: true })).json();
    assert.equal(detail.availableStock, 0);
    assert.equal(detail.maximum, 500);
    assert.equal((await guest.open('/cart/add', { body: { product_id: product, quantity: 2 }, json: true })).status, 200);
});

test('legacy Laravel password hashes and staff roles work with Express', async (t) => {
    const { db, client } = await fixture(t);
    const password = 'Long-Test-Password';
    const legacyHash = (await bcrypt.hash(password, 4)).replace(/^\$2b\$/, '$2y$');
    const user = await insert(db, 'users', { name: 'Staff fixture', email: 'staff@example.test',
        password: legacyHash, is_staff: true, email_verified_at: new Date() });
    const role = await insert(db, 'roles', { name: 'super_admin', guard_name: 'web' });
    await db('model_has_roles').insert({ role_id: role, model_type: 'App\\Models\\User', model_id: user });
    const browser = client();
    const anonymous = await browser.open('/admin');
    assert.equal(anonymous.headers.get('location'), '/login');
    await browser.open('/storefront-session');
    assert.equal((await browser.open('/login', { body: { email: 'staff@example.test', password } })).status, 303);
    const report = await browser.open('/storefront-session');
    assert.equal((await report.json()).user.staff, true);
    for (const path of ['/dashboard', '/portal/orders', '/portal/quotations', '/portal/addresses', '/profile', '/admin/products']) {
        assert.equal((await browser.open(path)).status, 200, path);
    }
    assert.equal((await browser.open('/logout', { body: {} })).status, 303);
    assert.equal((await browser.open('/admin/products')).headers.get('location'), '/login');
});

test('guest quotations retain items and protect their PDFs', async (t) => {
    const { db, client, product } = await fixture(t);
    const guest = client();
    await guest.open('/storefront-session');
    const submitted = await guest.open('/quotations/request', { body: new URLSearchParams([
        ['organization_name', 'Test Hospital'], ['contact_name', 'Test Customer'], ['email', 'test@example.test'],
        ['contact_phone', '08000000000'], ['country', 'Nigeria'],
        ['product_id', product], ['product_name', ''], ['quantity', '2'], ['notes', ''],
        ['product_id', ''], ['product_name', 'Custom monitor stand'], ['quantity', '1'], ['notes', ''],
    ]) });
    assert.equal(submitted.status, 303);
    assert.equal((await db('quotation_items').select('product_name')).length, 2);
    const location = submitted.headers.get('location');
    assert.equal((await guest.open(location)).status, 200);
    const stranger = client();
    assert.equal((await stranger.open(location)).status, 404);
});

test('a gateway callback only settles a server-verified matching payment', async (t) => {
    const { db, client } = await fixture(t);
    const originalFetch = globalThis.fetch;
    const env = { PUBLIC_ORIGIN: process.env.PUBLIC_ORIGIN, FLUTTERWAVE_SECRET_KEY: process.env.FLUTTERWAVE_SECRET_KEY };
    process.env.PUBLIC_ORIGIN = 'http://127.0.0.1:3000';
    process.env.FLUTTERWAVE_SECRET_KEY = 'fixture-gateway-key';
    t.after(() => {
        for (const [key, value] of Object.entries(env)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    });
    const order = await insert(db, 'orders', { order_number: 'ORD-TEST-GATEWAY', subtotal: 100, total: 100 });
    await db('payments').insert({ order_id: order, provider: 'flutterwave', reference: 'PAY-TEST-GATEWAY',
        amount: 100, currency: 'NGN', status: 'pending' });
    let requested = 0;
    t.mock.method(globalThis, 'fetch', (url, options) => {
        if (!String(url).startsWith('https://api.flutterwave.com/')) return originalFetch(url, options);
        requested++;
        return Promise.resolve(Response.json({ data: { tx_ref: 'PAY-TEST-GATEWAY', currency: 'NGN',
            status: 'successful', amount: String(url).includes('/200/verify') ? 100 : 80 } }));
    });
    const browser = client();
    const callback = '/checkout/callback/flutterwave?tx_ref=PAY-TEST-GATEWAY';
    assert.equal((await browser.open(callback)).status, 303);
    assert.equal(requested, 0);
    await browser.open(`${callback}&transaction_id=100`);
    assert.equal((await db('orders').where('id', order).first()).payment_status, 'pending');
    await browser.open(`${callback}&transaction_id=200`);
    assert.equal((await db('orders').where('id', order).first()).payment_status, 'paid');
    await browser.open(`${callback}&transaction_id=200`);
    assert.equal(requested, 2);
});
