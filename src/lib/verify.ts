import type { MatchMethod, Span } from "./types";

export interface QuoteMatch extends Span {
  /** The real text from the source at [start, end). */
  text: string;
  method: MatchMethod;
  score: number;
}

const FUZZY_THRESHOLD = 0.85;
const MAX_QUOTE = 240;

const QUOTE_CHARS = /[‘’‚‛′`´]/g;
const DQUOTE_CHARS = /[“”„‟″«»]/g;
const DASH_CHARS = /[‐-―−]/g;

function normChar(c: string): string {
  return c
    .replace(QUOTE_CHARS, "'")
    .replace(DQUOTE_CHARS, '"')
    .replace(DASH_CHARS, "-")
    .toLowerCase();
}

/**
 * Normalises text (case, whitespace runs, quote marks, dashes) and keeps a map
 * from each normalised index back to the original index.
 */
export function normaliseWithMap(src: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let lastWasSpace = true; // drops leading whitespace
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (/\s/.test(c)) {
      if (!lastWasSpace) {
        norm += " ";
        map.push(i);
        lastWasSpace = true;
      }
      continue;
    }
    const n = normChar(c);
    for (const ch of n) {
      norm += ch;
      map.push(i);
    }
    lastWasSpace = false;
  }
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

/** Strips wrapping quote marks and trailing punctuation the model may add. */
export function cleanQuote(q: string): string {
  let s = q.trim();
  s = s.replace(/^[\s"'“”‘’«»]+|[\s"'“”‘’«»]+$/g, "");
  s = s.replace(/^\.\.\.|\.\.\.$|^…|…$/g, "").trim();
  s = s.replace(/[.,;:!?]+$/g, "").trim();
  return s;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = new Array(b.length + 1);
  let cur = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    const ac = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const cost = ac === b.charCodeAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[b.length];
}

function isWordChar(c: string | undefined): boolean {
  return !!c && /[\p{L}\p{N}]/u.test(c);
}

/** Expands a span outward so it never cuts a word in half. */
function snapToWords(src: string, start: number, end: number): Span {
  while (start > 0 && isWordChar(src[start - 1]) && isWordChar(src[start])) start--;
  while (end < src.length && isWordChar(src[end - 1]) && isWordChar(src[end])) end++;
  // trim whitespace/punctuation at the edges
  while (start < end && /[\s.,;:!?]/.test(src[start])) start++;
  while (end > start && /[\s.,;:!?]/.test(src[end - 1])) end--;
  return { start, end };
}

/**
 * Finds a model-proposed quote in the source text.
 * Returns the real source span, or null if the words are not there.
 * Tiers: exact substring -> normalised match -> fuzzy window (similarity >= 0.85).
 */
export function findQuote(source: string, rawQuote: string): QuoteMatch | null {
  const quote = cleanQuote(rawQuote);
  if (!quote || quote.length > MAX_QUOTE) return null;

  // 1. exact
  const exact = source.indexOf(quote);
  if (exact >= 0) {
    return { start: exact, end: exact + quote.length, text: quote, method: "exact", score: 1 };
  }

  // 2. normalised
  const { norm, map } = normaliseWithMap(source);
  const nq = normaliseWithMap(quote).norm;
  if (!nq) return null;
  const ni = norm.indexOf(nq);
  if (ni >= 0) {
    const start = map[ni];
    const end = map[ni + nq.length - 1] + 1;
    const span = snapToWords(source, start, end);
    return { ...span, text: source.slice(span.start, span.end), method: "normalised", score: 1 };
  }

  // 3. fuzzy (only for quotes long enough to be meaningful)
  if (nq.length < 6) return null;
  let best = { score: 0, start: -1, len: 0 };
  const lens = [nq.length, Math.round(nq.length * 0.9), Math.round(nq.length * 1.1)];
  for (let i = 0; i < norm.length; i++) {
    if (i > 0 && norm[i - 1] !== " ") continue; // window starts at word boundaries
    for (const L of lens) {
      if (i + L > norm.length + 2) continue;
      const window = norm.slice(i, i + L);
      const d = levenshtein(nq, window);
      const score = 1 - d / Math.max(nq.length, window.length);
      if (score > best.score) best = { score, start: i, len: window.length };
    }
  }
  if (best.score >= FUZZY_THRESHOLD && best.start >= 0) {
    const start = map[best.start];
    const end = map[Math.min(best.start + best.len, map.length) - 1] + 1;
    const span = snapToWords(source, start, end);
    if (span.end > span.start) {
      return { ...span, text: source.slice(span.start, span.end), method: "fuzzy", score: best.score };
    }
  }
  return null;
}

export function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}
