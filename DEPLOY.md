# Deploying PRETTYWE

The app is one Next.js service (storefront + backend API) plus a PostgreSQL database.
It needs: Node 20.9+, PostgreSQL 15+, Razorpay keys, and a scheduler that calls the reconcile job.

## 1. Database

Create a managed PostgreSQL in **Mumbai (ap-south-1)**, close to your customers. Neon, Supabase, AWS RDS and Railway all work.
Copy the connection string into `DATABASE_URL` (use the *pooled* URL for the app if your provider offers one).

Apply migrations, then optionally load the demo catalogue:

```bash
DATABASE_URL="postgresql://..." npx prisma migrate deploy
DATABASE_URL="postgresql://..." npm run db:seed          # demo products (optional)
DATABASE_URL="postgresql://..." npm run db:remove-demo   # later: remove all demo products
```

**Shortcut for a new hosted database:** copy `.env.production.example` to `.env.production`, fill it in, and run `npm run db:setup`. It applies the migrations, imports the catalogue (`npm run catalog:import`) and creates the owner login. It needs the direct or session URL (port 5432). The steps below are what it automates.

Create the owner login (the password comes from the environment, 12+ characters):
```bash
DATABASE_URL="postgresql://..." ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='...' npm run admin:create
```
Then sign in at `/account` and open `/admin`.
Turn on your provider's automatic backups, and **test a restore once** before launch.

### Supabase
- `DATABASE_URL` (the app on Vercel): Dashboard > Connect > **Transaction pooler** (port 6543). Append `?pgbouncer=true` is not needed for the `pg` driver.
- For migrations, run them from your machine with the **Session pooler or Direct** URL (port 5432): `DATABASE_URL="<that url>" npx prisma migrate deploy`.
- The last migration turns on Row Level Security for every table, because Supabase publishes the `public` schema through its REST API. Any table you add later needs the same (`npm run preflight` checks).
- Never put the Supabase `service_role` key in this app; it isn't needed.

## 2. Environment variables

Set every variable from `.env.example` in your host. The key ones:

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Required at **build and run** time |
| `NEXT_PUBLIC_SITE_URL` | Your public https URL |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Start with `rzp_test_…` keys |
| `RAZORPAY_WEBHOOK_SECRET` | From the webhook you create in step 4 |
| `CRON_SECRET` | Random 32+ characters |
| `SHIPPING_FLAT_FEE_PAISE`, `FREE_SHIPPING_THRESHOLD_PAISE`, `SHIP_TO_ALL_PINCODES` | Your shipping rules. Checkout stays closed until the fee is set |
| `RESEND_API_KEY`, `EMAIL_FROM` | Without them, order emails are not sent |

## 3a. Option A: Vercel

1. Import the Git repository in Vercel. Set the region to **Mumbai (bom1)** under Settings > Functions.
2. Add the environment variables (Production and Preview).
3. Deploy. The build runs `prisma generate && next build`.
4. Scheduler: Vercel Hobby only allows daily crons, so use the included GitHub Action
   `.github/workflows/reconcile.yml` (every 5 minutes). Add repository secrets `SITE_URL` and `CRON_SECRET`.
   On Vercel Pro you can use Vercel Cron instead, calling `/api/cron/reconcile` with the bearer header.

## 3b. Option B: Docker (Render, Railway, Fly.io or a VPS)

```bash
docker build -t prettywe \
  --build-arg DATABASE_URL="postgresql://..." \
  --build-arg NEXT_PUBLIC_SITE_URL="https://www.example.com" .
docker run -p 3000:3000 --env-file .env.production prettywe
```

Put it behind HTTPS (the host's TLS, or Caddy/Nginx on a VPS). The health check is `GET /api/health`.
Schedule `curl -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/cron/reconcile` every 5 minutes.

## 4. Razorpay

1. In **Test mode**, copy the key id and secret into the env vars.
2. Dashboard > Webhooks > Add: URL `https://your-domain/api/webhooks/razorpay`, set a secret, and enable
   `payment.captured`, `payment.failed`, `payment.authorized`, `order.paid` and `refund.processed`.
3. Keep **automatic capture** on (the default). The code also captures authorised payments if it's off.
4. Run the test checklist below, then switch to **live** keys and a live webhook.

## 5. Preflight
Run `npm run preflight -- --env .env.production` against your real settings. It checks the site URL, hosted database, live Razorpay keys (verified read-only with Razorpay), webhook secret, email, shipping, demo products, photos, GST/HSN, admin account and business details, and exits 1 while any blocker remains. It never writes data or creates payments.

## 6. Test checklist (test mode, before going live)

- [ ] `GET /api/health` returns `{"ok":true,"database":true,"payments":"test","webhook":true}`
- [ ] UPI test payment succeeds. The order page shows "confirmed" and stock goes down by one
- [ ] Card test payment succeeds
- [ ] A failed test payment shows "Try payment again". Retrying succeeds
- [ ] Close the browser right after paying. The order still confirms (webhook)
- [ ] "Resend" a webhook from the Razorpay dashboard. Nothing is duplicated
- [ ] Leave a checkout unpaid for 15+ minutes. The reconcile job releases the stock
- [ ] The order confirmation email arrives (once email is configured)

## What isn't built yet
Email verification and password reset (need the email provider), COD with phone OTP, and invoices.
Delivery pincodes (`/api/admin/service-areas`) and the newsletter list (`/api/admin/newsletter`) have no screen yet; use the API or `npx prisma studio`.
Note: rate limiting is in memory per server instance. On serverless hosting it slows abuse but doesn't strictly cap it.
