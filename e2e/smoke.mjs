// End-to-end demo loop: node e2e/smoke.mjs [baseUrl] [outDir]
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
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept());
  await ctx.addInitScript(() => {
    window.open = () => null; // don't actually open WhatsApp
  });
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.screenshot({ path: `${out}/1-home.png` });

  // 1. sample request -> review
  await page.getByRole("button", { name: "Bakery website" }).click();
  await page.getByRole("button", { name: "Review message" }).click();
  await page.getByText("decisions confirmed").waitFor({ timeout: 90_000 });
  const marks = await page.locator("mark[role=button]").count();
  if (marks < 3) fail(`expected highlights, got ${marks}`);
  // every quote shown under the brief must be in the conversation text
  const convo = (await page.locator("section p.whitespace-pre-wrap").allInnerTexts()).join("\n");
  for (const q of await page.locator("button span.font-mono").allInnerTexts()) {
    for (const part of q.replace(/^[“"]|[”"]$/g, "").split(/[”"],\s*[“"]/)) {
      if (part && !convo.includes(part)) fail(`quote not in conversation: ${part}`);
    }
  }
  await page.screenshot({ path: `${out}/2-review.png` });

  // 2. ask on WhatsApp -> question bubble
  await page.getByRole("button", { name: "WhatsApp", exact: true }).click(); // "Or send as text: WhatsApp"
  await page.getByText("Questions sent").waitFor();

  // 3. client reply fills the brief
  const before = await page.locator("p.text-2xl").innerText();
  await page.getByRole("button", { name: "Use the sample client reply" }).click();
  await page.getByRole("button", { name: "Add client reply" }).click();
  await page.getByText("This reply settled").waitFor({ timeout: 90_000 });
  const after = await page.locator("p.text-2xl").innerText();
  console.log("readiness", before.replace(/\s+/g, " "), "->", after.replace(/\s+/g, " "));
  await page.screenshot({ path: `${out}/3-reply.png` });

  // 4. agree -> Scope Shield
  if (/Ready to quote/.test(await page.locator("section").last().innerText())) {
    await page.getByRole("button", { name: "Send brief on WhatsApp" }).click();
    await page.getByRole("button", { name: "Client said OK: mark as agreed" }).click();
  } else {
    await page.getByRole("button", { name: "Mark as agreed", exact: true }).click();
  }
  await page.getByText("You're set").waitFor();
  await page.getByText("Agreed · Scope Shield on").waitFor();
  await page.getByRole("button", { name: /sample “can we also/ }).click();
  await page.getByRole("button", { name: "Check with Scope Shield" }).click();
  await page.getByText("checked against what the client agreed").waitFor({ timeout: 90_000 });
  const scopeKinds = await page.locator("li span.rounded-full.ring-1").allInnerTexts();
  console.log("scope", scopeKinds);
  if (!scopeKinds.some((k) => /New work/.test(k))) fail("expected at least one 'New work' ask");
  await page.screenshot({ path: `${out}/4-scope.png`, fullPage: false });

  // 5. phone: share target + tabs
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  await mp.goto(`${base}/?text=${encodeURIComponent("Bhai ek website chahiye jaldi se, mere salon ke liye. Booking ho sake. Budget 10k.")}`);
  await mp.getByRole("button", { name: /Brief ·/ }).waitFor({ timeout: 90_000 });
  if (!mp.url().endsWith("/")) fail("share params should be cleared from the URL");
  await mp.screenshot({ path: `${out}/5-mobile-chat.png` });
  await mp.getByRole("button", { name: /Brief ·/ }).click();
  await mp.screenshot({ path: `${out}/6-mobile-brief.png` });

  console.log(process.exitCode ? "SMOKE: FAILED" : "SMOKE: OK", { marks });
} finally {
  await browser.close();
}
