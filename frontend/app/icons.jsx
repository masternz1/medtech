import { cartIconPath } from '../../resources/js/cart-icon';

const paths = {
    search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    check: <path d="m5 12 4.5 4.5L19 7" />,
    arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
    spinner: <path d="M20 12a8 8 0 1 1-8-8" />,
    user: <><circle cx="12" cy="8" r="3.2" /><path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1" /></>,
    cart: <path d={cartIconPath} />,
    location: <><path d="M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.2" /></>,
    truck: <><path d="M2 5h13v12H2zm13 5h3l4 4v3h-7" /><circle cx="7" cy="18" r="2" fill="white" /><circle cx="18" cy="18" r="2" fill="white" /></>,
    tools: <path d="M20 4a5 5 0 0 1-6.5 6.5l-7.6 8a1.7 1.7 0 0 1-2.4-2.4l8-7.6A5 5 0 0 1 18 2l-3 3 2 2z" />,
    document: <path d="M6 3h8l4 4v14H6zm8 0v5h4M9 12h6m-6 4h6" />,
    filter: <><path d="M4 6h16M4 12h16M4 18h16" /><path strokeWidth="4" d="M8 6h.01m8 6h.01m-7 6h.01" /></>,
    chevron: <path d="m6 9 6 6 6-6" />,
};

export function Icon({ name, className = '' }) {
    return (
        <svg className={className} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {paths[name]}
        </svg>
    );
}
