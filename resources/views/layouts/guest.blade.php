<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <title>{{ config('app.name', 'MedTech Distributions') }}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
        @vite(['resources/css/app.css', 'resources/css/storefront.css', 'resources/js/app.js'])
    </head>
    <body class="storefront bg-brand-50 antialiased">
        <main class="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center gap-5 px-4 py-6 sm:px-6">
            <a href="/" class="store-wordmark" aria-label="MedTech Distributions home">
                <span class="store-mark"><x-ecommerce-icon name="logo" /></span>
                <span><strong>MedTech</strong><small>Distributions Ltd</small></span>
            </a>

            <div class="panel w-full p-4 sm:p-7">
                {{ $slot }}
            </div>

            <a href="/" class="touch-action text-sm text-slate-600 hover:text-brand-700 hover:underline">Back to the shop</a>
        </main>
    </body>
</html>
