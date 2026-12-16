import type { Category, Span, VagueWord } from "./types";

export interface VagueTerm {
  pattern: RegExp;
  /** Weak terms are noisy ("small practice"); only used when the AI is unavailable. */
  weak?: boolean;
  reason: string;
  category: Category;
  slot: string;
  readings?: [string, string];
}

const T = (src: string, category: Category, slot: string, reason: string, readings?: [string, string], weak = false): VagueTerm => ({
  pattern: new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${src})(?![\\p{L}\\p{M}\\p{N}])`, "giu"),
  reason,
  category,
  slot,
  readings,
  weak,
});

/** Words that sound like requirements but don't settle anything. */
export const VAGUE_TERMS: VagueTerm[] = [
  // style
  T("modern|modern-looking|contemporary", "design", "design", "A style word with no reference. Every designer pictures something different.", ["Minimal, lots of white space", "Bold colours, animations, big photos"]),
  T("sleek|slick|stylish|trendy|cool|fancy", "design", "design", "Describes a feeling, not a design. Needs examples.", ["Minimal and quiet", "Flashy with animations"]),
  T("clean|minimal|minimalist|simple design", "design", "design", "Could mean very plain or just uncluttered.", ["Text and white space only", "Uncluttered but with photos and colour"]),
  T("professional(?:-looking)?|premium|elegant|classy|luxurious|luxury", "design", "design", "Sounds clear but means different things per industry. Ask for references.", ["Corporate and formal", "Upmarket and visual"]),
  T("beautiful|attractive|eye-catching|catchy|stunning|good-looking|appealing", "design", "design", "Taste-based. Needs a reference to agree on.", undefined),
  T("nice", "design", "design", "Taste-based. Needs a reference to agree on.", undefined, true),
  T("unique|creative|out of the box", "design", "design", "No shared meaning without examples of what to avoid.", undefined),
  T("user-friendly|user friendly|easy to use|intuitive|easy to navigate", "constraint", "done", "Everyone wants this. Doesn't say what has to work or for whom.", undefined),
  // time
  T("sometime(?: in| next| around)?|(?:late|early|mid)[- ](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*", "deadline", "deadline", "A rough time, not a date.", ["The first week", "The last week"]),
  T("asap|a\\.s\\.a\\.p\\.?|as soon as possible|at the earliest|urgent(?:ly)?|immediately|right away", "deadline", "deadline", "No date given. Could mean days or weeks.", ["Within this week", "Within a month"]),
  T("quickly|quick|fast turnaround|soon|in no time|jaldi(?: se)?|jaldi jaldi", "deadline", "deadline", "Speed word without a date.", ["A few days, basic version", "A few weeks, polished"]),
  // budget
  T("cheap|affordable|low[- ]budget|small budget|tight budget|reasonable(?: price| rate)?|budget-friendly|sasta|kam budget", "budget", "budget", "No amount. Two people's 'affordable' can differ 10x.", ["Under ₹10k", "₹30k to ₹50k"]),
  // scope and quality
  T("simple|basic", "constraint", "features", "Sounds like small scope, but often sits next to big features.", ["A few static pages", "Simple to use, but with real features"]),
  T("small|just a", "constraint", "features", "Sounds like small scope, but often sits next to big features.", ["A few static pages", "Simple to use, but with real features"], true),
  T("high[- ]quality|top[- ]notch|world[- ]class|the best|perfect|flawless", "constraint", "done", "No measurable bar for 'done'.", undefined),
  T("scalable|secure|robust|fast(?: loading)?|high performance|seo[- ]friendly|seo optimi[sz]ed", "constraint", "features", "Technical goal with no number attached.", undefined),
  T("interactive|dynamic|engaging|animated", "feature", "features", "Could mean a hover effect or a full web app.", ["Small animations and effects", "Real interactive features"]),
  T("all (?:the )?(?:basic |necessary |usual |standard )?features|everything needed|full[- ]featured|complete solution|etc\\.?|and so on|and more", "feature", "features", "Open-ended scope. The list has to be written down.", undefined),
  T("some|a few|few|several|many|lots of", "constraint", "features", "Quantity without a number.", undefined, true),
  // references
  T("like (?:amazon|flipkart|apple|airbnb|uber|zomato|swiggy|instagram|netflix|google|myntra|nykaa|facebook|whatsapp|zara)(?:'s)?(?: (?:site|website|app))?", "design", "design", "A reference to a huge product. Which part do they mean: the look, the features or the scale?", ["Just the look and feel", "The actual features"]),
  T("similar to|something like|kind of like|in the style of", "design", "design", "Points at a reference without saying which parts to copy.", undefined),
  // Hinglish quality words
  T("badhiya|accha sa|achha sa|mast|ekdum (?:mast|badhiya)|simple sa", "design", "design", "Taste word (Hinglish) with no reference.", undefined),
  // Hindi (Devanagari)
  T("जल्दी(?: से)?|जल्द से जल्द|फटाफट|तुरंत", "deadline", "deadline", "No date given. Could mean days or weeks.", ["Within this week", "Within a month"]),
  T("बढ़िया|बढ़िया|अच्छा सा|अच्छी सी|शानदार|मस्त|सुंदर सा|मॉडर्न", "design", "design", "Taste word with no reference.", undefined),
  T("कम बजट|सस्ता|सस्ते में|किफायती|ज़्यादा महंगा नहीं|ज्यादा महंगा नहीं", "budget", "budget", "No amount. Two people's 'affordable' can differ 10x.", ["Under ₹10k", "₹30k to ₹50k"]),
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Vague phrases that belong to one checklist ("page-turner" for books, "good food" for events). */
export function termsFrom(words: VagueWord[] = []): VagueTerm[] {
  return words
    .filter((w) => w.phrase.trim())
    .map((w) => T(escape(w.phrase.trim()).replace(/\s+/g, "\\s+"), "other", w.slot, w.reason));
}

export interface VagueHit extends Span {
  text: string;
  term: VagueTerm;
}

export function findVagueTerms(text: string, opts: { includeWeak?: boolean; extra?: VagueWord[] } = {}): VagueHit[] {
  const hits: VagueHit[] = [];
  // the checklist's own phrases first: on the same words they win ("engaging" is about voice in a book)
  for (const term of [...termsFrom(opts.extra), ...VAGUE_TERMS]) {
    if (term.weak && !opts.includeWeak) continue;
    term.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = term.pattern.exec(text))) {
      hits.push({ start: m.index, end: m.index + m[0].length, text: m[0], term });
      if (m[0].length === 0) term.pattern.lastIndex++;
    }
  }
  // keep longest hit when two overlap
  hits.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const out: VagueHit[] = [];
  for (const h of hits) {
    const last = out[out.length - 1];
    if (last && h.start < last.end) continue;
    out.push(h);
  }
  return out;
}
