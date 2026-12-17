import { PageHeading } from '../site';
import { storefront } from '../storefront';

export const metadata = { title: 'Frequently asked questions' };

export default async function FaqPage() {
    const groups = await storefront('faq');

    return (
        <>
            <PageHeading title="Frequently asked questions" />
            <div className="shell space-y-8 py-12">
                {groups.map((group) => (
                    <section key={group.name} className="max-w-3xl">
                        <h2 className="mb-2 text-lg font-bold capitalize text-brand-700">{group.name}</h2>
                        <div className="divide-y divide-slate-200 border-y border-slate-200">
                            {group.items.map((faq) => (
                                <details key={faq.id} className="py-3.5">
                                    <summary className="cursor-pointer font-semibold hover:text-brand-700">{faq.question}</summary>
                                    <p className="mt-3 text-slate-600">{faq.answer}</p>
                                </details>
                            ))}
                        </div>
                    </section>
                ))}
                <p className="text-slate-600">Still need an answer? <a href="/contact" className="font-semibold text-brand-700 hover:underline">Contact us</a> and we’ll help.</p>
            </div>
        </>
    );
}
