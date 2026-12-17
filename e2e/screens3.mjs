// Round 3 documentation screenshots that the e2e tests don't already take:
// node e2e/screens3.mjs <baseUrl> <outDir>
import { chromium } from "playwright-core";

const [base = "http://localhost:3100", out = "."] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    window.open = () => null;
  });
  const p = await ctx.newPage();
  await p.goto(base);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.screenshot({ path: `${out}/r3-home.png` });

  // the imported chat: date chips and playable voice notes
  await p.getByRole("button", { name: /2-week WhatsApp chat/ }).click();
  await p.getByRole("button", { name: "Import and review" }).click();
  await p.getByText("Chat imported").waitFor({ timeout: 180_000 });
  await p.waitForTimeout(2600); // let the toast go
  await p.locator("audio").first().evaluate((el) => {
    el.scrollIntoView({ block: "start" });
    let box = el.parentElement;
    while (box && getComputedStyle(box).overflowY !== "auto") box = box.parentElement;
    if (box) box.scrollTop -= 150; // show the date chip and the bubble's header too
  });
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/r3-chat-voice.png` });
  console.log("screens3 OK");
} finally {
  await browser.close();
}
