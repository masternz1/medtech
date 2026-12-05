import Link from 'next/link';
import { PageHeading, phoneLink } from '../../site';
import { storefront } from '../../storefront';

const details = [
    'A written record of what was done, including calibration logs.',
    'Electrical safety and function testing with certified test equipment.',
    'A short report with recommendations for anything that needs attention.',
    'Access to genuine spare parts and replacement modules.',
];

async function getService(params) {
    const { slug } = await params;
    return storefront(`services/${encodeURIComponent(slug)}`);
}

export async function generateMetadata({ params }) {
    const { service } = await getService(params);
    return { title: service.title, description: service.description };
}

export default async function ServicePage({ params }) {
    const [{ service, otherServices }, { company }] = await Promise.all([getService(params), storefront('layout')]);
    const contact = `/contact?${new URLSearchParams({ subject: `Service booking: ${service.title}` })}`;

    return (
        <>
            <PageHeading title={service.title} parent={{ name: 'Services', href: '/services' }} />
            <div className="shell section-padding grid gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-12">
                <div className="min-w-0">
                    <p className="max-w-2xl text-slate-700">{service.description}</p>
                    <h2 className="mb-3 mt-8 font-bold">What you get</h2>
                    <ul className="list-disc space-y-2 pl-5 text-slate-700">
                        {details.map((detail) => <li key={detail}>{detail}</li>)}
                    </ul>
                    <a href={contact} className="btn-primary mt-6 max-sm:w-full">Book a visit</a>
                </div>
                <aside>
                    {otherServices.length > 0 && (
                        <>
                            <h2 className="mb-2 font-bold">Other services</h2>
                            <ul className="divide-y divide-slate-200 border-y border-slate-200">
                                {otherServices.map((other) => <li key={other.slug}><Link href={`/services/${encodeURIComponent(other.slug)}`} className="block py-2.5 hover:text-brand-700">{other.title}</Link></li>)}
                            </ul>
                        </>
                    )}
                    <div className="panel mt-6 p-5">
                        <h2 className="font-bold">Need someone urgently?</h2>
                        {company.phone
                            ? <p>Phone our team on <a href={phoneLink(company.phone)} className="font-semibold text-brand-700 hover:underline">{company.phone}</a>.</p>
                            : <a href="/contact" className="font-semibold text-brand-700 hover:underline">Send us a message</a>}
                    </div>
                </aside>
            </div>
        </>
    );
}
