// "Open on another device" test: node e2e/transfer.mjs [baseUrl] [outDir]
// Device A builds a project and makes a link; device B (a separate browser profile) opens it.
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://localhost:3123";
const out = process.argv[3] || ".";
const browser = await chromium.launch({ channel: "msedge", headless: true });
let failed = false;
const fail = (m) => {
  console.error("FAIL:", m);
  failed = true;
};

try {
  // device A: phone
  const a = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await a.goto(base);
  await a.getByRole("button", { name: "Bakery website" }).click();
  await a.getByRole("button", { name: "Review message" }).click();
  await a.getByRole("button", { name: /Brief ·/ }).waitFor({ timeout: 90_000 });
  await a.getByRole("button", { name: "Use the sample client reply" }).click();
  await a.getByRole("button", { name: "Add client reply" }).click();
  await a.getByText("This reply settled").waitFor({ timeout: 90_000 });
  await a.getByRole("button", { name: "Send to device" }).click();
  await a.locator("dialog[open]").waitFor();
  await a.screenshot({ path: `${out}/transfer-a-dialog.png` });
  const link = await a.locator('dialog input[aria-label="Project link"]').inputValue({ timeout: 15_000 });
  const hasQr = await a.locator('[aria-label="QR code with the project link"]').count();
  await a.screenshot({ path: `${out}/transfer-a.png` });
  console.log("link length", link.length, "qr", hasQr);
  if (!link.includes("/#p=")) fail("link should carry the project in the #fragment");

  // device B: laptop, empty browser
  const b = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await b.goto(link);
  await b.getByText("decisions confirmed").waitFor({ timeout: 90_000 });
  if (b.url().includes("#p=")) fail("fragment should be cleared after import");
  const bubbles = await b.locator("section p.whitespace-pre-wrap").count();
  const title = await b.getByLabel("Project name").inputValue();
  const ready = await b.locator("p.text-2xl").innerText();
  await b.screenshot({ path: `${out}/transfer-b.png` });
  console.log({ title, bubbles, ready: ready.replace(/\s+/g, " ") });
  if (bubbles < 2) fail("expected the request and reply bubbles on device B");
  console.log(failed ? "TRANSFER: FAILED" : "TRANSFER: OK");
  if (failed) process.exitCode = 1;
} finally {
  await browser.close();
}
