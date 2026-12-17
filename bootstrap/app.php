<?php

use App\Http\Middleware\TrustStorefrontProxy;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Support\Facades\Route;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function () {
            Route::prefix('storefront-data')->group(base_path('routes/storefront.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->replace(TrustProxies::class, TrustStorefrontProxy::class);
        $middleware->trustHosts(at: fn () => array_map(
            fn ($host) => '^'.preg_quote($host, '/').'$',
            array_filter([parse_url(config('app.url'), PHP_URL_HOST), config('storefront.backend_host')]),
        ), subdomains: false);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
