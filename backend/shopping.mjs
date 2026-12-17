import { equipmentArt } from '../resources/js/equipment-art.js';
import { cartQuantityLimit } from './catalog.mjs';
import { field, form, html, icon, select } from './views.mjs';

function thumbnail(item, pictures) {
    const image = pictures.get(item.product_id) || equipmentArt(item.category_slug, item.name);
    return html`<span class="shopping-thumb"><img src="${image}" alt="" width="96" height="96"></span>`;
}

const linePrice = (item) => Math.round(Number(item.unit_price) * 100) * item.quantity / 100;

export function cartContent(req, items, pictures, money, subtotal) {
    if (!items.length) {
        return html`<section class="shopping-empty panel">
            <span class="shopping-empty-icon">${icon('cart')}</span>
            <h2>Your cart is empty</h2>
            <p>Browse our equipment to find what you need.</p>
            <a class="btn-primary" href="/products">Browse equipment ${icon('arrow')}</a>
        </section>`;
    }

    return html`<div class="shopping-grid">
        <section class="panel shopping-card" aria-labelledby="cart-items-title">
            <div class="shopping-card-heading">
                <h2 id="cart-items-title">Cart items</h2>
                ${form(req, '/cart/clear', html`<button type="submit" class="shopping-text-action">Empty cart</button>`, '')}
            </div>
            <ul class="shopping-cart-items">
                ${items.map((item) => html`<li class="shopping-cart-row">
                    <div class="shopping-product">${thumbnail(item, pictures)}
                        <div>
                            <h3>${item.slug ? html`<a href="/products/${encodeURIComponent(item.slug)}">${item.name}</a>` : 'Unavailable item'}</h3>
                            <p>${money(item.unit_price)} per unit</p>
                        </div>
                    </div>
                    <div class="shopping-cart-controls">
                        ${form(req, `/cart/item/${item.id}/update`, html`
                            <label><span>Quantity</span><input class="field" type="number" name="quantity" min="1" max="${cartQuantityLimit}" step="1" value="${item.quantity}" required></label>
                            <button type="submit" class="btn-quiet">Update</button>`, 'shopping-quantity')}
                        ${form(req, `/cart/item/${item.id}/remove`, html`
                            <button type="submit" class="shopping-text-action">${icon('remove')} Remove</button>`, '')}
                    </div>
                    <p class="shopping-line-price">${money(linePrice(item))}</p>
                </li>`)}
            </ul>
            <div class="shopping-card-footer"><a class="shopping-text-action" href="/products">${icon('back')} Continue shopping</a></div>
        </section>
        <aside class="panel shopping-summary" aria-labelledby="cart-summary-title">
            <h2 id="cart-summary-title" class="shopping-summary-heading">Order summary</h2>
            <div class="shopping-summary-body">
                <dl class="shopping-totals">
                    <div class="shopping-grand-total"><dt>Subtotal</dt><dd>${subtotal}</dd></div>
                </dl>
                <p class="shopping-note">Delivery and tax are calculated at checkout.</p>
                <a class="btn-primary shopping-button" href="/checkout">Go to checkout ${icon('arrow')}</a>
            </div>
        </aside>
    </div>`;
}

const paymentLabels = { paystack: 'Paystack', flutterwave: 'Flutterwave', bank_transfer: 'Bank transfer' };

export function checkoutContent(req, { items, pictures, shipping, summaries, subtotal, money, address, billing, providers }) {
    return form(req, '/checkout', html`
        <div class="shopping-form-sections">
            <section class="panel shopping-card shopping-form-card" aria-labelledby="checkout-contact">
                <h2 id="checkout-contact">Contact details</h2>
                <div class="shopping-fields">
                    ${field('guest_name', 'Full name', { value: req.user?.name, autocomplete: 'name' })}
                    ${field('email', 'Email address', { type: 'email', value: req.user?.email, autocomplete: 'email' })}
                    ${field('guest_phone', 'Phone number', { type: 'tel', max: 30, value: address?.phone, autocomplete: 'tel' })}
                    ${field('organization_name', 'Organisation (optional)', { required: false, value: address?.company, autocomplete: 'organization' })}
                </div>
            </section>
            <section class="panel shopping-card shopping-form-card" aria-labelledby="checkout-delivery">
                <h2 id="checkout-delivery">Delivery</h2>
                ${select('shipping_method_id', 'Delivery method', shipping.map((method, index) =>
                    [method.id, `${method.name} · ${summaries[index].delivery}`]), shipping[0].id)}
                ${field('shipping_address', 'Delivery address', { value: address?.address_line_1, autocomplete: 'shipping street-address' })}
                <div class="shopping-fields">
                    ${field('shipping_city', 'City', { value: address?.city, autocomplete: 'shipping address-level2' })}
                    ${field('shipping_state', 'State', { value: address?.state, autocomplete: 'shipping address-level1' })}
                    ${field('shipping_country', 'Country', { value: address?.country || 'Nigeria', autocomplete: 'shipping country-name' })}
                    ${field('shipping_postal_code', 'Postal code (optional)', { required: false, max: 20, value: address?.postal_code, autocomplete: 'shipping postal-code' })}
                </div>
                ${field('customer_note', 'Delivery and installation notes (optional)', { type: 'textarea', required: false, max: 1000 })}
            </section>
            <section class="panel shopping-card shopping-form-card" aria-labelledby="checkout-payment">
                <h2 id="checkout-payment">Payment</h2>
                ${select('payment_method', 'Payment method', providers.map((code) => [code, paymentLabels[code]]))}
                <details class="shopping-billing">
                    <summary>Use a separate billing address</summary>
                    <div class="shopping-fields">
                        ${field('billing_address', 'Billing address', { required: false, value: billing?.address_line_1, autocomplete: 'billing street-address' })}
                        ${field('billing_city', 'Billing city', { required: false, value: billing?.city, autocomplete: 'billing address-level2' })}
                        ${field('billing_state', 'Billing state', { required: false, value: billing?.state, autocomplete: 'billing address-level1' })}
                        ${field('billing_country', 'Billing country', { required: false, value: billing?.country, autocomplete: 'billing country-name' })}
                    </div>
                </details>
            </section>
        </div>
        <aside class="panel shopping-summary" aria-labelledby="checkout-summary-title">
            <div class="shopping-summary-heading"><h2 id="checkout-summary-title">Order summary</h2></div>
            <div class="shopping-summary-body">
                <ul class="shopping-order-items">
                    ${items.map((item) => html`<li>
                        ${thumbnail(item, pictures)}
                        <div><strong>${item.name || 'Unavailable item'}</strong><span>Quantity ${item.quantity}</span></div>
                        <strong class="shopping-order-price">${money(linePrice(item))}</strong>
                    </li>`)}
                </ul>
                <dl class="shopping-totals" data-checkout-totals="${JSON.stringify(summaries)}" aria-live="polite">
                    <div><dt>Subtotal</dt><dd>${subtotal}</dd></div>
                    <div><dt>Delivery</dt><dd data-delivery>${summaries[0].delivery}</dd></div>
                    <div><dt>Tax</dt><dd data-tax>${summaries[0].tax}</dd></div>
                    <div class="shopping-grand-total"><dt>Total</dt><dd data-total>${summaries[0].total}</dd></div>
                </dl>
                <button type="submit" class="btn-primary shopping-button">Place order ${icon('arrow')}</button>
                <a class="shopping-text-action shopping-back-link" href="/cart">${icon('back')} Back to cart</a>
            </div>
        </aside>
        <script src="/express-assets/checkout.js" defer></script>`, 'shopping-grid');
}
