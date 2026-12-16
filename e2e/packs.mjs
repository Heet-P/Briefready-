// Checklist packs end to end: node e2e/packs.mjs [baseUrl] [outDir]
// Picks the Event checklist, reviews a request, then drafts a custom checklist with AI and re-checks.
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://localhost:3100";
const out = process.argv[3] || ".";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const fail = (m) => {
  console.error("FAIL:", m);
  process.exitCode = 1;
};

try {
  for (const [w, h, tag] of [
    [1440, 900, "desk"],
    [390, 844, "phone"],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    page.on("dialog", (d) => d.accept());
    page.on("console", (m) => m.type() === "error" && console.log(`[${tag} console] ${m.text().slice(0, 300)}`));
    page.on("pageerror", (e) => fail(`${tag} page error: ${e.message}`));
    await page.goto(base);
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    // 1. choose the Event checklist on Home and review
    await page.getByLabel("Checklist").selectOption("events");
    await page.locator("#start").fill(
      "Hi! We are the Rotaract club, planning a fundraiser dinner sometime in late January in Ahmedabad. Expecting maybe 150-200 guests. Budget is tight, around 1.5 lakh. Need a nice venue and good food, and we want a few sponsors. Registration through a Google form.",
    );
    await page.screenshot({ path: `${out}/${tag}-1-home-picker.png` });
    await page.getByRole("button", { name: "Review message" }).click();
    await page.getByText("decisions confirmed").first().waitFor({ state: "attached", timeout: 90_000 });
    if (tag === "phone") await page.getByRole("tab", { name: /brief/i }).first().click().catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${tag}-2-event-review.png` });
    const picked = await page.locator("#project-checklist").inputValue().catch(() => "(no picker visible)");
    if (picked !== "events") fail(`${tag}: project checklist is ${picked}`);

    if (tag === "desk") {
      // 2. make a checklist with AI, save, project re-checks against it
      await page.locator("#project-checklist").selectOption("new");
      await page.getByLabel("What kind of work do clients message you about?").fill("Event photography");
      await page.getByRole("button", { name: "Draft with AI" }).click();
      await page.getByText(/Decisions \(\d+\)/).waitFor({ timeout: 60_000 });
      await page.screenshot({ path: `${out}/${tag}-3-builder.png` });
      await page.getByRole("button", { name: "Save and use" }).click();
      await page.getByText(/saved in this browser/).waitFor({ timeout: 5_000 });
      await page.getByText("Reading the message…").waitFor({ state: "detached", timeout: 90_000 });
      await page.waitForTimeout(500);
      const labels = await page.locator("main").innerText();
      if (/Type of event/.test(labels)) fail("brief still shows the Event checklist after switching");
      await page.screenshot({ path: `${out}/${tag}-4-custom-review.png` });
      const v = await page.locator("#project-checklist").inputValue();
      if (!v.startsWith("c:")) fail(`custom checklist not selected: ${v}`);
    }
    await ctx.close();
  }
  console.log(process.exitCode ? "packs e2e: FAILED" : "packs e2e: OK");
} finally {
  await browser.close();
}
