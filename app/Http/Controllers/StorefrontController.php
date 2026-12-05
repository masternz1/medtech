<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Services\CartService;
use App\Services\StorefrontContent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StorefrontController extends Controller
{
    public function layout(StorefrontContent $content): JsonResponse
    {
        $data = $content->shared();

        return response()->json([
            'company' => $data['company'],
            'categories' => $data['navCategories']->map->only(['name', 'slug']),
        ]);
    }

    public function session(Request $request, CartService $cart): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'token' => $request->session()->token(),
            'cartCount' => $cart->getItemCount(),
            'user' => $user ? ['name' => $user->name, 'staff' => $user->is_staff] : null,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function home(HomeController $controller): JsonResponse
    {
        $data = $controller->index()->getData();
        $products = $data['featuredProducts']->take(8)->loadMissing('images');

        return response()->json([
            'categories' => $data['featuredCategories']->map->only(['name', 'slug', 'image']),
            'products' => $products->map($this->productCard(...)),
            'banners' => $data['heroBanners']->map->only(['id', 'title', 'subtitle', 'image', 'link_url', 'link_text']),
        ]);
    }

    public function products(Request $request, ProductController $controller): JsonResponse
    {
        $data = $controller->index($request)->getData();
        $page = $data['products'];

        return response()->json([
            'products' => $page->getCollection()->loadMissing('images')->map($this->productCard(...)),
            'page' => $page->currentPage(),
            'lastPage' => $page->lastPage(),
            'firstItem' => $page->firstItem(),
            'lastItem' => $page->lastItem(),
            'total' => $page->total(),
            'categories' => $data['categories']->map->only(['name', 'slug', 'products_count']),
            'brands' => $data['brands']->map->only(['name', 'slug', 'products_count']),
            'currentCategory' => $data['currentCategory']?->only(['name', 'description']),
            'currentBrand' => $data['currentBrand']?->only(['name', 'description']),
            'sort' => $data['sort'],
        ]);
    }

    public function product(ProductController $controller, string $slug): JsonResponse
    {
        $data = $controller->show($slug)->getData();
        $product = $data['product'];

        return response()->json([
            'product' => $this->productCard($product) + $product->only([
                'sku', 'model_number', 'short_description', 'description', 'features',
                'warranty_info', 'meta_title', 'meta_description',
            ]) + [
                'inStock' => $product->isInStock(),
                'availableStock' => $product->available_stock,
                'images' => $product->images->map->only(['id', 'url', 'alt_text']),
            ],
            'specifications' => $data['specificationsByGroup']->map(
                fn ($specs, $group) => ['name' => (string) $group, 'items' => $specs->map->only(['id', 'label', 'value'])]
            )->values(),
            'related' => $data['relatedProducts']->loadMissing(['category', 'images'])->map($this->productCard(...)),
        ]);
    }

    public function categories(CategoryController $controller): JsonResponse
    {
        return response()->json($controller->index()->getData()['categories']->map(fn ($category) =>
            $category->only(['name', 'slug', 'description', 'image', 'products_count']) + [
                'children' => $category->children->map->only(['name', 'slug', 'products_count']),
            ]
        ));
    }

    public function brands(BrandController $controller): JsonResponse
    {
        return response()->json($controller->index()->getData()['brands']
            ->map->only(['name', 'slug', 'logo', 'description', 'products_count']));
    }

    public function services(PageController $controller): JsonResponse
    {
        return response()->json($controller->services()->getData()['services']
            ->map->only(['title', 'slug', 'description']));
    }

    public function service(PageController $controller, string $slug): JsonResponse
    {
        $data = $controller->service($slug)->getData();

        return response()->json([
            'service' => $data['service']->only(['title', 'slug', 'description']),
            'otherServices' => $data['otherServices']->map->only(['title', 'slug']),
        ]);
    }

    public function faq(PageController $controller): JsonResponse
    {
        return response()->json($controller->faq()->getData()['faqsByCategory']->map(
            fn ($faqs, $category) => ['name' => (string) $category, 'items' => $faqs->map->only(['id', 'question', 'answer'])]
        )->values());
    }

    public function about(PageController $controller, StorefrontContent $content): JsonResponse
    {
        return response()->json([
            'text' => $content->shared()['siteSettings']['about_text'] ?? null,
            'testimonials' => $controller->about()->getData()['testimonials']
                ->map->only(['id', 'name', 'title', 'organization', 'content']),
        ]);
    }

    private function productCard(Product $product): array
    {
        return $product->only(['id', 'name', 'slug', 'is_new', 'price', 'compare_price']) + [
            'brand' => $product->brand?->only(['name', 'slug']),
            'category' => $product->category?->only(['name', 'slug']),
            'image' => $product->primary_image_url,
            'priceLabel' => $product->formatted_price,
            'quoteOnly' => $product->isQuoteOnly(),
        ];
    }
}
