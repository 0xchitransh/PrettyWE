# Decisions log

## 2026-12-21: Phases 1 and 2

**Stack.** Next.js 16.5.3 (Turbopack, Cache Components and Partial Prefetching on by default), React 19.3, Tailwind 4.3, Motion 15, Zod 4, Lucide. I read the docs bundled with the installed Next.js version before writing code. They changed several APIs: `preload` replaces `priority` on images, `dynamicParams` is unavailable under Cache Components, and routes stay mounted in `<Activity>`, so drawers and menus close themselves when hidden.

**`@types/node@24`.** It matches the installed Node 24 and fixes a peer conflict with Vitest 5.

**Money is integer paise everywhere.** Discount percentages round down so they never overstate.

**The server prices the bag.** The browser stores only `{ sku, quantity }`. `/api/cart/price` looks up prices and stock on the server, ignores unknown SKUs, caps quantities at stock and flags sold-out lines. Checkout is blocked while a sold-out line remains.

**The catalogue service is the only data access point.** `src/server/services/catalog.ts` reads `demo-data.ts` for now. Phase 3 swaps in PostgreSQL behind the same function signatures.

**Demo imagery.** No licensed photography exists yet, so products use original inline SVG illustrations. They need no network requests and cause no layout shift. Every demo product shows a "Demo" tag, and its page is set to `noindex`. A `photo` image kind (Cloudinary via `next/image`) is ready for real photos.

**Search.** Search runs in-process with typo tolerance (edit distance plus prefix and plural matching). Phase 3 can move it to PostgreSQL `pg_trgm` for scale.

**Filters live in the URL** and are validated with Zod, so links can be shared and survive a refresh. Filtered views set their canonical URL to the unfiltered page.

**Motion.** An inline script in `<head>` sets `html[data-motion]` before first paint, from the visitor's saved choice or their system setting. Decorative CSS animations run only when it is `full`. Butterflies and sparkles animate only `transform` and `opacity`, ignore pointer events, and pause when off screen or when the tab is hidden. There are at most 5 butterflies on desktop and 2 on mobile, placed only over the image composition. Section reveals use scroll-driven CSS, so content never waits on JavaScript. The footer has a "Reduce motion" toggle.

**Drawers use native `<dialog>`.** This gives focus trapping, Escape to close and an inert background.

**No invented policies or claims.** Unknown values render as "To be confirmed", or the feature is hidden. The free-shipping message appears only when a threshold is set. The customer stories section is hidden until genuine reviews exist. The pincode check validates the format but shows no delivery estimate, because there is no courier data yet. Newsletter sign-up validates input but says it isn't live, and stores nothing.

**Header.** The desktop navigation starts at 1280 px. Below that it uses the drawer, because 7 items plus mega-menu toggles don't fit at 1024 px.

## Open items for later phases

- Phase 3: PostgreSQL + Prisma, Better Auth, server-side cart and wishlist with merge on login, checkout, Razorpay (orders API, signature and webhook verification, idempotency), stock reservation, order emails, COD with phone OTP, real pincode serviceability, coupons, rate limiting.
- Phase 5: a Content-Security-Policy with nonces (the motion script and JSON-LD are inline today), Lighthouse runs on real mobile hardware, and error monitoring.
- Owner to confirm: whether prices are GST-inclusive, all `TODO_OWNER` values, and the "Why PRETTYWE" copy before launch.
- Lawyer review: privacy (DPDP Act 2023 and DPDP Rules 2025), terms, shipping, returns, grievance timelines (Consumer Protection (E-Commerce) Rules, 2020), product labelling (Legal Metrology).

## 2026-12-21: Phase 3a (backend, checkout, Razorpay)

**Dodo Payments was rejected.** Its Merchant Acceptance Policy prohibits physical goods. The owner chose Razorpay.

**Database.** PostgreSQL 17 with Prisma ORM 7.10, using the `prisma-client` generator and the `@prisma/adapter-pg` driver adapter. Prisma 8 is still a release candidate. Hand-written `CHECK` constraints mean the database itself refuses negative stock, reserving more than is on hand, or using a coupon past its limit. Order numbers start at PW-100001.

**Catalogue.** Data loads from the database behind `"use cache"` (tag `catalog`, cache life `hours`), so pages stay prerendered. Checkout revalidates the tag when stock changes. Anything that decides money or stock (bag pricing, checkout) reads live rows instead.

**Checkout flow:**
1. The browser sends SKUs, quantities, contact details and address with a per-cart `checkoutKey`.
2. The server prices everything and validates the coupon and pincode.
3. In one transaction it creates the order and reserves stock with a conditional `UPDATE … WHERE stockOnHand - stockReserved >= qty`. It also reserves one coupon use the same way.
4. It creates the Razorpay order.

A repeated click with the same key returns the same order. Reservations last 15 minutes.

**Marking an order paid.** The checkout callback's HMAC is verified first. Then the payment is fetched from Razorpay's API, its amount and order are checked, and it is captured if only authorised. Webhooks are verified against the raw body, and their event IDs are stored so duplicates are skipped. All paths call one `confirmPayment`, which locks the order row and does nothing when the same payment is replayed.

**Edge cases:**
- A second payment on an already-paid order is refunded.
- A late payment after the reservation expired is accepted if stock remains, otherwise refunded.
- The reconcile job (`/api/cron/reconcile`) finds captured payments whose webhook was missed and releases expired reservations.

**Payment gateway seam.** `PaymentGateway` is an interface, so integration tests use an in-memory fake against a real test database. A real Razorpay test payment still needs the owner's keys.

**Shipping.** The fee, free-shipping threshold and "ship to all pincodes" come from environment variables. They are owner decisions, so checkout stays closed while the fee is unset. Serviceability uses the `ServiceArea` table (longest prefix wins), and delivery estimates only come from that table.

**Security:**
- State-changing APIs require a same-origin `Origin` header (CSRF defence).
- Request bodies are size-capped and validated with Zod.
- Login and checkout routes are rate-limited in memory. On serverless hosting this limiter is per instance, so it should move to a shared store when traffic grows.
- Guests view their order through a random token. Only its SHA-256 hash is stored.

**Email.** Order confirmations go through Resend. When it isn't configured, nothing is sent, and the order's event log records "NOT sent".

**Known follow-ups:**
- The homepage HTML is about 550 KB uncompressed, mostly from repeated inline demo SVGs. Real photos via `next/image` will shrink it. Measure in Phase 5.
- The `pg` driver logs a deprecation warning during concurrent tests.
- Accounts, admin, COD and invoices are not built yet.

## 2026-12-23: Phase 3b and admin backend
**Own auth instead of Better Auth.** The earlier plan named Better Auth. Email and password sign-in with database sessions is about 100 lines on Node's built-in `scrypt`, adds no dependency, and keeps sessions in our own PostgreSQL. Cookie `pw_session` is httpOnly, SameSite=Lax and Secure in production. Only the SHA-256 of the token is stored. Unknown emails are checked against a dummy hash so timing doesn't reveal which emails exist. Login is rate limited per IP and per email. Switch to Better Auth later if social login or passkeys are wanted.
**No email verification or password reset yet.** Both need the email provider (Resend keys). Because emails aren't verified, old guest orders are NOT attached to a new account with the same email. Only orders placed while signed in appear in the account. Guests keep using the link in their confirmation email.
**Wishlist sync.** The browser list is merged into the account on sign-in and when the account page opens. Later toggles on other pages stay local until the next merge.
**Admin is an API with a role check.** Every `/api/admin/*` route needs a session with role ADMIN, and mutations also need a same-origin request and are rate limited. Create the owner with `npm run admin:create` (password from the environment). Screens at `/admin` (overview, orders, products and stock, coupons) call the same API. Pincodes and the newsletter list are API-only.
**Order lifecycle for staff.** Staff may pack, ship (courier and tracking number required), deliver, cancel (confirmed or packed only), mark returned and refund. Payment states stay owned by checkout, so staff can't mark an unpaid order paid. Cancelling a paid order restocks it and refunds the payment. If Razorpay is down, the order stays `cancelled` with the payment still `CAPTURED`, and the refund can be retried. A refund first flips the payment to `REFUND_PENDING` with a conditional update, so two clicks create one refund. A returned order is restocked on the assumption the items are sellable; correct stock by hand if not.
**Stock edits can't oversell.** Setting stock below what checking-out customers currently hold is refused.
**Newsletter** now stores the address and consent time. There is no confirmation email (double opt-in) until email is configured.

## 2026-12-23: Password reset and change; dependency audit
**Reset.** `/api/auth/forgot` always answers the same way, so it can't be used to find out which emails have accounts. The link is built from `NEXT_PUBLIC_SITE_URL`, never from the request's Host header. The token is random, valid for 1 hour and single use (a conditional update, so two simultaneous uses cannot both win). Only its SHA-256 is stored. A new request cancels older links. A successful reset signs the user out everywhere. Without email keys the link is only logged in development; in production nothing is logged and no email goes out, so set `RESEND_API_KEY` before launch.
**Change password** requires the current password, rate limits attempts, and signs out other devices.
**`npm audit`** reports 4 high findings, all inside Prisma's CLI toolchain (`effect`, `mysql2`), not in code that serves requests. The only fix is Prisma 8, which is still a release candidate. Revisit when Prisma 8 is stable.
