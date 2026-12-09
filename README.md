# KACHI storefront

KACHI is a Vite + React + TypeScript storefront with a small self-hosted Node server for catalog updates and private store analytics.

## Run locally

```bash
npm install
cp .env.example .env
```

Edit `.env` and set a unique `ADMIN_PASSWORD` before opening the admin dashboard. Start both the storefront and its API with:

```bash
npm run dev
```

Open <http://localhost:5173> for the store and <http://localhost:5173/admin> for admin tools. The development server proxies API and uploaded media requests to the local Node server.

After `npm run build`, use `npm run preview` to preview the production build locally; this command starts the API server alongside Vite Preview so account registration and admin tools work there too.

## Admin tools

- **Traffic and sales overview:** recent browser sessions, page views, product interest, orders, and PayPal-confirmed sales, with CSV export and 7/30/90-day ranges.
- **Catalog editor:** update product copy, category, SKU, variants, SEO, prices, inventory, visibility, and product images/videos.
- **Store operations:** edit the homepage hero, shipping zones and free-shipping threshold, tax, contact details, policies, promotions, and discount codes.
- **Orders:** view delivery details, confirmed payments, shipping status, and tracking numbers. Admins can issue full refunds through PayPal.
- **Customer experience:** saved delivery addresses, wishlists, recently viewed products, side-by-side comparison, product gallery images, typo-tolerant search suggestions, and purchase-verified reviews with staff moderation.
- **Team access:** customer, admin, editor, analyst, and fulfillment roles. The server enforces each role's permissions.
- **Account access:** customers can register at `/register` and sign in at `/account`. Public registration always creates a customer account. Admins can create accounts directly or generate a temporary admin registration link from the Accounts panel; each link expires after 24 hours, is not tied to an email address, and can create one account.
- Admin credentials are server-only environment variables: `ADMIN_USERNAME` and `ADMIN_PASSWORD`. Never use a `VITE_` prefix for secrets.

Account records are stored in `data/users.json`; passwords must be at least 8 characters and are stored as salted scrypt hashes, never as plain text. Registration and password recovery requests are rate-limited. To enable email recovery, set `RESEND_API_KEY`, `PASSWORD_RESET_FROM` to a verified Resend sender, and `PUBLIC_APP_URL` to the public HTTPS app origin. Reset links are single-use and expire after 30 minutes. The bootstrap admin credentials (`ADMIN_USERNAME` and `ADMIN_PASSWORD`) are separate from account records and must be changed in the hosting provider's environment settings.

Analytics keep a temporary browser-session identifier, page paths, product slugs, and timestamps. They do not store names, email addresses, IP addresses, or referrers. Activity is retained for up to 90 days. Order and account records are stored separately from anonymous browsing analytics.

## Build and run in production

```bash
npm run build
NODE_ENV=production HOST=0.0.0.0 npm start
```

The Node server serves the `dist/` build, API routes, and uploaded media on port `4173` by default. The Docker image builds the frontend before copying it into the runtime image, so it serves both the storefront and API. Set `API_PORT` to change it. Put it behind HTTPS in production; production session cookies use the `Secure` flag. Keep the `data/` directory on persistent storage and back it up: it contains account records, catalog overrides, analytics history, and uploaded images/videos. The file store is intended for one running server instance; multiple replicas need shared storage or a database.

## Deploy to Cloudflare

The Cloudflare setup serves the Vite storefront from Workers Static Assets and forwards `/api/*` and `/uploads/*` to one Cloudflare Container. Store data and uploaded media are kept in the Container's SQLite-backed Durable Object storage, so the filesystem adapter persists across Container restarts without an R2 subscription. The Container must stay a single instance because the current server uses a file store and in-memory sessions.

Cloudflare Containers require the Workers Paid plan, currently starting at $5 USD/month, plus usage charges above included amounts. A Docker-compatible engine must be running for `wrangler deploy` to build the Container image. The storage adapter chunks data files in Durable Object SQLite; keep the Container configured as a single instance for this store.

1. Install dependencies and sign in to Cloudflare:

   ```bash
   npm ci
   npx wrangler login
   ```

2. Set the deployment secrets. Wrangler prompts for each value. The bootstrap admin username is `admin`; use a long random value for `KACHI_INTERNAL_STORAGE_TOKEN` and a unique password for the initial admin account:

   ```bash
   npx wrangler secret put KACHI_INTERNAL_STORAGE_TOKEN
   npx wrangler secret put ADMIN_PASSWORD
   ```

   PayPal secrets are optional for the initial sandbox setup. Add `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` when ready. For live payments, also run `npx wrangler secret put PAYPAL_WEBHOOK_ID` and `npx wrangler secret put PUBLIC_SITE_URL`, then change `PAYPAL_MODE` in `wrangler.jsonc` to `live`.

3. Set `VITE_SITE_URL` to the final HTTPS domain and deploy:

   ```bash
   VITE_SITE_URL=https://your-store-domain.com npm run deploy:cloudflare
   ```

   For a first deploy to the temporary `workers.dev` address, omit the environment variable, copy the address Wrangler reports, then set `VITE_SITE_URL` to that address and deploy again. The first build uses the repository's example URL for its sitemap and canonical metadata. Attach a custom domain in the Cloudflare dashboard after the first deployment if you have one, then rebuild with that domain.

The Container sleeps after two idle hours, so staff and customers may need to sign in again after it restarts. The initial API request after a sleep waits for the Container to start. Local `data/` files are not included in the Cloudflare image; the Cloudflare store starts empty and saves new data to Durable Object SQLite storage.

## Store notes

- Catalog product details are seeded in `src/data/products.ts`; admin changes are saved as overrides in `data/catalog-overrides.json`.
- Uploaded media lives in `data/uploads/`. Images accept JPG, PNG, and WebP; videos accept MP4 and WebM up to 50 MB each.
- Seed prices are placeholders. A product can be purchased after an admin saves its verified price and inventory quantity. Checkout recalculates prices and stock on the server.
- Customer reviews require a confirmed purchase and remain pending until an admin or editor approves them. Moderation actions appear in the staff activity log.
- Customer delivery addresses are saved only when the customer opts in during checkout and can be removed from the account page.
- PayPal checkout uses the server-side Orders API. Add `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` to `.env`, set `PAYPAL_MODE=sandbox` while testing, and configure shipping rates in the dashboard. Do not put payment credentials in `VITE_` variables.
- This checkout currently accepts USD, EUR, GBP, CAD, and AUD. PayPal currency acceptance also depends on the merchant account's country and receiving preferences; see [PayPal's currency reference](https://developer.paypal.com/reference/currency-codes).
- To receive payment updates and support refunds, register `https://your-store-domain/api/webhooks/paypal` in PayPal and set its webhook ID as `PAYPAL_WEBHOOK_ID`. Subscribe to `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.DENIED`, and `PAYMENT.CAPTURE.REFUNDED`. Before live payments, set `PAYPAL_MODE=live` and `PUBLIC_SITE_URL` to the public HTTPS storefront origin.
- Update `VITE_SITE_URL` and `public/robots.txt` for the production domain.

See [AUDIT.md](./AUDIT.md) for the current capability review, prioritized launch gaps, and next steps.
