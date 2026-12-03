import { NextResponse } from 'next/server';

export function proxy(request) {
    const token = process.env.STOREFRONT_PROXY_TOKEN;
    if (!token) return NextResponse.next();

    const headers = new Headers(request.headers);
    headers.set('x-medtech-proxy', token);
    return NextResponse.next({ request: { headers } });
}

export const config = {
    matcher: ['/((?!_next/|storefront/).*)'],
};
