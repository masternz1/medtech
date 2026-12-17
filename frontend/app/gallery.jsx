'use client';

import { useState } from 'react';
import { Icon } from './icons';

export function BannerCarousel({ banners }) {
    const [index, setIndex] = useState(0);
    const banner = banners[index];
    const move = (offset) => setIndex((current) => (current + offset + banners.length) % banners.length);

    return (
        <section className="store-banner" aria-roledescription="carousel" aria-label="Featured">
            <div className="banner-slide">
                {banner.image && <img src={banner.image} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                <div className="banner-scrim" />
                <div className="hero-copy relative text-white" aria-live="polite">
                    <div className="max-w-lg">
                        <h1>{banner.title}</h1>
                        {banner.subtitle && <p className="mt-4 text-white/90">{banner.subtitle}</p>}
                        {banner.href && <a href={banner.href} className="btn mt-7 bg-white text-brand-800 hover:bg-brand-50">{banner.link_text || 'See more'}</a>}
                    </div>
                </div>
            </div>
            {banners.length > 1 && (
                <div className="banner-controls">
                    <button onClick={() => move(-1)} className="header-icon bg-white" aria-label="Previous slide"><Icon name="chevron" className="rotate-90" /></button>
                    <button onClick={() => move(1)} className="header-icon bg-white" aria-label="Next slide"><Icon name="chevron" className="-rotate-90" /></button>
                </div>
            )}
        </section>
    );
}

export function ProductGallery({ name, image, photos, isNew }) {
    const [selected, setSelected] = useState(null);
    const current = selected || image;

    return (
        <div>
            <div className="detail-image">
                <img src={current.url} alt={current.alt || name} />
                {isNew && <span className="new-label">New</span>}
            </div>
            {photos.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto">
                    {photos.map((photo, index) => (
                        <button key={photo.id} onClick={() => setSelected(photo)} aria-pressed={current.url === photo.url} aria-label={`Show photo ${index + 1}`} className="flex h-16 w-16 shrink-0 items-center justify-center border border-slate-200 p-1.5 aria-pressed:border-brand-600">
                            <img src={photo.url} alt="" className="max-h-full max-w-full object-contain" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
