import '../../resources/css/app.css';
import '../../resources/css/storefront.css';
import { storefront } from './storefront';
import { AccountLinks, CartFeedback } from './session';
import { SiteNav, Footer } from './site';

export const metadata = {
    title: {
        default: 'MedTech Distributions | Medical equipment dealers in Lagos',
        template: '%s | MedTech Distributions',
    },
    description: 'Dealers in medical equipment for hospitals, clinics and diagnostic centres in Lagos, Nigeria.',
    icons: { icon: '/favicon.ico' },
};

export const viewport = { themeColor: '#112b43' };
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }) {
    const { company, categories } = await storefront('layout');

    return (
        <html lang="en" className="h-full">
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" />
            </head>
            <body className="storefront flex min-h-full flex-col antialiased">
                <a className="skip-link" href="#main-content">Skip to content</a>
                <SiteNav company={company} categories={categories} account={<AccountLinks />} />
                <main id="main-content" tabIndex={-1} className="flex-1">{children}</main>
                <Footer company={company} categories={categories} />
                <CartFeedback />
            </body>
        </html>
    );
}
