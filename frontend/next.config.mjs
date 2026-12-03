const backend = new URL(process.env.LARAVEL_BACKEND_URL || 'http://127.0.0.1:8000');
const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(backend.hostname);

if (backend.protocol !== 'https:' && !(backend.protocol === 'http:' && loopback)) {
    throw new Error('LARAVEL_BACKEND_URL must use HTTPS for a remote Laravel server.');
}

export default {
    experimental: { externalDir: true },
    async rewrites() {
        return {
            fallback: [{ source: '/:path*', destination: `${backend.origin}/:path*` }],
        };
    },
};
