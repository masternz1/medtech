# MedTech Distributions

Next.js renders the storefront. Express serves the catalog API, accounts, carts, checkout, quotations, PDF downloads and staff administration. Both run in one Node.js process under the same origin.

## Run locally

Use Node.js 24 or a supported Node.js version specified in package.json.

```sh
npm ci
npm run dev
```

Open [the storefront](http://localhost:3000). For environment overrides, copy .env.node.example to .env.node. Development uses SQLite when DATABASE_URL is empty. On the first start, it copies the existing local Laravel SQLite file named postgres into storage/app/medtech.sqlite if present. Set SQLITE_PATH to a separate file to start with an empty catalog.

Existing products, categories, services, orders, quotations, customer accounts and roles can be retained by connecting Express to the existing database. Browser sessions and email links issued by Laravel use a different format. Sign in again and request a new email link when needed.

## Data and administration

Set DATABASE_URL to the PostgreSQL or MySQL connection string. For a new database, Express creates the store tables on startup. An existing compatible database receives two additional tables for Express sessions and account tokens. Keep a backup before connecting a new release to a live database.

Existing staff accounts keep their assigned roles. For a new installation, set BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD and optionally BOOTSTRAP_ADMIN_NAME in the local environment and run:

```sh
npm run db:admin
```

Open /admin to manage products, inventory, categories, brands, orders, quotations, enquiries and delivery methods. The Express admin is independent of Filament. Product images accept a URL or a file path in your public media directory. If moving hosts, copy public media files separately and set PUBLIC_MEDIA_PATH to that directory.

## Test and build

```sh
npm run test:backend
npm run build
npm start
```

Production requires DATABASE_URL or an explicit SQLITE_PATH on a persistent volume. Configure PUBLIC_ORIGIN, SMTP and payment provider keys before using registration and online payments in production.

See [the Hostinger deployment guide](DEPLOY-HOSTINGER.md) for the single-app GitHub setup. The previous Laravel source remains available for historical reference and database recovery.
For a Vercel storefront backed by a separately hosted Express app, see [the Vercel deployment guide](DEPLOY-VERCEL.md).
