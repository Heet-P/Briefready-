// Builds the demo phone call (made up: an author, Sunita, talks to a ghostwriter, Rohan, in Hinglish):
//   public/samples/sample-call.mp3   played by "Try a sample call" in the app
//   e2e/fixtures/call.wav            16 kHz mono, fed to the fake microphone in e2e/call.mjs
// Each line is spoken by Sarvam Bulbul v3 with its own voice, then joined with short pauses.
// Usage: node e2e/make-call.mjs   (needs SARVAM_API_KEY in .env and ffmpeg)
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const key = (process.env.SARVAM_API_KEY || readFileSync(".env", "utf8").match(/SARVAM_API_KEY=(.*)/)?.[1] || "").trim().replace(/^"|"$/g, "");
if (!key) throw new Error("SARVAM_API_KEY not found");

const ME = "rohan";
const CLIENT = "priya";
const call = [
  [ME, "Hello Sunita ji, main Rohan बोल रहा हूँ। आपकी book के बारे में बात करते हैं। किस तरह की book है?"],
  [CLIENT, "हाँ Rohan. मुझे अपनी memoir लिखवानी है। मेरे पापा की textile mill और Surat में हमारी family की कहानी।"],
  [ME, "बहुत बढ़िया। ये family के लिए है, या publish करनी है?"],
  [CLIENT, "Publish करनी है। Young business owners पढ़ें, वही मेरे readers हैं।"],
  [ME, "Book कितनी लंबी सोची है?"],
  [CLIENT, "Around two hundred pages. और मुझे ये Diwali तक चाहिए, print करवानी है।"],
  [ME, "Budget क्या सोचा है?"],
  [CLIENT, "एक लाख रुपये। Actually, quality अच्छी हो तो डेढ़ लाख तक जा सकते हैं।"],
  [ME, "ठीक है। Research के लिए कुछ material है?"],
  [CLIENT, "हाँ, पापा की पुरानी diaries हैं, वो मैं भेज दूँगी।"],
];

const tmp = join(tmpdir(), `briefready-call-${Date.now()}`);
mkdirSync(tmp, { recursive: true });
const parts = [];
for (const [i, [speaker, text]] of call.entries()) {
  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, target_language_code: "hi-IN", model: "bulbul:v3", speaker }),
  });
  if (!res.ok) throw new Error(`speak failed: ${res.status} ${await res.text()}`);
  const { audios } = await res.json();
  const wav = join(tmp, `l${i}.wav`);
  writeFileSync(wav, Buffer.from(audios[0], "base64"));
  // same format for every line, with a pause after it, so they can be joined
  const norm = join(tmp, `n${i}.wav`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", "apad=pad_dur=0.7", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", norm]);
  parts.push(norm);
  console.log(`line ${i + 1}/${call.length}`);
}
const list = join(tmp, "list.txt");
writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
mkdirSync("public/samples", { recursive: true });
mkdirSync("e2e/fixtures", { recursive: true });
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c:a", "pcm_s16le", "e2e/fixtures/call.wav"]);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", "e2e/fixtures/call.wav", "-c:a", "libmp3lame", "-b:a", "48k", "public/samples/sample-call.mp3"]);
rmSync(tmp, { recursive: true, force: true });
console.log("wrote public/samples/sample-call.mp3 and e2e/fixtures/call.wav");
