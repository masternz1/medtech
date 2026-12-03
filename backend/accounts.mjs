import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { createSession, sessionCookie } from './sessions.mjs';
import { insert } from './database.mjs';
import { accountTabs, field, form, html, link, notice, page, panel, select, submit } from './views.mjs';
import { priceLabel } from './catalog.mjs';

export class HttpError extends Error {
    constructor(status, message) { super(message); this.status = status; }
}

export function input(body, name, { required = true, max = 255 } = {}) {
    const value = typeof body[name] === 'string' ? body[name].trim() : '';
    if ((required && !value) || value.length > max) throw new HttpError(422, `Enter a valid ${name.replaceAll('_', ' ')}.`);
    return value;
}

export function emailInput(body) {
    const email = input(body, 'email').toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(422, 'Enter a valid email address.');
    return email;
}

export function passwordInput(body, name = 'password', creating = false) {
    const password = body[name];
    if (typeof password !== 'string' || !password || Buffer.byteLength(password) > 72
        || (creating && password.length < 8)) throw new HttpError(422, 'Enter a valid password. New passwords require at least eight characters.');
    return password;
}

export function checkPassword(password, hash) {
    return bcrypt.compare(password, hash.replace(/^\$2y\$/, '$2b$'));
}

export function requireUser(req, res, next) {
    if (!req.user) return res.redirect(303, '/login');
    if (!req.user.email_verified_at) return res.redirect(303, '/verify-email');
    next();
}

const digest = (value) => createHash('sha256').update(value).digest('hex');
const userLookup = (db, email) => db('users').whereRaw('LOWER(email) = ?', [email]).whereNull('deleted_at');
const unknownUserHash = bcrypt.hashSync('unknown-account-placeholder', 12);
const mailConfigured = () => Boolean(process.env.SMTP_URL && process.env.MAIL_FROM && process.env.PUBLIC_ORIGIN);

async function mailToken(db, user, purpose) {
    if (!mailConfigured()) return false;
    const token = randomBytes(32).toString('hex');
    await db('express_account_tokens').insert({
        digest: digest(token), user_id: user.id, purpose, expires_at: Date.now() + 3600000,
    });
    const verify = purpose === 'verify';
    const path = verify ? `/verify-email/${token}` : `/reset-password/${token}`;
    await nodemailer.createTransport(process.env.SMTP_URL).sendMail({
        from: process.env.MAIL_FROM, to: user.email,
        subject: verify ? 'Verify your MedTech email address' : 'Reset your MedTech password',
        text: `Follow this link within one hour: ${new URL(path, process.env.PUBLIC_ORIGIN)}`,
    });
    return true;
}

async function consumeToken(db, token, purpose, apply) {
    if (!/^[a-f\d]{64}$/.test(token || '')) throw new HttpError(404, 'That link is invalid or expired.');
    return db.transaction(async (trx) => {
        const key = digest(token);
        const row = await trx('express_account_tokens').where({ digest: key, purpose }).where('expires_at', '>', Date.now()).first();
        if (!row || !(await trx('express_account_tokens').where({ digest: key }).delete())) {
            throw new HttpError(404, 'That link is invalid or expired.');
        }
        const user = await trx('users').where('id', row.user_id).whereNull('deleted_at').first();
        if (!user) throw new HttpError(404, 'That link is invalid or expired.');
        await apply(trx, user);
    });
}

export function accounts(db, app, authLimit, mergeCart) {
    const credentials = (editing = false) => html`
        ${field('email', 'Email', { type: 'email', autocomplete: 'email' })}
        ${field('password', 'Password', { type: 'password', autocomplete: editing ? 'new-password' : 'current-password' })}`;

    app.get('/login', (req, res) => page(req, res, 'Sign in', panel(html`
        ${form(req, '/login', html`${credentials()}${submit('Log in')}`)}
        <div class="mobile-stack">${link('/forgot-password', 'Forgot password?')}${link('/register', 'Create an account')}</div>`)));
    app.post('/login', authLimit, async (req, res) => {
        const email = emailInput(req.body);
        const supplied = passwordInput(req.body);
        const user = await userLookup(db, email).first();
        if (!await checkPassword(supplied, user?.password ?? unknownUserHash) || !user
            || (supplied === 'password' && (user.is_staff || user.email === 'customer@example.com'))) {
            throw new HttpError(401, 'The email or password is incorrect.');
        }
        const nextSession = await db.transaction(async (trx) => {
            const session = await createSession(trx, { ...req.session.data, userId: user.id });
            await mergeCart(trx, req.session.id, user.id);
            await trx('express_sessions').where({ id: req.session.id }).delete();
            return session;
        });
        sessionCookie(res, nextSession.id);
        res.redirect(303, user.email_verified_at ? '/dashboard' : '/verify-email');
    });

    app.get('/register', (req, res) => page(req, res, 'Create an account', panel(form(req, '/register', html`
        ${field('name', 'Full name')}${credentials(true)}${field('password_confirmation', 'Confirm password', { type: 'password' })}${submit('Register')}`))));
    app.post('/register', authLimit, async (req, res) => {
        const name = input(req.body, 'name');
        const email = emailInput(req.body);
        const password = passwordInput(req.body, 'password', true);
        if (password !== req.body.password_confirmation) throw new HttpError(422, 'The passwords must match.');
        if (await userLookup(db, email).first()) throw new HttpError(409, 'An account already uses this email address.');
        const local = process.env.NODE_ENV !== 'production';
        if (!local && !mailConfigured()) {
            throw new HttpError(503, 'Registration is temporarily unavailable.');
        }
        const now = new Date();
        const userId = await insert(db, 'users', { name, email, password: await bcrypt.hash(password, 12), created_at: now,
            updated_at: now, email_verified_at: local ? now : null });
        if (!local) await mailToken(db, { id: userId, email }, 'verify');
        const session = await db.transaction(async (trx) => {
            const next = await createSession(trx, { ...req.session.data, userId });
            await mergeCart(trx, req.session.id, userId);
            await trx('express_sessions').where({ id: req.session.id }).delete();
            return next;
        });
        sessionCookie(res, session.id);
        res.redirect(303, local ? '/dashboard' : '/verify-email');
    });

    app.post('/logout', async (req, res) => {
        await db('express_sessions').where({ id: req.session.id }).delete();
        sessionCookie(res, '', 0);
        res.redirect(303, '/');
    });
    function resetUnavailable(req, res) {
        return page(req, res, 'Reset your password', panel(html`
            ${notice('Password reset email is unavailable. Contact us for help with your account.')}${link('/contact', 'Contact us')}`), 503);
    }
    app.get('/forgot-password', (req, res) => mailConfigured() ? page(req, res, 'Reset your password', panel(form(req, '/forgot-password', html`
        ${field('email', 'Email', { type: 'email' })}${submit('Send reset link')}`))) : resetUnavailable(req, res));
    app.post('/forgot-password', authLimit, async (req, res) => {
        if (!mailConfigured()) return resetUnavailable(req, res);
        const user = await userLookup(db, emailInput(req.body)).first();
        if (user) await mailToken(db, user, 'reset');
        page(req, res, 'Reset your password', notice('If an account matches, a reset link will be sent.'));
    });
    app.get('/reset-password/:token', (req, res) => page(req, res, 'Choose a new password', panel(form(req,
        `/reset-password/${encodeURIComponent(req.params.token)}`, html`
          ${field('password', 'New password', { type: 'password' })}${field('password_confirmation', 'Confirm password', { type: 'password' })}
          ${submit('Update password')}`))));
    app.post('/reset-password/:token', authLimit, async (req, res) => {
        const password = passwordInput(req.body, 'password', true);
        if (password !== req.body.password_confirmation) throw new HttpError(422, 'The passwords must match.');
        const hash = await bcrypt.hash(password, 12);
        await consumeToken(db, req.params.token, 'reset', async (trx, user) => {
            await trx('users').where('id', user.id).update({ password: hash, updated_at: new Date() });
            await trx('express_sessions').where('user_id', user.id).delete();
            await trx('express_account_tokens').where({ user_id: user.id, purpose: 'reset' }).delete();
        });
        res.redirect(303, '/login');
    });
    app.get('/verify-email', (req, res) => {
        if (!req.user) return res.redirect(303, '/login');
        if (req.user.email_verified_at) return res.redirect(303, '/dashboard');
        page(req, res, 'Verify your email address', panel(html`<p>Use the link sent to ${req.user.email}.</p>
            ${form(req, '/email/verification-notification', submit('Resend link'))}`));
    });
    app.post('/email/verification-notification', authLimit, async (req, res) => {
        if (!req.user) return res.redirect(303, '/login');
        if (!req.user.email_verified_at && !await mailToken(db, req.user, 'verify')) throw new HttpError(503, 'Email delivery is unavailable.');
        res.redirect(303, '/verify-email');
    });
    app.get('/verify-email/:token', authLimit, async (req, res) => {
        await consumeToken(db, req.params.token, 'verify', (trx, user) => trx('users').where('id', user.id).update({ email_verified_at: new Date() }));
        res.redirect(303, '/dashboard');
    });
    app.get('/verify-email/:id/:legacyHash', (_req, res) => res.redirect(303, '/verify-email'));

    app.get('/dashboard', requireUser, async (req, res) => {
        const [orders, quotes] = await Promise.all([
            db('orders').where('user_id', req.user.id).whereNull('deleted_at').orderBy('id', 'desc').limit(5),
            db('quotations').where('user_id', req.user.id).whereNull('deleted_at').orderBy('id', 'desc').limit(5),
        ]);
        page(req, res, 'Your account', html`${accountTabs()}<p class="mb-4">Hello, ${req.user.name}.</p>
            <div class="content-cards"><section class="panel content-card"><h2 class="font-bold">Recent orders</h2>${records(orders, 'orders')}</section>
            <section class="panel content-card"><h2 class="font-bold">Recent quotations</h2>${records(quotes, 'quotations')}</section></div>`);
    });
    for (const [kind, title] of [['orders', 'My orders'], ['quotations', 'My quotations']]) {
        app.get(`/portal/${kind}`, requireUser, async (req, res) => {
            const current = /^\d{1,5}$/.test(req.query.page || '') ? Math.max(1, Number(req.query.page)) : 1;
            const rows = await db(kind).where('user_id', req.user.id).whereNull('deleted_at')
                .orderBy('id', 'desc').limit(21).offset((current - 1) * 20);
            page(req, res, title, html`${accountTabs()}${records(rows.slice(0, 20), kind)}
                <div class="mobile-stack mt-4">
                  ${current > 1 ? link(`/portal/${kind}?page=${current - 1}`, 'Previous') : ''}
                  ${rows.length > 20 ? link(`/portal/${kind}?page=${current + 1}`, 'Next') : ''}
                </div>`);
        });
    }

    app.get('/portal/addresses', requireUser, async (req, res) => {
        const rows = await db('addresses').where('user_id', req.user.id).orderBy('id');
        page(req, res, 'Delivery addresses', html`${accountTabs()}<div class="content-cards mb-7">
          ${rows.map((a) => html`<article class="panel content-card"><h2 class="font-bold">${a.first_name} ${a.last_name}</h2>
            <p>${a.address_line_1}, ${a.city}, ${a.state}, ${a.country}</p>${form(req, `/portal/addresses/${a.id}/remove`, submit('Remove address'), 'mt-3')}</article>`)}
          </div>${panel(html`<h2 class="font-bold">Add an address</h2>${form(req, '/portal/addresses', html`
          ${field('first_name', 'First name')}${field('last_name', 'Last name')}${field('address_line_1', 'Street address')}
          ${field('city', 'City')}${field('state', 'State')}${field('country', 'Country', { value: 'Nigeria' })}
          ${field('phone', 'Phone', { type: 'tel', max: 30, required: false })}${select('type', 'Type', [['shipping','Delivery'], ['billing','Billing']])}
          <label><input name="is_default" value="1" type="checkbox"> Use as the default address</label>${submit('Save address')}`)}`)}`);
    });
    app.post('/portal/addresses', requireUser, async (req, res) => {
        const address = Object.fromEntries(['first_name', 'last_name', 'address_line_1', 'city', 'state', 'country'].map((key) => [key, input(req.body, key)]));
        const type = req.body.type === 'billing' ? 'billing' : 'shipping';
        const isDefault = req.body.is_default === '1';
        await db.transaction(async (trx) => {
            await trx('users').where('id', req.user.id).forUpdate().first();
            if (isDefault) await trx('addresses').where({ user_id: req.user.id, type }).update({ is_default: false });
            await trx('addresses').insert({ ...address, type, is_default: isDefault, phone: input(req.body, 'phone', { max: 30, required: false }),
                user_id: req.user.id, created_at: new Date(), updated_at: new Date() });
        });
        res.redirect(303, '/portal/addresses');
    });
    async function removeAddress(req, res) {
        await db('addresses').where({ user_id: req.user.id, id: req.params.id }).delete();
        res.redirect(303, '/portal/addresses');
    }
    app.post('/portal/addresses/:id/remove', requireUser, removeAddress);
    app.delete('/portal/addresses/:id', requireUser, removeAddress);

    app.get('/profile', requireUser, (req, res) => page(req, res, 'Profile settings', html`${accountTabs()}
        ${panel(form(req, '/profile', html`${field('name', 'Full name', { value: req.user.name })}${field('email', 'Email', { type: 'email', value: req.user.email })}
        ${submit('Save profile')}`))}
        <div class="mt-5">${panel(form(req, '/password', html`<h2 class="font-bold">Change password</h2>
            ${field('current_password', 'Current password', { type: 'password' })}${field('password', 'New password', { type: 'password' })}
            ${field('password_confirmation', 'Confirm password', { type: 'password' })}${submit('Change password')}`))}</div>
        <div class="mt-5">${panel(form(req, '/profile/delete', html`<h2 class="font-bold">Delete account</h2>
          ${field('password', 'Confirm your password', { type: 'password' })}<label><input name="confirm" type="checkbox" value="yes" required> Delete my account</label>${submit('Delete account')}`))}</div>`));
    async function updateProfile(req, res) {
        const name = input(req.body, 'name');
        const email = emailInput(req.body);
        const changed = email !== req.user.email.toLowerCase();
        if (changed && await userLookup(db, email).first()) throw new HttpError(409, 'That email address is already registered.');
        if (changed && process.env.NODE_ENV === 'production' && (!process.env.SMTP_URL || !process.env.MAIL_FROM || !process.env.PUBLIC_ORIGIN)) {
            throw new HttpError(503, 'Email changes are temporarily unavailable.');
        }
        const mustVerify = changed && process.env.NODE_ENV === 'production';
        await db('users').where('id', req.user.id).update({ name, email, ...(mustVerify ? { email_verified_at: null } : {}), updated_at: new Date() });
        if (mustVerify) await mailToken(db, { id: req.user.id, email }, 'verify');
        res.redirect(303, mustVerify ? '/verify-email' : '/profile');
    }
    app.post('/profile', requireUser, updateProfile);
    app.patch('/profile', requireUser, updateProfile);
    async function updatePassword(req, res) {
        const current = passwordInput(req.body, 'current_password');
        const password = passwordInput(req.body, 'password', true);
        if (!await checkPassword(current, req.user.password) || password !== req.body.password_confirmation) {
            throw new HttpError(422, 'Check your current password and password confirmation.');
        }
        const hash = await bcrypt.hash(password, 12);
        await db.transaction(async (trx) => {
            await trx('users').where('id', req.user.id).update({ password: hash, updated_at: new Date() });
            await trx('express_sessions').where('user_id', req.user.id).whereNot('id', req.session.id).delete();
        });
        res.redirect(303, '/profile');
    }
    app.post('/password', requireUser, updatePassword);
    app.put('/password', requireUser, updatePassword);
    async function deleteProfile(req, res) {
        if (req.body.confirm !== 'yes' || !await checkPassword(passwordInput(req.body), req.user.password)) throw new HttpError(422, 'Confirm your password and account removal.');
        await db.transaction(async (trx) => {
            await trx('users').where('id', req.user.id).update({ deleted_at: new Date() });
            await trx('express_sessions').where({ id: req.session.id }).delete();
        });
        sessionCookie(res, '', 0);
        res.redirect(303, '/');
    }
    app.post('/profile/delete', requireUser, deleteProfile);
    app.delete('/profile', requireUser, deleteProfile);
}

function records(rows, kind) {
    return rows.length ? html`<div class="content-cards mt-4">${rows.map((row) => {
        const number = row.order_number || row.quotation_number;
        return html`<article class="panel content-card"><h2 class="font-bold">${number}</h2><p>${row.status.replaceAll('_', ' ')}</p>
          ${row.total != null ? html`<p>${priceLabel(row.total, row.currency)}</p>` : ''}
          <a class="content-card-action" href="/portal/${kind}/${encodeURIComponent(number)}">View details</a></article>`;
    })}</div>` : notice('No records yet.');
}
