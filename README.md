# PRETTYWE

*A Little Magic in Every Detail.* A feminine fashion and lifestyle store for India, built with Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, PostgreSQL + Prisma 7 and Razorpay.

## Status

| Phase | State |
|---|---|
| 1. Design system, navigation, homepage, animations | Done |
| 2. Catalogue, search, filters, product pages, wishlist, bag | Done |
| 3a. Database, guest checkout, stock reservation, Razorpay, webhooks, coupons, order page, emails | Done (needs your Razorpay keys for a live test) |
| 3b. Customer accounts, order history, saved addresses, wishlist sync | Not started |
| 4. Admin dashboard | Not started |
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
```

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
src/app/checkout, src/app/order/[id]       checkout UI and order status page
src/config/business.ts                     owner decisions (TODO_OWNER = unknown, hidden in the UI)
tests/unit, tests/integration, tests/e2e
```
