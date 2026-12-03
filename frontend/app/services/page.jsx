import Link from 'next/link';
import { PageHeading } from '../site';
import { storefront } from '../storefront';

const title = 'Installation, maintenance and spare parts';
export const metadata = { title };

export default async function ServicesPage() {
    const services = await storefront('services');
    return (
        <>
            <PageHeading title={title} description="Our biomedical engineers look after equipment from delivery through its working life." />
            <div className="shell py-14">
                <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                    {services.map((service) => (
                        <article key={service.slug} className="border-t-2 border-brand-600 pt-4">
                            <h2 className="text-lg font-bold">{service.title}</h2>
                            <p className="mt-2 text-slate-600">{service.description}</p>
                            <Link href={`/services/${encodeURIComponent(service.slug)}`} className="mt-3 inline-block font-semibold text-brand-700 hover:underline">Learn more<span className="sr-only"> about {service.title}</span></Link>
                        </article>
                    ))}
                </div>
                <section className="mt-12 flex flex-wrap items-center justify-between gap-4 bg-brand-50 p-6">
                    <div className="max-w-xl">
                        <h2 className="text-lg font-bold">Maintenance contracts</h2>
                        <p className="mt-1 text-slate-700">We can set up scheduled visits for calibration, battery replacement and safety checks, with a call-out when something fails.</p>
                    </div>
                    <a href="/contact?subject=Maintenance%20contract" className="btn-primary">Discuss a contract</a>
                </section>
            </div>
        </>
    );
}
