// Whole WhatsApp chat import end to end: node e2e/chat.mjs [baseUrl] [outDir]
// Desktop: the sample iPhone export (.zip with 2 voice notes). Phone: the Android export (.txt + voice notes picked together).
// Checks: voice notes transcribed and playable, dated chat, a decision that changed over time, a conflict question with dates.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://localhost:3100";
const out = process.argv[3] || ".";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const fail = (m) => {
  console.error("FAIL:", m);
  process.exitCode = 1;
};
const log = (m) => console.log("·", m);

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

    if (tag === "desk") {
      await page.getByRole("button", { name: /2-week WhatsApp chat/ }).click();
    } else {
      const dir = "e2e/fixtures/android";
      await page.getByLabel("WhatsApp chat export").setInputFiles(readdirSync(dir).map((f) => join(dir, f)));
    }
    const dialog = page.getByRole("dialog", { name: "Import WhatsApp chat" });
    await dialog.waitFor({ timeout: 10_000 });
    const summary = await dialog.innerText();
    if (!summary.includes(tag === "desk" ? "iPhone export" : "Android export")) fail(`${tag}: wrong format in "${summary.slice(0, 120)}"`);
    if (!/2 voice notes will be transcribed/.test(summary)) fail(`${tag}: voice notes not found in the export`);
    if (!(await dialog.getByRole("radio", { name: /Priya Mehta/ }).isChecked())) fail(`${tag}: client not guessed`);
    await page.screenshot({ path: `${out}/chat-${tag}-1-dialog.png` });
    await dialog.getByRole("button", { name: "Import and review" }).click();

    const t0 = Date.now();
    await page.getByText(/^Chat imported/).waitFor({ timeout: 240_000 });
    log(`${tag}: imported and reviewed in ${Math.round((Date.now() - t0) / 1000)} s`);
    await page.waitForTimeout(500);

    const chat = await page.locator("main").innerText();
    if (!/Tue, 1 Dec/.test(chat)) fail(`${tag}: no date separators in the chat`);
    const audios = await page.locator("audio").count();
    if (audios !== 2) fail(`${tag}: ${audios} playable voice notes, expected 2`);
    await page.screenshot({ path: `${out}/chat-${tag}-2-chat.png` });

    if (tag === "phone") await page.getByRole("button", { name: /^Brief ·/ }).click();
    const brief = await page.locator("main").innerText();
    const history = await page.locator('[aria-label$=": history"]').allInnerTexts();
    log(`${tag}: history\n  ${history.map((x) => x.replace(/\n/g, " ")).join("\n  ")}`);
    const changed = history.filter((x) => x.startsWith("Changed"));
    if (!history.some((x) => x.startsWith("Added over time"))) log(`${tag}: no list decision grew over time`);
    if (!changed.length) fail(`${tag}: no decision changed over time`);
    if (!history.some((x) => /Budget|15k|20k/i.test(x) && /1 Dec/.test(x) && /8 Dec/.test(x))) fail(`${tag}: budget change 1 Dec → 8 Dec not shown`);
    const questions = await page.evaluate(() => JSON.parse(localStorage.getItem("briefready:projects:v2") || "[]")[0]?.questions.map((q) => q.text) ?? []);
    const dated = questions.filter((q) => /^On \d+ Dec you said/.test(q));
    log(`${tag}: dated conflict questions: ${dated.join(" | ") || "none"}`);
    if (!dated.length) fail(`${tag}: no conflict question with dates`);
    void brief;
    await page.screenshot({ path: `${out}/chat-${tag}-3-brief.png`, fullPage: tag === "desk" });
    if (tag === "desk") {
      // close-up of the decision history, for the docs
      await page.locator('[aria-label="Budget: history"]').scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/chat-desk-4-history.png` });
    }
    await ctx.close();
  }
} catch (e) {
  fail(e instanceof Error ? e.message : String(e));
} finally {
  await browser.close();
}
console.log(process.exitCode ? "chat e2e FAILED" : "chat e2e OK");
