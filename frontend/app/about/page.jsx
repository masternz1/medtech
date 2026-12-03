import { PageHeading } from '../site';
import { storefront } from '../storefront';

export const metadata = { title: 'About us' };

const equipment = ['Ultrasound systems', 'CT scanners', 'X-ray machines', 'MRI machines', 'Mammography', 'Ventilators', 'Vital sign monitors', 'Dialysis machines', 'Analyzers'];
const customers = [
    ['Hospitals', 'Ventilators, patient monitors and dialysis machines.'],
    ['Clinics and laboratories', 'Analyzers, monitors and ultrasound for clinics and labs.'],
    ['Diagnostic and imaging centres', 'Ultrasound, X-ray, CT, MRI and mammography systems.'],
];

export default async function AboutPage() {
    const { text, testimonials } = await storefront('about');

    return (
        <>
            <PageHeading title="Dealers in all types of medical equipment" />
            <div className="shell grid gap-12 py-16 lg:grid-cols-2">
                <div className="space-y-4 text-slate-700">
                    <p>{text ?? 'MedTech Distributions Ltd is a Lagos-based dealer in medical equipment for hospitals, clinics and diagnostic centres.'}</p>
                    <p>Tell us what your facility needs and we will quote it, deliver it and help with installation.</p>
                    <div className="flex flex-wrap gap-3 pt-2">
                        <a href="/quotations/request" className="btn-primary">Request a quote</a>
                        <a href="/contact" className="btn-quiet">Contact us</a>
                    </div>
                </div>
                <div>
                    <h2 className="mb-3 font-bold">What we deal in</h2>
                    <ul className="grid gap-x-8 border-t border-slate-200 sm:grid-cols-2">
                        {equipment.map((item) => <li key={item} className="border-b border-slate-200 py-3 font-semibold">{item}</li>)}
                    </ul>
                </div>
            </div>
            <section className="shell py-12">
                <h2 className="sec-title mb-6">Who we supply</h2>
                <div className="grid gap-8 md:grid-cols-3">
                    {customers.map(([name, description]) => (
                        <div key={name} className="border-t-2 border-brand-600 pt-3">
                            <h3 className="font-bold">{name}</h3>
                            <p className="mt-1 text-sm text-slate-600">{description}</p>
                        </div>
                    ))}
                </div>
            </section>
            {testimonials.length > 0 && (
                <section className="shell py-12">
                    <h2 className="sec-title mb-6">What customers say</h2>
                    <div className="grid gap-8 md:grid-cols-2">
                        {testimonials.map((testimonial) => (
                            <figure key={testimonial.id}>
                                <blockquote className="text-slate-700">“{testimonial.content}”</blockquote>
                                <figcaption className="mt-2 text-sm"><b>{testimonial.name}</b> {[testimonial.title, testimonial.organization].filter(Boolean).join(', ')}</figcaption>
                            </figure>
                        ))}
                    </div>
                </section>
            )}
        </>
    );
}
