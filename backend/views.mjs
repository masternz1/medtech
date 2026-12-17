import { cartIconPath } from '../resources/js/cart-icon.js';

class Markup {
    constructor(value) { this.value = value; }
    toString() { return this.value; }
}

function escape(value) {
    if (value instanceof Markup) return value.value;
    if (Array.isArray(value)) return value.map(escape).join('');
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
}

export function html(strings, ...values) {
    return new Markup(strings.reduce((result, part, index) => result + part + escape(values[index]), ''));
}

const iconPaths = {
    cart: cartIconPath,
    search: 'M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM16 16l4 4',
    user: 'M15.2 8a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0ZM5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1',
    menu: 'M4 6h16M4 12h16M4 18h16',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    back: 'M20 12H5m6-6-6 6 6 6',
    remove: 'M4 7h16m-10-3h4m-8 3 1 13h10l1-13m-8 4v5m4-5v5',
};

export function icon(name) {
    return html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true"><path d="${iconPaths[name]}"/></svg>`;
}

const links = [['Home', '/'], ['Equipment', '/products'], ['Categories', '/categories'], ['Brands', '/brands'],
    ['Services', '/services'], ['About us', '/about'], ['Contact', '/contact']];

function navigation() {
    return html`<nav class="navigation-links" aria-label="Main navigation">
        ${links.map(([title, href]) => html`<a href="${href}">${title}</a>`)}
        <a class="navigation-quote" href="/quotations/request">Request a quote</a>
    </nav>`;
}

export function page(req, res, title, body, status = 200, { shopping = false, breadcrumb } = {}) {
    const user = req.user;
    const count = res.locals.cartCount ?? 0;
    const cartLabel = count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart';
    res.status(status).type('html').set('Cache-Control', 'private, no-store').send(String(html`<!doctype html>
        <html lang="en" class="h-full"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${title} | MedTech Distributions</title><link rel="icon" href="/favicon.ico">
        <link rel="stylesheet" href="/express-assets/app.css"><link rel="stylesheet" href="/express-assets/storefront.css">
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap">
        </head><body class="storefront backend-page flex min-h-full flex-col">
        <a class="skip-link" href="#main-content">Skip to content</a>
        <div class="utility-bar"><div class="shell utility-inner"><span>Lagos, Nigeria</span><a href="/orders/track">Track an order</a></div></div>
        <header class="store-header"><div class="shell">
          <div class="header-main">
            <a href="/" class="store-wordmark"><span class="store-mark" aria-hidden="true">✚</span><span><strong>MedTech</strong><small>Distributions Ltd</small></span></a>
            <form action="/products" class="header-search" role="search"><input name="q" type="search" aria-label="Search equipment" placeholder="Search equipment or model"><button type="submit" aria-label="Search">${icon('search')}</button></form>
            <div class="header-actions">
            ${user ? html`<details class="relative" name="store-header"><summary class="header-icon" aria-label="Account">${icon('user')}</summary><div class="account-popover">
              <nav aria-label="Account"><a href="/dashboard">Dashboard</a><a href="/portal/orders">Orders</a><a href="/portal/quotations">Quotations</a><a href="/profile">Profile</a>
              ${user.is_staff ? html`<a href="/admin">Admin</a>` : ''}</nav>${form(req, '/logout', submit('Log out'))}</div></details>`
                : html`<a class="header-icon" href="/login" aria-label="Sign in">${icon('user')}</a>`}
            <a class="header-icon" href="/cart" aria-label="${cartLabel}" ${req.path === '/cart' ? html`aria-current="page"` : ''}>${icon('cart')}${count ? html`<span class="cart-count" aria-hidden="true">${count > 99 ? '99+' : count}</span>` : ''}</a>
            <details class="navigation-mobile" name="store-header"><summary class="header-icon" aria-label="Menu">${icon('menu')}</summary><div class="navigation-popover">${navigation()}</div></details></div>
          </div><div class="navigation-desktop">${navigation()}</div>
        </div></header>
        <main id="main-content" tabindex="-1" class="flex-1 ${shopping ? 'shopping-main' : ''}">
          <div class="page-head"><div class="shell py-7 sm:py-10">
            ${breadcrumb ? html`<nav class="shopping-breadcrumb" aria-label="Breadcrumb"><a href="${breadcrumb.href}">${breadcrumb.label}</a><span aria-hidden="true">/</span><span aria-current="page">${title}</span></nav>` : ''}
            <h1>${title}</h1></div></div>
          <div class="shell ${shopping ? 'shopping-body' : 'section-padding'}">${body}</div></main>
        <footer class="store-footer"><div class="shell footer-grid"><p>MedTech Distributions Ltd</p><a href="/contact">Contact us</a>
          <a href="/terms">Terms of supply</a><a href="/privacy">Privacy policy</a></div></footer>
        </body></html>`));
}

export function form(req, action, content, classes = 'space-y-4') {
    return html`<form action="${action}" method="post" class="${classes}"><input type="hidden" name="_token" value="${req.session?.data.csrf || ''}">${content}</form>`;
}

export function field(name, label, { type = 'text', value = '', required = true, max = 255, min = 1, autocomplete = '' } = {}) {
    return html`<label class="block min-w-0"><span class="label">${label}</span>
      ${type === 'textarea'
        ? html`<textarea class="field" name="${name}" rows="4" maxlength="${max}" ${required ? html`required` : ''}>${value}</textarea>`
        : html`<input class="field" name="${name}" type="${type}" value="${type === 'password' ? '' : value}"
             ${type === 'number' ? html`min="${min}" max="${max}" step="any"` : html`maxlength="${max}"`}
             ${autocomplete ? html`autocomplete="${autocomplete}"` : ''} ${required ? html`required` : ''}>`}
      </label>`;
}

export function select(name, label, options, selected = '') {
    return html`<label class="block min-w-0"><span class="label">${label}</span><select class="field" name="${name}">
      ${options.map(([value, text]) => html`<option value="${value}" ${String(value) === String(selected) ? html`selected` : ''}>${text}</option>`)}
    </select></label>`;
}

export function submit(text) { return html`<button type="submit" class="btn-primary">${text}</button>`; }
export function link(href, text) { return html`<a href="${href}" class="btn-quiet">${text}</a>`; }
export function panel(body) { return html`<div class="panel max-w-2xl space-y-4 p-4 sm:p-7">${body}</div>`; }
export function notice(text) { return html`<p class="rounded bg-brand-50 p-4" role="status">${text}</p>`; }

export function accountTabs() {
    return html`<nav aria-label="Account" class="account-tabs mb-5">${[
        ['Overview', '/dashboard'], ['Orders', '/portal/orders'], ['Quotations', '/portal/quotations'],
        ['Addresses', '/portal/addresses'], ['Profile', '/profile'],
    ].map(([title, href]) => html`<a href="${href}">${title}</a>`)}</nav>`;
}
