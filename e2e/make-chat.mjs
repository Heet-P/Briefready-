// Builds the demo WhatsApp exports (a made-up two-week chat between a home baker and a web designer):
//   public/samples/whatsapp-chat.zip          iPhone "Export chat" with media (_chat.txt + 2 voice notes)
//   e2e/fixtures/android/*.txt + PTT-*.opus   Android "Export chat" with media (shared as separate files)
// Voice notes are spoken by Sarvam Bulbul through the app's own /api/speak, then encoded as Opus like WhatsApp's.
// Usage: node e2e/make-chat.mjs [baseUrl]   (needs ffmpeg)
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync, strToU8 } from "fflate";

const base = process.argv[2] || "http://localhost:3100";
const CLIENT = "Priya Mehta";
const ME = "Rohan";

// [date dd/mm, time 24h, sender, text | {voice}]
const chat = [
  ["01/12", "10:02", CLIENT, "Hi Rohan! Got your number from Riya. I run a home bakery in Ahmedabad, Crumbs & Co"],
  ["01/12", "10:03", CLIENT, "Need a website for it. Something simple, 5 pages - home, menu, about, gallery, contact"],
  ["01/12", "10:05", ME, "Hi Priya! Happy to help 😊 What's your budget, and when do you need it live?"],
  ["01/12", "10:21", CLIENT, "Budget is 15k. Need it before Christmas, our cake orders peak then"],
  ["01/12", "10:22", CLIENT, "Can people order cakes on the site?"],
  ["01/12", "10:30", ME, "Yes! Do you want online payment, or just an order form that comes to your WhatsApp?"],
  ["03/12", "19:45", CLIENT, { voice: 1, lang: "en-IN", text: "Hi Rohan. Order form is fine. Payment we will take on UPI when they pick up the cake. And I want it to look warm, pastel colours, like a small cafe." }],
  ["03/12", "19:52", ME, "Got it. Do you have photos and the menu text ready?"],
  ["05/12", "11:12", CLIENT, "Photos yes, I'll send 20-25 good ones"],
  ["05/12", "11:12", CLIENT, "Menu text please you write, I'm not good at that"],
  ["05/12", "11:14", CLIENT, { image: 7 }],
  ["08/12", "16:40", CLIENT, "Spoke to my husband. We can increase the budget to 20k 👍"],
  ["08/12", "16:41", CLIENT, "Also maybe 8 pages? Add one for custom cakes, one for baking workshops and one for reviews"],
  ["08/12", "17:02", ME, "Sure, that works. Do you have a domain name already?"],
  ["10/12", "09:15", CLIENT, { voice: 2, lang: "hi-IN", text: "अभी डोमेन नहीं है। क्रम्ब्स एंड को डॉट इन ले लीजिए, पैसे मैं दूंगी। होस्टिंग भी आप ही संभाल लीजिए।" }],
  ["12/12", "21:03", CLIENT, "Can it be live by 20th December? Christmas orders start then"],
  ["12/12", "21:10", ME, "I'll check and send you the final quote tomorrow"],
  ["14/12", "10:30", CLIENT, "Hi! Any update on the quote?"],
];

const tmp = join(tmpdir(), `briefready-chat-${Date.now()}`);
mkdirSync(tmp, { recursive: true });
const voices = {};
for (const [d, t, , m] of chat) {
  if (typeof m !== "object" || !m.voice) continue;
  const res = await fetch(`${base}/api/speak`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: m.text, lang: m.lang }) });
  if (!res.ok) throw new Error(`speak failed: ${res.status} ${await res.text()}`);
  const wav = join(tmp, `v${m.voice}.wav`);
  const opus = join(tmp, `v${m.voice}.opus`);
  writeFileSync(wav, Buffer.from(await res.arrayBuffer()));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-ar", "16000", "-c:a", "libopus", "-b:a", "24k", "-f", "ogg", opus]);
  const [day, month] = d.split("/");
  const [h, min] = t.split(":");
  voices[m.voice] = {
    bytes: readFileSync(opus),
    android: `PTT-2026${month}${day}-WA${String(m.voice * 4 + 0).padStart(4, "0")}.opus`,
    iphone: `0000000${m.voice}-AUDIO-2026-${month}-${day}-${h}-${min}-10.opus`,
  };
}
rmSync(tmp, { recursive: true, force: true });

const android = [
  "01/12/2026, 09:58 - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them. Learn more.",
  ...chat.map(([d, t, who, m]) => {
    const body = typeof m === "string" ? m : m.voice ? `${voices[m.voice].android} (file attached)` : `IMG-2026${d.slice(3, 5)}${d.slice(0, 2)}-WA000${m.image}.jpg (file attached)`;
    return `${d}/2026, ${t} - ${who}: ${body}`;
  }),
].join("\n");

const ampm = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}:10 ${h < 12 ? "AM" : "PM"}`;
};
const iphone = [
  `[01/12/26, ${ampm("09:58")}] ${CLIENT}: ‎Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.`,
  ...chat.map(([d, t, who, m]) => {
    const body = typeof m === "string" ? m : m.voice ? `‎<attached: ${voices[m.voice].iphone}>` : `‎<attached: 0000000${m.image}-PHOTO-2026-${d.slice(3, 5)}-${d.slice(0, 2)}-11-14-10.jpg>`;
    return `${typeof m === "string" ? "" : "‎"}[${d}/26, ${ampm(t)}] ${who}: ${body}`;
  }),
].join("\r\n");

mkdirSync("public/samples", { recursive: true });
writeFileSync(
  "public/samples/whatsapp-chat.zip",
  zipSync({ "_chat.txt": strToU8(iphone), ...Object.fromEntries(Object.values(voices).map((v) => [v.iphone, v.bytes])) }, { level: 6 }),
);
mkdirSync("e2e/fixtures/android", { recursive: true });
writeFileSync(`e2e/fixtures/android/WhatsApp Chat with ${CLIENT}.txt`, android);
for (const v of Object.values(voices)) writeFileSync(`e2e/fixtures/android/${v.android}`, v.bytes);
console.log("wrote public/samples/whatsapp-chat.zip and e2e/fixtures/android/");
