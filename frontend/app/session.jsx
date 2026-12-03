'use client';

import { useEffect, useId, useState } from 'react';
import { Icon } from './icons';

let pendingSession;

function readSession() {
    if (!pendingSession) {
        pendingSession = fetch('/storefront-session', {
            headers: { Accept: 'application/json' },
            cache: 'no-store',
        }).then((response) => {
            if (!response.ok) throw new Error('Could not start the store session.');
            return response.json();
        }).finally(() => {
            pendingSession = undefined;
        });
    }
    return pendingSession;
}

export function AccountLinks() {
    const [session, setSession] = useState(null);
    const [count, setCount] = useState(0);

    useEffect(() => {
        let active = true;
        function refresh() {
            readSession().then((data) => {
                if (active) {
                    setSession(data);
                    setCount(data.cartCount);
                }
            }).catch(() => {});
        }
        const update = (event) => setCount(event.detail);
        refresh();
        window.addEventListener('storefront:cart', update);
        window.addEventListener('pageshow', refresh);
        return () => {
            active = false;
            window.removeEventListener('storefront:cart', update);
            window.removeEventListener('pageshow', refresh);
        };
    }, []);

    return (
        <div className="account-links">
            {session?.user ? (
                <details className="relative">
                    <summary className="header-icon" aria-label={`Account for ${session.user.name}`}><Icon name="user" /></summary>
                    <div className="account-popover">
                        <a className="block hover:underline" href="/dashboard">Dashboard</a>
                        <a className="block hover:underline" href="/portal/orders">My orders</a>
                        <a className="block hover:underline" href="/portal/quotations">My quotations</a>
                        <a className="block hover:underline" href="/profile">Profile</a>
                        {session.user.staff && <a className="block hover:underline" href="/admin">Admin</a>}
                        <form action="/logout" method="post">
                            <input type="hidden" name="_token" value={session.token} />
                            <button className="text-rose-700 hover:underline">Log out</button>
                        </form>
                    </div>
                </details>
            ) : <a className="header-icon" href="/login" aria-label="Sign in"><Icon name="user" /></a>}
            <a className="header-icon" href="/cart" aria-label={count > 0 ? `Cart, ${count} items` : 'Cart'}>
                <Icon name="cart" />
                {count > 0 && <span className="cart-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
            </a>
        </div>
    );
}

export function AddToCart({ productId, maximum }) {
    const id = useId();
    const [pending, setPending] = useState(false);
    const [message, setMessage] = useState('');

    async function add(event) {
        event.preventDefault();
        const body = new FormData(event.currentTarget);
        body.set('product_id', productId);
        setPending(true);
        setMessage('');

        try {
            const { token } = await readSession();
            const response = await fetch('/cart/add', {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': token },
                body,
            });
            const result = await response.json();
            setMessage(response.ok || response.status === 422 ? result.message : 'Could not add this item. Please try again.');
            if (response.ok) {
                window.dispatchEvent(new CustomEvent('storefront:cart', { detail: result.cart_count }));
            }
        } catch {
            setMessage('Could not add this item. Please try again.');
        } finally {
            setPending(false);
        }
    }

    return (
        <form onSubmit={add} className="flex-1">
            <div className="flex gap-3">
                {maximum !== undefined && (
                    <>
                        <label htmlFor={id} className="sr-only">Quantity</label>
                        <input type="number" id={id} name="quantity" defaultValue="1" min="1" max={Math.min(500, Math.max(1, maximum))} required className="field !w-20 text-center" />
                    </>
                )}
                <button disabled={pending} className="btn-primary flex-1 !px-3 !py-2 disabled:opacity-70">
                    {pending ? 'Adding…' : 'Add to cart'}
                </button>
            </div>
            {message && <p role="status" className="mt-2 text-sm text-slate-700">{message}</p>}
        </form>
    );
}
