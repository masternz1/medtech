import { randomBytes } from 'node:crypto';
import PDFDocument from 'pdfkit';
import { HttpError, emailInput, input, requireUser } from './accounts.mjs';
import { activeProducts, cartQuantityLimit, priceLabel, productImages, purchaseLimits, quoteOnly, settings } from './catalog.mjs';
import { insert, jsonValue } from './database.mjs';
import { canView, remember } from './sessions.mjs';
import { cartContent, checkoutContent } from './shopping.mjs';
import { accountTabs, field, form, html, link, notice, page, panel, select, submit } from './views.mjs';

const dateNumber = (prefix) => `${prefix}-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomBytes(6).toString('hex').toUpperCase()}`;
const cents = (value) => Math.round(Number(value) * 100);
const currency = () => process.env.DEFAULT_CURRENCY || 'NGN';
const integer = (value, max = Number.MAX_SAFE_INTEGER, min = 1) => {
    if (!/^\d+$/.test(String(value)) || Number(value) < min || Number(value) > max) throw new HttpError(422, 'Enter a valid number.');
    return Number(value);
};

function cartQuery(db, sessionId, userId) {
    return userId ? db('carts').where('user_id', userId) : db('carts').whereNull('user_id').where('session_id', sessionId);
}

async function getCart(db, req, create = false) {
    const userId = req.user?.id;
    if (create) {
        if (userId) await db('users').where('id', userId).forUpdate().first();
        else await db('express_sessions').where('id', req.session.id).forUpdate().first();
    }
    const query = cartQuery(db, req.session.id, userId).orderBy('id');
    const current = await (create ? query.forUpdate() : query).first();
    if (current || !create) return current;
    return { id: await insert(db, 'carts', { user_id: userId || null, session_id: req.session.id, created_at: new Date(), updated_at: new Date() }) };
}

export async function mergeCart(trx, sessionId, userId) {
    await trx('users').where('id', userId).forUpdate().first();
    const guest = await cartQuery(trx, sessionId).forUpdate().first();
    if (!guest) return;
    const own = await cartQuery(trx, sessionId, userId).forUpdate().first();
    if (!own) {
        await trx('carts').where('id', guest.id).update({ user_id: userId });
        return;
    }
    const guestItems = await trx('cart_items').where('cart_id', guest.id);
    for (const row of guestItems) {
        const existing = await trx('cart_items').where({ cart_id: own.id, product_id: row.product_id }).first();
        if (existing) {
            await trx('cart_items').where('id', existing.id).update({ quantity: Math.min(cartQuantityLimit, Number(existing.quantity) + Number(row.quantity)) });
            await trx('cart_items').where('id', row.id).delete();
        } else await trx('cart_items').where('id', row.id).update({ cart_id: own.id });
    }
    await trx('carts').where('id', guest.id).delete();
}

async function cartItems(db, id) {
    if (!id) return [];
    return db('cart_items as ci').where('ci.cart_id', id)
        .leftJoin('products as p', 'p.id', 'ci.product_id')
        .leftJoin('categories as c', 'c.id', 'p.category_id')
        .select('ci.*', 'p.name', 'p.slug', 'c.slug as category_slug').orderBy('ci.id');
}

async function validatePurchase(db, productId, quantity) {
    const product = await activeProducts(db).where('id', productId).first();
    const inventory = await db('inventory').where('product_id', productId).forUpdate().first();
    if (!product || quoteOnly(product)) throw new HttpError(422, 'This item is unavailable for online purchase.');
    const { minimum, maximum } = purchaseLimits(product, inventory);
    if (quantity < minimum) throw new HttpError(422, `Minimum order quantity is ${minimum}.`);
    if (quantity > maximum) {
        throw new HttpError(422, maximum ? `Only ${maximum} can be purchased. Check the quantity already in your cart.` : 'This item is out of stock.');
    }
    return { product, inventory };
}

function cartResponse(req, res, data) {
    if (req.get('accept')?.includes('application/json')) return res.json(data);
    res.redirect(303, '/cart');
}

export async function cartCount(db, req) {
    const cart = await getCart(db, req);
    if (!cart) return 0;
    return Number((await db('cart_items').where('cart_id', cart.id).sum({ quantity: 'quantity' }).first()).quantity || 0);
}

function totalFor(items, shipping = null) {
    const subtotal = items.reduce((sum, row) => sum + cents(row.unit_price) * row.quantity, 0);
    const min = shipping?.free_shipping_threshold;
    const delivery = shipping && (min == null || subtotal < cents(min)) ? cents(shipping.base_cost) : 0;
    const tax = Math.round(subtotal * (Number(process.env.VAT_RATE || 0) / 100));
    return { subtotal: subtotal / 100, shipping_cost: delivery / 100, tax_amount: tax / 100, total: (subtotal + delivery + tax) / 100 };
}

const gateway = {
    paystack: {
        key: 'PAYSTACK_SECRET_KEY', initialize: 'https://api.paystack.co/transaction/initialize',
        hosts: ['checkout.paystack.com'], verify: (p) => `https://api.paystack.co/transaction/verify/${encodeURIComponent(p.reference)}`,
        match: (data, p) => data.status === 'success' && data.reference === p.reference && Number(data.amount) === cents(p.amount),
    },
    flutterwave: {
        key: 'FLUTTERWAVE_SECRET_KEY', initialize: 'https://api.flutterwave.com/v3/payments',
        hosts: ['checkout.flutterwave.com', 'checkout-v3.flutterwave.com'],
        verify: (_p, id) => `https://api.flutterwave.com/v3/transactions/${id}/verify`,
        match: (data, p) => data.status === 'successful' && data.tx_ref === p.reference && Number(data.amount) === Number(p.amount),
    },
};
function configured(provider) {
    const value = process.env[gateway[provider].key]?.trim();
    return value && !['sk_test_', 'FLWSECK_TEST-'].includes(value) && !value.startsWith('YOUR_') && process.env.PUBLIC_ORIGIN;
}

async function providerCall(provider, url, body) {
    try {
        const response = await fetch(url, { method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(12000),
            headers: { Authorization: `Bearer ${process.env[gateway[provider].key]}`, Accept: 'application/json', 'Content-Type': 'application/json' },
            ...(body ? { body: JSON.stringify(body) } : {}) });
        return response.ok ? (await response.json()).data : null;
    } catch (error) {
        console.error(`Payment provider request failed (${provider}): ${error.name}`);
        return null;
    }
}

async function destination(order, payment) {
    const provider = payment.provider;
    const success = `/checkout/success/${order.order_number}`;
    if (provider === 'bank_transfer') return success;
    const callback = new URL(`/checkout/callback/${provider}`, process.env.PUBLIC_ORIGIN).toString();
    const data = await providerCall(provider, gateway[provider].initialize, provider === 'paystack'
        ? { email: order.guest_email, amount: cents(payment.amount), currency: order.currency, reference: payment.reference, callback_url: callback }
        : { tx_ref: payment.reference, amount: payment.amount, currency: order.currency, redirect_url: callback,
            customer: { email: order.guest_email, name: order.guest_name, phonenumber: order.guest_phone },
            customizations: { title: `MedTech order ${order.order_number}` } });
    try {
        const url = new URL(data?.authorization_url || data?.link);
        return url.protocol === 'https:' && gateway[provider].hosts.includes(url.hostname) ? url.href : success;
    } catch {
        return success;
    }
}

function orderSummary(order, items) {
    const delivery = jsonValue(order.shipping_snapshot);
    return panel(html`<div class="mobile-stack"><p>Order status <strong>${order.status}</strong></p>
      <p>Payment <strong>${order.payment_status}</strong></p></div>
      <ul class="divide-y divide-slate-200">${items.map((item) => html`<li class="mobile-stack justify-between py-2"><span>${item.product_name}</span><span>Qty ${item.quantity}</span></li>`)}</ul>
      <p class="font-bold">Total ${priceLabel(order.total, order.currency)}</p>
      <p>${delivery.name || order.guest_name} ${delivery.address || ''} ${delivery.city || ''}</p>`);
}

function quotationSummary(quotation, items) {
    return panel(html`<p>Status <strong>${quotation.status}</strong></p><p>${quotation.organization_name}</p>
        <ul class="divide-y divide-slate-200">${items.map((item) => html`<li class="mobile-stack justify-between py-2"><span>${item.product_name}</span><span>Qty ${item.quantity}</span></li>`)}</ul>
        ${quotation.requirements ? html`<p class="whitespace-pre-line">${quotation.requirements}</p>` : ''}`);
}

function streamPdf(res, title, rows) {
    res.set({ 'Cache-Control': 'private, no-store', 'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${title.replace(/[^a-z0-9 -]/gi, '')}.pdf"` });
    const doc = new PDFDocument({ margin: 46 });
    doc.on('error', (error) => res.destroy(error));
    doc.pipe(res);
    doc.fontSize(19).text('MedTech Distributions Ltd').moveDown();
    doc.fontSize(15).text(title).moveDown();
    for (const row of rows) doc.fontSize(11).text(String(row)).moveDown(0.4);
    doc.end();
}

export function commerce(db, app, writeLimit) {
    app.get('/cart', async (req, res) => {
        const items = await cartItems(db, (await getCart(db, req))?.id);
        const pictures = await productImages(db, items.map((item) => item.product_id));
        const money = (amount) => priceLabel(amount, currency());
        page(req, res, 'Your cart', cartContent(req, items, pictures, money, money(totalFor(items).subtotal)),
            200, { shopping: true, breadcrumb: { href: '/products', label: 'Equipment' } });
    });
    app.post('/cart/add', async (req, res) => {
        const productId = integer(req.body.product_id);
        const qty = integer(req.body.quantity || 1, cartQuantityLimit);
        await db.transaction(async (trx) => {
            const cart = await getCart(trx, req, true);
            const current = await trx('cart_items').where({ cart_id: cart.id, product_id: productId }).first();
            const quantity = Number(current?.quantity || 0) + qty;
            const { product } = await validatePurchase(trx, productId, quantity);
            const row = { quantity, unit_price: product.price, updated_at: new Date() };
            if (current) await trx('cart_items').where('id', current.id).update(row);
            else await trx('cart_items').insert({ ...row, cart_id: cart.id, product_id: productId, created_at: new Date() });
        });
        return cartResponse(req, res, { message: 'Added to cart.', cart_count: await cartCount(db, req) });
    });
    async function changeItem(req, res) {
        const id = integer(req.params.id);
        const quantity = req.method === 'DELETE' || req.path.endsWith('/remove') ? 0 : integer(req.body.quantity, cartQuantityLimit, 0);
        await db.transaction(async (trx) => {
            const cart = await getCart(trx, req, true);
            const matching = trx('cart_items').where({ id, cart_id: cart.id });
            const item = await matching.clone().first();
            if (!item) throw new HttpError(404, 'That cart item could not be found.');
            if (quantity === 0) await matching.delete();
            else {
                const { product } = await validatePurchase(trx, item.product_id, quantity);
                await matching.update({ quantity, unit_price: product.price, updated_at: new Date() });
            }
        });
        return cartResponse(req, res, { message: 'Cart updated.', cart_count: await cartCount(db, req) });
    }
    app.post(['/cart/item/:id/update', '/cart/item/:id/remove'], changeItem);
    app.patch('/cart/item/:id', changeItem);
    app.delete('/cart/item/:id', changeItem);
    app.post('/cart/clear', async (req, res) => {
        await db.transaction(async (trx) => {
            const cart = await getCart(trx, req, true);
            await trx('cart_items').where('cart_id', cart.id).delete();
        });
        return cartResponse(req, res, { message: 'Cart cleared.', cart_count: 0 });
    });

    const shippingOptions = () => db('shipping_methods').where('is_active', true).orderBy(['sort_order', 'id']);
    const paymentOptions = () => [...Object.keys(gateway).filter(configured), 'bank_transfer'];
    app.get('/checkout', async (req, res) => {
        const items = await cartItems(db, (await getCart(db, req))?.id);
        if (!items.length) return res.redirect(303, '/cart');
        const shipping = await shippingOptions();
        const address = req.user && await db('addresses').where({ user_id: req.user.id, type: 'shipping', is_default: true }).first();
        const billing = req.user && await db('addresses').where({ user_id: req.user.id, type: 'billing', is_default: true }).first();
        const money = (amount) => priceLabel(amount, currency());
        const summaries = shipping.map((method) => {
            const totals = totalFor(items, method);
            return { id: method.id, delivery: money(totals.shipping_cost), tax: money(totals.tax_amount), total: money(totals.total) };
        });
        const pictures = await productImages(db, items.map((item) => item.product_id));
        const body = shipping.length
            ? checkoutContent(req, { items, pictures, shipping, summaries, money, subtotal: money(totalFor(items).subtotal),
                address, billing, providers: paymentOptions() })
            : panel(html`${notice('Delivery options are currently unavailable.')}${link('/contact', 'Contact us')}${link('/cart', 'Back to your cart')}`);
        page(req, res, 'Checkout', body, 200, { shopping: true, breadcrumb: { href: '/cart', label: 'Your cart' } });
    });
    app.post('/checkout', writeLimit, async (req, res) => {
        const guestName = input(req.body, 'guest_name');
        const email = emailInput({ email: req.body.email ?? req.body.guest_email });
        const phone = input(req.body, 'guest_phone', { max: 30 });
        const shippingId = integer(req.body.shipping_method_id);
        const provider = input(req.body, 'payment_method');
        if (!paymentOptions().includes(provider)) throw new HttpError(422, 'That payment method is unavailable.');
        const shippingAddress = { name: guestName, email, phone, organization: input(req.body, 'organization_name', { required: false }),
            postal_code: input(req.body, 'shipping_postal_code', { required: false, max: 20 }) };
        for (const part of ['address', 'city', 'state', 'country']) shippingAddress[part] = input(req.body, `shipping_${part}`, { max: part === 'address' ? 255 : 100 });
        const billingAddress = { ...shippingAddress };
        for (const part of ['address', 'city', 'state', 'country']) {
            billingAddress[part] = input(req.body, `billing_${part}`, { required: false, max: part === 'address' ? 255 : 100 }) || shippingAddress[part];
        }
        const [order, payment] = await db.transaction(async (trx) => {
            const cart = await getCart(trx, req, true);
            const items = await trx('cart_items').where('cart_id', cart.id).orderBy('product_id').forUpdate();
            if (!items.length) throw new HttpError(422, 'Your cart is empty.');
            const shipping = await trx('shipping_methods').where({ id: shippingId, is_active: true }).first();
            if (!shipping) throw new HttpError(422, 'Choose an available delivery method.');
            const order = { ...totalFor(items, shipping), order_number: dateNumber('ORD'), user_id: req.user?.id || null,
                status: 'pending', payment_status: 'pending', currency: currency(), shipping_method_id: shippingId,
                guest_name: guestName, guest_email: email, guest_phone: phone,
                shipping_snapshot: JSON.stringify({ ...shippingAddress, method: shipping.name }),
                billing_snapshot: JSON.stringify(billingAddress),
                customer_note: input(req.body, 'customer_note', { required: false, max: 1000 }), created_at: new Date(), updated_at: new Date() };
            order.id = await insert(trx, 'orders', order);
            for (const item of items) {
                const { product, inventory } = await validatePurchase(trx, item.product_id, item.quantity);
                if (cents(product.price) !== cents(item.unit_price)) throw new HttpError(422, 'A price changed. Update the quantity in your cart to refresh the price.');
                await trx('order_items').insert({ order_id: order.id, product_id: product.id, product_name: product.name,
                    product_sku: product.sku, quantity: item.quantity, unit_price: item.unit_price,
                    subtotal: cents(item.unit_price) * item.quantity / 100, created_at: new Date(), updated_at: new Date() });
                if (inventory) {
                    const nextStock = Math.max(0, Number(inventory.quantity) - item.quantity);
                    await trx('inventory').where('id', inventory.id).update({ quantity: nextStock, updated_at: new Date() });
                    await trx('stock_movements').insert({ product_id: product.id, type: 'sale', quantity: nextStock - inventory.quantity,
                        quantity_before: inventory.quantity, quantity_after: nextStock, reference_type: 'order', reference_id: order.id,
                        performed_by: req.user?.id || null, created_at: new Date() });
                }
            }
            const payment = { order_id: order.id, provider, reference: dateNumber('PAY'), amount: order.total, currency: order.currency,
                status: 'pending', created_at: new Date(), updated_at: new Date() };
            await trx('payments').insert(payment);
            await trx('cart_items').whereIn('id', items.map((item) => item.id)).delete();
            return [order, payment];
        });
        await remember(db, req, order, 'orders');
        res.redirect(303, await destination(order, payment));
    });

    app.get('/checkout/callback/:provider', writeLimit, async (req, res) => {
        const provider = req.params.provider;
        if (!Object.hasOwn(gateway, provider)) throw new HttpError(404, 'The payment could not be found.');
        const reference = req.query[provider === 'paystack' ? 'reference' : 'tx_ref'];
        if (typeof reference !== 'string' || !/^[A-Za-z0-9.=-]{1,100}$/.test(reference)) throw new HttpError(404, 'The payment could not be found.');
        const payment = await db('payments').where({ reference, provider }).first();
        if (!payment) throw new HttpError(404, 'The payment could not be found.');
        const order = await db('orders').where('id', payment.order_id).whereNull('deleted_at').first();
        if (!order) throw new HttpError(404, 'The payment could not be found.');
        const id = req.query.transaction_id;
        if (configured(provider) && ['pending', 'initiated', 'failed'].includes(payment.status)
            && (provider === 'paystack' || (typeof id === 'string' && /^\d{1,20}$/.test(id)))) {
            const data = await providerCall(provider, gateway[provider].verify(payment, id));
            if (data?.currency === payment.currency && gateway[provider].match(data, payment)) {
                await db.transaction(async (trx) => {
                    const locked = await trx('orders').where('id', order.id).forUpdate().first();
                    if (!['pending', 'failed'].includes(locked.payment_status)) return;
                    const count = await trx('payments').where('id', payment.id).whereIn('status', ['pending','initiated','failed'])
                        .update({ status: 'successful', verified_at: new Date(), provider_response: JSON.stringify({ id: data.id, status: data.status, amount: data.amount, currency: data.currency }) });
                    if (count) await trx('orders').where('id', order.id).update({ payment_status: 'paid', status: locked.status === 'pending' ? 'confirmed' : locked.status });
                });
            }
        }
        res.redirect(303, canView(req, order, 'orders') ? `/checkout/success/${order.order_number}` : '/orders/track');
    });

    function tracking(req) {
        return panel(form(req, '/orders/track', html`<p>Enter the order number and email you used at checkout.</p>
            ${field('order_number', 'Order number', { max: 64 })}${field('email', 'Email', { type: 'email' })}${submit('Track order')}`));
    }
    app.get('/orders/track', (req, res) => page(req, res, 'Track an order', tracking(req)));
    app.post('/orders/track', writeLimit, async (req, res) => {
        const order = await db('orders').where('order_number', input(req.body, 'order_number', { max: 64 }))
            .whereRaw('LOWER(guest_email) = ?', [emailInput(req.body)]).whereNull('deleted_at').first();
        if (!order) return page(req, res, 'Track an order', html`${notice('No order matched those details.')}${tracking(req)}`, 404);
        await remember(db, req, order, 'orders');
        page(req, res, `Order ${order.order_number}`, html`${orderSummary(order, await db('order_items').where('order_id', order.id))}
            ${canView(req, order, 'orders') ? link(`/orders/${order.order_number}/pdf`, 'Download invoice') : ''}`);
    });
    async function findOrder(req) {
        const order = await db('orders').where('order_number', req.params.number).whereNull('deleted_at').first();
        if (!order || !canView(req, order, 'orders')) throw new HttpError(404, 'The order could not be found.');
        return [order, await db('order_items').where('order_id', order.id)];
    }
    async function showOrder(req, res) {
        const [order, items] = await findOrder(req);
        const config = await settings(db);
        page(req, res, `Order ${order.order_number}`, html`
            ${req.path.startsWith('/portal/') ? accountTabs() : ''}${orderSummary(order, items)}
            ${order.payment_status !== 'paid' ? panel(config.bank_account_number
                ? html`<p>Bank transfer: ${config.bank_name}, ${config.bank_account_name}, ${config.bank_account_number}. Use your order number as the reference.</p>`
                : html`<p>Payment is pending. Contact us to arrange payment and include your order number.</p>${link('/contact','Contact us')}`) : ''}
            ${link(`/orders/${order.order_number}/pdf`, 'Download invoice')}`);
    }
    app.get('/checkout/success/:number', showOrder);
    app.get('/portal/orders/:number', requireUser, showOrder);
    app.get('/orders/:number/pdf', async (req, res) => {
        const [order, items] = await findOrder(req);
        streamPdf(res, `Invoice ${order.order_number}`, [order.guest_name,
            ...items.map((item) => `${item.product_name} × ${item.quantity} · ${priceLabel(item.subtotal, order.currency)}`),
            `Total ${priceLabel(order.total, order.currency)}`, `Payment: ${order.payment_status}`]);
    });

    app.get('/contact', async (req, res) => {
        const product = /^\d+$/.test(req.query.product_id) ? await activeProducts(db).where('id', req.query.product_id).first() : null;
        const config = await settings(db);
        page(req, res, 'Contact us', html`<div class="content-cards"><section class="panel content-card">
            <h2 class="font-bold">Visit or contact us</h2><p>${config.company_address || 'Akowonjo, Lagos'}</p>
            ${config.company_phone ? html`<p>${config.company_phone}</p>` : ''}
            ${config.company_email ? html`<a href="mailto:${config.company_email}">${config.company_email}</a>` : ''}
            <p>${config.business_hours}</p></section>
            <section class="panel content-card"><h2 class="mb-3 font-bold">Send us a message</h2>
            ${form(req, '/contact', html`${product ? html`<p>About ${product.name}</p><input type="hidden" name="product_id" value="${product.id}">` : ''}
                ${field('name', 'Name', { value: req.user?.name })}${field('email', 'Email', { type: 'email', value: req.user?.email })}
                ${field('phone', 'Phone', { type: 'tel', required: false, max: 50 })}${field('organization', 'Organisation', { required: false })}
                ${field('subject', 'Subject', { value: typeof req.query.subject === 'string' ? req.query.subject : '' })}
                ${field('message', 'Message', { type: 'textarea', max: 5000 })}${submit('Send message')}`)}</section></div>`);
    });
    app.post('/contact', writeLimit, async (req, res) => {
        const productId = req.body.product_id ? integer(req.body.product_id) : null;
        if (productId && !await activeProducts(db).where('id', productId).first()) throw new HttpError(422, 'Choose an available product.');
        await db('enquiries').insert({ name: input(req.body, 'name'), email: emailInput(req.body), subject: input(req.body, 'subject'),
            message: input(req.body, 'message', { max: 5000 }), phone: input(req.body, 'phone', { required: false, max: 50 }),
            organization: input(req.body, 'organization', { required: false }), product_id: productId,
            status: 'new', created_at: new Date(), updated_at: new Date() });
        page(req, res, 'Message received', notice('Thank you for your enquiry.'));
    });

    app.get('/quotations/request', async (req, res) => {
        const product = typeof req.query.product === 'string' ? await activeProducts(db).where('slug', req.query.product).first()
            : /^\d+$/.test(req.query.product_id) ? await activeProducts(db).where('id', req.query.product_id).first() : null;
        const products = await activeProducts(db).select('id', 'name').orderBy('name');
        const quoteItem = (selected, name = '') => html`<fieldset class="panel grid gap-3 p-4 sm:grid-cols-2">
           ${select('product_id', 'Catalogue item', [['', 'Custom item'], ...products.map((p) => [p.id, p.name])], selected)}
           ${field('product_name', 'Item name', { value: name, required: false })}
           ${field('quantity', 'Quantity', { type: 'number', value: 1, max: 1000 })}
           ${field('notes', 'Item notes', { required: false, max: 1000 })}
           <button type="button" class="touch-action text-rose-700" data-remove-quote>Remove item</button></fieldset>`;
        page(req, res, 'Request a quote', panel(form(req, '/quotations/request', html`
            <div class="grid gap-4 sm:grid-cols-2">${field('organization_name', 'Organisation')}${field('contact_name', 'Name', { value: req.user?.name })}
            ${field('email', 'Email', { type: 'email', value: req.user?.email })}${field('contact_phone', 'Phone', { type: 'tel', max: 50 })}
            ${field('country', 'Country', { value: 'Nigeria' })}</div>
            <div class="space-y-3" data-quote-items>${quoteItem(product?.id, product?.name)}</div>
            <template data-quote-template>${quoteItem('')}</template><button type="button" class="btn-quiet" data-add-quote>Add another item</button>
            ${field('requirements', 'Requirements', { type: 'textarea', required: false, max: 5000 })}${submit('Send request')}
            <script src="/express-assets/quotes.js" defer></script>`)));
    });
    app.post('/quotations/request', writeLimit, async (req, res) => {
        const array = (value) => Array.isArray(value) ? value : [value];
        const names = array(req.body.product_name);
        const ids = array(req.body.product_id);
        const quantities = array(req.body.quantity);
        const notes = array(req.body.notes);
        if (!names.length || names.length > 50 || ids.length !== names.length || quantities.length !== names.length || notes.length !== names.length) {
            throw new HttpError(422, 'Enter between one and fifty items.');
        }
        const quotation = { user_id: req.user?.id || null, quotation_number: dateNumber('QUO'), status: 'submitted',
            organization_name: input(req.body, 'organization_name'), contact_name: input(req.body, 'contact_name'),
            contact_email: emailInput({ email: req.body.email ?? req.body.contact_email }), contact_phone: input(req.body, 'contact_phone', { max: 50 }),
            country: input(req.body, 'country', { max: 100 }), requirements: input(req.body, 'requirements', { required: false, max: 5000 }),
            submitted_at: new Date(), created_at: new Date(), updated_at: new Date() };
        await db.transaction(async (trx) => {
            quotation.id = await insert(trx, 'quotations', quotation);
            for (let index = 0; index < names.length; index++) {
                const id = ids[index] ? integer(ids[index]) : null;
                const product = id && await activeProducts(trx).where('id', id).first();
                if (id && !product) throw new HttpError(422, 'Choose an available catalogue item.');
                const name = product?.name || input({ name: names[index] }, 'name');
                const quantity = integer(quantities[index], 1000);
                const amount = product && !quoteOnly(product) ? product.price : null;
                await trx('quotation_items').insert({ quotation_id: quotation.id, product_id: product?.id || null, product_name: name,
                    quantity, unit_price: amount, subtotal: amount == null ? null : cents(amount) * quantity / 100, created_at: new Date(),
                    updated_at: new Date(), notes: input({ notes: notes[index] }, 'notes', { required: false, max: 1000 }) });
            }
        });
        await remember(db, req, quotation, 'quotations');
        res.redirect(303, `/quotations/confirmed/${quotation.quotation_number}`);
    });
    async function findQuote(req) {
        const quotation = await db('quotations').where('quotation_number', req.params.number).whereNull('deleted_at').first();
        if (!quotation || !canView(req, quotation, 'quotations')) throw new HttpError(404, 'The quotation could not be found.');
        return [quotation, await db('quotation_items').where('quotation_id', quotation.id)];
    }
    async function showQuote(req, res) {
        const [quotation, items] = await findQuote(req);
        page(req, res, `Quotation ${quotation.quotation_number}`, html`${req.path.startsWith('/portal/') ? accountTabs() : ''}
          ${quotationSummary(quotation, items)}${link(`/quotations/${quotation.quotation_number}/pdf`, 'Download quotation')}`);
    }
    app.get('/quotations/confirmed/:number', showQuote);
    app.get('/portal/quotations/:number', requireUser, showQuote);
    app.get('/quotations/:number/pdf', async (req, res) => {
        const [quotation, items] = await findQuote(req);
        streamPdf(res, `Quotation ${quotation.quotation_number}`, [quotation.organization_name,
            ...items.map((item) => `${item.product_name} × ${item.quantity}`),
            ...(quotation.subtotal == null ? [] : [`Quote total ${priceLabel(quotation.subtotal, currency())}`]), quotation.terms || '']);
    });
}
