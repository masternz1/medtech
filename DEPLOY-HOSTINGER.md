# Deploy MedTech on Hostinger Web or Cloud

MedTech uses two services. The Next.js web app owns the customer-facing domain. Laravel serves the catalog data, accounts, checkout, PDFs and admin behind it. Both services can use the same GitHub branch.

## 1. Bring up Laravel first

Create a PHP site or subdomain for Laravel, for example `backend.example.com`. Check out the release branch on the PHP host, outside the existing site's public directory. Set the PHP site's document root to the checkout's `public/` directory. If hPanel fixes the document root, ask Hostinger how to map that PHP site to `public/`. Publishing the repository root would expose private application files.

Use PHP 8.3 or newer with the extensions identified by Composer. Hostinger Web and Cloud include MySQL. If preserving a PostgreSQL database, verify that the PHP service has `pdo_pgsql` and can reach the external database before using it. A fresh MySQL database does not contain the existing PostgreSQL data. [Hostinger database support](https://www.hostinger.com/support/which-databases-and-data-tools-are-supported-at-hostinger/)

Copy `.env.example` to `.env` on the server and configure these values with your actual domains and database:

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_KEY=
APP_URL=https://shop.example.com
STOREFRONT_BACKEND_HOST=backend.example.com
STOREFRONT_PROXY_TOKEN=
SESSION_SECURE_COOKIE=true
SESSION_DOMAIN=null
SESSION_DRIVER=file
DB_CONNECTION=mysql
```

Use the actual `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` values. If you are using external PostgreSQL set `DB_CONNECTION=pgsql` and keep TLS enabled. Set the same randomly generated `STOREFRONT_PROXY_TOKEN` on both services. PHP can generate a token with `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"`. Keep it server-side, without a `NEXT_PUBLIC_` prefix. Configure real mail and payment credentials before enabling those workflows.

From the private Laravel checkout, run these commands in order. Use `composer2` on Hostinger if `composer` selects Composer 1.

```sh
composer2 install --no-dev --optimize-autoloader
composer2 check-platform-reqs --no-dev
php artisan key:generate --force
php artisan migrate --force
php artisan storage:link
php artisan optimize
```

Generate an app key only when setting up a new installation with an empty key. Keep an existing installation's private key across redeployments unless it needs rotation. If an existing install used the old key published in the example file, rotate it before launch. Back up an existing database before applying migrations.

To provision the first administrator, run `php artisan db:seed --class=RoleSeeder --force`, create the account with `php artisan make:filament-user`, and grant access with `php artisan storefront:grant-admin you@example.com`. For a fresh database, add the catalog in the admin and populate `shipping_methods` with your actual delivery services and rates before enabling checkout.

If you edit Blade styles, rebuild them with `npm ci` and `npm run build:laravel` on a machine with Node.js. Deploy the generated `public/build/` directory with the PHP app. The repository includes the current Blade build.

Check that `https://backend.example.com/up` returns a successful response and `https://backend.example.com/storefront-data/layout` returns the expected company and catalog data.

## 2. Connect the GitHub branch to Next.js

In hPanel use **Websites → Create site → Web App → Import your Git repository**. Select `masternz1/medtech` and the release branch.

| Setting | Value |
| --- | --- |
| Framework preset | Next.js, server-side |
| Node.js | 24 |
| Root directory | Repository root (`./`) |
| Package manager | npm |
| Build command | `npm run build` |
| Output directory | `frontend/.next` |
| Start command, if shown | `npm run start` |
| Environment variable | `LARAVEL_BACKEND_URL=https://backend.example.com` |
| Environment variable | `STOREFRONT_PROXY_TOKEN` using the same secret as Laravel |

`LARAVEL_BACKEND_URL` must be set before the Next.js build, because it is used for the proxy routes. Redeploy the app if that URL changes. [Hostinger GitHub setup](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) · [Custom app output in monorepos](https://www.hostinger.com/support/how-to-deploy-monorepos-with-npm-yarn-or-pnpm-on-hostinger/)

Test the live storefront's catalog, search, session, cart, checkout, sign-in and admin redirect. Use payment provider test credentials and the provider dashboards to verify successful and unsuccessful payments before enabling live payments. Enable automatic deployment only on the branch you want Hostinger to publish.
