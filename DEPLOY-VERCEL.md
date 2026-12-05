# Deploy the MedTech storefront to Vercel

Vercel builds the Next.js storefront. The Express backend runs on a Node.js host such as Hostinger and serves the catalog API, accounts, cart, checkout, administration, and downloads. Next.js forwards these routes so a shopper stays on the storefront domain.

## 1. Deploy Express

Follow the [Hostinger deployment guide](DEPLOY-HOSTINGER.md) or run the same Node.js app on another host. Use a persistent database and confirm that the backend's HTTPS URL returns JSON with "status": "ok" at /up.

Set PUBLIC_ORIGIN on Express to the public storefront domain shoppers will use. Express uses it to generate verification, reset and payment callback URLs. Keep database credentials, mail settings and payment keys on the Express host.

## 2. Configure the Vercel project

1. Connect the GitHub repository and deploy the branch containing this guide. The older code on main uses the legacy Laravel setup.
2. Set Root Directory to the repository root. Use the Next.js framework preset. The repository's vercel.json sets the build command to npm run build:vercel and the output directory to frontend/.next. Clear any conflicting legacy overrides in Vercel.
3. Add MEDTECH_BACKEND_ORIGIN to each environment you deploy, including Preview if needed. Use the Express server's HTTPS origin, such as https://backend.example.com, with no path. Use a separate origin from the Vercel storefront so requests cannot loop back.
4. Create a new deployment from the updated Git commit. Each deployment URL refers to its own build.

## 3. Verify the new deployment

Open the new deployment URL. Check that the catalog renders. Add an item to the cart, then open checkout and verify the cart contents remain available on the same hostname.

A runtime error naming /var/task/launcher.launcher means Vercel could not import that deployment's function entry point. A successful new build should use the Next.js preset without the legacy PHP function. If a new deployment still fails, compare the deployed Git commit, framework preset, build logs and runtime logs. [Vercel project configuration](https://vercel.com/docs/project-configuration) · [Function invocation errors](https://vercel.com/docs/errors/function_invocation_failed)
