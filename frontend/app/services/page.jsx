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
            <div className="shell section-padding">
                <div className="content-cards">
                    {services.map((service) => (
                        <article key={service.slug} className="panel content-card">
                            <h2 className="text-lg font-bold">{service.title}</h2>
                            <p className="mt-2 text-slate-600">{service.description}</p>
                            <Link href={`/services/${encodeURIComponent(service.slug)}`} className="content-card-action">Learn more<span className="sr-only"> about {service.title}</span></Link>
                        </article>
                    ))}
                </div>
                <section className="panel mobile-stack mt-8 justify-between bg-brand-50 p-4 sm:p-6">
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
