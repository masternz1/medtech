import Link from 'next/link';
import { ComparePrice, ProductCards, quoteUrl } from '../../catalog';
import { ProductGallery } from '../../gallery';
import { AddToCart } from '../../session';
import { Breadcrumb } from '../../site';
import { assetUrl, catalogUrl, equipmentArt, storefront } from '../../storefront';

async function getProduct(params) {
    const { slug } = await params;
    return storefront(`products/${encodeURIComponent(slug)}`);
}

export async function generateMetadata({ params }) {
    const { product } = await getProduct(params);
    return {
        title: product.meta_title ? { absolute: product.meta_title } : product.name,
        description: product.meta_description || product.short_description || undefined,
    };
}

export default async function ProductPage({ params }) {
    const { product, specifications, related } = await getProduct(params);
    const fallback = equipmentArt(product.category?.slug, product.name);
    const photos = product.images.map((photo) => ({
        id: photo.id, url: assetUrl(photo.url), alt: photo.alt_text,
    })).filter((photo) => photo.url);
    const url = assetUrl(product.image, fallback);
    const image = photos.find((photo) => photo.url === url) ?? { url };
    const contact = `/contact?product_id=${product.id}`;
    const features = (product.features ?? '').split('\n').map((feature) => feature.trim()).filter(Boolean);

    return (
        <>
            <div className="page-head">
                <div className="shell py-5 sm:py-7">
                    <Breadcrumb title={product.name} parent={{ name: 'Equipment', href: '/products' }} />
                </div>
            </div>
            <div className="shell py-6 sm:py-12">
                <div className="product-detail">
                    <ProductGallery name={product.name} image={image} photos={photos} isNew={product.is_new} />
                    <div>
                        <p className="text-sm text-slate-500">
                            {product.brand && <><Link href={catalogUrl({ brand: product.brand.slug })} className="font-semibold text-brand-700 hover:underline">{product.brand.name}</Link>{' · '}</>}
                            SKU {product.sku}{product.model_number && ` · Model ${product.model_number}`}
                        </p>
                        <h1 className="product-detail-title">{product.name}</h1>
                        <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                            <span className="text-3xl font-bold">{product.priceLabel}</span>
                            <ComparePrice product={product} />
                            <span className={`text-sm font-semibold ${product.inStock ? 'text-emerald-700' : 'text-amber-700'}`}>
                                {product.availableStock > 0 ? `In stock, ${product.availableStock} available` : 'On order, ask us for the lead time'}
                            </span>
                        </div>
                        {product.short_description && <p className="mt-4 text-slate-700">{product.short_description}</p>}
                        <div className="purchase-actions">
                            {!product.quoteOnly && product.maximum >= product.minimum && (
                                <AddToCart productId={product.id} name={product.name} image={url} minimum={product.minimum} maximum={product.maximum} showQuantity />
                            )}
                            <a href={quoteUrl(product)} className={product.quoteOnly || product.maximum < product.minimum ? 'btn-primary' : 'btn-outline'}>Request a quote</a>
                        </div>
                        <dl className="mt-5 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="font-bold">Installation</dt>
                                <dd className="text-slate-600">Our biomedical engineers can install, calibrate and train your staff.</dd>
                            </div>
                            <div>
                                <dt className="font-bold">Warranty</dt>
                                <dd className="text-slate-600">{product.warranty_info ?? 'Ask us for the manufacturer warranty terms.'}</dd>
                            </div>
                        </dl>
                        <p className="mt-5 text-sm text-slate-600">
                            Questions about configuration? <a href={contact} className="font-semibold text-brand-700 hover:underline">Talk to an engineer</a>
                        </p>
                    </div>
                </div>

                <div className="panel mt-10 max-w-4xl divide-y divide-slate-200 px-4 sm:mt-16 sm:px-7">
                    <Detail title="Specifications" open>
                        {specifications.length > 0 ? specifications.map((group) => (
                            <div key={group.name} className="mb-5">
                                <h2 className="mb-2 font-bold">{group.name}</h2>
                                <dl className="divide-y divide-slate-200 border-y border-slate-200">
                                    {group.items.map((spec) => (
                                        <div key={spec.id} className="grid gap-1 py-2.5 sm:grid-cols-3">
                                            <dt className="font-semibold">{spec.label}</dt>
                                            <dd className="sm:col-span-2">{spec.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        )) : <p>We haven’t published a specification sheet for this item yet. <a href={contact} className="font-semibold text-brand-700 hover:underline">Ask for the manufacturer datasheet.</a></p>}
                    </Detail>
                    <Detail title="Overview"><p className="whitespace-pre-line">{product.description ?? product.short_description}</p></Detail>
                    <Detail title="Features">
                        {features.length > 0
                            ? <ul className="list-disc space-y-2 pl-5">{features.map((feature, index) => <li key={index}>{feature}</li>)}</ul>
                            : <p>No feature list yet. <a href={contact} className="font-semibold text-brand-700 hover:underline">Ask us</a> and we will send one.</p>}
                    </Detail>
                    <Detail title="Warranty and service">
                        <p>{product.warranty_info ?? 'Ask us for the manufacturer warranty terms for this item.'}</p>
                        <p className="mt-3">After the sale we can arrange scheduled maintenance, calibration and original spare parts. <Link href="/services" className="font-semibold text-brand-700 hover:underline">See our services</Link>.</p>
                    </Detail>
                </div>

                {related.length > 0 && (
                    <section className="mt-24">
                        <h2 className="sec-title mb-12">Related equipment</h2>
                        <ProductCards products={related} />
                    </section>
                )}
            </div>
        </>
    );
}

function Detail({ title, open = false, children }) {
    return (
        <details open={open} className="py-3">
            <summary className="cursor-pointer font-semibold text-brand-700">{title}</summary>
            <div className="py-3 text-sm text-slate-700">{children}</div>
        </details>
    );
}
