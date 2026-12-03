import Link from 'next/link';
import { CategoryCards, ProductCards } from './catalog';
import { BannerCarousel } from './gallery';
import { assetUrl, catalogUrl, storefront } from './storefront';
import { Icon } from './icons';

const ordering = [
    ['Choose', 'Browse the catalogue or send us a list of what you need.'],
    ['Pay or request a quote', 'Pay online, or ask for an itemised quotation.'],
    ['We deliver', 'We arrange delivery to your facility.'],
];

const support = [
    ['truck', 'Equipment delivery', 'Track an order', '/orders/track'],
    ['tools', 'Installation & servicing', 'Explore our services', '/services'],
    ['document', 'Equipment sourcing', 'Request an itemised quote', '/quotations/request'],
];

export default async function HomePage() {
    const { categories, products, banners } = await storefront('home');

    return (
        <>
            <div className="shell home-intro">
                {banners.length > 0 ? <BannerCarousel banners={banners.map((banner) => ({
                    ...banner,
                    image: assetUrl(banner.image),
                    href: /^(?:https?:\/\/|\/(?![\\/]))/i.test(banner.link_url ?? '') ? banner.link_url : null,
                }))} /> : <DefaultHero />}
                <ul className="support-strip" aria-label="Ordering and equipment support">
                    {support.map(([icon, title, label, href]) => (
                        <li key={title}>
                            <Icon name={icon} />
                            <div>
                                <strong>{title}</strong>
                                {href === '/services' ? <Link href={href}>{label}</Link> : <a href={href}>{label}</a>}
                            </div>
                        </li>
                    ))}
                </ul>
            </div>

            {categories.length > 0 && (
                <section className="section-padding category-band">
                    <div className="shell">
                        <SectionHeading title="Shop by category" href="/categories" link="All categories" />
                        <CategoryCards categories={categories} />
                    </div>
                </section>
            )}
            {products.length > 0 && (
                <section className="shell section-padding">
                    <SectionHeading title="Featured equipment" href="/products" link="View all" />
                    <ProductCards products={products} />
                </section>
            )}
            <section className="shell section-padding">
                <h2 className="sec-title mb-8">How ordering works</h2>
                <ol className="ordering-list">
                    {ordering.map(([title, description]) => (
                        <li key={title}>
                            <h3>{title}</h3>
                            <p>{description}</p>
                        </li>
                    ))}
                </ol>
            </section>
            <section className="shell mt-10 sm:mt-16">
                <div className="quote-band">
                    <div>
                        <h2 className="text-2xl font-bold leading-snug sm:text-4xl">Equipping a hospital, clinic or imaging centre?</h2>
                        <p className="mt-3 text-white/80">Send us your equipment list for an itemised quotation.</p>
                    </div>
                    <div className="hero-actions">
                        <a href="/quotations/request" className="btn-gold">Request a quote</a>
                        <a href="/contact" className="btn-light">Contact us</a>
                    </div>
                </div>
            </section>
        </>
    );
}

function SectionHeading({ title, href, link }) {
    return (
        <div className="section-heading">
            <h2 className="sec-title">{title}</h2>
            <Link href={href} className="section-link">{link}</Link>
        </div>
    );
}

function DefaultHero() {
    return (
        <section className="home-hero">
            <div className="hero-copy">
                <h1>Medical equipment <span>for better care.</span></h1>
                <p>Imaging, critical care and laboratory equipment for hospitals, clinics and diagnostic centres.</p>
                <div className="hero-actions">
                    <Link href="/products" className="btn-primary">Browse equipment</Link>
                    <a href="/quotations/request" className="btn-quiet">Request a quote</a>
                </div>
            </div>
            <Link href={catalogUrl({ category: 'ct-scanners' })} className="hero-photo">
                <img src="/storefront/imaging-suite.webp" alt="" fetchPriority="high" width="1200" height="900" />
                <span>Shop CT scanners</span>
            </Link>
        </section>
    );
}
