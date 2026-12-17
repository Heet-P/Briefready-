import { checklistFor, guessProjectType } from "./checklist";
import type { AiPointT, AiReviewT } from "./schema";
import type { BuiltinType, Category, Checklist } from "./types";

interface Pattern {
  re: RegExp;
  category: Category;
  /** Decisions this can settle, first one the checklist has wins. "none" = keep it, without a decision. */
  slots: string[];
  /** Skip the pattern when the checklist has none of its decisions (another pattern may want the words). */
  strict: boolean;
  statement: (m: string) => string;
}

/** `slot` "a|b|none": candidates in order. A trailing "!" makes the pattern strict. */
const P = (src: string, category: Category, slot: string, statement: (m: string) => string): Pattern => ({
  re: new RegExp(src, "giu"),
  category,
  slots: slot.replace(/!$/, "").split("|"),
  strict: slot.endsWith("!"),
  statement,
});

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const PAGE = "(?:home|about(?: us)?|menu|services|contact(?: us)?|gallery|portfolio|blog|pricing|faq|projects|team|shop)";
const MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)";
const ORDINAL =
  "(?:\\d{1,2}(?:st|nd|rd|th)?|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|twenty[ -](?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)|thirtieth|thirty[ -]first)";
const NUMWORD = "(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)";
const NUM = "(?:\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakh)?|[०-९]+)";
const HEDGE = "(?:(?:around|about|approx\\.?|approximately|roughly|nearly|almost|max(?:imum)?|minimum|at least|up to|over|lagbhag|करीब|लगभग)\\s+)?";

/**
 * Explicit, low-ambiguity signals. Used only when the AI is unavailable.
 * Each match quotes the request directly, so it still passes the quote check.
 */
const PATTERNS: Pattern[] = [
  // deliverables
  P("\\b(?:website|web ?site|landing page|online store|e-?commerce (?:site|store)|web app)\\b", "deliverable", "none", (m) => `Deliverable: ${m.toLowerCase()}`),
  P("\\b(?:mobile app|android app|ios app|app)\\b", "deliverable", "none", (m) => `Deliverable: ${m.toLowerCase()}`),
  P("\\b(?:logo|business cards?|brand(?:ing)? kit|poster|flyer|brochure)\\b", "deliverable", "deliverables|none", (m) => `Deliverable: ${m.toLowerCase()}`),
  P("\\b(?:video|reels?|youtube shorts?|promo video|explainer video)\\b", "deliverable", "none", (m) => `Deliverable: ${m.toLowerCase()}`),
  // features
  P("\\b(?:contact form|enquiry form|inquiry form|booking(?: system| form)?|appointments?|online (?:orders?|ordering|payments?)|pay online|book (?:an )?appointments?|payment gateway|payments?|log ?in|sign ?up|user accounts?|admin (?:panel|dashboard)|blog|gallery|portfolio|cart|checkout|chat|whatsapp button|newsletter|search|reviews|delivery tracking|order tracking|map|multi-?language)\\b", "feature", "features|none", (m) => `Feature: ${m.toLowerCase()}`),
  // platforms
  P("\\b(?:android and ios|ios and android|android|iphone|ios|play store|app store)\\b", "platform", "platforms|none", (m) => `Platform: ${m}`),
  // book length: "50,000 words", "200 pages", "12 chapters" (before the website page patterns)
  P(`${HEDGE}${NUM}\\s*(?:words?|pages?|chapters?|शब्द|पेज|पन्ने|पन्नों|अध्याय)(?![\\p{L}\\p{M}])`, "constraint", "length!", (m) => `Length: ${m}`),
  // pages
  P("\\b(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -](?:pages?|screens?|sections?)\\b", "deliverable", "pages|features|none", (m) => cap(m)),
  P("\\b(?:home|about(?: us)?|contact(?: us)?|services|menu|pricing|faq|team) page\\b", "deliverable", "pages|features|none", (m) => `Page: ${m.toLowerCase()}`),
  // page lists: "Pages: Home, Menu, About and Contact" / "Need Home, Services and Contact"
  P(`\\b${PAGE}(?:\\s*(?:,|and|&)\\s*${PAGE}){2,}\\b`, "deliverable", "pages|features|none", (m) => `Pages: ${m}`),
  // guests: "around 250 people", "150 log", "300 लोग"
  P(`${HEDGE}${NUM}\\s*\\+?\\s*(?:people|guests|attendees|participants|pax|delegates|students|members|visitors|log|लोग|लोगों|मेहमान|गेस्ट)(?![\\p{L}\\p{M}])`, "other", "audience!", (m) => `Guests: ${m}`),
  // event date said plainly: "12th Oct", "March 3", "15 मार्च"
  P(`\\b(?:${ORDINAL}\\s+(?:of\\s+)?${MONTH}|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?)\\b|[०-९\\d]{1,2}\\s+(?:जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर)`, "deadline", "date!", (m) => `Date: ${m}`),
  // kind of event / kind of book
  P("\\b(?:wedding(?: reception)?|sangeet|engagement|birthday party|anniversary party|conference|summit|hackathon|college fest|tech fest|workshop|seminar|meetup|product launch|launch event|corporate offsite|farewell(?: party)?|annual day|sports day|concert|exhibition|webinar)\\b", "deliverable", "event_type!", (m) => `Event: ${m.toLowerCase()}`),
  P("\\b(?:memoir|autobiography|biography|self-help|novel|thriller|romance|fantasy|children's (?:picture )?book|cookbook|poetry collection|business book|leadership book|non-fiction|fiction)\\b|(?<![\\p{L}\\p{M}])(?:आत्मकथा|जीवनी|उपन्यास|कहानी संग्रह|कविता संग्रह|सेल्फ-हेल्प|मेमॉयर)(?![\\p{L}\\p{M}])", "deliverable", "genre!", (m) => `Genre: ${m.toLowerCase()}`),
  // books: outline, rights, samples
  P("\\b(?:i (?:already )?have (?:an?|the) (?:chapter )?outline|(?:chapter )?outline is (?:ready|done)|chapters are (?:already )?planned)\\b", "constraint", "outline!", (m) => cap(m)),
  P("\\b(?:ghost-?written|(?:only )?my name (?:on the cover|as (?:the )?author)|under my name|no credit for (?:the )?writer|co-?author credit)\\b", "constraint", "rights!", (m) => `Byline: ${m}`),
  P("\\b(?:i(?:'ll| will| can) (?:share|send) (?:you )?(?:my |a |some )?(?:writing )?samples?|(?:my )?(?:blog|articles|linkedin posts) (?:show|have) my (?:voice|style))\\b", "responsibility", "voice!", (m) => cap(m)),
  // events: registration, sponsors, food, venue
  P("\\b(?:(?:registrations?|register|sign[- ]?ups?|tickets?)\\s+(?:will be\\s+|is\\s+)?(?:through|via|on|using)\\s+(?:a\\s+|our\\s+)?[\\p{L} ]{0,20}?(?:form|website|site|app|link|page|whatsapp|bookmyshow|townscript|konfhub|lufolio|eventbrite)|free entry|entry is free|paid tickets?|tickets? (?:at|for|of|priced at) (?:₹|rs\\.?\\s?)?\\d[\\d,]*|invite[- ]only|by invitation(?: only)?)", "other", "registration!", (m) => `Registration: ${m}`),
  P("\\b(?:no sponsors?|sponsors? (?:are |is )?(?:already )?(?:confirmed|on board|finali[sz]ed|locked)|(?:\\d+|two|three|four|five) sponsors? (?:are |is )?(?:confirmed|on board))\\b", "other", "sponsors!", (m) => `Sponsors: ${m}`),
  P("\\b(?:pure veg(?:etarian)?|veg and non[- ]veg|non[- ]veg(?:etarian)?|jain food|buffet|high tea|live counters?|thali|packed (?:meals?|food|lunch)|(?:meal|food) boxes|no food)\\b", "other", "food!", (m) => `Food: ${m}`),
  P("\\b(?:venue (?:is )?(?:already )?(?:booked|fixed|confirmed|finali[sz]ed)|(?:at|in) (?:a |the |our )?[\\p{L}' ]{2,30}?(?:hotel|banquet(?: hall)?|resort|club ?house|lawns?|auditorium|convention (?:centre|center)|campus|farmhouse|community hall))\\b", "other", "venue!", (m) => `Venue: ${m}`),
  // definition of done
  P("\\b(?:done means|done =|finished means|complete means)[^.\\n]{3,90}", "constraint", "done", (m) => cap(m.replace(/^(done means|done =|finished means|complete means)\s*/i, ""))),
  // deadline
  P("\\b(?:by|before|on|till|until)\\s+(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\s+\\d{1,2}(?:st|nd|rd|th)?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|end of (?:the )?(?:week|month)|diwali|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?)\\b", "deadline", "deadline|date", (m) => `Deadline: ${m}`),
  P("\\b(?:within|in)\\s+(?:\\d+|a|one|two|three|four)\\s+(?:days?|weeks?|months?)\\b", "deadline", "deadline|date", (m) => `Deadline: ${m}`),
  // spoken dates (voice notes): "before the fifteenth of January"
  P(`\\b(?:by|before|on|till|until)\\s+(?:the\\s+)?${ORDINAL}\\s+(?:of\\s+)?${MONTH}\\b`, "deadline", "deadline|date", (m) => `Deadline: ${m}`),
  // Hindi: "15 जनवरी तक", "15 जनवरी से पहले", "दिवाली से पहले" (Devanagari has no \b, so no word boundaries here)
  P("[०-९\\d]{1,2}\\s*(?:जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर)\\s*(?:तक|से पहले)|दिवाली से पहले", "deadline", "deadline|date", (m) => `Deadline: ${m}`),
  // spoken amounts: "twenty five thousand rupees"
  P(`(?:\\bbudget (?:is |of |around )?)?\\b(?:${NUMWORD}[ -]){0,3}(?:hundred|thousand|lakh|lakhs)(?:[ -]${NUMWORD}){0,3}\\s+(?:rupees|rs)\\b`, "budget", "budget", (m) => `Budget: ${m.replace(/^budget\s+(is|of|around)?\s*/i, "")}`),
  // booking-style features
  P("\\bbook(?:ing)?\\s+(?:classes|a class|tables?|slots?|sessions?|rooms?|tickets?)(?:\\s+online)?\\b", "feature", "features", (m) => `Feature: ${m.toLowerCase()}`),
  // budget
  P("(?:\\bbudget (?:is |of |around |approx\\.? |hai )?)?(?:(?:₹|rs\\.?|inr|\\$|usd)\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakh|lakhs|l)?\\b|\\b\\d[\\d,]*\\s?(?:k|lakh|lakhs)?\\s?(?:rupees|rs|inr|dollars|usd)\\b|\\b\\d+(?:\\.\\d+)?\\s?(?:k|lakh|lakhs)\\b(?!\\s*(?:words?|pages?|chapters?|copies|views|followers|subscribers|people|guests|students|log|log[oō]n)\\b))", "budget", "budget", (m) => `Budget: ${m.replace(/^budget\s+(is|of|around|approx\.?|hai)?\s*/i, "")}`),
  // responsibilities
  P("\\b(?:i(?:'ll| will)|we(?:'ll| will)) (?:send|provide|share|give)(?: you)? (?:the )?(?:photos|images|pictures|content|text|logo|footage|videos|copy|details)\\b", "responsibility", "content|research|none", (m) => `Client provides: ${m.split(/send|provide|share|give/i).pop()!.replace(/^\s*(you\s+)?(the\s+)?/i, "")}`),
  P("\\b(?:i|we) (?:already )?have (?:a |the |our )?(?:domain|hosting|logo|content|photos|designs?)\\b", "responsibility", "hosting|content|none", (m) => `Client already has: ${m.split(/have/i).pop()!.trim()}`),
  P("\\b(?:for|to sell|selling) (?:my|our) [a-z]+(?: [a-z]+)?\\b", "other", "purpose|none", (m) => cap(m)),
];

/** The first of the pattern's decisions that the checklist has ("none" always matches). */
function slotFor(p: Pattern, ids: Set<string>): string | undefined {
  return p.slots.find((s) => s === "none" || ids.has(s));
}

/** Rule-based extraction in the same shape as the AI output. */
export function rulesExtract(text: string, forced?: BuiltinType | Checklist): AiReviewT {
  const projectType: BuiltinType = typeof forced === "string" ? forced : guessProjectType(text);
  const checklist = typeof forced === "object" ? forced : checklistFor(projectType);
  const ids = new Set(checklist.slots.map((s) => s.id));
  const points: AiPointT[] = [];
  const seen = new Set<string>();
  for (const p of PATTERNS) {
    const slot = slotFor(p, ids) ?? (p.strict ? undefined : p.slots[0]);
    if (!slot) continue;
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
        slot,
        reason: "",
        readings: [],
      });
    }
  }
  return { projectType, points, conflicts: [], questions: [] };
}
