<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Setting;
use Illuminate\Support\Facades\Schema;

class StorefrontContent
{
    public function shared(): array
    {
        $settings = Schema::hasTable('settings') ? Setting::pluck('value', 'key')->all() : [];
        $categories = Schema::hasTable('categories')
            ? Category::active()->topLevel()->withCount('products')->orderBy('sort_order')->take(10)->get()
            : collect();

        $placeholders = ['', 'MedEquip Pro', '+234 000 000 0000', 'info@medequippro.com', 'info@yourdomain.com', 'Victoria Island, Lagos, Nigeria', 'Your Company Name'];
        $pick = function (string $key, ?string $default = null) use ($settings, $placeholders) {
            $value = trim((string) ($settings[$key] ?? ''));
            return in_array($value, $placeholders, true) ? $default : $value;
        };

        return [
            'siteSettings' => $settings,
            'navCategories' => $categories,
            'company' => [
                'name' => $pick('company_name', 'MedTech Distributions Ltd'),
                'tagline' => $pick('company_tagline', 'Dealers in all types of medical equipment'),
                'phone' => $pick('company_phone'),
                'whatsapp' => $pick('company_whatsapp'),
                'email' => $pick('company_email'),
                'address' => $pick('company_address', 'Bethel Ultra Modern Plaza, Stes 113/107, 117 Shasha Rd, Doremeta Bus Stop, Akowonjo, Lagos'),
                'hours' => $pick('business_hours'),
            ],
        ];
    }
}
