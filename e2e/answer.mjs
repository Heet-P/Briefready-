// Client answer link end to end: node e2e/answer.mjs [baseUrl] [outDir]
// Freelancer (desktop) sends an answer link → client (phone) answers in Hindi, one answer by voice →
// return link → brief updates → client approves the brief → "Approved by client".
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const base = process.argv[2] || "http://localhost:3100";
const out = process.argv[3] || ".";
const fail = (m) => {
  console.error("FAIL:", m);
  process.exitCode = 1;
};
const log = (m) => console.log("·", m);

// A Hindi voice answer for the fake microphone, spoken by Sarvam Bulbul through our own API.
const said = "पंद्रह जनवरी तक वेबसाइट चाहिए";
const tts = await fetch(`${base}/api/speak`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: said, lang: "hi-IN" }) });
if (!tts.ok) throw new Error(`speak failed: ${tts.status}`);
const wav = resolve(out, "hindi-answer.wav");
writeFileSync(wav, Buffer.from(await tts.arrayBuffer()));

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${wav}`],
});

/** window.open is captured, so the WhatsApp text can be read instead of opening wa.me */
const capture = () => {
  window.open = (u) => {
    (window.__opened ||= []).push(String(u));
    return null;
  };
};
/** Waits for the next WhatsApp message the page opens and returns its text. */
const opened = new WeakMap();
const lastOpened = async (page) => {
  const seen = opened.get(page) ?? 0;
  await page.waitForFunction((n) => (window.__opened?.length ?? 0) > n, seen, { timeout: 60_000 }).catch(() => {
    throw new Error("nothing was sent to WhatsApp");
  });
  const list = await page.evaluate(() => window.__opened);
  opened.set(page, list.length);
  return new URL(list.at(-1)).searchParams.get("text") ?? "";
};

async function newPage(tag, viewport) {
  const ctx = await browser.newContext({ viewport, permissions: ["microphone"] });
  await ctx.addInitScript(capture);
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept());
  page.on("console", (m) => m.type() === "error" && console.log(`[${tag} console] ${m.text().slice(0, 300)}`));
  page.on("pageerror", (e) => fail(`${tag} page error: ${e.message}`));
  return page;
}

/** The client answers in Hindi: option (b) first, a voice answer second, then the first option or skip. */
async function answerAsClient(page, link) {
  await page.goto(link);
  opened.set(page, 0);
  await page.getByRole("button", { name: /हिन्दी/ }).click();
  await page.locator("h1").filter({ hasText: /[ऀ-ॿ]/ }).first().waitFor({ timeout: 60_000 });
  await page.screenshot({ path: `${out}/answer-1-question-hi.png` });
  const speak = page.waitForResponse((r) => r.url().endsWith("/api/speak"), { timeout: 30_000 });
  await page.getByTestId("speak").click();
  if ((await speak).status() !== 200) fail("question was not read aloud");
  else log("question read aloud in Hindi");

  for (let i = 0; i < 12; i++) {
    const counter = await page.getByText(/^\d+ \/ \d+$/).textContent({ timeout: 2_000 }).catch(() => null);
    if (!counter) break;
    const options = page.getByTestId("option");
    const n = await options.count();
    if (i === 1) {
      if (n) await page.getByTestId("else").click();
      await page.getByTestId("mic").click();
      await page.waitForTimeout(2_600);
      await page.getByTestId("mic").click();
      await page.waitForFunction(() => document.querySelector("#ans")?.value.trim().length > 3, null, { timeout: 60_000 });
      log(`voice answer transcribed: ${await page.locator("#ans").inputValue()}`);
      await page.screenshot({ path: `${out}/answer-2-voice.png` });
      await page.getByTestId("next").click();
    } else if (n) {
      await options.nth(i === 0 && n > 1 ? 1 : 0).click();
      await page.waitForTimeout(400);
    } else {
      await page.getByTestId("skip").click();
    }
  }
  await page.screenshot({ path: `${out}/answer-3-review.png` });
  await page.getByTestId("send").click();
  await page.getByRole("link").filter({ hasText: /WhatsApp/ }).waitFor({ timeout: 60_000 });
  const text = await lastOpened(page);
  log(`client's WhatsApp message:\n${text.replace(/#r=\S+/, "#r=…")}`);
  return text;
}

try {
  const me = await newPage("freelancer", { width: 1440, height: 900 });
  await me.goto(base);
  await me.evaluate(() => localStorage.clear());
  await me.reload();
  await me.locator("#start").fill(
    "Hi, I run a small bakery in Ahmedabad. I need a website where people can see our cakes and place orders. Something modern and clean. Budget is around 40k.",
  );
  await me.getByRole("button", { name: "Review message" }).click();
  await me.getByRole("button", { name: "Send answer link" }).waitFor({ timeout: 90_000 });
  await me.getByRole("button", { name: "Send answer link" }).click();
  const ask = await lastOpened(me);
  const link = ask.match(/https?:\/\/\S+\/answer#\S+/)?.[0];
  if (!link) throw new Error(`no answer link in: ${ask}`);
  log(`answer link: ${link.length} characters`);

  const client = await newPage("client", { width: 390, height: 844 });
  const reply = await answerAsClient(client, link);
  const code = reply.match(/#r=([A-Za-z0-9_-]+)/)?.[1];
  if (!code) throw new Error("no return link in the client's message");

  // the freelancer taps the return link
  await me.goto(`${base}/#r=${code}`);
  opened.set(me, await me.evaluate(() => window.__opened?.length ?? 0)); // a #r= link doesn't reload the page
  await me.getByText("Answer link · Hindi").first().waitFor({ timeout: 30_000 });
  await me.getByText("Reading the reply and updating the brief…").waitFor({ state: "detached", timeout: 120_000 });
  await me.waitForTimeout(600);
  await me.screenshot({ path: `${out}/answer-4-freelancer.png` });
  const chat = await me.locator("main").innerText();
  if (!/Client chose \(b\)/.test(chat)) fail("tapped option not shown as 'Client chose (b)'");
  if (!/In English/.test(chat)) fail("no English translation under the Hindi answer");
  log(/This reply settled/.test(chat) ? `settled: ${chat.match(/This reply settled: (.*)/)?.[1]}` : "nothing newly settled (check screenshot)");

  // pasting the same message again doesn't add it twice
  await me.locator("form textarea").last().fill(reply);
  await me.locator("form textarea").last().press("Control+Enter");
  await me.getByText("These answers are already in the project.").waitFor({ timeout: 10_000 }).catch(() => fail("duplicate reply not detected"));

  // brief approval
  await me.getByRole("button", { name: "Ask client to approve" }).last().click();
  const approve = (await lastOpened(me)).match(/https?:\/\/\S+\/answer#\S+/)?.[0];
  if (!approve) throw new Error("no approval link");
  await client.goto(approve);
  opened.set(client, 0);
  await client.getByRole("button", { name: /हिन्दी/ }).click().catch(async (e) => {
    await client.screenshot({ path: `${out}/answer-error-approve.png` });
    log(`client page: ${(await client.locator("body").innerText()).slice(0, 300).replace(/\n/g, " | ")}`);
    throw e;
  });
  await client.getByTestId("approve").waitFor({ timeout: 60_000 });
  await client.screenshot({ path: `${out}/answer-5-approve-hi.png`, fullPage: true });
  await client.getByTestId("approve").click();
  await client.getByRole("link").filter({ hasText: /WhatsApp/ }).waitFor({ timeout: 60_000 });
  const ok = (await lastOpened(client)).match(/#r=([A-Za-z0-9_-]+)/)?.[1];
  await me.goto(`${base}/#r=${ok}`);
  opened.set(me, await me.evaluate(() => window.__opened?.length ?? 0)); // a #r= link doesn't reload the page
  await me.getByText(/Approved by client ·/).first().waitFor({ timeout: 20_000 });
  await me.screenshot({ path: `${out}/answer-6-approved.png` });
  log("brief approved by the client");
} catch (e) {
  fail(e instanceof Error ? e.message : String(e));
} finally {
  await browser.close();
}
console.log(process.exitCode ? "answer e2e FAILED" : "answer e2e OK");
