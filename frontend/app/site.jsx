import Link from 'next/link';
import { catalogUrl } from './storefront';
import { Icon } from './icons';
import { Navigation } from './navigation';

export function SiteNav({ company, categories, account }) {
    return (
        <>
            <div className="utility-bar">
                <div className="shell utility-inner">
                    <span className="flex items-center gap-1.5"><Icon name="location" className="h-4 w-4" /> Lagos, Nigeria</span>
                    <div className="flex items-center gap-5">
                        {company.phone && <a className="hidden sm:inline" href={phoneLink(company.phone)}>{company.phone}</a>}
                        <a href="/orders/track">Track an order</a>
                        <Link href="/faq" className="hidden sm:inline">Help &amp; FAQ</Link>
                    </div>
                </div>
            </div>
            <header className="store-header">
                <div className="shell">
                    <div className="header-main">
                        <Wordmark name={company.name} />
                        <form action="/products" role="search" className="header-search">
                            <select name="category" aria-label="Search category">
                                <option value="">All categories</option>
                                {categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}
                            </select>
                            <input type="search" name="q" aria-label="Search equipment" placeholder="Search equipment or model" />
                            <button type="submit" aria-label="Search"><Icon name="search" /></button>
                        </form>
                        <div className="header-actions">
                            {account}
                            <Navigation mobile />
                        </div>
                    </div>
                    <Navigation />
                </div>
            </header>
        </>
    );
}

function Wordmark({ name }) {
    return (
        <Link href="/" aria-label={`${name} home`} className="store-wordmark">
            <span className="store-mark">
                <svg width="28" height="28" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 4h10v11h11v10H25v11H15V25H4V15h11z" />
                    <path d="M10 20h5l2.5-5 4 10 2.5-5h6" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
            </span>
            <span>
                <strong>MedTech</strong>
                <small>Distributions Ltd</small>
            </span>
        </Link>
    );
}

export function phoneLink(phone) {
    return `tel:${phone.replace(/[^+\d]/g, '')}`;
}

export function Footer({ company, categories }) {
    return (
        <footer className="store-footer">
            <div className="shell footer-grid">
                <div>
                    <Wordmark name={company.name} />
                    <p className="mt-4 text-white/75">{company.tagline}</p>
                </div>
                <div>
                    <h2 className="mb-4 font-bold">Visit or contact us</h2>
                    <ul className="space-y-2 break-words text-white/75">
                        <li>{company.address}</li>
                        {company.phone && <li><a href={phoneLink(company.phone)}>{company.phone}</a></li>}
                        {company.email && <li><a href={`mailto:${company.email}`}>{company.email}</a></li>}
                        {company.hours && <li>{company.hours}</li>}
                    </ul>
                </div>
                <div>
                    <h2 className="mb-4 font-bold">Equipment</h2>
                    <ul className="space-y-2 text-white/75">
                        {categories.slice(0, 6).map((category) => (
                            <li key={category.slug}><Link href={catalogUrl({ category: category.slug })} className="hover:text-white">{category.name}</Link></li>
                        ))}
                        <li><Link href="/categories" className="hover:text-white">All categories</Link></li>
                    </ul>
                </div>
                <div>
                    <h2 className="mb-4 font-bold">Information</h2>
                    <ul className="space-y-2 text-white/75">
                        <li><a href="/quotations/request" className="hover:text-white">Request a quote</a></li>
                        <li><a href="/orders/track" className="hover:text-white">Track an order</a></li>
                        <li><Link href="/faq" className="hover:text-white">Help &amp; FAQ</Link></li>
                        <li><Link href="/terms" className="hover:text-white">Terms and conditions</Link></li>
                        <li><Link href="/privacy" className="hover:text-white">Privacy policy</Link></li>
                    </ul>
                </div>
            </div>
            <div className="border-t border-white/20">
                <div className="shell flex flex-wrap justify-between gap-3 py-5 text-xs text-white/70">
                    <p>© {new Date().getFullYear()} {company.name}. All rights reserved.</p>
                    <p>Payments by card or bank transfer through Paystack and Flutterwave</p>
                </div>
            </div>
        </footer>
    );
}

export function Breadcrumb({ title, parent }) {
    return (
        <nav aria-label="Breadcrumb" className="crumbs flex flex-wrap gap-x-2">
            <Link href="/">Home</Link><span aria-hidden="true">/</span>
            {parent && <><Link href={parent.href}>{parent.name}</Link><span aria-hidden="true">/</span></>}
            <span aria-current="page" className="text-slate-700">{title}</span>
        </nav>
    );
}

export function PageHeading({ title, description, parent }) {
    return (
        <div className="page-head">
            <div className="shell py-12 sm:py-16">
                <Breadcrumb title={title} parent={parent} />
                <h1 className="mt-5">{title}</h1>
                {description && <p className="mt-4 max-w-2xl text-sm text-slate-600">{description}</p>}
            </div>
        </div>
    );
}
