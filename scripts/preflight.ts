/**
 * Launch readiness check: `npm run preflight` (reads .env) or
 * `npm run preflight -- --env .env.production`.
 * Read-only: it never writes to the database or creates payments.
 * Exit code 1 means at least one blocker; warnings don't fail the run.
 */
import { config } from "dotenv";
import { scriptClient } from "../prisma/seed/client";

const envFile = process.argv.includes("--env") ? process.argv[process.argv.indexOf("--env") + 1] : ".env";
config({ path: envFile, override: true });

type Level = "PASS" | "WARN" | "FAIL";
const results: { level: Level; name: string; detail: string }[] = [];
const add = (level: Level, name: string, detail = "") => results.push({ level, name, detail });
const env = (k: string) => (process.env[k] ?? "").trim();
const looksLocal = (s: string) => /localhost|127\.0\.0\.1|example\.(com|in)|\.local\b/i.test(s);

async function main() {
  console.log(`Preflight using ${envFile}\n`);

  // ---- Site and hosting
  const site = env("NEXT_PUBLIC_SITE_URL");
  if (!site.startsWith("https://") || looksLocal(site)) add("FAIL", "Site URL", `NEXT_PUBLIC_SITE_URL is "${site}". Use your real https domain.`);
  else add("PASS", "Site URL", site);
  const dbUrl = env("DATABASE_URL");
  if (!dbUrl) add("FAIL", "Database", "DATABASE_URL is not set.");
  else if (looksLocal(dbUrl)) add("FAIL", "Database", "DATABASE_URL points at a local database. Use your hosted PostgreSQL.");
  else add("PASS", "Database URL", "hosted");
  if (env("CRON_SECRET").length < 32) add("FAIL", "Cron secret", "CRON_SECRET must be 32+ random characters.");
  else add("PASS", "Cron secret");

  // ---- Payments
  const keyId = env("RAZORPAY_KEY_ID");
  const keySecret = env("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) add("FAIL", "Razorpay keys", "Not set.");
  else if (!keyId.startsWith("rzp_live_")) add("FAIL", "Razorpay keys", "These are not live keys (rzp_live_...).");
  else {
    try {
      const res = await fetch("https://api.razorpay.com/v1/payments?count=1", { headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` }, signal: AbortSignal.timeout(15_000) });
      if (res.ok) add("PASS", "Razorpay live keys", "accepted by Razorpay");
      else add("FAIL", "Razorpay live keys", `Razorpay rejected them (HTTP ${res.status}). Is the account activated?`);
    } catch (e) {
      add("WARN", "Razorpay live keys", `Couldn't reach Razorpay to verify: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (env("RAZORPAY_WEBHOOK_SECRET").length < 8) add("FAIL", "Razorpay webhook", "RAZORPAY_WEBHOOK_SECRET is not set. Create the webhook in the Razorpay dashboard.");
  else add("PASS", "Razorpay webhook secret");

  // ---- Email
  if (!env("RESEND_API_KEY") || !env("EMAIL_FROM") || looksLocal(env("EMAIL_FROM"))) add("FAIL", "Order emails", "Set RESEND_API_KEY and a real EMAIL_FROM on a verified domain.");
  else add("PASS", "Order emails");

  // ---- Shipping
  if (!env("SHIPPING_FLAT_FEE_PAISE")) add("FAIL", "Shipping fee", "SHIPPING_FLAT_FEE_PAISE is not set; checkout stays closed.");
  else add("PASS", "Shipping fee", `₹${Number(env("SHIPPING_FLAT_FEE_PAISE")) / 100}`);
  if (env("SHIP_TO_ALL_PINCODES") !== "true") add("WARN", "Delivery pincodes", "SHIP_TO_ALL_PINCODES is false: only pincodes added in admin (ServiceArea) are served.");

  // ---- Live site responds (only if site URL is real)
  if (site.startsWith("https://") && !looksLocal(site)) {
    try {
      const h = (await (await fetch(`${site}/api/health`, { signal: AbortSignal.timeout(15_000) })).json()) as { database?: boolean; payments?: string; webhook?: boolean };
      add(h.database ? "PASS" : "FAIL", "Deployed site", h.database ? `reachable, payments: ${h.payments}, webhook: ${h.webhook}` : "reachable but the database check failed");
      if (h.payments !== "live") add("FAIL", "Deployed payments mode", `The deployed site reports payments="${h.payments}", expected "live".`);
    } catch (e) {
      add("FAIL", "Deployed site", `Couldn't reach ${site}/api/health: ${e instanceof Error ? e.message : e}`);
    }
  }

  // ---- Catalogue and accounts (needs DATABASE_URL)
  if (dbUrl) {
    const db = scriptClient();
    try {
      const [demo, active, admins, noGst, services] = await Promise.all([
        db.product.count({ where: { isDemo: true, status: "ACTIVE" } }),
        db.product.findMany({ where: { status: "ACTIVE", isDemo: false }, select: { slug: true, images: true } }),
        db.user.findMany({ where: { role: "ADMIN" }, select: { email: true } }),
        db.product.count({ where: { status: "ACTIVE", isDemo: false, OR: [{ gstRateBps: null }, { hsnCode: null }] } }),
        db.serviceArea.count(),
      ]);
      add(demo === 0 ? "PASS" : "FAIL", "Demo products", demo === 0 ? "none live" : `${demo} demo products are live. Run npm run db:remove-demo.`);
      add(active.length > 0 ? "PASS" : "FAIL", "Real products", `${active.length} active`);
      const cartoons = active.filter((p) => !(p.images as { kind?: string }[]).some((i) => i.kind === "photo"));
      add(cartoons.length === 0 ? "PASS" : "FAIL", "Product photos", cartoons.length === 0 ? "every live product has a photo" : `${cartoons.length} live product(s) have no photo, e.g. ${cartoons.slice(0, 3).map((p) => p.slug).join(", ")}`);
      add(noGst === 0 ? "PASS" : "WARN", "GST / HSN", noGst === 0 ? "set on all live products" : `${noGst} live product(s) have no GST rate or HSN code.`);
      const open = await db.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity`;
      add(open.length === 0 ? "PASS" : "FAIL", "Row Level Security", open.length === 0 ? "enabled on every table (Supabase REST API is locked out)" : `Not enabled on: ${open.map((t) => t.tablename).join(", ")}. On Supabase these tables are readable through its public API.`);
      if (admins.length === 0) add("FAIL", "Admin account", "None. Run npm run admin:create.");
      else if (admins.some((a) => looksLocal(a.email))) add("FAIL", "Admin account", `Test admin still exists: ${admins.filter((a) => looksLocal(a.email)).map((a) => a.email).join(", ")}. Create your own and remove it.`);
      else add("PASS", "Admin account", `${admins.length}`);
      if (env("SHIP_TO_ALL_PINCODES") !== "true" && services === 0) add("FAIL", "Delivery pincodes", "No pincodes configured, so no one can order.");
    } catch (e) {
      add("FAIL", "Database", `Couldn't query it: ${e instanceof Error ? e.message : e}`);
    } finally {
      await db.$disconnect();
    }
  }

  // ---- Owner business details
  const { business } = await import("../src/config/business");
  const unknown: string[] = [];
  (function walk(o: unknown, p: string) {
    if (o === null) unknown.push(p);
    else if (o && typeof o === "object" && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) walk(v, p ? `${p}.${k}` : k);
  })(business, "");
  const optional = (p: string) => p.startsWith("cod.") || p.startsWith("social.") || p === "firstOrderOffer";
  const required = unknown.filter((p) => !optional(p));
  const nice = unknown.filter(optional);
  add(required.length === 0 ? "PASS" : "FAIL", "Business details (src/config/business.ts)", required.length === 0 ? "complete" : `${required.length} unset: ${required.join(", ")}`);
  if (nice.length) add("WARN", "Optional details", `${nice.join(", ")} (COD, welcome offer and social links stay hidden until set)`);

  // ---- Report
  const icon = { PASS: "✔", WARN: "!", FAIL: "✘" } as const;
  for (const r of results) console.log(`${icon[r.level]} ${r.level}  ${r.name}${r.detail ? ` — ${r.detail}` : ""}`);
  const fails = results.filter((r) => r.level === "FAIL").length;
  const warns = results.filter((r) => r.level === "WARN").length;
  console.log(`\n${fails} blocker(s), ${warns} warning(s). ${fails === 0 ? "Ready for the ₹1 live payment test." : "Not ready to launch."}`);
  process.exit(fails === 0 ? 0 : 1);
}
void main();
