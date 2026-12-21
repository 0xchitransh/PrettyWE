import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function bagButton(page: Page) {
  // Header bag button on desktop, tab-bar bag on mobile; both carry the count in their name.
  return page.getByRole("button", { name: /^(Shopping bag|Bag),/ }).first();
}

test.describe("Milestone 1: foundation and homepage", () => {
  for (const width of [360, 768, 1440]) {
    test(`homepage renders without horizontal scroll at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "Find Your Kind of Pretty." })).toBeVisible();
      for (const name of ["Everything you love, beautifully sorted", "Curated for every kind of day", "New arrivals", "Pretty, at every price", "Get a Little Pretty in Your Inbox."]) {
        await expect(page.getByRole("heading", { name })).toBeVisible();
      }
      await noHorizontalOverflow(page);
    });
  }

  test("customer stories stay hidden while there are no genuine reviews", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Loved by our customers" })).toHaveCount(0);
  });

  test("system reduced-motion preference disables decorative animation", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
    const anim = await page.locator(".butterfly").first().evaluate((el) => getComputedStyle(el).animationName);
    expect(anim).toBe("none");
    await context.close();
  });

  test("on-site toggle turns motion off and is remembered", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "full");
    const toggle = page.getByRole("button", { name: /Reduce motion/ });
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  });

  test("butterflies never intercept taps", async ({ page }) => {
    await page.goto("/");
    const pe = await page.locator(".butterfly").first().evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(pe).toBe("none");
  });

  test("homepage has no detectable accessibility violations", async ({ page }) => {
    // Scan the settled page: mid-animation opacity would skew contrast checks.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
});

test.describe("Milestone 2: catalogue and product", () => {
  test("filters live in the URL and survive a refresh", async ({ page }) => {
    await page.goto("/shop/clothing");
    await page.getByRole("combobox", { name: "Sort" }).selectOption("price-asc");
    await expect(page).toHaveURL(/sort=price-asc/);
    await page.goto("/shop/clothing?colour=Blush&sort=price-asc");
    await page.reload();
    await expect(page.getByRole("button", { name: "Remove filter Blush" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Sort" })).toHaveValue("price-asc");
  });

  test("search tolerates typos", async ({ page }) => {
    await page.goto("/search?q=earings");
    await expect(page.getByRole("link", { name: "Pearl Drop Huggie Earrings" }).first()).toBeVisible();
  });

  test("a sold-out size cannot be selected or added", async ({ page }) => {
    await page.goto("/p/rosette-tiered-midi-dress"); // Blush XS is sold out in demo data
    await expect(page.getByRole("button", { name: "XS (sold out)" })).toBeDisabled();
  });

  test("a sold-out product cannot be added at all", async ({ page }) => {
    await page.goto("/p/bow-clasp-mini-bag");
    await page.getByRole("button", { name: /Cherry/ }).click();
    await expect(page.getByRole("button", { name: "Sold out", exact: true })).toBeDisabled();
  });

  test("adding to bag requires a size, updates the count and persists", async ({ page }) => {
    await page.goto("/p/puff-sleeve-poplin-top");
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Please choose a size.")).toBeVisible();
    await page.getByRole("button", { name: "M", exact: true }).click();
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(await bagButton(page)).toHaveAccessibleName(/1 item/);
    await page.reload();
    await expect(await bagButton(page)).toHaveAccessibleName(/1 item/);
    await (await bagButton(page)).click();
    const drawer = page.getByRole("dialog", { name: "Your bag" });
    await expect(drawer.getByText("Puff Sleeve Poplin Top")).toBeVisible();
    await expect(drawer.getByText("₹699").first()).toBeVisible();
  });

  test("the server prices the bag, not the browser", async ({ request }) => {
    const res = await request.post("/api/cart/price", { data: { items: [{ sku: "FAKE", quantity: 1 }, { sku: "PW-004-IVO-M", quantity: 2 }] } });
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.lines).toHaveLength(1);
    expect(body.subtotalPaise).toBe(139800);
  });

  test("product page has no detectable accessibility violations", async ({ page }) => {
    // Scan the settled page: mid-animation opacity would skew contrast checks.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/p/rosette-tiered-midi-dress");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
});
