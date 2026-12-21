// Dev helper: full-page screenshots + horizontal overflow check at key widths.
// Usage: node scripts/screenshot.mjs [path] [baseUrl]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const path = process.argv[2] ?? "/";
const base = process.argv[3] ?? "http://localhost:3000";
const widths = [360, 768, 1440];
mkdirSync(".screenshots", { recursive: true });

const browser = await chromium.launch();
for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(base + path, { waitUntil: "networkidle" });
  // Let hydration finish first: Playwright's screenshot injects caret styles into inputs.
  await page.waitForTimeout(1500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const name = `.screenshots/${path.replace(/[^a-z0-9]+/gi, "_") || "home"}-${width}.png`;
  await page.screenshot({ path: name, fullPage: true });
  console.log(`${width}px  overflow=${overflow}px  errors=${errors.length}  -> ${name}`);
  for (const e of errors) console.log("   ", e.slice(0, 6000));
  await page.close();
}
await browser.close();
