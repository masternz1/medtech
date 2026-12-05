# Deploy MedTech on Hostinger Web or Cloud

The Express entry file serves both the Next.js storefront and the backend. Deploy one Node.js website from GitHub.

## 1. Choose the database

Keep the current PostgreSQL or MySQL database to retain existing accounts, orders, quotations and catalog data. Back it up before the first Express startup. If you create a new MySQL database in hPanel, it starts empty and Express creates the application tables. Switching from PostgreSQL to MySQL requires a separate data transfer.

Set DATABASE_URL to the database connection string. Use the connection settings and TLS options required by your database provider. A production SQLite option requires SQLITE_PATH to point to a writable, persistent location outside the managed build directory.

## 2. Import the GitHub repository

In hPanel, open **Websites → Create site → Web App → Import your Git repository**. Select the branch containing the Express migration and use these settings.

| hPanel setting | Value |
| --- | --- |
| Framework preset | Other or custom Node.js server |
| Node.js version | 24 |
| Package manager | npm |
| Root directory | Repository root |
| Build command | npm run build |
| Output directory, if required | frontend/.next |
| Entry file | server.mjs |
| Start command, if shown | npm start |

Keep the repository root as the runtime root. The entry file loads the backend source, database schema and public images from the repository alongside the Next.js build. [Hostinger Node.js setup](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/)

## 3. Set environment variables

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | Existing or new database connection string |
| PUBLIC_ORIGIN | Public HTTPS storefront URL without a path |
| TRUST_PROXY | Set to 1 when hPanel places one trusted reverse proxy in front of the app. Leave 0 for a direct local connection |
| SMTP_URL and MAIL_FROM | Email verification and password resets |
| PAYSTACK_SECRET_KEY and FLUTTERWAVE_SECRET_KEY | Optional payment providers. Start with provider test keys |
| DEFAULT_CURRENCY and VAT_RATE | Store currency and tax rate |
| PUBLIC_MEDIA_PATH | Optional absolute path for migrated uploads |
| PUBLIC_MEDIA_BASE_URL | Optional HTTPS base URL for existing public object storage |

Use the port assigned by Hostinger. Store secret values in hPanel environment variables. [Hostinger environment variables](https://www.hostinger.com/support/how-to-edit-or-add-environment-variables-after-deployment/)

## 4. Verify the deployment

Open /up to verify that Express can reach the database. Check the catalog, cart, guest checkout, account sign-in, and /admin. Existing staff can sign in with their current credentials. For an empty database, create the first administrator from a local terminal using npm run db:admin with DATABASE_URL pointed at that database. Add real inventory and delivery methods before accepting orders.

Verify real mail delivery and run provider sandbox payments before enabling live payments. When moving from Laravel, customers sign in again and request new verification or password-reset links if they have older ones.
