// The 60-second tour: node e2e/tour.mjs [baseUrl] [outDir]
// Automated browsers never get the tour on their own (navigator.webdriver), so this test
// pretends to be a normal browser to check the first-visit tour, then the Tour button.
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://localhost:3123";
const out = process.argv[3] || ".";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const fail = (m) => {
  console.error("FAIL:", m);
  process.exitCode = 1;
};
const progress = (page) => page.locator(".driver-popover-progress-text").innerText();
const title = (page) => page.locator(".driver-popover-title").innerText();

async function walk(page, name, expectSteps) {
  await page.locator(".driver-popover").waitFor({ timeout: 10_000 });
  const first = await progress(page);
  const total = Number(first.split(" of ")[1]);
  if (total !== expectSteps) fail(`${name}: expected ${expectSteps} steps, got "${first}"`);
  for (let i = 1; i <= total; i++) {
    await page.locator(".driver-popover-progress-text", { hasText: `${i} of ${total}` }).waitFor({ timeout: 5_000 });
    await page.waitForTimeout(450); // let the popover finish moving before the screenshot
    console.log(`· ${name} ${i}/${total}: ${await title(page)}`);
    await page.screenshot({ path: `${out}/tour-${name}-${i}.png` });
    await page.locator(".driver-popover-next-btn").click();
  }
  await page.locator(".driver-popover").waitFor({ state: "detached", timeout: 5_000 });
}

try {
  // 1. Desktop, first visit, a normal browser: the home tour starts on its own
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    window.open = () => null;
  });
  const page = await ctx.newPage();
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await walk(page, "home", 6);

  // shown once: a reload does not bring it back
  await page.reload();
  await page.waitForTimeout(1500);
  if (await page.locator(".driver-popover").count()) fail("home tour came back after a reload");

  // 2. The first review: the project tour starts on its own
  await page.getByRole("button", { name: "Bakery website" }).click();
  await page.getByRole("button", { name: "Review message" }).click();
  await page.getByText("decisions confirmed").waitFor({ timeout: 90_000 });
  await walk(page, "project", 3);

  // 3. The Tour button replays it
  await page.getByRole("button", { name: "Take the 60-second tour" }).click();
  await page.locator(".driver-popover").waitFor({ timeout: 5_000 });
  await page.keyboard.press("Escape");
  await page.locator(".driver-popover").waitFor({ state: "detached", timeout: 5_000 });

  // 4. Phone: stops that aren't on screen (the Brief tab) are skipped
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p2 = await phone.newPage();
  await p2.goto(base);
  await p2.getByRole("button", { name: "Take the 60-second tour" }).click();
  await walk(p2, "phone-home", 6);

  // 5. A plain automated browser never gets it on its own
  const bot = await browser.newContext();
  const p3 = await bot.newPage();
  await p3.goto(base);
  await p3.waitForTimeout(1500);
  if (await p3.locator(".driver-popover").count()) fail("tour started in an automated browser");

  console.log(process.exitCode ? "tour e2e FAILED" : "tour e2e OK");
} catch (e) {
  fail(e instanceof Error ? e.message : String(e));
} finally {
  await browser.close();
}
