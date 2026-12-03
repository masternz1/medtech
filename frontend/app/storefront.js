import { cache } from 'react';
import { notFound } from 'next/navigation';

export const storefront = cache(async (path) => {
    const origin = process.env.LARAVEL_BACKEND_URL || 'http://127.0.0.1:8000';
    const url = new URL(`/storefront-data/${path}`, origin);
    const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
    });
    if (response.status === 404) notFound();
    if (!response.ok) throw new Error(`Laravel storefront returned HTTP ${response.status}.`);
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

const equipment = [
    ['ultrasound-systems', /ultrasound|sonograph|doppler/i],
    ['ct-scanners', /\bct\b|ct[- ]scan|tomograph/i],
    ['x-ray-machines', /x[- ]?ray|radiograph|fluoroscop/i],
    ['mri-machines', /\bmri\b|magnetic resonance/i],
    ['mammography', /mammo/i],
    ['dialysis-machines', /dialy/i],
    ['ventilators', /ventilat|bipap|cpap|respirat|oxygen/i],
    ['vital-sign-monitors', /monitor|vital|ecg|ekg|pulse|spo2/i],
    ['analyzers', /analy[sz]er|laborator|haemat|hemat|biochem/i],
];

export function equipmentArt(category, name) {
    const match = equipment.find(([, pattern]) => pattern.test(`${category ?? ''} ${name ?? ''}`));
    return `/images/equipment/${match?.[0] ?? 'other-medical-equipment'}.svg`;
}
