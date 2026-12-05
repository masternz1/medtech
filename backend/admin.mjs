import bcrypt from 'bcryptjs';
import { HttpError, emailInput, input, passwordInput, requireUser } from './accounts.mjs';
import { insert } from './database.mjs';
import { field, form, html, link, notice, page, panel, select, submit } from './views.mjs';

const text = (name, label, options = {}) => ({ name, label, ...options });
const number = (name, label, max = 9999999999) => text(name, label, { type: 'number', max, min: 0 });
const choice = (name, label, options) => text(name, label, { options: options.map((value) => [value, value.replaceAll('_', ' ')]) });
const flag = (name, label) => text(name, label, { flag: true, options: [['1', 'Yes'], ['0', 'No']] });
const optional = { required: false };
const createAndEdit = (name) => ({ read: `view_${name}`, create: `create_${name}`, edit: `edit_${name}`, remove: `delete_${name}` });
const resources = {
    products: { title: 'Products', table: 'products', soft: true, titleField: 'name', ...createAndEdit('products'), fields: [
        text('name', 'Name'), text('slug', 'URL slug'), text('sku', 'SKU'), text('model_number', 'Model', optional),
        text('category_id', 'Category', { relation: 'categories' }), text('brand_id', 'Brand', { relation: 'brands', ...optional }),
        text('short_description', 'Short description', optional), text('description', 'Description', { type: 'textarea', max: 10000 }),
        text('features', 'Features', { type: 'textarea', max: 4000, ...optional }),
        { ...number('price', 'Price'), ...optional }, { ...number('compare_price', 'Compare price'), ...optional },
        choice('pricing_type', 'Pricing type', ['fixed', 'quote_only', 'quote_preferred']),
        choice('status', 'Status', ['draft', 'active', 'archived']),
        flag('is_featured', 'Featured'), flag('is_new', 'New product'),
        text('warranty_info', 'Warranty', { type: 'textarea', max: 2000, ...optional }),
        { ...number('minimum_order_quantity', 'Minimum order quantity', 500), min: 1 },
    ] },
    categories: { title: 'Categories', table: 'categories', titleField: 'name', ...createAndEdit('categories'), fields: [
        text('name', 'Name'), text('slug', 'URL slug'), text('parent_id', 'Parent category', { relation: 'categories', ...optional }),
        text('description', 'Description', { type: 'textarea', max: 2000, ...optional }),
        text('image', 'Image path or URL', optional), number('sort_order', 'Display order', 9999), flag('is_active', 'Active'),
    ] },
    brands: { title: 'Brands', table: 'brands', titleField: 'name', ...createAndEdit('brands'), fields: [
        text('name', 'Name'), text('slug', 'URL slug'), text('logo', 'Logo path or URL', optional), text('website', 'Website', optional),
        text('description', 'Description', { type: 'textarea', max: 2000, ...optional }),
        number('sort_order', 'Display order', 9999), flag('is_active', 'Active'), flag('is_featured', 'Featured'),
    ] },
    orders: { title: 'Orders', table: 'orders', soft: true, titleField: 'order_number', read: 'view_orders', edit: 'manage_orders', fields: [
        choice('status', 'Order status', ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']),
        { ...choice('payment_status', 'Payment status', ['pending', 'failed', 'paid', 'refunded']), permission: 'manage_payments' },
        text('admin_note', 'Internal notes', { type: 'textarea', max: 4000, ...optional }),
    ] },
    quotations: { title: 'Quotations', table: 'quotations', soft: true, titleField: 'quotation_number',
        read: 'view_quotations', edit: 'manage_quotations', fields: [
            choice('status', 'Status', ['submitted', 'under_review', 'quoted', 'accepted', 'declined', 'expired', 'converted']),
            { ...number('subtotal', 'Quoted subtotal'), ...optional },
            text('terms', 'Terms', { type: 'textarea', max: 4000, ...optional }),
            text('admin_notes', 'Internal notes', { type: 'textarea', max: 4000, ...optional }),
        ] },
    enquiries: { title: 'Enquiries', table: 'enquiries', titleField: 'subject', read: 'view_enquiries', edit: 'manage_enquiries',
        remove: 'manage_enquiries', fields: [choice('status', 'Status', ['new', 'in_progress', 'replied', 'resolved', 'closed'])] },
    users: { title: 'Users and staff', table: 'users', soft: true, titleField: 'email',
        read: 'manage_roles', create: 'manage_roles', edit: 'manage_roles', remove: 'manage_roles', fields: [
            text('name', 'Name'), text('email', 'Email', { type: 'email' }), flag('is_staff', 'Staff account'),
            text('password', 'New password', { type: 'password', ...optional }),
        ] },
    'shipping-methods': { title: 'Delivery methods', table: 'shipping_methods', titleField: 'name',
        read: 'view_settings', create: 'manage_settings', edit: 'manage_settings', remove: 'manage_settings', fields: [
            text('name', 'Delivery method'), text('description', 'Description', optional), number('base_cost', 'Base price'),
            { ...number('free_shipping_threshold', 'Free delivery above'), ...optional },
            number('sort_order', 'Display order', 9999), flag('is_active', 'Active'),
        ] },
    settings: { title: 'Store settings', table: 'settings', titleField: 'key', read: 'view_settings', create: 'manage_settings',
        edit: 'manage_settings', fields: [text('key', 'Setting key'), text('value', 'Value', { type: 'textarea', max: 4000, ...optional })] },
    services: { title: 'Services', table: 'services', titleField: 'title', read: 'view_content', create: 'manage_content', edit: 'manage_content',
        remove: 'manage_content', fields: [text('title', 'Title'), text('slug', 'URL slug'), text('description', 'Description', { type: 'textarea', max: 5000 }),
            number('sort_order', 'Display order', 9999), flag('is_active', 'Active')] },
    faqs: { title: 'FAQs', table: 'faqs', titleField: 'question', read: 'view_content', create: 'manage_content', edit: 'manage_content',
        remove: 'manage_content', fields: [text('question', 'Question'), text('answer', 'Answer', { type: 'textarea', max: 4000 }), text('category', 'Category', optional),
            number('sort_order', 'Display order', 9999), flag('is_active', 'Active')] },
};

const guard = 'App\\Models\\User';

async function roleNames(db, userId) {
    return db('roles as r').join('model_has_roles as m', 'm.role_id', 'r.id')
        .where({ 'm.model_id': userId, 'm.model_type': guard }).pluck('r.name');
}

async function adminPermissions(db, user) {
    const roles = await roleNames(db, user.id);
    if (roles.includes('super_admin')) return () => true;
    const permissions = await db('permissions as p').join('role_has_permissions as rp', 'rp.permission_id', 'p.id')
        .join('model_has_roles as mr', 'mr.role_id', 'rp.role_id')
        .where({ 'mr.model_id': user.id, 'mr.model_type': guard }).pluck('p.name');
    const direct = await db('permissions as p').join('model_has_permissions as m', 'm.permission_id', 'p.id')
        .where({ 'm.model_id': user.id, 'm.model_type': guard }).pluck('p.name');
    const allowed = new Set([...permissions, ...direct]);
    return (permission) => allowed.has(permission);
}

function requirePermission(req, permission) {
    if (!permission || !req.can(permission)) throw new HttpError(403, 'You do not have permission to do that.');
}

function query(db, resource) {
    const result = db(resource.table);
    return resource.soft ? result.whereNull('deleted_at') : result;
}

function configFor(name) {
    const resource = Object.hasOwn(resources, name) && resources[name];
    if (!resource) throw new HttpError(404, 'That admin section does not exist.');
    return resource;
}

function recordId(id) {
    if (!/^\d{1,18}$/.test(id)) throw new HttpError(404, 'That record does not exist.');
    return id;
}

function adminTabs(req) {
    return html`<nav class="account-tabs mb-6" aria-label="Administration"><a href="/admin">Overview</a>${Object.entries(resources)
        .filter(([, config]) => req.can(config.read)).map(([path, config]) => html`<a href="/admin/${path}">${config.title}</a>`)}</nav>`;
}

async function readForm(db, req, resource, row) {
    const values = {};
    for (const option of resource.fields) {
        const { name, permission, type, max, required, relation, min = 0, flag: boolean } = option;
        if (permission && !req.can(permission)) continue;
        if (type === 'password') {
            if (req.body[name] || !row) values[name] = await bcrypt.hash(passwordInput(req.body, name, true), 12);
        } else if (boolean) values[name] = req.body[name] === '1';
        else if (relation) {
            const id = req.body[name];
            if (required === false && !id) values[name] = null;
            else if (typeof id === 'string' && /^\d{1,18}$/.test(id) && await db(relation).where('id', id).first()) {
                if (name === 'parent_id' && String(row?.id) === id) throw new HttpError(422, 'A category cannot be its own parent.');
                values[name] = id;
            } else throw new HttpError(422, `Choose a valid ${option.label}.`);
        } else if (type === 'number') {
            if (required === false && !req.body[name]) values[name] = null;
            else {
                const numberValue = Number(req.body[name]);
                if (req.body[name] === '' || !Number.isFinite(numberValue) || numberValue < min || numberValue > max
                    || (['minimum_order_quantity', 'sort_order'].includes(name) && !Number.isInteger(numberValue))) throw new HttpError(422, `Enter a valid ${option.label}.`);
                values[name] = numberValue;
            }
        } else if (option.options) {
            const value = req.body[name];
            if (!option.options.some(([allowed]) => allowed === value)) throw new HttpError(422, `Choose a valid ${option.label}.`);
            values[name] = value;
        } else values[name] = type === 'email' ? emailInput(req.body) : input(req.body, name, { required, max });
        if (name === 'slug' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values[name])) throw new HttpError(422, 'Use lowercase letters, numbers and hyphens for the URL slug.');
    }
    return values;
}

async function editForm(db, req, resource, row, path) {
    const enabled = row ? resource.edit && req.can(resource.edit) : resource.create && req.can(resource.create);
    if (!enabled) return notice('You have read-only access to this record.');
    const controls = await Promise.all(resource.fields.filter((item) => !item.permission || req.can(item.permission)).map(async (option) => {
        const { name, label, relation, options, ...rules } = option;
        if (relation) {
            const rows = await db(relation).select('id', 'name').orderBy('name');
            return select(name, label, [[ '', 'Choose one' ], ...rows.map(({ id, name }) => [id, name])], row?.[name] ?? '');
        }
        if (options) return select(name, label, options, option.flag ? (row ? (row[name] ? '1' : '0') : (name === 'is_active' ? '1' : '0')) : row?.[name]);
        return field(name, label, { ...rules, value: row?.[name] ?? (rules.type === 'number' && rules.required !== false ? (rules.min ?? 0) : '') });
    }));
    let roleField = '';
    if (resource.table === 'users' && req.can('manage_roles')) {
        const roles = await db('roles').where('guard_name', 'web').pluck('name');
        if (row) {
            const existing = await roleNames(db, row.id);
            roleField = html`<p>Assigned roles: ${existing.join(', ') || 'none'}</p>
              ${select('role', 'Staff role', [['', 'Keep current roles'], ['none', 'Remove staff roles'], ...roles.map((name) => [name, name])])}`;
        } else roleField = select('role', 'Staff role', [['', 'No role'], ...roles.map((name) => [name, name])]);
    }
    return panel(form(req, path, html`${controls}${roleField}${submit('Save')}`));
}

function recordEvidence(resource, row) {
    if (resource.table === 'orders') return panel(html`<p>${row.guest_name} · ${row.guest_email}</p><p>Total ${row.total} ${row.currency}</p>`);
    if (resource.table === 'enquiries') return panel(html`<p>${row.name} · ${row.email}</p><p class="whitespace-pre-line">${row.message}</p>`);
    if (resource.table === 'quotations') return panel(html`<p>${row.organization_name} · ${row.contact_email}</p><p>${row.requirements}</p>`);
    return '';
}

export function admin(db, app) {
    app.use('/admin', requireUser, async (req, _res, next) => {
        if (!req.user.is_staff) throw new HttpError(403, 'Staff access is required.');
        req.can = await adminPermissions(db, req.user);
        next();
    });

    app.get('/admin', (req, res) => page(req, res, 'Store administration', adminTabs(req)));
    app.get('/admin/:section', async (req, res) => {
        const resource = configFor(req.params.section);
        requirePermission(req, resource.read);
        const pageNumber = /^\d{1,5}$/.test(req.query.page || '') ? Math.max(1, Number(req.query.page)) : 1;
        const rows = await query(db, resource).select('id', resource.titleField).orderBy('id', 'desc').limit(31).offset((pageNumber - 1) * 30);
        const path = `/admin/${req.params.section}`;
        page(req, res, resource.title, html`${adminTabs(req)}
            ${resource.create && req.can(resource.create) ? link(`${path}/new`, 'Add record') : ''}
            <ul class="my-4 divide-y divide-slate-200 border-y border-slate-200">
              ${rows.slice(0, 30).map((row) => html`<li><a class="touch-action py-2 font-semibold text-brand-700" href="${path}/${row.id}">${row[resource.titleField]}</a></li>`)}
            </ul><div class="mobile-stack">${pageNumber > 1 ? link(`${path}?page=${pageNumber - 1}`, 'Previous') : ''}
                ${rows.length > 30 ? link(`${path}?page=${pageNumber + 1}`, 'Next') : ''}</div>`);
    });
    app.get('/admin/:section/new', async (req, res) => {
        const resource = configFor(req.params.section);
        requirePermission(req, resource.create);
        page(req, res, `Add record · ${resource.title}`, html`${adminTabs(req)}${await editForm(db, req, resource, null, `/admin/${req.params.section}`)}`);
    });
    app.get('/admin/:section/:id', async (req, res) => {
        const resource = configFor(req.params.section);
        requirePermission(req, resource.read);
        const id = recordId(req.params.id);
        const row = await query(db, resource).where('id', id).first();
        if (!row) throw new HttpError(404, 'That record does not exist.');
        const path = `/admin/${req.params.section}/${id}`;
        let items = '';
        if (resource.table === 'orders' || resource.table === 'quotations') {
            const itemRows = await db(resource.table === 'orders' ? 'order_items' : 'quotation_items')
                .where(resource.table === 'orders' ? 'order_id' : 'quotation_id', id);
            items = html`<ul>${itemRows.map((item) => html`<li>${item.product_name} × ${item.quantity}</li>`)}</ul>`;
        }
        let inventory = '';
        if (resource.table === 'products' && req.can('manage_inventory')) {
            const stock = await db('inventory').where('product_id', id).first();
            inventory = panel(form(req, `${path}/inventory`, html`<h2 class="font-bold">Inventory</h2>
              ${field('quantity', 'Quantity on hand', { type: 'number', value: stock?.quantity || 0, min: 0, max: 1000000 })}
              ${field('low_stock_threshold', 'Low stock threshold', { type: 'number', value: stock?.low_stock_threshold ?? 5, min: 0, max: 1000000 })}
              ${select('allow_backorder', 'Allow backorders', [['0', 'No'], ['1', 'Yes']], stock?.allow_backorder ? '1' : '0')}${submit('Update inventory')}`));
        }
        let images = '';
        let specifications = '';
        if (resource.table === 'products' && req.can('edit_products')) {
            const photos = await db('product_images').where('product_id', id).orderBy('sort_order');
            images = panel(html`<h2 class="font-bold">Product images</h2><ul>${photos.map((photo) => html`<li class="mobile-stack">
                <span>${photo.alt_text || photo.path}</span>${form(req, `${path}/images/${photo.id}/remove`, submit('Remove image'))}</li>`)}</ul>
                ${form(req, `${path}/images`, html`${field('path', 'Image URL or storage path')}${field('alt_text', 'Image description', optional)}
                  ${select('is_primary', 'Main image', [['0', 'No'], ['1', 'Yes']])}${submit('Add image')}`)}`);
            const specs = await db('product_specifications').where('product_id', id).orderBy(['sort_order', 'id']);
            specifications = panel(html`<h2 class="font-bold">Specifications</h2><ul>${specs.map((spec) => html`<li class="mobile-stack">
                <span>${spec.group_name ? `${spec.group_name} · ` : ''}${spec.label}: ${spec.value}</span>
                ${form(req, `${path}/specifications/${spec.id}/remove`, submit('Remove specification'))}</li>`)}</ul>
                ${form(req, `${path}/specifications`, html`${field('group_name', 'Group', optional)}${field('label', 'Label')}${field('value', 'Value')}
                ${submit('Add specification')}`)}`);
        }
        page(req, res, String(row[resource.titleField]), html`${adminTabs(req)}<div class="space-y-5">${recordEvidence(resource, row)}
            ${items}${await editForm(db, req, resource, row, path)}${inventory}${images}${specifications}
            ${resource.remove && req.can(resource.remove) && String(req.user.id) !== (resource.table === 'users' ? id : '') ?
              form(req, `${path}/remove`, html`<label><input type="checkbox" name="confirm" value="yes" required> Confirm removal</label>${submit('Remove record')}`) : ''}</div>`);
    });

    async function save(req, res, id = null) {
        const resource = configFor(req.params.section);
        requirePermission(req, id ? resource.edit : resource.create);
        const row = id ? await query(db, resource).where('id', id).first() : null;
        if (id && !row) throw new HttpError(404, 'That record does not exist.');
        const data = await readForm(db, req, resource, row);
        if (resource.table === 'orders' && data.status !== row.status && ['cancelled', 'refunded'].includes(data.status)) requirePermission(req, 'cancel_orders');
        if (resource.table === 'users' && row && String(row.id) === String(req.user.id)
            && (!data.is_staff || req.body.role)) throw new HttpError(422, 'Use another administrator to change your own staff access.');
        if (resource.table === 'users' && !row) data.email_verified_at = new Date();
        if (!row && resource.table !== 'settings') data.created_at = new Date();
        data.updated_at = new Date();

        const result = await db.transaction(async (trx) => {
            const savedId = id ?? await insert(trx, resource.table, data);
            if (id) await trx(resource.table).where('id', id).update(data);
            if (resource.table === 'users' && (req.body.role || !data.is_staff)) {
                const role = req.body.role && req.body.role !== 'none' && data.is_staff
                    ? await trx('roles').where({ name: req.body.role, guard_name: 'web' }).first() : null;
                if (!role && req.body.role && req.body.role !== 'none' && data.is_staff) throw new HttpError(422, 'Choose a valid staff role.');
                await trx('model_has_roles').where({ model_id: savedId, model_type: guard }).delete();
                if (role) await trx('model_has_roles').insert({ role_id: role.id, model_id: savedId, model_type: guard });
            }
            return savedId;
        });
        res.redirect(303, `/admin/${req.params.section}/${result}`);
    }
    app.post('/admin/:section', (req, res) => save(req, res));
    app.post('/admin/:section/:id', (req, res) => save(req, res, recordId(req.params.id)));
    app.post('/admin/:section/:id/remove', async (req, res) => {
        const resource = configFor(req.params.section);
        requirePermission(req, resource.remove);
        const id = recordId(req.params.id);
        if (req.body.confirm !== 'yes' || (resource.table === 'users' && String(req.user.id) === id)) throw new HttpError(422, 'Confirm the record can be removed.');
        if (resource.soft) await query(db, resource).where('id', id).update({ deleted_at: new Date() });
        else {
            try { await db(resource.table).where('id', id).delete(); }
            catch (error) {
                if (['23503', 'ER_ROW_IS_REFERENCED_2', 'SQLITE_CONSTRAINT_FOREIGNKEY'].includes(error.code)) {
                    throw new HttpError(409, 'This record is still in use. Reassign its dependent records before removing it.');
                }
                throw error;
            }
        }
        res.redirect(303, `/admin/${req.params.section}`);
    });

    app.post('/admin/products/:id/inventory', async (req, res) => {
        requirePermission(req, 'manage_inventory');
        const id = recordId(req.params.id);
        const { quantity, low_stock_threshold: threshold } = req.body;
        if (![quantity, threshold].every((value) => /^\d{1,7}$/.test(value) && Number(value) <= 1000000)) throw new HttpError(422, 'Enter valid inventory quantities.');
        const values = { product_id: id, quantity: Number(quantity), low_stock_threshold: Number(threshold),
            allow_backorder: req.body.allow_backorder === '1', updated_at: new Date() };
        await db.transaction(async (trx) => {
            const product = await trx('products').where('id', id).whereNull('deleted_at').forUpdate().first();
            if (!product) throw new HttpError(404, 'That product does not exist.');
            const stock = await trx('inventory').where('product_id', id).forUpdate().first();
            if (stock && stock.reserved_quantity > values.quantity) throw new HttpError(422, 'The stock total cannot be less than the reserved quantity.');
            if (stock) await trx('inventory').where('id', stock.id).update(values);
            else await trx('inventory').insert(values);
            const before = stock?.quantity || 0;
            if (before !== values.quantity) await trx('stock_movements').insert({ product_id: id, type: 'adjustment',
                quantity: values.quantity - before, quantity_before: before, quantity_after: values.quantity,
                performed_by: req.user.id, created_at: new Date() });
        });
        res.redirect(303, `/admin/products/${id}`);
    });
    app.post('/admin/products/:id/images', async (req, res) => {
        requirePermission(req, 'edit_products');
        const id = recordId(req.params.id);
        const path = input(req.body, 'path');
        if (!/^https?:\/\//i.test(path) && !/^[\w-]+(?:\/[\w.-]+)+$/.test(path)) throw new HttpError(422, 'Enter an HTTPS URL or a storage path.');
        const primary = req.body.is_primary === '1';
        await db.transaction(async (trx) => {
            if (!await trx('products').where('id', id).whereNull('deleted_at').forUpdate().first()) throw new HttpError(404, 'That product does not exist.');
            if (primary) await trx('product_images').where('product_id', id).update({ is_primary: false });
            await trx('product_images').insert({ product_id: id, path, alt_text: input(req.body, 'alt_text', { required: false }),
                is_primary: primary, created_at: new Date(), updated_at: new Date() });
        });
        res.redirect(303, `/admin/products/${id}`);
    });
    app.post('/admin/products/:id/images/:image/remove', async (req, res) => {
        requirePermission(req, 'edit_products');
        const id = recordId(req.params.id);
        await db('product_images').where({ id: recordId(req.params.image), product_id: id }).delete();
        res.redirect(303, `/admin/products/${id}`);
    });
    app.post('/admin/products/:id/specifications', async (req, res) => {
        requirePermission(req, 'edit_products');
        const id = recordId(req.params.id);
        if (!await db('products').where('id', id).whereNull('deleted_at').first()) throw new HttpError(404, 'That product does not exist.');
        await db('product_specifications').insert({ product_id: id, group_name: input(req.body, 'group_name', optional),
            label: input(req.body, 'label'), value: input(req.body, 'value') });
        res.redirect(303, `/admin/products/${id}`);
    });
    app.post('/admin/products/:id/specifications/:spec/remove', async (req, res) => {
        requirePermission(req, 'edit_products');
        const id = recordId(req.params.id);
        await db('product_specifications').where({ id: recordId(req.params.spec), product_id: id }).delete();
        res.redirect(303, `/admin/products/${id}`);
    });
}
