// End-to-end smoke test: node e2e/smoke.mjs [baseUrl] [outDir]
// Uses the locally installed Microsoft Edge through playwright-core (no browser download).
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://localhost:3123";
const out = process.argv[3] || ".";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const fail = (m) => {
  console.error("FAIL:", m);
  process.exitCode = 1;
};

try {
  // 1. desktop: sample -> review
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto(base);
  await page.getByRole("button", { name: "Contradicting" }).click();
  await page.getByRole("button", { name: "Review request" }).click();
  await page.getByText("Original request").waitFor({ timeout: 90_000 });
  const marks = await page.locator("mark").count();
  if (marks < 3) fail(`expected highlights, got ${marks}`);
  const conflicts = await page.getByText("CONFLICT", { exact: false }).count();
  if (conflicts < 1) fail("expected a conflict");
  const tbc = await page.locator('input[placeholder="To be confirmed"]').count();
  if (tbc < 3) fail("expected To be confirmed fields");
  // every highlighted span must be a substring of the request text
  const req = await page.locator("main p.whitespace-pre-wrap").innerText();
  for (const q of await page.locator("p.font-mono").allInnerTexts()) {
    const quote = q.replace(/^[“"]|[”"]$/g, "");
    if (!req.includes(quote)) fail(`quote not in request: ${quote}`);
  }
  await page.locator("mark").first().click();
  await page.screenshot({ path: `${out}/desktop-review.png`, fullPage: true });

  // relabel an unclear item to confirmed -> asks for a source
  const sel = page.locator("select").filter({ has: page.locator("option[value=unclear]") });
  const unclearSelect = page.locator('select:has(option[value="unclear"])').nth(0);
  void sel;
  await unclearSelect.selectOption("missing");

  // 2. mobile + share target
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  await m.goto(`${base}/?text=${encodeURIComponent("Bhai ek website chahiye jaldi se, mere salon ke liye. Booking ho sake. Budget 10k.")}`);
  await m.getByText("Original request").waitFor({ timeout: 90_000 });
  if (!m.url().endsWith("/")) fail("share params should be cleared from the URL");
  await m.screenshot({ path: `${out}/mobile-share.png`, fullPage: true });

  // 3. input view
  const home = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await home.goto(base);
  await home.evaluate(() => localStorage.clear());
  await home.reload();
  await home.screenshot({ path: `${out}/home.png` });

  console.log(process.exitCode ? "SMOKE: FAILED" : "SMOKE: OK", { marks, conflicts, tbc });
} finally {
  await browser.close();
}
