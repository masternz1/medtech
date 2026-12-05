import { cache } from 'react';
import { notFound } from 'next/navigation';
export { equipmentArt } from '../../resources/js/equipment-art';

export const storefront = cache(async (path) => {
    const origin = process.env.MEDTECH_INTERNAL_ORIGIN || process.env.MEDTECH_BACKEND_ORIGIN?.trim() || 'http://127.0.0.1:3000';
    const url = new URL(`/storefront-data/${path}`, origin);
    const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
    });
    if (response.status === 404) notFound();
    if (!response.ok) throw new Error(`Storefront API returned HTTP ${response.status}.`);
    return response.json();
});

export function catalogUrl(filters = {}) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== '') query.set(key, value);
    }
    return query.size ? `/products?${query}` : '/products';
}

export function assetUrl(path, fallback = null) {
    if (!path) return fallback;
    if (/^https?:\/\//i.test(path) || /^\/(?![\\/])/.test(path)) return path;
    if (/^[a-z\d_]/i.test(path)) return `/storage/${path}`;
    return fallback;
}
