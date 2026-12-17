import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { accounts, HttpError } from './accounts.mjs';
import { admin } from './admin.mjs';
import { catalogReader } from './catalog.mjs';
import { cartCount, commerce, mergeCart } from './commerce.mjs';
import { sessions } from './sessions.mjs';
import { link, notice, page, panel, html } from './views.mjs';

export function makeApp(db, nextHandler = (_req, res) => res.sendStatus(404)) {
    const app = express();
    app.disable('x-powered-by');
    const proxyHops = Number(process.env.TRUST_PROXY || 0);
    if (Number.isInteger(proxyHops) && proxyHops > 0) app.set('trust proxy', proxyHops);
    app.use(helmet({ contentSecurityPolicy: false, strictTransportSecurity: process.env.NODE_ENV === 'production' }));

    const builtStylesheet = resolve('frontend/.next/express-assets/app.css');
    const manifest = JSON.parse(readFileSync(resolve('public/build/manifest.json'), 'utf8'));
    const localStylesheet = resolve('public/build', manifest['resources/css/app.css'].file);
    const assets = {
        'app.css': existsSync(builtStylesheet) ? builtStylesheet : localStylesheet,
        'storefront.css': resolve('resources/css/storefront.css'),
        'quotes.js': resolve('backend/quotes.js'),
        'checkout.js': resolve('backend/checkout.js'),
    };
    app.get('/express-assets/:asset', (req, res) => {
        if (!Object.hasOwn(assets, req.params.asset)) return res.sendStatus(404);
        res.sendFile(assets[req.params.asset], { dotfiles: 'allow' });
    });
    app.use('/images/equipment', express.static(resolve('public/images/equipment'), { index: false, dotfiles: 'deny' }));
    const uploads = resolve(process.env.PUBLIC_MEDIA_PATH || 'storage/app/public');
    app.use('/storage', (req, res, next) => {
        res.set('Content-Security-Policy', "default-src 'none'; sandbox");
        if (!/\.(jpe?g|png|gif|webp|avif|svg|pdf)$/i.test(req.path)) return res.sendStatus(404);
        next();
    }, express.static(uploads, { index: false, dotfiles: 'deny', redirect: false }));
    app.get('/robots.txt', (_req, res) => res.sendFile(resolve('public/robots.txt')));
    app.get('/favicon.ico', (_req, res) => res.sendFile(resolve('public/favicon.ico')));
    app.get('/up', async (_req, res) => {
        await db.raw('select 1');
        res.json({ status: 'ok' });
    });

    const readCatalog = catalogReader(db);
    app.get('/storefront-data/{*path}', async (req, res) => {
        const url = new URL(req.url.slice('/storefront-data'.length), 'http://medtech.local');
        const data = await readCatalog(url);
        return data === null ? res.sendStatus(404) : res.json(data);
    });

    const protectedPaths = [
        '/storefront-session', '/cart', '/checkout', '/orders', '/quotations', '/contact',
        '/login', '/logout', '/register', '/forgot-password', '/reset-password', '/verify-email', '/email',
        '/dashboard', '/portal', '/profile', '/password', '/admin',
    ];
    app.use(protectedPaths, (req, res, next) => {
        res.set('Cache-Control', 'private, no-store');
        next();
    }, express.urlencoded({ extended: false, limit: '64kb', parameterLimit: 300 }),
    express.json({ limit: '64kb' }), rateLimit({ limit: 180, windowMs: 60_000 }), sessions(db));
    const authLimit = rateLimit({ limit: 12, windowMs: 60_000 });
    const writeLimit = rateLimit({ limit: 30, windowMs: 60_000 });
    app.get('/storefront-session', async (req, res) => {
        const { user } = req;
        res.json({ token: req.session.data.csrf, cartCount: await cartCount(db, req),
            user: user ? { name: user.name, staff: !!user.is_staff } : null });
    });
    app.use(protectedPaths, async (req, res, next) => {
        if (req.method === 'GET' && req.accepts('html')) res.locals.cartCount = await cartCount(db, req);
        next();
    });
    accounts(db, app, authLimit, mergeCart);
    commerce(db, app, writeLimit);
    admin(db, app);
    app.use((req, res, next) => Promise.resolve(nextHandler(req, res)).catch(next));
    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        const duplicate = ['23505', 'ER_DUP_ENTRY', 'SQLITE_CONSTRAINT_UNIQUE'].includes(error.code);
        const status = duplicate ? 409 : error.status || 500;
        if (status >= 500) console.error('Request failed:', error.code || error.name);
        const message = duplicate ? 'A record already uses that value.'
            : status < 500 || error instanceof HttpError ? error.message : 'Something went wrong. Please try again.';
        if (req.get('accept')?.includes('application/json') || req.path.startsWith('/storefront-data')) {
            return res.status(status).set('Cache-Control', 'private, no-store').json({ message });
        }
        const cartRelated = /^\/(cart|checkout)(\/|$)/.test(req.path);
        page(req, res, status === 404 ? 'Page unavailable' : 'Unable to complete the request',
            panel(html`${notice(message)}${cartRelated ? link('/cart', 'Back to your cart') : link('/', 'Back to the shop')}`), status);
    });
    return app;
}
