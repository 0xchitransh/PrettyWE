# PRETTYWE

*A Little Magic in Every Detail.* A feminine fashion and lifestyle store for India, built with Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, PostgreSQL + Prisma 7 and Razorpay.

## Status

| Phase | State |
|---|---|
| 1. Design system, navigation, homepage, animations | Done |
| 2. Catalogue, search, filters, product pages, wishlist, bag | Done |
| 3a. Database, guest checkout, stock reservation, Razorpay, webhooks, coupons, order page, emails | Done (needs your Razorpay keys for a live test) |
| 3b. Customer accounts, order history, saved addresses, wishlist sync, returns | Done (API + account page) |
| 4. Admin backend (orders, refunds, stock, products, coupons, service areas) | Done (API + screens at /admin) |
| 5. Launch hardening | Partly done |

All products are demo items until you add real ones (`npm run db:remove-demo` deletes them).

## Run locally

Requires Node 20.9+ and Docker.

```bash
npm install
npm run db:up            # PostgreSQL in Docker (ports 55432 dev, 55433 test)
cp .env.example .env     # then fill in; see comments in the file
npm run db:migrate       # apply migrations
npm run db:seed          # load the demo catalogue
npm run dev              # http://localhost:3000
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='12+ character passphrase' npm run admin:create
```

## Real product photos
Products start with illustrated placeholders. To attach your own photos:
1. Put files in `public/products/<product-slug>/` named `1.jpg`, `2.jpg`, ... (first is the main image). Find slugs with `npm run photos:apply -- --list`.
2. Run `npm run photos:apply` (add `--dry` to preview, `--mark-real` to also remove the "Demo" label).
3. Restart the server, or wait up to an hour for cached pages to refresh. Re-seeding keeps attached photos.
New products created in `/admin` can point at a `/products/...` file or an https URL from an allowed host.
Use photos you own or are licensed to use. Aim for portrait 4:5, at least 1200 px wide, under 1.5 MB.
### Importing a whole catalogue with branded photos
`npm run catalog:import -- --feed <products.json> --images <image folder>` loads a Shopify-style product feed and its photos as real (non-demo) products. Each photo is cropped to 4:5, colour-graded and given a small PRETTYWE wordmark, and `public/brand/` gets the hero, category and collection art. It is safe to re-run: stock is only set when a variant is first created. Add `--dry` to preview and `--force` to re-render photos. Products with a price of 0 or no photos are skipped and listed. Material, care, country of origin, GST and HSN stay "To be confirmed" until you fill them in; `npm run preflight` lists them.
The demo products stay until you run `npm run db:remove-demo`.
## Checks

```bash
npm run lint
npm run typecheck
npm test                 # unit + integration (integration uses the db-test container)
npm run build
npm run test:e2e         # Playwright against the production build
npm run check            # lint + typecheck + tests + build
```

## Deploying

See [DEPLOY.md](DEPLOY.md). It covers Vercel or Docker hosting, Razorpay setup, webhooks, the reconcile job and a test-mode checklist.

## Where things live

```
prisma/schema.prisma, prisma/migrations/   database schema + migrations (with CHECK constraints)
prisma/seed/                               demo catalogue loader and remover
src/server/services/checkout.ts            order placement, reservations, payment confirmation, refunds, reconcile
src/server/services/webhooks.ts            idempotent Razorpay webhook handling
src/server/payments/                       Razorpay client, signature checks, gateway interface
src/server/services/catalog.ts             cached catalogue reads + live bag pricing
src/app/api/                               checkout, verify, retry, webhook, cron, pincode, health
src/app/api/auth, src/app/api/account      sign-up/in/out, addresses, orders, returns, wishlist sync
src/app/admin                              owner screens: overview, orders, products and stock, coupons
src/app/api/admin                          owner API (admin role required): stats, orders, products, variants, coupons, service areas
src/server/auth/                           password hashing (scrypt), database sessions, role guards
src/server/services/admin.ts               order lifecycle, refunds, stock and catalogue management
src/app/checkout, src/app/order/[id]       checkout UI and order status page
src/config/business.ts                     owner decisions (TODO_OWNER = unknown, hidden in the UI)
tests/unit, tests/integration, tests/e2e
```
