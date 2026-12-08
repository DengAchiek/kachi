# KACHI storefront audit

**Reviewed:** 8 December 2026

**Scope:** Existing source, server routes, configuration, and a production build. This report excludes production traffic, live PayPal transactions, deployment configuration, and secrets.

## Existing application

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, and React Router. The storefront already has a responsive luxury visual style, home and collection pages, product details, cart, customer account, and not-found route.
- **Backend:** A Node HTTP server provides accounts, analytics, catalog and store settings, promotions, checkout, orders, uploads, and admin APIs.
- **Persistence:** There is no SQL database or schema. Local deployments store JSON/JSONL files and uploaded media. The Cloudflare adapter stores files in SQLite-backed Durable Object storage. Login sessions and rate-limit counters are held in server memory, so the current deployment is designed for one server instance.
- **Payments:** PayPal Orders API checkout, server-side capture, verified webhooks, and full refunds are implemented. Checkout is intentionally disabled until credentials, supported currency, and shipping are configured.
- **Security already present:** Salted scrypt password hashes, HttpOnly/SameSite cookies, production Secure cookies, role checks, request-size limits, rate limits, checkout origin checks, server-side price/stock recalculation, and audit records for staff changes.
- **Catalog state:** Seed catalog prices are marked as examples. An admin must set a real price and inventory before the product can be purchased. This avoids presenting the example prices as live offers.

## Findings and priority

### Critical before accepting live orders

1. Configure PayPal live credentials, webhook ID, public HTTPS origin, shipping zones, tax, and a merchant-supported currency. The checked environment has no PayPal credentials, so live checkout cannot be activated yet.
2. Replace or confirm every seed product, price, inventory count, image, shipping promise, and policy. Keep products unavailable until those values are verified.
3. Keep the server single-instance. Moving to multiple instances requires shared session and rate-limit storage as well as a concurrency-safe data store.
4. Add a repeatable automated test suite for auth, roles, checkout, payment callbacks, inventory, and production routing. The project currently has no test script.

### High priority

- The requested M-Pesa and direct Visa/Mastercard options are not configured. The earlier payment-provider choice for this project was PayPal. M-Pesa needs an authorized provider/Daraja app, credentials, and callback configuration; card acceptance depends on the merchant's PayPal setup or an additional provider.
- Checkout requires a customer account; guest checkout is not implemented. Order history and reviews rely on that account identity.
- Delivery status is updated manually. There is no carrier integration, delivery estimate service, pickup-point selector, email/SMS notification service, cancellation flow, or customer return/refund request workflow.
- Catalog persistence is file-backed rather than a transactional relational database. Order updates are serialized in-process, but the overall application is not designed for concurrent server instances.
- The analytics are useful for visits and product interest, but do not yet provide full conversion attribution, cart-abandonment recovery, or customer acquisition/retention reporting.

### Medium priority

- No newsletter provider, loyalty/referral program, downloadable receipts, product availability notifications, or customer notification preferences are connected.
- Product discovery has category, price, availability, and sort controls. It does not yet include brand/rating filters, newest/popularity signals, or fuzzy ranking on the full collection results page. Typo-tolerant matches are offered as suggestions when the search box has a close match.
- Accessibility and responsive styles exist, but should be validated with real mobile devices, keyboard-only journeys, and assistive technology before launch.
- No PWA/offline support or separate light/dark theme is configured. The existing visual system is a deliberate light luxury storefront.

### Not applicable to the current business model

Seller onboarding, seller verification, commissions, payouts, and seller dashboards are marketplace features. KACHI is currently structured as one retailer with staff roles, so these should only be added if the business changes into a multi-seller marketplace.

## Improvements implemented in this pass

- Added search suggestions with category/product matches, recent-search history, and close-spelling product suggestions.
- Added collection search, category selection, price range, in-stock filtering, sorting, and incremental product loading.
- Added local saved products, recently viewed products, active promotion messaging, and multi-image product galleries.
- Added saved side-by-side product comparisons for up to four items, with a mobile-safe comparison table and related product shortcuts.
- Hid unverified seed prices and blocked purchase/checkout until server-verified pricing and stock are present.
- Added saved delivery addresses to customer profiles and checkout, including malformed profile payload validation.
- Added purchase-verified customer reviews. A review is held pending until an admin/editor approves it; moderation actions are recorded in the staff audit log.
- Added the admin review queue with pending/approved/rejected counts and approve, reject, restore, and remove actions.

## Verification

- `node --check server/index.mjs` passes.
- `npm run build` passes: TypeScript check, Vite production bundle, and sitemap generation (22 URLs).
- Twenty isolated loopback API smoke checks pass across storefront routing, customer registration/login, saved profile handling, verified-review gating and moderation, admin role protection, and audit logging.
- No live payment or external carrier workflow was exercised because those require merchant/provider credentials.

## Next steps

1. Set up PayPal sandbox credentials and confirm checkout with a verified product and configured shipping zone; then configure live credentials and webhook after merchant approval.
2. Choose an M-Pesa gateway and complete its sandbox callback flow if Kenyan mobile money is required. Keep PayPal as a separately selectable payment option.
3. Add account-bound cancellation/return requests and customer order tracking, then connect transactional email or SMS.
4. Build automated API and browser journeys, followed by keyboard and screen-reader checks.
5. Revisit persistence and session storage before any multi-instance deployment.
