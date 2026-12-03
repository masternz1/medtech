import Link from 'next/link';
import { PageHeading } from '../site';
import { assetUrl, catalogUrl, storefront } from '../storefront';

export const metadata = { title: 'Equipment brands' };

export default async function BrandsPage() {
    const brands = await storefront('brands');
    return (
        <>
            <PageHeading title="Equipment brands" />
            <div className="shell grid gap-8 py-14 sm:grid-cols-2 lg:grid-cols-3">
                {brands.map((brand) => {
                    const logo = assetUrl(brand.logo);
                    return (
                        <article key={brand.slug} className="panel flex flex-col p-6">
                            {logo && <img src={logo} alt="" loading="lazy" className="mb-4 h-12 w-28 object-contain object-left" />}
                            <h2 className="text-xl font-bold">{brand.name}</h2>
                            {brand.description && <p className="mt-2 text-slate-600">{brand.description}</p>}
                            <Link href={catalogUrl({ brand: brand.slug })} className="mt-auto pt-4 font-semibold text-brand-700 hover:underline">View equipment ({brand.products_count})</Link>
                        </article>
                    );
                })}
            </div>
        </>
    );
}
