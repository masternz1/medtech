<?php

namespace App\Providers;

use App\Services\CartService;
use App\Services\StorefrontContent;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(CartService::class, fn () => new CartService());
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Implicitly grant "super_admin" role all permissions
        Gate::before(function ($user, $ability) {
            return $user->hasRole('super_admin') ? true : null;
        });

        // Share common data with public layout and header
        View::composer('*', function ($view) {
            // Computed once per request, then reused by every view (child pages, partials and layouts).
            static $shared = null;
            if ($shared !== null) {
                $view->with($shared);
                return;
            }

            $cartCount = 0;
            if (Schema::hasTable('carts')) {
                try {
                    $cartCount = app(CartService::class)->getItemCount();
                } catch (\Throwable $e) {
                    $cartCount = 0;
                }
            }

            $shared = app(StorefrontContent::class)->shared() + ['cartCount' => $cartCount];

            $view->with($shared);
        });
    }
}
