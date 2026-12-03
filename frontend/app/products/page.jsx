import Link from 'next/link';
import { ProductCards } from '../catalog';
import { PageHeading } from '../site';
import { catalogUrl, storefront } from '../storefront';
import { Icon } from '../icons';

export const metadata = { title: 'Equipment catalogue' };

const filterNames = ['q', 'category', 'brand', 'pricing_type', 'in_stock', 'min_price', 'max_price', 'sort', 'page'];
const pricing = [['fixed', 'Fixed price'], ['quote_only', 'Quote only'], ['quote_preferred', 'Price and quote']];
const sortOptions = [
    ['newest', 'Newest'], ['featured', 'Featured first'], ['price_asc', 'Price, low to high'],
    ['price_desc', 'Price, high to low'], ['name_asc', 'Name, A to Z'],
];

export default async function CatalogPage({ searchParams }) {
    const params = await searchParams;
    const filters = Object.fromEntries(filterNames.map((name) => [name, typeof params[name] === 'string' ? params[name] : '']));
    const data = await storefront(catalogUrl(filters).slice(1));
    const heading = data.currentCategory ?? data.currentBrand;
    const applied = filterNames.filter((name) => name !== 'page' && name !== 'sort' && filters[name]).length;

    return (
        <>
            <PageHeading title={heading?.name ?? 'Equipment catalogue'} description={heading?.description} />
            <div className="shell catalogue-layout">
                <aside aria-label="Catalogue filters">
                    <div className="filter-panel hidden lg:block">
                        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><Icon name="filter" /> Filters</h2>
                        <Filters data={data} filters={filters} />
                    </div>
                    <details className="filter-panel lg:hidden">
                        <summary className="filter-toggle">
                            <Icon name="filter" /> Filters and sorting{applied > 0 && ` (${applied})`}
                            <Icon name="chevron" className="filter-chevron" />
                        </summary>
                        <Filters data={data} filters={filters} />
                    </details>
                </aside>
                <section className="min-w-0" aria-label="Equipment results">
                    <p className="results-count">
                        {data.firstItem ? `Showing ${data.firstItem} to ${data.lastItem} of ${data.total} items` : 'No items found'}
                    </p>
                    {data.products.length ? <ProductCards products={data.products} actions /> : (
                        <div className="panel px-4 py-10 text-center">
                            <h2 className="font-bold">Nothing matches those filters</h2>
                            <p className="mt-2 text-slate-600">Try removing a filter or searching by part number.</p>
                            <div className="mt-5 flex flex-wrap justify-center gap-3">
                                <Link href="/products" className="btn-quiet">Clear filters</Link>
                                <a href="/quotations/request" className="btn-primary">Ask us to source it</a>
                            </div>
                        </div>
                    )}
                    {(data.lastPage > 1 || data.page > 1) && (
                        <nav aria-label="Catalogue pages" className="mt-10 flex flex-wrap items-center gap-3">
                            {data.page > 1 && <Link className="btn-quiet" href={catalogUrl({ ...filters, page: Math.min(data.page - 1, data.lastPage) })}>Previous</Link>}
                            <span className="text-sm text-slate-600">Page {data.page} of {data.lastPage}</span>
                            {data.page < data.lastPage && <Link className="btn-quiet" href={catalogUrl({ ...filters, page: data.page + 1 })}>Next</Link>}
                        </nav>
                    )}
                </section>
            </div>
        </>
    );
}

function Filters({ data, filters }) {
    return (
        <form action="/products" className="filter-fields">
            <label><span className="label">Search</span><input name="q" type="search" defaultValue={filters.q} className="field" /></label>
            <FilterSelect label="Category" name="category" value={filters.category} options={data.categories.map((item) => [item.slug, `${item.name} (${item.products_count})`])} empty="All categories" />
            <FilterSelect label="Brand" name="brand" value={filters.brand} options={data.brands.map((item) => [item.slug, `${item.name} (${item.products_count})`])} empty="All brands" />
            <FilterSelect label="Pricing" name="pricing_type" value={filters.pricing_type} options={pricing} empty="All pricing types" />
            <div className="grid grid-cols-2 gap-2">
                <label><span className="label">Min price</span><input name="min_price" type="number" min="0" step="0.01" defaultValue={filters.min_price} className="field !px-2" /></label>
                <label><span className="label">Max price</span><input name="max_price" type="number" min="0" step="0.01" defaultValue={filters.max_price} className="field !px-2" /></label>
            </div>
            <FilterSelect label="Sort by" name="sort" value={data.sort} options={sortOptions} />
            <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="in_stock" value="1" defaultChecked={['1', 'true', 'on', 'yes'].includes(filters.in_stock)} className="text-brand-600" />
                In stock only
            </label>
            <div className="flex flex-wrap items-center gap-3">
                <button className="btn-primary !px-4">Apply filters</button>
                <Link href="/products" className="text-sm text-brand-700 hover:underline">Reset</Link>
            </div>
        </form>
    );
}

function FilterSelect({ label, name, value, options, empty }) {
    return (
        <label>
            <span className="label">{label}</span>
            <select name={name} defaultValue={value} className="field !pr-8">
                {empty && <option value="">{empty}</option>}
                {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
            </select>
        </label>
    );
}
