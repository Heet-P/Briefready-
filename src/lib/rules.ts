import { guessProjectType } from "./checklist";
import type { AiPointT, AiReviewT } from "./schema";
import type { Category } from "./types";

interface Pattern {
  re: RegExp;
  category: Category;
  slot: string;
  statement: (m: string) => string;
}

const P = (src: string, category: Category, slot: string, statement: (m: string) => string): Pattern => ({
  re: new RegExp(src, "giu"),
  category,
  slot,
  statement,
});

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const PAGE = "(?:home|about(?: us)?|menu|services|contact(?: us)?|gallery|portfolio|blog|pricing|faq|projects|team|shop)";
const MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)";
const ORDINAL =
  "(?:\\d{1,2}(?:st|nd|rd|th)?|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|twenty[ -](?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)|thirtieth|thirty[ -]first)";
const NUMWORD = "(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)";

/**
 * Explicit, low-ambiguity signals. Used only when the AI is unavailable.
 * Each match quotes the request directly, so it still passes the quote check.
 */
const PATTERNS: Pattern[] = [
  // deliverables
  P("\\b(?:website|web ?site|landing page|online store|e-?commerce (?:site|store)|web app)\\b", "deliverable", "none", (m) => `Deliverable: ${m.toLowerCase()}`),
  P("\\b(?:mobile app|android app|ios app|app)\\b", "deliverable", "none", (m) => `Deliverable: ${m.toLowerCase()}`),
  P("\\b(?:logo|business cards?|brand(?:ing)? kit|poster|flyer|brochure)\\b", "deliverable", "deliverables", (m) => `Deliverable: ${m.toLowerCase()}`),
  P("\\b(?:video|reels?|youtube shorts?|promo video|explainer video)\\b", "deliverable", "none", (m) => `Deliverable: ${m.toLowerCase()}`),
  // features
  P("\\b(?:contact form|enquiry form|inquiry form|booking(?: system| form)?|appointments?|online (?:orders?|ordering|payments?)|pay online|book (?:an )?appointments?|payment gateway|payments?|log ?in|sign ?up|user accounts?|admin (?:panel|dashboard)|blog|gallery|portfolio|cart|checkout|chat|whatsapp button|newsletter|search|reviews|delivery tracking|order tracking|map|multi-?language)\\b", "feature", "features", (m) => `Feature: ${m.toLowerCase()}`),
  // platforms
  P("\\b(?:android and ios|ios and android|android|iphone|ios|play store|app store)\\b", "platform", "platforms", (m) => `Platform: ${m}`),
  // pages
  P("\\b(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -](?:pages?|screens?|sections?)\\b", "deliverable", "pages", (m) => cap(m)),
  P("\\b(?:home|about(?: us)?|contact(?: us)?|services|menu|pricing|faq|team) page\\b", "deliverable", "pages", (m) => `Page: ${m.toLowerCase()}`),
  // page lists: "Pages: Home, Menu, About and Contact" / "Need Home, Services and Contact"
  P(`\\b${PAGE}(?:\\s*(?:,|and|&)\\s*${PAGE}){2,}\\b`, "deliverable", "pages", (m) => `Pages: ${m}`),
  // definition of done
  P("\\b(?:done means|done =|finished means|complete means)[^.\\n]{3,90}", "constraint", "done", (m) => cap(m.replace(/^(done means|done =|finished means|complete means)\s*/i, ""))),
  // deadline
  P("\\b(?:by|before|on|till|until)\\s+(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\s+\\d{1,2}(?:st|nd|rd|th)?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|end of (?:the )?(?:week|month)|diwali|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?)\\b", "deadline", "deadline", (m) => `Deadline: ${m}`),
  P("\\b(?:within|in)\\s+(?:\\d+|a|one|two|three|four)\\s+(?:days?|weeks?|months?)\\b", "deadline", "deadline", (m) => `Deadline: ${m}`),
  // spoken dates (voice notes): "before the fifteenth of January"
  P(`\\b(?:by|before|on|till|until)\\s+(?:the\\s+)?${ORDINAL}\\s+(?:of\\s+)?${MONTH}\\b`, "deadline", "deadline", (m) => `Deadline: ${m}`),
  // spoken amounts: "twenty five thousand rupees"
  P(`(?:\\bbudget (?:is |of |around )?)?\\b(?:${NUMWORD}[ -]){0,3}(?:hundred|thousand|lakh|lakhs)(?:[ -]${NUMWORD}){0,3}\\s+(?:rupees|rs)\\b`, "budget", "budget", (m) => `Budget: ${m.replace(/^budget\s+(is|of|around)?\s*/i, "")}`),
  // booking-style features
  P("\\bbook(?:ing)?\\s+(?:classes|a class|tables?|slots?|sessions?|rooms?|tickets?)(?:\\s+online)?\\b", "feature", "features", (m) => `Feature: ${m.toLowerCase()}`),
  // budget
  P("(?:\\bbudget (?:is |of |around |approx\\.? |hai )?)?(?:(?:₹|rs\\.?|inr|\\$|usd)\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakh|lakhs|l)?\\b|\\b\\d[\\d,]*\\s?(?:k|lakh|lakhs)?\\s?(?:rupees|rs|inr|dollars|usd)\\b|\\b\\d+(?:\\.\\d+)?\\s?(?:k|lakh|lakhs)\\b)", "budget", "budget", (m) => `Budget: ${m.replace(/^budget\s+(is|of|around|approx\.?|hai)?\s*/i, "")}`),
  // responsibilities
  P("\\b(?:i(?:'ll| will)|we(?:'ll| will)) (?:send|provide|share|give)(?: you)? (?:the )?(?:photos|images|pictures|content|text|logo|footage|videos|copy|details)\\b", "responsibility", "content", (m) => `Client provides: ${m.split(/send|provide|share|give/i).pop()!.replace(/^\s*(you\s+)?(the\s+)?/i, "")}`),
  P("\\b(?:i|we) (?:already )?have (?:a |the |our )?(?:domain|hosting|logo|content|photos|designs?)\\b", "responsibility", "hosting", (m) => `Client already has: ${m.split(/have/i).pop()!.trim()}`),
  P("\\b(?:for|to sell|selling) (?:my|our) [a-z]+(?: [a-z]+)?\\b", "other", "purpose", (m) => cap(m)),
];

function slotFix(slot: string, type: string): string {
  // map generic slot names to what the chosen checklist uses
  if (slot === "deliverables" && (type === "website" || type === "mobile_app" || type === "video")) return "none";
  if (slot === "platforms" && type !== "mobile_app") return "none";
  if (slot === "pages" && type !== "website") return "features";
  if (slot === "hosting" && type !== "website") return "content";
  return slot;
}

/** Rule-based extraction in the same shape as the AI output. */
export function rulesExtract(text: string, forcedType?: AiReviewT["projectType"]): AiReviewT {
  const projectType = forcedType ?? guessProjectType(text);
  const points: AiPointT[] = [];
  const seen = new Set<string>();
  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = p.re.exec(text))) {
      const quote = m[0].trim();
      const key = quote.toLowerCase();
      if (!quote || seen.has(key)) continue;
      seen.add(key);
      points.push({
        label: "confirmed",
        category: p.category,
        statement: p.statement(quote),
        quote,
        slot: slotFix(p.slot, projectType),
        reason: "",
        readings: [],
      });
    }
  }
  return { projectType, points, conflicts: [], questions: [] };
}
