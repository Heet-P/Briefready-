// Voice-note test: node e2e/voice.mjs <baseUrl> e2e/fixtures/voice-synthetic.wav <screenshot.png>
// The fixture is synthetic speech generated with Windows SAPI (not a real client).
import { chromium } from "playwright-core";
const [base, wav, shot] = process.argv.slice(2);
const b = await chromium.launch({ channel: "msedge", headless: true });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(base);
await p.evaluate(() => localStorage.clear());
await p.reload();
await p.locator('input[type=file]').first().setInputFiles(wav);
await p.getByText("decisions confirmed").waitFor({ timeout: 120000 });
const hasAudio = await p.locator("audio").count();
const text = await p.locator("section p.whitespace-pre-wrap").first().innerText();
const before = await p.locator("audio").first().evaluate((a) => a.currentTime);
console.log("marks:", await p.locator("mark[role=button]").count());
await p.locator("mark[role=button]").last().click();
await p.waitForTimeout(600);
const after = await p.locator("audio").first().evaluate((a) => a.currentTime);
await p.screenshot({ path: shot });
console.log({ hasAudio, seekedFrom: before, to: after.toFixed(2), text: text.slice(0, 90) });
await b.close();
