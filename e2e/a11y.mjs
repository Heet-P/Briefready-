// Accessibility scan of every screen: node e2e/a11y.mjs [baseUrl] [outDir]
// Runs axe-core (WCAG 2.2 A/AA + best practices) on the home page, each dialog, a reviewed
// project, the live call, the tour and the client answer page, on desktop and phone sizes.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://localhost:3100";
const out = process.argv[3] || ".";
const axePath = resolve("node_modules/axe-core/axe.min.js");
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
let problems = 0;
const log = (m) => console.log("·", m);

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${resolve("e2e/fixtures/call.wav")}`],
});

async function scan(page, name) {
  await page.waitForTimeout(400); // let open/close animations settle
  if (!(await page.evaluate(() => "axe" in window))) await page.addScriptTag({ path: axePath });
  const r = await page.evaluate((values) => window.axe.run(document, { runOnly: { type: "tag", values } }), tags);
  const imgs = await page.evaluate(() => [...document.querySelectorAll("img:not([alt])")].map((i) => i.src));
  if (imgs.length) r.violations.push({ id: "img-alt", impact: "critical", nodes: imgs.map((s) => ({ target: [s] })) });
  if (!r.violations.length) return log(`${name}: clean (${r.passes.length} checks passed)`);
  for (const v of r.violations) {
    problems++;
    console.error(`FAIL ${name}: ${v.id} (${v.impact}) ${v.help ?? ""}`);
    for (const n of v.nodes.slice(0, 4)) console.error(`    ${n.target.join(" ")} ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`);
  }
}

async function newPage(viewport) {
  const page = await browser.newPage({ viewport });
  await page.addInitScript(() => {
    window.__opened = [];
    window.open = (u) => (window.__opened.push(String(u)), null);
  });
  page.on("pageerror", (e) => {
    problems++;
    console.error("FAIL page error:", e.message);
  });
  page.on("dialog", (d) => d.accept());
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  return page;
}

let answerLink = "";
try {
  for (const [tag, viewport] of [
    ["desk", { width: 1440, height: 900 }],
    ["phone", { width: 390, height: 844 }],
  ]) {
    const page = await newPage(viewport);
    await scan(page, `${tag} home`);

    await page.getByRole("button", { name: "Tour" }).or(page.getByRole("button", { name: "Take the 60-second tour" })).first().click();
    await page.locator(".driver-popover").waitFor();
    await scan(page, `${tag} tour`);
    await page.keyboard.press("Escape");

    await page.locator("select").filter({ has: page.locator('option[value="new"]') }).first().selectOption("new");
    await page.locator("dialog[open]").waitFor();
    await scan(page, `${tag} checklist builder`);
    await page.locator("dialog[open]").getByRole("button", { name: "Close" }).click();

    await page.getByRole("button", { name: /2-week WhatsApp chat/ }).click();
    await page.getByRole("dialog", { name: "Import WhatsApp chat" }).waitFor();
    await scan(page, `${tag} chat import`);
    await page.locator("dialog[open]").getByRole("button", { name: "Close" }).click();

    await page.getByRole("button", { name: "Live call", exact: true }).click();
    await page.getByTestId("call-sample").waitFor();
    await scan(page, `${tag} call start`);
    await page.getByTestId("call-sample").click();
    await page.locator('[data-state="confirmed"]').first().waitFor({ timeout: 60_000 });
    await scan(page, `${tag} call live`);
    await page.getByTestId("call-summary").waitFor({ timeout: 120_000 });
    await page.waitForTimeout(2600);
    await scan(page, `${tag} call summary`);
    await page.getByTestId("call-done").click();
    await page.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });

    await page.getByRole("button", { name: "BriefReady, home" }).or(page.locator("header button").first()).first().click();
    await page.getByRole("button", { name: "Bakery website" }).click();
    await page.getByRole("button", { name: "Review message" }).click();
    await page.getByRole("button", { name: "Send answer link" }).waitFor({ timeout: 90_000 });
    await scan(page, `${tag} reviewed project`);
    if (tag === "phone") {
      await page.getByRole("button", { name: /^Brief ·/ }).click();
      await scan(page, `${tag} brief tab`);
    }

    await page.getByRole("button", { name: "Send to device" }).click();
    await page.locator('dialog input[aria-label="Project link"]').waitFor({ timeout: 15_000 });
    await scan(page, `${tag} send to device`);
    await page.locator("dialog[open]").getByRole("button", { name: "Close" }).click();

    if (!answerLink) {
      await page.getByRole("button", { name: "Send answer link" }).click();
      await page.waitForFunction(() => window.__opened.length > 0);
      const msg = decodeURIComponent((await page.evaluate(() => window.__opened.at(-1))).replace(/\+/g, " "));
      answerLink = msg.match(/https?:\/\/\S+\/answer#\S+/)?.[0] ?? "";
      if (!answerLink) {
        problems++;
        console.error("FAIL no answer link");
      }
    }
    await page.close();
  }

  for (const [tag, viewport] of [
    ["desk", { width: 1440, height: 900 }],
    ["phone", { width: 390, height: 844 }],
  ]) {
    const page = await browser.newPage({ viewport });
    await page.goto(answerLink);
    await page.locator("h1").first().waitFor({ timeout: 30_000 });
    await scan(page, `${tag} answer page`);
    await page.close();
  }
  writeFileSync(resolve(out, "answer-link.txt"), answerLink);
} catch (e) {
  problems++;
  console.error("FAIL", e.message);
} finally {
  await browser.close();
}
console.log(problems ? `${problems} problem(s)` : "all screens clean");
process.exitCode = problems ? 1 : 0;
