// Captures the documentation screenshots: node e2e/screens.mjs <baseUrl> <outDir>
import { chromium } from "playwright-core";

const [base = "http://localhost:3123", out = "."] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    window.open = () => null;
  });
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.accept());
  await p.goto(base);
  await p.screenshot({ path: `${out}/01-home.png` });

  await p.getByRole("button", { name: "Bakery website" }).click();
  await p.getByRole("button", { name: "Review message" }).click();
  await p.getByText("decisions confirmed").waitFor({ timeout: 90_000 });
  await p.locator("mark[role=button]").nth(1).click();
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/02-review.png` });

  await p.getByRole("button", { name: "WhatsApp", exact: true }).click();
  await p.getByRole("button", { name: "Use the sample client reply" }).click();
  await p.getByRole("button", { name: "Add client reply" }).click();
  await p.getByText("This reply settled").waitFor({ timeout: 90_000 });
  await p.waitForTimeout(2800);
  await p.screenshot({ path: `${out}/03-reply.png` });

  await p.getByRole("button", { name: "Send to device" }).click();
  await p.locator('dialog input[aria-label="Project link"]').waitFor();
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/06-device.png` });
  await p.keyboard.press("Escape");

  await p.screenshot({ path: `${out}/03b-ready.png` });
  await p.getByRole("button", { name: "Mark as agreed", exact: true }).click();
  await p.getByRole("button", { name: /sample “can we also/ }).click();
  await p.getByRole("button", { name: "Check with Scope Shield" }).click();
  await p.getByText("checked against what the client agreed").waitFor({ timeout: 90_000 });
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/04-scope.png` });

  const m = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage();
  await m.goto(`${base}/?text=${encodeURIComponent("Bhai mujhe apne gym ke liye ek app chahiye, Android pe. Members login kar sake aur fees pay kar sake. Budget thoda kam hai, around 20k. Jaldi chahiye, next month se membership start hai.")}`);
  await m.getByRole("button", { name: /Brief ·/ }).waitFor({ timeout: 90_000 });
  await m.waitForTimeout(400);
  await m.screenshot({ path: `${out}/05-mobile-chat.png` });
  await m.getByRole("button", { name: /Brief ·/ }).click();
  await m.screenshot({ path: `${out}/05-mobile-brief.png` });
  console.log("screens done");
} finally {
  await browser.close();
}
