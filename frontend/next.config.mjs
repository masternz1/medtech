const backendRoutes = [
    '/storefront-data/:path*', '/storefront-session', '/cart/:path*', '/checkout/:path*',
    '/orders/:path*', '/quotations/:path*', '/contact', '/login', '/logout', '/register',
    '/forgot-password', '/reset-password/:path*', '/verify-email/:path*', '/email/:path*',
    '/dashboard', '/portal/:path*', '/profile/:path*', '/password', '/admin/:path*',
    '/express-assets/:path*', '/images/equipment/:path*', '/storage/:path*', '/favicon.ico',
    '/robots.txt', '/up', '/storefront/:path*',
];

const backendUrl = process.env.MEDTECH_BACKEND_ORIGIN?.trim();
if (process.env.VERCEL === '1' && !backendUrl) {
    throw new Error('Set MEDTECH_BACKEND_ORIGIN to the HTTPS origin of the deployed MedTech Express server.');
}
const backend = backendUrl ? new URL(backendUrl) : null;
if (backend && (backend.pathname !== '/' || backend.search || backend.hash || backend.username || backend.password
    || !['https:', 'http:'].includes(backend.protocol) || (process.env.VERCEL === '1' && backend.protocol !== 'https:'))) {
    throw new Error('MEDTECH_BACKEND_ORIGIN must be an origin without a path, credentials, query, or fragment. Vercel requires HTTPS.');
}

export default {
    experimental: { externalDir: true },
    poweredByHeader: false,
    ...(backend && {
        async rewrites() {
            return backendRoutes.map((source) => ({ source, destination: backend.origin + source }));
        },
    }),
};
