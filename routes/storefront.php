<?php

use App\Http\Controllers\StorefrontController;
use Illuminate\Support\Facades\Route;

Route::get('/layout', [StorefrontController::class, 'layout']);
Route::get('/home', [StorefrontController::class, 'home']);
Route::get('/products', [StorefrontController::class, 'products']);
Route::get('/products/{slug}', [StorefrontController::class, 'product']);
Route::get('/categories', [StorefrontController::class, 'categories']);
Route::get('/brands', [StorefrontController::class, 'brands']);
Route::get('/services', [StorefrontController::class, 'services']);
Route::get('/services/{slug}', [StorefrontController::class, 'service']);
Route::get('/faq', [StorefrontController::class, 'faq']);
Route::get('/about', [StorefrontController::class, 'about']);
