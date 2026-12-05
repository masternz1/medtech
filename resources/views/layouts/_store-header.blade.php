@php
    $navLinks = [
        ['Home', route('home'), 'home'],
        ['Equipment', route('products.index'), 'products.*'],
        ['Categories', route('categories.index'), 'categories.*'],
        ['Brands', route('brands.index'), 'brands.*'],
        ['Services', route('services.index'), 'services.*'],
        ['About us', route('about'), 'about'],
        ['Contact', route('contact'), 'contact'],
    ];
@endphp

<div class="utility-bar">
    <div class="shell utility-inner">
        <span>Lagos, Nigeria</span>
        <div class="flex items-center gap-5">
            @if($phoneDigits)<a class="hidden sm:inline" href="tel:{{ $phoneDigits }}">{{ $company['phone'] }}</a>@endif
            <a href="{{ route('orders.track') }}">Track an order</a>
            <a class="hidden sm:inline" href="{{ route('faq') }}">Help &amp; FAQ</a>
        </div>
    </div>
</div>

<header class="store-header">
    <div class="shell">
        <div class="header-main">
            <a href="{{ route('home') }}" class="store-wordmark" aria-label="{{ $company['name'] }} home">
                <span class="store-mark"><x-ecommerce-icon name="logo" /></span>
                <span><strong>MedTech</strong><small>Distributions Ltd</small></span>
            </a>

            <form action="{{ route('products.index') }}" method="GET" role="search" class="header-search">
                <select name="category" aria-label="Search category">
                    <option value="">All categories</option>
                    @foreach($navCategories as $category)
                        <option value="{{ $category->slug }}" @selected(request('category') === $category->slug)>{{ $category->name }}</option>
                    @endforeach
                </select>
                <input type="search" name="q" value="{{ is_string(request('q')) ? request('q') : '' }}" aria-label="Search equipment" placeholder="Search equipment or model">
                <button type="submit" aria-label="Search"><x-ecommerce-icon name="search" /></button>
            </form>

            <div class="header-actions">
                <div class="account-links">
                    @auth
                        <details class="relative" name="store-header" x-data @click.outside="$el.open = false" @keydown.escape.stop="if ($el.open) { $el.open = false; $refs.toggle.focus() }">
                            <summary x-ref="toggle" class="header-icon" aria-label="Your account"><x-ecommerce-icon name="user" /></summary>
                            <div class="account-popover">
                                <a href="{{ route('dashboard') }}">Dashboard</a>
                                <a href="{{ route('customer.orders.index') }}">My orders</a>
                                <a href="{{ route('customer.quotations.index') }}">My quotations</a>
                                <a href="{{ route('profile.edit') }}">Profile</a>
                                @if(auth()->user()->is_staff)<a href="{{ url('/admin') }}">Admin</a>@endif
                                <form method="POST" action="{{ route('logout') }}">
                                    @csrf
                                    <button class="text-rose-700" type="submit">Log out</button>
                                </form>
                            </div>
                        </details>
                    @else
                        <a class="header-icon" href="{{ route('login') }}" aria-label="Sign in"><x-ecommerce-icon name="user" /></a>
                    @endauth
                    <a class="header-icon" href="{{ route('cart.index') }}" aria-label="Cart, {{ $cartCount }} items">
                        <x-ecommerce-icon name="cart" />
                        @if($cartCount > 0)<span class="cart-count" aria-hidden="true">{{ $cartCount > 99 ? '99+' : $cartCount }}</span>@endif
                    </a>
                </div>

                <details class="navigation-mobile" name="store-header" x-data @click.outside="$el.open = false" @keydown.escape.stop="if ($el.open) { $el.open = false; $refs.toggle.focus() }">
                    <summary class="header-icon" x-ref="toggle" aria-label="Menu">
                        <x-ecommerce-icon name="menu" class="menu-open-icon" />
                        <x-ecommerce-icon name="close" class="menu-close-icon" />
                    </summary>
                    <div class="navigation-popover">
                        <nav class="navigation-links" aria-label="Mobile navigation">
                            @foreach($navLinks as [$label, $href, $pattern])
                                <a href="{{ $href }}" @if(request()->routeIs($pattern)) aria-current="page" @endif>{{ $label }}</a>
                            @endforeach
                            <a href="{{ route('orders.track') }}">Track an order</a>
                            <a href="{{ route('faq') }}">Help &amp; FAQ</a>
                            <a href="{{ route('quotations.create') }}" class="navigation-quote">Request a quote</a>
                        </nav>
                    </div>
                </details>
            </div>
        </div>

        <div class="navigation-desktop">
            <nav class="navigation-links" aria-label="Main navigation">
                @foreach($navLinks as [$label, $href, $pattern])
                    <a href="{{ $href }}" @if(request()->routeIs($pattern)) aria-current="page" @endif>{{ $label }}</a>
                @endforeach
                <a href="{{ route('quotations.create') }}" class="navigation-quote">Request a quote</a>
            </nav>
        </div>
    </div>
</header>
