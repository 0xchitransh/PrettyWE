import { expect, test } from "@playwright/test";

/**
 * Checkout UI and API guards. Completing a real payment needs Razorpay TEST keys
 * in the environment; the payment logic itself is covered by
 * tests/integration/checkout.test.ts against a real database.
 */

test("checkout shows server-computed totals and refuses to pay without payment keys", async ({ page }) => {
  await page.goto("/p/puff-sleeve-poplin-top");
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.goto("/checkout");

  const summary = page.getByRole("complementary", { name: "Order summary" });
  await expect(summary.getByText("Puff Sleeve Poplin Top")).toBeVisible();
  // ₹699 + ₹79 shipping (local test values in .env)
  await expect(summary.getByText("₹778")).toBeVisible();

  const configured = !!process.env.RAZORPAY_KEY_ID;
  test.skip(configured, "Razorpay keys are configured; the not-configured notice doesn't apply.");
  await expect(page.getByText("Online payments aren't set up yet")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Pay/ })).toBeDisabled();
});

test("checkout API rejects cross-site requests", async ({ request }) => {
  const res = await request.post("/api/checkout", { data: {}, headers: { Origin: "https://evil.example" } });
  expect(res.status()).toBe(403);
});

test("checkout API validates input on the server", async ({ request, baseURL }) => {
  const res = await request.post("/api/checkout", {
    data: { checkoutKey: crypto.randomUUID(), items: [{ sku: "PW-004-IVO-M", quantity: 1 }], contact: { fullName: "A", email: "nope", phone: "123" }, address: {} },
    headers: { Origin: baseURL! },
  });
  expect(res.status()).toBe(422);
  const body = await res.json();
  const paths = body.issues.map((i: { path: string }) => i.path);
  expect(paths).toEqual(expect.arrayContaining(["contact.email", "contact.phone"]));
});

test("webhook rejects unsigned requests", async ({ request }) => {
  const res = await request.post("/api/webhooks/razorpay", { data: { event: "payment.captured" } });
  expect([400, 503]).toContain(res.status()); // 503 until RAZORPAY_WEBHOOK_SECRET is set
});

test("reconcile job requires the cron secret", async ({ request }) => {
  expect((await request.get("/api/cron/reconcile")).status()).toBe(401);
});
