// Live call end to end: node e2e/call.mjs [baseUrl] [outDir]
// 1. "Play a sample call": the sample plays through the live pipeline; decisions tick off during the call,
//    and the call becomes a project when it ends.
// 2. Microphone: a fake mic plays the same call (e2e/fixtures/call.wav); End call is pressed by hand.
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://localhost:3100";
const out = process.argv[3] || ".";
const fail = (m) => {
  console.error("FAIL:", m);
  process.exitCode = 1;
};
const log = (m) => console.log("·", m);

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    `--use-file-for-fake-audio-capture=${resolve("e2e/fixtures/call.wav")}`,
    "--autoplay-policy=no-user-gesture-required",
  ],
});

const project = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("briefready:projects:v2") || "[]")[0] ?? null);

async function run(name, mic, viewport) {
  const t0 = Date.now();
  const page = await browser.newPage({ viewport });
  try {
    await page.goto(base);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: "Live call", exact: true }).click();
    await page.getByTestId(mic ? "call-start" : "call-sample").click();
    // a decision is ticked off while the call is still going
    await page.locator('[data-state="confirmed"]').first().waitFor({ timeout: 60_000 });
    const tickAt = ((Date.now() - t0) / 1000).toFixed(0);
    const live = await page.getByTestId("call-end").isVisible();
    log(`${name}: first decision ticked at ${tickAt} s, call still live: ${live}`);
    if (!live) fail(`${name}: nothing was ticked off during the call`);
    await page.getByTestId("ask-next").waitFor();
    log(`${name}: ask next: ${(await page.getByTestId("ask-next").innerText()).replace(/\s+/g, " ").slice(0, 120)}`);
    await page.waitForTimeout(mic ? 30_000 : 12_000);
    await page.screenshot({ path: resolve(out, `call-${name}.png`) });
    if (mic) await page.waitForTimeout(12_000);
    const settledLive = await page.locator('[data-state="confirmed"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-slot")));
    log(`${name}: settled during the call: ${settledLive.join(", ")}`);
    if (mic) await page.getByTestId("call-end").click();
    // the sample ends by itself; the board shows the summary, then the call becomes a project
    await page.getByTestId("call-summary").waitFor({ timeout: 90_000 });
    log(`${name}: ${(await page.getByTestId("call-summary").innerText()).split("\n")[0]}`);
    await page.waitForTimeout(2600); // let the tick animation finish
    await page.screenshot({ path: resolve(out, `call-${name}-ended.png`) });
    await page.getByTestId("call-done").click();
    await page.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("briefready:projects:v2") || "[]")[0]?.review, null, { timeout: 90_000 });
    const p = await project(page);
    const msg = p.messages[0];
    const settled = p.items.filter((i) => i.label === "confirmed" && i.slot).map((i) => i.slot);
    log(`${name}: project "${p.title}", ${p.review.projectTypeLabel}, ${Math.round(msg.voice?.seconds ?? 0)} s, settled: ${[...new Set(settled)].join(", ")}`);
    if (msg.via !== "call") fail(`${name}: message not marked as a call`);
    if (p.review.projectType !== "books") fail(`${name}: expected a book project, got ${p.review.projectType}`);
    if (!settled.includes("genre")) fail(`${name}: genre not settled`);
    // "ek lakh… actually dedh lakh tak" may be settled, or flagged as unclear / said two ways: both are fine
    const budgetSeen = settled.includes("budget") || p.items.some((i) => i.slot === "budget" && i.label === "unclear") || p.conflicts.length > 0;
    // accuracy is measured by the eval; here it is only noted (one run in ~5 drops it)
    if (!budgetSeen) log(`${name}: note: budget neither settled nor flagged this time`);
    if (!(await page.getByText("Phone call ·").first().isVisible())) fail(`${name}: no phone call badge`);
    await page.screenshot({ path: resolve(out, `call-${name}-project.png`) });
    log(`${name}: OK in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } catch (e) {
    await page.screenshot({ path: resolve(out, `call-${name}-error.png`) }).catch(() => {});
    fail(`${name}: ${e.message.split("\n")[0]}`);
  } finally {
    await page.close();
  }
}

await Promise.all([run("sample", false, { width: 1280, height: 800 }), run("mic", true, { width: 412, height: 860 })]);
await browser.close();
