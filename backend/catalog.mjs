import { parse as parseQuery } from 'node:querystring';

const productFields = [
    'p.*', 'c.name as category_name', 'c.slug as category_slug',
    'b.name as brand_name', 'b.slug as brand_slug',
    'i.quantity as stock_quantity', 'i.reserved_quantity', 'i.allow_backorder',
];

export const activeProducts = (db) => db('products').where({ status: 'active' }).whereNull('deleted_at');

export async function settings(db) {
    return Object.fromEntries((await db('settings').select('key', 'value')).map(({ key, value }) => [key, value]));
}

export function mediaUrl(value) {
    if (!value) return null;
    if (/^https?:\/\//i.test(value) || /^\/(?![\\/])/.test(value)) return value;
    const parts = value.split('/');
    if (parts.some((part) => !part || part === '..' || part === '.')) return null;
    const path = parts.map(encodeURIComponent).join('/');
    const base = process.env.PUBLIC_MEDIA_BASE_URL;
    return base ? new URL(path, `${base.replace(/\/+$/, '')}/`).href : `/storage/${path}`;
}

function products(db) {
    return db('products as p').where('p.status', 'active').whereNull('p.deleted_at')
        .leftJoin('categories as c', 'p.category_id', 'c.id')
        .leftJoin('brands as b', 'p.brand_id', 'b.id')
        .leftJoin('inventory as i', 'p.id', 'i.product_id');
}

export function priceLabel(amount, currency) {
    return `${Number(amount).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

export function quoteOnly(product) {
    return product.pricing_type === 'quote_only' || product.price == null;
}

export const cartQuantityLimit = 500;

export function purchaseLimits(product, inventory) {
    const minimum = Math.max(1, Number(product.minimum_order_quantity) || 1);
    const maximum = inventory && !inventory.allow_backorder
        ? Math.min(cartQuantityLimit, Math.max(0, Number(inventory.quantity) - Number(inventory.reserved_quantity)))
        : cartQuantityLimit;
    return { minimum, maximum };
}

export async function productImages(db, ids) {
    const imageRows = ids.length ? await db('product_images').whereIn('product_id', ids)
        .orderBy([{ column: 'is_primary', order: 'desc' }, 'sort_order', 'id']) : [];
    const pictures = new Map();
    for (const picture of imageRows) {
        if (!pictures.has(picture.product_id)) pictures.set(picture.product_id, mediaUrl(picture.path));
    }
    return pictures;
}

async function cards(db, rows) {
    const currency = process.env.DEFAULT_CURRENCY || 'NGN';
    const pictures = await productImages(db, rows.map((row) => row.id));
    return rows.map((row) => ({
        id: row.id, name: row.name, slug: row.slug, is_new: !!row.is_new, price: row.price,
        compare_price: row.compare_price, quoteOnly: quoteOnly(row),
        ...purchaseLimits(row, row.stock_quantity == null ? null : {
            quantity: row.stock_quantity, reserved_quantity: row.reserved_quantity, allow_backorder: row.allow_backorder,
        }),
        category: row.category_name ? { name: row.category_name, slug: row.category_slug } : null,
        brand: row.brand_name ? { name: row.brand_name, slug: row.brand_slug } : null,
        image: pictures.get(row.id) || null,
        priceLabel: quoteOnly(row) ? 'Request Quote' : priceLabel(row.price, currency),
    }));
}

async function categories(db, { parentsOnly = false } = {}) {
    const lookup = db('categories as c').where('c.is_active', true);
    if (parentsOnly) lookup.whereNull('c.parent_id');
    return lookup.select('c.id', 'c.parent_id', 'c.name', 'c.slug', 'c.description', 'c.image')
        .select(activeProducts(db).whereColumn('products.category_id', 'c.id').count('*').as('products_count'))
        .orderBy(parentsOnly ? 'sort_order' : 'name');
}

function brands(db, order = 'sort_order') {
    return db('brands as b').where('b.is_active', true)
        .select('b.name', 'b.slug', 'b.description', 'b.logo')
        .select(activeProducts(db).whereColumn('products.brand_id', 'b.id').count('*').as('products_count'))
        .orderBy(order);
}

function catalogQueries(db) {
    async function layout() {
        const config = await settings(db);
        const pick = (key, fallback = null) => {
            const value = config[key]?.trim();
            return value && !['MedEquip Pro', 'Your Company Name', '+234 000 000 0000', 'info@medequippro.com', 'info@yourdomain.com', 'Victoria Island, Lagos, Nigeria'].includes(value)
                ? value : fallback;
        };
        return {
            company: {
                name: pick('company_name', 'MedTech Distributions Ltd'),
                tagline: pick('company_tagline', 'Dealers in all types of medical equipment'),
                phone: pick('company_phone'), email: pick('company_email'), hours: pick('business_hours'),
                address: pick('company_address', 'Bethel Ultra Modern Plaza, 117 Shasha Road, Akowonjo, Lagos'),
            },
            categories: (await categories(db, { parentsOnly: true })).slice(0, 10)
                .map(({ name, slug }) => ({ name, slug })),
        };
    }

    async function home() {
        const now = new Date();
        const banners = await db('banners').select('id', 'title', 'subtitle', 'image', 'link_url', 'link_text')
            .where({ is_active: true, position: 'hero' })
            .where((q) => q.whereNull('starts_at').orWhere('starts_at', '<=', now))
            .where((q) => q.whereNull('ends_at').orWhere('ends_at', '>=', now)).orderBy('sort_order');
        const rows = await products(db).where('p.is_featured', true).select(productFields).orderBy('p.id').limit(8);
        return {
            categories: (await categories(db, { parentsOnly: true })).slice(0, 9)
                .map(({ name, slug, image }) => ({ name, slug, image: mediaUrl(image) })),
            products: await cards(db, rows),
            banners: banners.map((banner) => ({ ...banner, image: mediaUrl(banner.image) })),
        };
    }

    async function listProducts(queryParameters) {
        const filters = Object.fromEntries(Object.entries(queryParameters).filter(([, value]) => typeof value === 'string'));
        const query = products(db);
        const listCategories = await categories(db);
        const listBrands = await brands(db, 'name');
        const currentCategory = listCategories.find((row) => row.slug === filters.category) ?? null;
        const currentBrand = listBrands.find((row) => row.slug === filters.brand) ?? null;
        if (currentCategory) query.where('c.slug', currentCategory.slug);
        if (currentBrand) query.where('b.slug', currentBrand.slug);
        if (filters.q) query.where((search) => {
            for (const field of ['name', 'sku', 'model_number', 'short_description']) {
                search.orWhereRaw('LOWER(??) LIKE ?', [`p.${field}`, `%${filters.q.slice(0, 150).toLowerCase()}%`]);
            }
        });
        if (filters.pricing_type) query.where('p.pricing_type', filters.pricing_type);
        if (['true', '1', 'on', 'yes'].includes(filters.in_stock)) {
            query.whereRaw('?? > ??', ['i.quantity', 'i.reserved_quantity']);
        }
        if (filters.min_price && Number.isFinite(Number(filters.min_price))) query.where('p.price', '>=', Number(filters.min_price));
        if (filters.max_price && Number.isFinite(Number(filters.max_price))) query.where('p.price', '<=', Number(filters.max_price));
        const ordering = { newest: ['p.created_at', 'desc'], price_asc: ['p.price', 'asc'], price_desc: ['p.price', 'desc'], name_asc: ['p.name', 'asc'], featured: ['p.is_featured', 'desc'] };
        const sort = Object.hasOwn(ordering, filters.sort) ? filters.sort : 'newest';
        const page = /^\d{1,6}$/.test(filters.page || '') ? Math.max(1, Number(filters.page)) : 1;
        const total = Number((await query.clone().count({ count: 'p.id' }).first()).count);
        const rows = await query.select(productFields).orderBy(...ordering[sort])
            .orderBy('p.id', 'desc').limit(12).offset((page - 1) * 12);
        return { products: await cards(db, rows), categories: listCategories, brands: listBrands, currentCategory, currentBrand, sort, total,
            page, lastPage: Math.max(1, Math.ceil(total / 12)), firstItem: rows.length ? (page - 1) * 12 + 1 : null,
            lastItem: rows.length ? (page - 1) * 12 + rows.length : null,
        };
    }

    async function productDetail(slug) {
        const item = await products(db).where('p.slug', slug).select(productFields).first();
        if (!item) return null;
        const [product] = await cards(db, [item]);
        const specRows = await db('product_specifications').where('product_id', item.id).orderBy(['sort_order', 'id']);
        const groups = new Map();
        for (const { id, group_name, label, value } of specRows) {
            const name = group_name || 'General Specifications';
            if (!groups.has(name)) groups.set(name, []);
            groups.get(name).push({ id, label, value });
        }
        const photoRows = await db('product_images').where('product_id', item.id).orderBy(['sort_order', 'id']);
        const related = await products(db).where('p.category_id', item.category_id).whereNot('p.id', item.id).select(productFields).limit(4);
        const availableStock = Math.max(0, Number(item.stock_quantity) - Number(item.reserved_quantity));
        const detail = Object.fromEntries(['sku', 'model_number', 'short_description', 'description', 'features', 'warranty_info', 'meta_title', 'meta_description'].map((key) => [key, item[key]]));
        return {
            product: { ...product, ...detail, availableStock, inStock: availableStock > 0 || !!item.allow_backorder,
                images: photoRows.map(({ id, path, alt_text }) => ({ id, url: mediaUrl(path), alt_text })) },
            specifications: Array.from(groups, ([name, items]) => ({ name, items })),
            related: await cards(db, related),
        };
    }

    async function listCategories() {
        const all = await categories(db);
        return (await categories(db, { parentsOnly: true })).map((row) => ({
            ...row, image: mediaUrl(row.image), children: all.filter((child) => child.parent_id === row.id),
        }));
    }
    const listBrands = async () => (await brands(db)).map((brand) => ({ ...brand, logo: mediaUrl(brand.logo) }));
    const services = () => db('services').where('is_active', true).select('title', 'slug', 'description').orderBy('sort_order');
    async function serviceDetail(slug) {
        const service = await services().where('slug', slug).first();
        if (!service) return null;
        return { service, otherServices: await services().whereNot('slug', service.slug).limit(4) };
    }
    async function faq() {
        const rows = await db('faqs').where('is_active', true).orderBy('sort_order');
        const groups = new Map();
        for (const { id, question, answer, category } of rows) {
            const name = category || 'General';
            if (!groups.has(name)) groups.set(name, []);
            groups.get(name).push({ id, question, answer });
        }
        return Array.from(groups, ([name, items]) => ({ name, items }));
    }
    const about = async () => ({ text: (await settings(db)).about_text ?? null,
        testimonials: await db('testimonials').where('is_active', true).select('id', 'name', 'title', 'organization', 'content').orderBy('sort_order'),
    });

    return { layout, home, listProducts, productDetail, listCategories, listBrands, services, serviceDetail, faq, about };
}

export function catalogReader(db) {
    const queries = catalogQueries(db);
    const pages = {
        '/layout': queries.layout, '/home': queries.home,
        '/categories': queries.listCategories, '/brands': queries.listBrands,
        '/services': queries.services, '/faq': queries.faq, '/about': queries.about,
    };

    return async (url) => {
        const pathname = url.pathname.replace(/\/$/, '');
        if (Object.hasOwn(pages, pathname)) return pages[pathname]();
        if (pathname === '/products') {
            return queries.listProducts(parseQuery(url.search.slice(1)));
        }
        const detail = /^\/(products|services)\/([^/]+)$/.exec(pathname);
        if (!detail) return null;
        const slug = decodeURIComponent(detail[2]);
        return detail[1] === 'products' ? queries.productDetail(slug) : queries.serviceDetail(slug);
    };
}
