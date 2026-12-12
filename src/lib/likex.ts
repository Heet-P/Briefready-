import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { z } from "zod";
import { PROVIDER_LABEL, aiAvailable, callJson } from "./ai";

/**
 * "Like X" decoder: the client says "make it like apple.com". We read the reference
 * site's structure (menu, headings, obvious features) and turn it into a question
 * with concrete options. Output is always labelled as suggestions.
 */

const BRANDS: Record<string, string> = {
  amazon: "https://www.amazon.in",
  flipkart: "https://www.flipkart.com",
  apple: "https://www.apple.com/in/",
  airbnb: "https://www.airbnb.co.in",
  uber: "https://www.uber.com/in/en/",
  zomato: "https://www.zomato.com",
  swiggy: "https://www.swiggy.com",
  starbucks: "https://www.starbucks.in",
  myntra: "https://www.myntra.com",
  nykaa: "https://www.nykaa.com",
  netflix: "https://www.netflix.com/in/",
  zara: "https://www.zara.com/in/",
  notion: "https://www.notion.so",
  stripe: "https://stripe.com",
  shopify: "https://www.shopify.com/in",
  canva: "https://www.canva.com",
  spotify: "https://open.spotify.com",
  instagram: "https://about.instagram.com",
  google: "https://about.google",
};

export function resolveReference(ref: string): string | null {
  const t = ref.trim();
  const url = t.match(/https?:\/\/[^\s"'<>]+/i)?.[0];
  if (url) return url;
  const domain = t.match(/\b((?:[a-z0-9-]+\.)+(?:com|in|co|io|org|net|app|dev|store|shop|co\.in|ai))\b/i)?.[1];
  if (domain) return `https://${domain}`;
  const brand = Object.keys(BRANDS).find((b) => new RegExp(`\\b${b}\\b`, "i").test(t));
  return brand ? BRANDS[brand] : null;
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    const mapped = v.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapped ? privateIp(mapped[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function assertPublic(u: URL) {
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Only http and https links can be read.");
  if (u.port && !["80", "443", ""].includes(u.port)) throw new Error("That port isn't allowed.");
  const addrs = isIP(u.hostname) ? [{ address: u.hostname }] : await lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error("That address isn't allowed.");
}

/** Fetches a public page safely: no private addresses, max 3 redirects, 6 s, 1 MB. */
export async function safeFetchHtml(start: string): Promise<{ url: string; html: string }> {
  let url = new URL(start);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(url, {
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; BriefReady/1.0)", Accept: "text/html" },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        url = new URL(res.headers.get("location")!, url);
        continue;
      }
      if (!res.ok) throw new Error(`The site answered ${res.status}.`);
      const reader = res.body?.getReader();
      if (!reader) throw new Error("Empty page.");
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (size < 1_000_000) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
      reader.cancel().catch(() => {});
      return { url: url.toString(), html: new TextDecoder().decode(Buffer.concat(chunks)) };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("Too many redirects.");
}

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function readStructure(html: string) {
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = decode(html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i)?.[1] ?? "");
  const navHtml = (html.match(/<nav[\s\S]*?<\/nav>/gi) ?? []).join(" ") || (html.match(/<header[\s\S]*?<\/header>/i)?.[0] ?? "");
  const pages = [...new Set([...navHtml.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => decode(m[1])).filter((t) => t.length > 1 && t.length < 30))].slice(0, 10);
  const headings = [...new Set([...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => decode(m[1])).filter((t) => t.length > 2 && t.length < 90))].slice(0, 10);
  const low = html.toLowerCase();
  const signals = [
    [/add to (cart|bag)|cart|checkout/, "Shopping cart"],
    [/sign in|log in|login|my account/, "Login / accounts"],
    [/type="search"|search/, "Search"],
    [/<video|youtube\.com\/embed/, "Video"],
    [/book now|book a table|reserve|appointment/, "Booking"],
    [/menu/, "Menu"],
    [/pricing|plans/, "Pricing page"],
    [/dark|#000000|background:#000/, "Dark sections"],
  ]
    .filter(([re]) => (re as RegExp).test(low))
    .map(([, label]) => label as string)
    .slice(0, 6);
  return { title, description, pages, headings, signals };
}

const AiLikeX = z.object({
  summary: z.string().describe("One sentence: what the reference site is like (layout, look, features)."),
  question: z.string().describe("One friendly question to the client asking which part of the reference they mean."),
  options: z.array(z.string()).describe("3 or 4 short, concrete options, each a different aspect: look, layout, a feature, scale."),
});

export interface LikeXResult {
  reference: string;
  url: string;
  title: string;
  pages: string[];
  signals: string[];
  summary: string;
  question: string;
  options: string[];
  mode: "ai" | "rules";
  model?: string;
}

export async function decodeReference(reference: string, context = ""): Promise<LikeXResult> {
  const start = resolveReference(reference);
  if (!start) throw new Error("I couldn't tell which site that refers to. Paste its link instead.");
  const { url, html } = await safeFetchHtml(start);
  const s = readStructure(html);
  const host = new URL(url).hostname.replace(/^www\./, "");
  const base = { reference, url, title: s.title || host, pages: s.pages, signals: s.signals };

  if (aiAvailable()) {
    try {
      const user = `Client wrote: "${reference}"\nProject context: ${context.slice(0, 600)}\n\nReference site: ${host}\nTitle: ${s.title}\nDescription: ${s.description}\nMenu items: ${s.pages.join(", ")}\nHeadings: ${s.headings.join(" | ")}\nDetected: ${s.signals.join(", ")}\n\nReply with compact JSON on a single line.`;
      const { out, provider } = await callJson(
        AiLikeX,
        "like_x",
        "A client pointed at a reference website. Using only the facts given about that site, explain briefly what it's like and write one question with 3-4 concrete options so the client can say which part they actually want (the look, the layout/sections, a specific feature, or the scale). Plain English, no jargon. Never claim facts not in the input.",
        user,
        800,
      );
      const question = out.question.replace(/\s*\(?\s*options?\s*:.*$/i, "").trim() || out.question;
      return { ...base, summary: out.summary, question, options: out.options.filter(Boolean).slice(0, 4), mode: "ai", model: PROVIDER_LABEL[provider] };
    } catch (e) {
      console.error("[likex] AI failed, using rules:", e instanceof Error ? e.message : e);
    }
  }
  const options = [
    "The overall look and feel (colours, spacing, photos)",
    s.pages.length ? `The same sections: ${s.pages.slice(0, 4).join(", ")}` : "The same page layout",
    ...s.signals.filter((x) => x !== "Dark sections").slice(0, 2).map((x) => `${x}, like they have`),
  ].slice(0, 4);
  return {
    ...base,
    summary: `${host}${s.pages.length ? ` has sections like ${s.pages.slice(0, 4).join(", ")}` : ""}${s.signals.length ? ` and features such as ${s.signals.join(", ").toLowerCase()}` : ""}.`,
    question: `When you say "${reference}", which part do you mean?`,
    options,
    mode: "rules",
  };
}
