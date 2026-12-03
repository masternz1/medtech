import { PageHeading } from './site';

export function PolicyPage({ title, children }) {
    return (
        <>
            <PageHeading title={title} />
            <div className="shell py-12">
                <div className="panel mx-auto max-w-4xl space-y-6 p-6 text-sm text-slate-700 sm:p-8">{children}</div>
            </div>
        </>
    );
}

export function PolicySection({ title, children }) {
    return (
        <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            <p>{children}</p>
        </section>
    );
}
