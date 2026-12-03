# MedEquip Pro — Medical Equipment E-Commerce Platform

A medical equipment e-commerce platform with a Next.js storefront, a Laravel backend, and Filament administration.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Laravel 12, PHP 8.3+ |
| Admin Panel | Filament 3 |
| Storefront | Next.js App Router, React, Tailwind CSS |
| Laravel pages | Blade, Livewire 3, Alpine.js, Vite |
| Database | PostgreSQL (Supabase managed) |
| File Storage | Supabase Storage (S3-compatible) |
| Payments | Paystack, Flutterwave |
| Email | Resend |
| RBAC | spatie/laravel-permission |
| PDF | barryvdh/laravel-dompdf |

---

## Requirements

- PHP 8.3+
- Composer 2.x
- Node.js 20.9+ and npm
- PostgreSQL (via Supabase)

---

## Local Development Setup

### 1. Clone the repository
```bash
git clone https://github.com/your-org/medical-web.git
cd medical-web
```

### 2. Install PHP dependencies
```bash
composer install
```

### 3. Install Node dependencies
```bash
npm install
```

### 4. Environment configuration
```bash
cp .env.example .env
php artisan key:generate
```

Edit `.env` with your Supabase credentials and API keys.

### 5. Database setup
Ensure your Supabase PostgreSQL credentials are in `.env`, then:
```bash
php artisan migrate --seed
```

### 6. Create admin user
```bash
php artisan make:filament-user
php artisan storefront:grant-admin you@example.com
```

### 7. Storage link
```bash
php artisan storage:link
```

### 8. Build Laravel assets
```bash
npm run build:laravel
```

### 9. Start the backend and storefront

Start Laravel in one terminal:
```bash
php artisan serve --host=127.0.0.1 --port=8000
```

Start Next.js in another terminal:
```bash
npm run dev
```

Open [the storefront](http://localhost:3000) or [the admin panel](http://localhost:3000/admin). The storefront uses the existing database and products. In Laravel's `.env`, set `APP_URL=http://localhost:3000` so links generated outside an HTTP request use the storefront address.

Next.js connects to Laravel at `http://127.0.0.1:8000` by default. Set `LARAVEL_BACKEND_URL` in `frontend/.env.local` to use another Laravel origin. The homepage, equipment catalogue and detail, category and brand directories, service pages, about page, FAQ, and policy pages render in Next.js. Laravel serves the cart, checkout, payment callbacks, account, quotation, contact, PDF and admin routes through the same public origin.

---

## Environment Variables

See `.env.example` for all required environment variables.

Key variables:
- `DB_*` — Supabase PostgreSQL connection
- `AWS_*` — Supabase Storage (S3-compatible)
- `PAYSTACK_*` — Paystack payment gateway
- `FLUTTERWAVE_*` — Flutterwave payment gateway
- `RESEND_API_KEY` — Resend transactional email

---

## Admin Panel

URL: `/admin`

Default roles:
- Super Admin
- Administrator
- Sales Manager
- Inventory Manager
- Order Manager
- Content Manager

---

## Production Deployment

Deploy Laravel as a separate PHP service with its document root set to `public/`. Build its Blade assets with `npm run build:laravel`. Set Laravel's `APP_URL` to the public Next.js URL and use HTTPS on the public origin. Keep session cookies scoped to the public hostname.

Set `LARAVEL_BACKEND_URL` to the PHP service's reachable origin before running `npm run build` and keep the same value when running `npm run start`. Route public traffic to Next.js so it can serve the React pages and forward Laravel requests on the same domain.

The existing [Vercel guide](DEPLOY-VERCEL.md) covers the standalone Laravel deployment.
The [Hostinger Web and Cloud guide](DEPLOY-HOSTINGER.md) covers the GitHub-connected storefront and its Laravel backend.

---

## Development Phases

- [x] Phase 1: Project Foundation (Laravel 11, Filament 3, Livewire 3, Tailwind, configs)
- [x] Phase 2: Database & Authentication (17 Migrations, 27 Models, 6 Seeders, Breeze Auth & RBAC)
- [x] Phase 3: Public Website (Catalog, Filters, Details, Categories, Brands, Services, RFQ, FAQs, Contact)
- [x] Phase 4: E-Commerce (Cart, Checkout, Paystack, Flutterwave, Bank Transfer, Live Tracking, PDF Invoices)
- [x] Phase 5: Admin Dashboard (Filament 3 Resources for Products, Orders, RFQs, Users, Categories, Brands, Enquiries & Metrics)
- [x] Phase 6: Finalization (Full Test Suite with 35 assertions passing, PDF Proposal/Invoice downloads, documentation)

---

## Security

- Never commit `.env` files
- All payment verifications are server-side
- Paystack and Flutterwave return callbacks verify transactions with the provider API before confirming payment
- Role-based access control enforced throughout

---

## License

Proprietary. All rights reserved.
