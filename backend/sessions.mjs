import { randomBytes, timingSafeEqual } from 'node:crypto';
import { jsonValue } from './database.mjs';
import { html, link, notice, page, panel } from './views.mjs';

const ttl = 120 * 60 * 1000;
const cookieName = 'medtech_session';
const token = () => randomBytes(32).toString('hex');

export function sessionCookie(res, id, maxAge = ttl) {
    const secure = process.env.PUBLIC_ORIGIN ? new URL(process.env.PUBLIC_ORIGIN).protocol === 'https:' : process.env.NODE_ENV === 'production';
    res.cookie(cookieName, id, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge });
}

export async function createSession(db, data = {}) {
    const session = { id: token(), data: { ...data, csrf: token() }, expires_at: Date.now() + ttl };
    await db('express_sessions').insert({ ...session, user_id: data.userId ?? null, data: JSON.stringify(session.data) });
    return session;
}

function expired(req, res) {
    const message = 'Reload the page and try again.';
    if (req.get('accept')?.includes('application/json')) return res.status(419).json({ message });
    return page(req, res, 'Session expired', panel(html`${notice(message)}${link('/cart', 'Open your cart')}${link('/login', 'Sign in')}`), 419);
}

export function sessions(db) {
    return async (req, res, next) => {
        const id = req.headers.cookie?.split(';').map((part) => part.trim())
            .find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
        const row = /^[a-f\d]{64}$/.test(id || '') && await db('express_sessions').where({ id }).where('expires_at', '>', Date.now()).first();
        if (row) req.session = { ...row, data: jsonValue(row.data) };
        else {
            if (!['GET', 'HEAD'].includes(req.method)) return expired(req, res);
            req.session = await createSession(db);
            sessionCookie(res, req.session.id);
        }
        req.user = req.session.data.userId
            ? await db('users').where({ id: req.session.data.userId }).whereNull('deleted_at').first()
            : null;
        if (!['GET', 'HEAD'].includes(req.method)) {
            const supplied = req.get('x-csrf-token') || req.body?._token;
            if (typeof supplied !== 'string' || !/^[a-f\d]{64}$/.test(supplied)
                || !timingSafeEqual(Buffer.from(supplied), Buffer.from(req.session.data.csrf))) {
                return expired(req, res);
            }
        }
        next();
    };
}

export function canView(req, record, kind) {
    return record.user_id != null
        ? req.user != null && String(req.user.id) === String(record.user_id)
        : (req.session.data[kind] ?? []).includes(String(record.id));
}

export async function remember(db, req, record, kind) {
    if (record.user_id != null) return;
    await db.transaction(async (trx) => {
        const session = await trx('express_sessions').where({ id: req.session.id }).forUpdate().first();
        if (!session) return;
        const data = jsonValue(session.data);
        const ids = new Set(data[kind] || []);
        ids.add(String(record.id));
        data[kind] = [...ids].slice(-30);
        await trx('express_sessions').where({ id: session.id }).update({ data: JSON.stringify(data) });
        req.session.data = data;
    });
}
