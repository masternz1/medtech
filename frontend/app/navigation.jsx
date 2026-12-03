'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Icon } from './icons';

const links = [
    ['Home', '/'], ['Equipment', '/products'], ['Categories', '/categories'],
    ['Brands', '/brands'], ['Services', '/services'], ['About us', '/about'], ['Contact', '/contact'],
];

export function Navigation({ mobile = false }) {
    const pathname = usePathname();
    const menu = useRef(null);
    const previousPath = useRef(pathname);
    const close = () => { if (menu.current) menu.current.open = false; };

    useEffect(() => {
        if (previousPath.current !== pathname && menu.current) menu.current.open = false;
        previousPath.current = pathname;
    }, [pathname]);
    useEffect(() => {
        if (!mobile) return;

        function dismissOutside(event) {
            if (menu.current?.open && !menu.current.contains(event.target)) {
                menu.current.open = false;
            }
        }

        document.addEventListener('pointerdown', dismissOutside);
        return () => document.removeEventListener('pointerdown', dismissOutside);
    }, [mobile]);

    const content = (
        <nav aria-label={mobile ? 'Mobile navigation' : 'Main navigation'} className="navigation-links">
            {links.map(([name, href]) => {
                const active = pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
                return href === '/contact'
                    ? <a key={href} href={href} onClick={close}>{name}</a>
                    : <Link key={href} href={href} onClick={close} aria-current={active ? 'page' : undefined}>{name}</Link>;
            })}
            {mobile && <a href="/orders/track" onClick={close}>Track an order</a>}
            {mobile && <Link href="/faq" onClick={close}>Help &amp; FAQ</Link>}
            <a href="/quotations/request" onClick={close} className="navigation-quote">Request a quote</a>
        </nav>
    );

    if (!mobile) return <div className="navigation-desktop">{content}</div>;
    return (
        <details className="navigation-mobile" name="store-header" ref={menu} suppressHydrationWarning onKeyDown={(event) => {
            if (event.key === 'Escape' && menu.current.open) {
                close();
                menu.current.querySelector('summary').focus();
            }
        }}>
            <summary className="header-icon" aria-label="Menu">
                <Icon name="menu" className="menu-open-icon" />
                <Icon name="close" className="menu-close-icon" />
            </summary>
            <div className="navigation-popover">{content}</div>
        </details>
    );
}
