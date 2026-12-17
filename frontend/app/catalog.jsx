import Link from 'next/link';
import { AddToCart } from './session';
import { assetUrl, catalogUrl, equipmentArt } from './storefront';

export function CategoryCards({ categories }) {
    return (
        <div className="category-grid">
            {categories.map((category) => (
                <article key={category.slug} className="category-card">
                    <Link href={catalogUrl({ category: category.slug })} className="group block">
                        <div className="category-image">
                            <img src={assetUrl(category.image, equipmentArt(category.slug, category.name))} alt="" loading="lazy" className="max-h-full max-w-full object-contain transition group-hover:scale-105" />
                        </div>
                        <h3 className="category-name">{category.name}</h3>
                    </Link>
                    {category.description && <p className="px-4 pb-3 text-sm text-slate-600 sm:px-7">{category.description}</p>}
                    {category.children?.length > 0 && (
                        <ul className="space-y-1 px-4 pb-5 text-sm text-brand-700 sm:px-7">
                            {category.children.map((child) => (
                                <li key={child.slug}><Link href={catalogUrl({ category: child.slug })} className="hover:underline">{child.name} ({child.products_count})</Link></li>
                            ))}
                        </ul>
                    )}
                </article>
            ))}
        </div>
    );
}

export function ProductCards({ products }) {
    return (
        <div className="product-grid">
            {products.map((product) => {
                const href = `/products/${encodeURIComponent(product.slug)}`;
                const fallback = equipmentArt(product.category?.slug, product.name);
                const image = assetUrl(product.image, fallback);
                return (
                    <article key={product.id} className="product-card">
                        <Link href={href} className="group block" aria-label={product.name} prefetch={false}>
                            <div className="product-image">
                                <img src={image} alt="" loading="lazy" />
                                {product.is_new && <span className="new-label">New</span>}
                            </div>
                        </Link>
                        <div className="product-card-copy">
                            {product.brand && <p className="product-brand">{product.brand.name}</p>}
                            <h3 className="product-name"><Link href={href} prefetch={false}>{product.name}</Link></h3>
                            <p className="product-price">{product.quoteOnly ? 'Price on request' : product.priceLabel}{' '}<ComparePrice product={product} /></p>
                            <div className="mt-auto pt-4">
                                {product.quoteOnly || product.maximum < product.minimum
                                    ? <a href={quoteUrl(product)} className="btn-outline w-full !px-2">Request quote</a>
                                    : <AddToCart productId={product.id} name={product.name} image={image} minimum={product.minimum} maximum={product.maximum} />}
                            </div>
                        </div>
                    </article>
                );
            })}
        </div>
    );
}

export function ComparePrice({ product }) {
    if (product.quoteOnly || Number(product.compare_price) <= Number(product.price)) return null;
    return (
        <s className="text-xs font-normal text-slate-500">
            {Number(product.compare_price).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </s>
    );
}

export function quoteUrl(product) {
    return `/quotations/request?product=${encodeURIComponent(product.slug)}`;
}
