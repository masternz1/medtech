<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="h-full">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="theme-color" content="#0f2d47">

    <title>@yield('title', $company['name'] . ' | Medical equipment dealers in Lagos')</title>
    <meta name="description" content="@yield('meta_description', 'Dealers in all types of medical equipment: ultrasound systems, CT scanners, X-ray machines, ventilators, vital sign monitors, dialysis machines, analyzers, MRI and mammography. Based in Lagos, Nigeria.')">

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">

    @vite(['resources/css/app.css', 'resources/css/storefront.css', 'resources/js/app.js'])
    @livewireStyles
</head>
@php
    $phoneDigits = $company['phone'] ? preg_replace('/[^+\d]/', '', $company['phone']) : null;
@endphp
<body class="storefront flex min-h-full flex-col antialiased selection:bg-brand-600 selection:text-white">

    <a class="skip-link" href="#main-content">Skip to content</a>
    @include('layouts._store-header')

    {{-- Flash messages --}}
    @if(session('success') || session('error') || session('info') || session('warning'))
        <div class="shell mt-4 space-y-2">
            @if(session('success'))<div role="alert" class="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{{ session('success') }}</div>@endif
            @if(session('error'))<div role="alert" class="border-l-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-900">{{ session('error') }}</div>@endif
            @if(session('info'))<div role="alert" class="border-l-4 border-brand-500 bg-white px-4 py-3 text-sm text-brand-900">{{ session('info') }}</div>@endif
            @if(session('warning'))<div role="alert" class="border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ session('warning') }}</div>@endif
        </div>
    @endif

    <main id="main-content" tabindex="-1" class="flex-1">
        @yield('content')
    </main>

    {{-- Footer --}}
    <footer class="store-footer">
        <div class="shell py-8 sm:py-14">
            <div class="grid gap-7 text-sm sm:grid-cols-2 lg:grid-cols-12">
                <div class="sm:col-span-2 lg:col-span-4">
                    <div class="flex items-center gap-2.5">
                        <svg class="h-9 w-9 text-gold-400" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h10v11h11v10H25v11H15V25H4V15h11z"/><path d="M10 20h5l2.5-5 4 10 2.5-5h6" stroke-width="1.8" stroke-linecap="round"/></svg>
                        <span class="leading-none"><span class="block font-display text-xl font-bold text-white">MedTech</span><span class="mt-1 block text-xs font-bold tracking-[.12em] text-gold-300">DISTRIBUTIONS LTD</span></span>
                    </div>
                    <p class="mt-6 max-w-sm leading-loose text-white/70">{{ $company['name'] }} deals in all types of medical equipment: ultrasound, CT, X-ray, MRI, mammography, ventilators, monitors, dialysis machines and laboratory analyzers.</p>
                </div>

                <div class="lg:col-span-3">
                    <h3 class="mb-6 font-bold text-white">Visit or contact us</h3>
                    <ul class="space-y-4 text-white/70">
                        <li><span class="block text-xs font-bold text-white/50">WAREHOUSE</span>{{ $company['address'] }}</li>
                        @if($company['phone'])<li><a href="tel:{{ $phoneDigits }}" class="hover:text-white">{{ $company['phone'] }}</a></li>@endif
                        @if($company['email'])<li><a href="mailto:{{ $company['email'] }}" class="break-all hover:text-white">{{ $company['email'] }}</a></li>@endif
                        @if($company['hours'])<li>{{ $company['hours'] }}</li>@endif
                    </ul>
                </div>

                <div class="lg:col-span-2">
                    <h3 class="mb-6 font-bold text-white">Equipment</h3>
                    <ul class="space-y-4 text-white/70">
                        @foreach($navCategories->take(6) as $c)<li><a href="{{ route('products.index', ['category' => $c->slug]) }}" class="hover:text-white">{{ $c->name }}</a></li>@endforeach
                        <li><a href="{{ route('categories.index') }}" class="font-bold text-gold-300 hover:underline">All categories</a></li>
                    </ul>
                </div>

                <div class="lg:col-span-3">
                    <h3 class="mb-6 font-bold text-white">Information</h3>
                    <ul class="space-y-4 text-white/70">
                        <li><a href="{{ route('quotations.create') }}" class="hover:text-white">Request a quote</a></li>
                        <li><a href="{{ route('orders.track') }}" class="hover:text-white">Track an order</a></li>
                        <li><a href="{{ route('services.index') }}" class="hover:text-white">Installation and servicing</a></li>
                        <li><a href="{{ route('faq') }}" class="hover:text-white">FAQ</a></li>
                        <li><a href="{{ route('terms') }}" class="hover:text-white">Terms of supply</a></li>
                        <li><a href="{{ route('privacy') }}" class="hover:text-white">Privacy policy</a></li>
                    </ul>
                </div>
            </div>
        </div>
        <div class="border-t border-slate-200 text-sm text-slate-500">
            <div class="shell flex flex-col items-center justify-between gap-2 py-6 text-center sm:flex-row sm:text-left">
                <p>&copy; {{ date('Y') }} {{ $company['name'] }}. All rights reserved.</p>
                <p>Payments by card or bank transfer through Paystack and Flutterwave</p>
            </div>
        </div>
    </footer>

    @livewireScripts
</body>
</html>
