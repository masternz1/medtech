'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './icons';

let pendingSession;
let cartRequests = Promise.resolve();
const cartEvent = 'storefront:cart';
const countLabel = (count) => `${count} ${count === 1 ? 'item' : 'items'}`;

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
    const [pulse, setPulse] = useState(0);

    useEffect(() => {
        let active = true;
        let cartVersion = 0;
        function refresh() {
            const version = cartVersion;
            readSession().then((data) => {
                if (active) {
                    setSession(data);
                    if (version === cartVersion) setCount(data.cartCount);
                }
            }).catch(() => {});
        }
        const update = ({ detail }) => {
            cartVersion++;
            setCount(detail.count);
            setPulse(cartVersion);
        };
        refresh();
        window.addEventListener(cartEvent, update);
        window.addEventListener('pageshow', refresh);
        return () => {
            active = false;
            window.removeEventListener(cartEvent, update);
            window.removeEventListener('pageshow', refresh);
        };
    }, []);

    return (
        <div className="account-links">
            {session?.user ? (
                <details className="relative" name="store-header" onKeyDown={(event) => {
                    if (event.key === 'Escape' && event.currentTarget.open) {
                        event.currentTarget.open = false;
                        event.currentTarget.querySelector('summary').focus();
                    }
                }}>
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
            <a className="header-icon" href="/cart" aria-label={count > 0 ? `Cart, ${countLabel(count)}` : 'Cart'}>
                <Icon name="cart" />
                {count > 0 && <span key={pulse} className={pulse ? 'cart-count cart-count-pop' : 'cart-count'} aria-hidden="true">{count > 99 ? '99+' : count}</span>}
            </a>
        </div>
    );
}

async function submitCart(body) {
    const { token } = await readSession();
    return fetch('/cart/add', {
        method: 'POST',
        headers: { Accept: 'application/json', 'X-CSRF-TOKEN': token },
        body,
    });
}

export function CartFeedback() {
    const [item, setItem] = useState(null);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        const update = ({ detail }) => setItem(detail);
        window.addEventListener(cartEvent, update);
        return () => window.removeEventListener(cartEvent, update);
    }, []);

    useEffect(() => {
        if (!item || paused) return;
        const timer = setTimeout(() => setItem(null), 8000);
        return () => clearTimeout(timer);
    }, [item, paused]);

    return (
        <>
            <div role="status" className="sr-only">
                {item && `Added ${item.quantity} × ${item.name}. ${countLabel(item.count)} in your cart.`}
            </div>
            {item && (
                <aside className="cart-feedback" aria-label="Cart confirmation"
                    onMouseEnter={() => setPaused(true)} onMouseLeave={(event) => setPaused(event.currentTarget.contains(document.activeElement))}
                    onFocus={() => setPaused(true)} onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(event.currentTarget.matches(':hover'));
                    }}>
                    <div className="cart-feedback-heading">
                        <span className="cart-feedback-check"><Icon name="check" /></span>
                        <strong>Added to your cart</strong>
                        <button type="button" aria-label="Dismiss cart confirmation" onClick={() => { setItem(null); setPaused(false); }}><Icon name="close" /></button>
                    </div>
                    <div className="cart-feedback-product">
                        <img src={item.image} alt="" width="48" height="48" />
                        <div><strong>{item.name}</strong><span>Quantity added: {item.quantity}</span></div>
                    </div>
                    <div className="cart-feedback-actions">
                        <span>{countLabel(item.count)} in cart</span>
                        <a href="/cart" className="btn-primary">View cart <Icon name="arrow" /></a>
                    </div>
                </aside>
            )}
        </>
    );
}

export function AddToCart({ productId, name, image, minimum, maximum, showQuantity = false }) {
    const id = useId();
    const submitting = useRef(false);
    const [ready, setReady] = useState(false);
    const [pending, setPending] = useState(false);
    const [message, setMessage] = useState('');
    const [added, setAdded] = useState(false);

    useEffect(() => setReady(true), []);
    useEffect(() => {
        if (!added) return;
        const timer = setTimeout(() => setAdded(false), 1800);
        return () => clearTimeout(timer);
    }, [added]);

    async function add(event) {
        event.preventDefault();
        if (submitting.current) return;
        submitting.current = true;
        const body = new URLSearchParams(new FormData(event.currentTarget));
        body.set('product_id', productId);
        setPending(true);
        setMessage('');
        setAdded(false);

        try {
            const request = cartRequests.then(async () => {
                let response = await submitCart(body);
                // A 419 is sent before the cart changes, so refreshing the session and retrying is safe.
                if (response.status === 419) response = await submitCart(body);
                const result = await response.json();
                if (!response.ok) {
                    setMessage([419, 422].includes(response.status) ? result.message : 'Could not add this item. Please try again.');
                    return;
                }
                setAdded(true);
                window.dispatchEvent(new CustomEvent(cartEvent, {
                    detail: { count: result.cart_count, name, image, quantity: Number(body.get('quantity')) },
                }));
            });
            cartRequests = request.catch(() => {});
            await request;
        } catch {
            setMessage('Could not add this item. Please try again.');
        } finally {
            submitting.current = false;
            setPending(false);
        }
    }

    return (
        <form onSubmit={add} className="flex-1">
            <div className="flex gap-3">
                {showQuantity ? (
                    <>
                        <label htmlFor={id} className="sr-only">Quantity</label>
                        <input type="number" id={id} name="quantity" defaultValue={minimum} min={minimum} max={maximum} required className="field !w-20 text-center" />
                    </>
                ) : <input type="hidden" name="quantity" value={minimum} />}
                <button type="submit" disabled={!ready || pending} aria-busy={pending} data-added={added || undefined}
                    className="btn-primary add-cart-button flex-1 !px-3 !py-2">
                    <Icon name={pending ? 'spinner' : added ? 'check' : 'cart'} />
                    <span>{pending ? 'Adding…' : added ? 'Added' : minimum > 1 && !showQuantity ? `Add ${minimum} to cart` : 'Add to cart'}</span>
                </button>
            </div>
            {message && <p role="alert" className="add-cart-error">{message}</p>}
        </form>
    );
}
