import type { BuiltinType, Checklist, DecisionKind, Priority, ProjectType, Review, Slot } from "./types";

export type { Slot } from "./types";

const S = (
  id: string,
  label: string,
  question: string,
  priority: Priority,
  kind: DecisionKind,
  options: string[] = [],
  extra: Partial<Slot> = {},
): Slot => ({ id, label, question, options, priority, kind, ...extra });

// Evidence a point must have before it can settle these decisions (else it moves to `fallback`).
const DESIGN = {
  taste: true,
  evidence:
    "\\b(?:colou?rs?|fonts?|typography|style|looks?|feel|themes?|dark|light|minimal(?:ist)?|clean|modern|premium|elegant|simple|bold|warm|logo|brand(?:ing)?|design|layout|like|similar|references?|inspired|aesthetic|vibe|photos?|images?|figma|mockups?|black|white|red|blue|green|yellow|pink|purple|orange|gold)\\b",
};
const CONTENT = {
  evidence:
    "\\b(?:photos?|images?|pictures?|pics?|text|content|copy|write|writing|written|logos?|videos?|footage|assets?|materials?|send|provide|share|give|banners?|descriptions?|details|info)\\b",
};
const PAGE_NAME = "(?:home|about|contact|menu|services|gallery|portfolio|blog|pricing|faq|projects|team|shop|careers|testimonials)";
const PAGES = {
  once: true,
  // a number, the word page/screen/section, or at least two page names
  evidence: `\\d|\\bpages?\\b|\\bscreens?\\b|\\bsingle\\b|\\bone[- ]pager?\\b|\\blanding\\b|\\bsections?\\b|\\b${PAGE_NAME}\\b[\\s\\S]*\\b${PAGE_NAME}\\b`,
  fallback: "features",
};

/**
 * The decisions every request of a given type has to settle before work starts.
 * A slot with no verified, confirmed evidence is reported as Missing.
 */
export const CHECKLISTS: Record<BuiltinType, Checklist> = {
  website: {
    id: "website",
    label: "Website",
    slots: [
      S("purpose", "Purpose and audience", "What should a visitor do on the site, and who are they?", "blocking", "text"),
      S("pages", "Pages / sections", "Which pages do you need?", "blocking", "list", ["Home, About, Contact", "Home + 3 to 5 inner pages", "A single long landing page"], PAGES),
      S("features", "Features", "Which features must it have?", "blocking", "list", ["Contact form", "Online payments", "Booking", "Login / accounts"]),
      S("content", "Content (text, images)", "Who will provide the text and images?", "cost", "text", ["You send everything", "I write the text", "We use stock images"], CONTENT),
      S("design", "Style and references", "Can you share 1 or 2 websites you like the look of?", "polish", "text", [], DESIGN),
      S("deadline", "Deadline", "When does it need to be live?", "blocking", "date", ["Within a week", "In 2 to 3 weeks", "A specific date"]),
      S("budget", "Budget", "What budget do you have in mind?", "cost", "amount"),
      S("hosting", "Domain and hosting", "Do you already have a domain and hosting?", "cost", "choice", ["Yes, both", "Domain only", "Neither, please set it up"]),
      S("done", "Definition of done", "How will we know it's finished? For example: approved pages, live on your domain, number of revision rounds.", "blocking", "text", [], { once: true }),
    ],
  },
  mobile_app: {
    id: "mobile_app",
    label: "Mobile app",
    slots: [
      S("purpose", "Purpose and users", "Who will use the app, and what is the main thing they do in it?", "blocking", "text"),
      S("platforms", "Platforms", "Which platforms do you need?", "blocking", "choice", ["Android only", "iOS only", "Both"]),
      S("features", "Features", "Which features must the first version have?", "blocking", "list"),
      S("accounts", "Accounts and data", "Do users need to sign up and log in? Where should the data be stored?", "cost", "text", ["No login", "Email / phone login", "Social login"]),
      S("design", "Design and references", "Do you have designs, or apps you'd like it to feel like?", "polish", "text", [], DESIGN),
      S("deadline", "Deadline", "When do you need the first version?", "blocking", "date", ["Within 2 weeks", "Within a month", "A specific date"]),
      S("budget", "Budget", "What budget do you have in mind?", "cost", "amount"),
      S("publishing", "Store publishing", "Should I publish it to the Play Store / App Store, and do you have developer accounts?", "cost", "choice"),
      S("done", "Definition of done", "What has to work for you to accept the app as finished?", "blocking", "text", [], { once: true }),
    ],
  },
  branding_design: {
    id: "branding_design",
    label: "Branding / design",
    slots: [
      S("deliverables", "Deliverables", "Which items do you need designed?", "blocking", "list", ["Logo only", "Logo + business card", "Full brand kit"]),
      S("purpose", "Brand and audience", "What does the business do, and who are its customers?", "blocking", "text"),
      S("design", "Style and references", "Can you share examples of designs you like (and any you don't)?", "polish", "text", [], DESIGN),
      S("content", "Inputs", "What should appear in it: name, tagline, colours you must keep?", "cost", "text", [], CONTENT),
      S("formats", "File formats and usage", "Where will it be used, and which file formats do you need?", "cost", "choice", ["Print", "Social media", "Website", "All of these"]),
      S("revisions", "Revision rounds", "How many rounds of changes should the price include?", "cost", "choice", ["1 round", "2 rounds", "3 rounds"]),
      S("deadline", "Deadline", "When do you need the final files?", "blocking", "date"),
      S("budget", "Budget", "What budget do you have in mind?", "cost", "amount"),
    ],
  },
  video: {
    id: "video",
    label: "Video",
    slots: [
      S("purpose", "Purpose and platform", "Where will the video be posted, and what should viewers do after watching?", "blocking", "text", ["Instagram / Reels", "YouTube", "Website / ads"]),
      S("length", "Length", "How long should the final video be?", "blocking", "choice", ["Under 30 seconds", "1 to 2 minutes", "Longer"]),
      S("content", "Footage and assets", "Who provides the footage, logo and music?", "cost", "text", ["You send the footage", "I shoot it", "Stock footage"], CONTENT),
      S("design", "Style and references", "Can you share a video whose style you like?", "polish", "text", [], DESIGN),
      S("format", "Format", "Which aspect ratio do you need?", "cost", "choice", ["Vertical 9:16", "Horizontal 16:9", "Square 1:1"]),
      S("revisions", "Revision rounds", "How many rounds of changes should the price include?", "cost", "choice"),
      S("deadline", "Deadline", "When do you need the final video?", "blocking", "date"),
      S("budget", "Budget", "What budget do you have in mind?", "cost", "amount"),
    ],
  },
  books: {
    id: "books",
    label: "Book / ghostwriting",
    slots: [
      S("genre", "Genre and type", "What kind of book is it?", "blocking", "choice", ["Memoir / life story", "Self-help or how-to", "Business / expertise book", "Fiction"]),
      S("reader", "Target reader", "Who is the book for? Describe the reader in one line.", "blocking", "text"),
      S("length", "Length", "Roughly how long should the book be?", "blocking", "number", ["About 25,000 words (short)", "About 50,000 words", "80,000+ words"]),
      S("voice", "Voice and samples", "Can you share a sample of your writing, or a book whose voice you like?", "cost", "text", [], { taste: true }),
      S("outline", "Chapter plan", "Is there a chapter outline already, or should I draft one?", "blocking", "choice", ["I have an outline", "Please draft one for my approval", "Let's build it in interviews"]),
      S("research", "Source material", "What material will you provide (notes, recordings, documents), and how many interview sessions do you expect?", "cost", "text"),
      S("rights", "Byline and rights", "Whose name goes on the cover, and who owns the rights?", "cost", "choice", ["Only my name (ghostwritten)", "Co-author credit", "Your name in the acknowledgements"]),
      S("deadline", "Deadline", "When do you need the finished manuscript?", "blocking", "date"),
      S("budget", "Budget", "What budget do you have in mind, per word or for the whole book?", "cost", "amount"),
      S("done", "Definition of done", "What counts as finished, and how many rounds of changes are included?", "blocking", "text", ["First full draft", "Edited manuscript", "Edited and typeset, ready to publish"], { once: true }),
    ],
    vague: [
      { phrase: "engaging", slot: "voice", reason: "Every author wants this. A sample page or a book they like says what it means to them." },
      { phrase: "page-turner", slot: "voice", reason: "A feeling, not a style. Ask for a book that reads the way they want." },
      { phrase: "bestseller", slot: "done", reason: "An outcome nobody can promise. Agree on what the manuscript itself has to be." },
      { phrase: "inspiring", slot: "voice", reason: "Could mean personal stories or practical lessons. Needs a sample." },
      { phrase: "impactful", slot: "voice", reason: "No shared meaning without an example of the effect they want." },
      { phrase: "emotional", slot: "voice", reason: "Could mean a few personal moments or a fully confessional tone." },
      { phrase: "relatable", slot: "reader", reason: "Relatable to whom? The reader has to be named." },
      { phrase: "not too long", slot: "length", reason: "No word count. Two people's 'not too long' can differ by 50,000 words." },
      { phrase: "short book", slot: "length", reason: "No word count or page count." },
      { phrase: "a few chapters", slot: "length", reason: "Quantity without a number." },
      { phrase: "like a story", slot: "voice", reason: "Could mean a novel-like narrative or just a few anecdotes." },
      { phrase: "दिल को छू", slot: "voice", reason: "A feeling, not a style. A sample page says what it means to them." },
      { phrase: "सरल भाषा", slot: "voice", reason: "Simple for whom? A sample of the language level settles it." },
      { phrase: "रोचक", slot: "voice", reason: "Every author wants this. Needs a sample or a book they like." },
      { phrase: "दिलचस्प", slot: "voice", reason: "Every author wants this. Needs a sample or a book they like." },
      { phrase: "छोटी सी किताब", slot: "length", reason: "No word count or page count." },
    ],
  },
  events: {
    id: "events",
    label: "Event",
    slots: [
      S("event_type", "Type of event", "What kind of event is it?", "blocking", "choice", ["Conference / meetup", "Wedding / family function", "College fest / hackathon", "Corporate event / launch"]),
      S("date", "Date", "What is the event date, and how many days does it run?", "blocking", "date"),
      S("venue", "Venue", "Is the venue booked? If not, which city or area, and what kind of place?", "blocking", "text", ["Venue already booked", "Please help me find one", "It's an online event"], { once: true }),
      S("audience", "Guests / audience", "How many people are you expecting, and who are they?", "blocking", "number"),
      S("budget", "Budget", "What is the total budget for the event?", "cost", "amount"),
      S("registration", "Registration / tickets", "How will people register or get tickets?", "cost", "choice", ["Invite only", "Free sign-up form", "Paid tickets"]),
      S("sponsors", "Sponsors", "Are there sponsors to manage (logos, stalls, mentions)?", "cost", "choice", ["No sponsors", "Yes, already confirmed", "Yes, please help find them"]),
      S("food", "Food and catering", "What food should be arranged?", "cost", "choice", ["Snacks and tea only", "Full veg meal", "Veg and non-veg", "No food"]),
      S("done", "Definition of done", "What do you need from me for the event to count as delivered? For example: venue set up, registrations closed, event run on the day, photos shared.", "blocking", "text", [], { once: true }),
    ],
    vague: [
      { phrase: "grand", slot: "event_type", reason: "Grand for 50 people or 500? Needs a guest count and a budget." },
      { phrase: "memorable", slot: "done", reason: "Everyone wants this. Doesn't say what has to happen on the day." },
      { phrase: "good food", slot: "food", reason: "Doesn't say veg or non-veg, snacks or a full meal, or per-plate cost." },
      { phrase: "nice venue", slot: "venue", reason: "No city, size or type of place." },
      { phrase: "decent crowd", slot: "audience", reason: "Quantity without a number." },
      { phrase: "lots of people", slot: "audience", reason: "Quantity without a number." },
      { phrase: "big crowd", slot: "audience", reason: "Quantity without a number." },
      { phrase: "big event", slot: "audience", reason: "Big in guests, budget or days? Needs numbers." },
      { phrase: "fun", slot: "event_type", reason: "A feeling, not a plan. Ask what should happen during the event." },
      { phrase: "like last year", slot: "event_type", reason: "Which parts of last year's event: the format, the size, the budget, the venue?" },
      { phrase: "a few sponsors", slot: "sponsors", reason: "How many, and are any confirmed?" },
      { phrase: "some sponsors", slot: "sponsors", reason: "How many, and are any confirmed?" },
      { phrase: "अच्छा खाना", slot: "food", reason: "Doesn't say veg or non-veg, snacks or a full meal, or per-plate cost." },
      { phrase: "बढ़िया खाना", slot: "food", reason: "Doesn't say veg or non-veg, snacks or a full meal, or per-plate cost." },
      { phrase: "बहुत सारे लोग", slot: "audience", reason: "Quantity without a number." },
      { phrase: "अच्छी जगह", slot: "venue", reason: "No city, size or type of place." },
    ],
  },
  other: {
    id: "other",
    label: "General project",
    slots: [
      S("deliverables", "Deliverables", "What exactly should I hand over at the end?", "blocking", "list"),
      S("purpose", "Purpose", "What problem should this solve, and for whom?", "blocking", "text"),
      S("features", "Scope / features", "What must it include in the first version?", "blocking", "list"),
      S("content", "Inputs and responsibilities", "What will you provide, and what do you expect me to provide?", "cost", "text", [], CONTENT),
      S("deadline", "Deadline", "When do you need it?", "blocking", "date"),
      S("budget", "Budget", "What budget do you have in mind?", "cost", "amount"),
      S("done", "Definition of done", "How will we decide it's finished?", "blocking", "text", [], { once: true }),
    ],
  },
};

export function checklistFor(type: ProjectType, custom?: Checklist): Checklist {
  if (custom) return custom;
  return CHECKLISTS[type as BuiltinType] ?? CHECKLISTS.other;
}

/** The checklist a saved review was checked against (older reviews only stored the type). */
export function checklistOf(review: Pick<Review, "projectType" | "checklist">): Checklist {
  return review.checklist ?? checklistFor(review.projectType);
}

export function slotsFor(type: ProjectType): Slot[] {
  return checklistFor(type).slots;
}

export function slotIdsFor(type: ProjectType): Set<string> {
  return new Set(slotsFor(type).map((s) => s.id));
}

/** A decision is asked once and then closed: dates, amounts, numbers and choices, unless the slot says otherwise. */
export function isClosed(slot: Slot): boolean {
  return slot.once ?? (slot.kind === "date" || slot.kind === "amount" || slot.kind === "number" || slot.kind === "choice");
}

/** Rough project-type guess from keywords, used by the rule-based fallback. */
export function guessProjectType(text: string): BuiltinType {
  const t = text.toLowerCase();
  const score = (words: string[]) =>
    words.reduce((n, w) => n + (new RegExp(`(?<![\\p{L}\\p{M}])${w}(?![\\p{L}\\p{M}])`, "u").test(t) ? 1 : 0), 0);
  // order matters on a tie: the original types win
  const scores: [BuiltinType, number][] = [
    ["mobile_app", score(["mobile app", "app", "android", "ios", "play store", "app store", "application"])],
    ["website", score(["website", "web site", "landing page", "webpage", "web page", "site", "wordpress", "shopify", "e-commerce", "ecommerce", "blog", "portfolio site"])],
    ["branding_design", score(["logo", "branding", "brand identity", "business card", "poster", "flyer", "brochure design", "packaging"])],
    ["video", score(["video", "reel", "reels", "youtube", "edit", "editing", "animation", "shorts"])],
    ["books", score(["ghostwriter", "ghostwriting", "ghost writer", "ghostwrite", "manuscript", "my book", "a book", "the book", "novel", "memoir", "autobiography", "biography", "chapters?", "e-?book", "publish(?:er|ing)?", "kitab", "किताब", "पुस्तक", "बुक"])],
    ["events", score(["event", "events", "wedding", "birthday party", "conference", "hackathon", "fest", "workshop", "seminar", "meetup", "venue", "guests", "attendees", "sangeet", "reception", "farewell", "annual day", "इवेंट", "शादी", "कार्यक्रम", "समारोह"])],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  return scores[0][1] > 0 ? scores[0][0] : "other";
}

const snake = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^(\d)/, "d_$1")
    .slice(0, 30) || "decision";

/** Tidy an AI draft so it passes the same validation as a hand-made checklist. */
export function cleanDraft(d: { label: string; slots: Omit<Slot, "once" | "evidence" | "fallback">[]; vague: { phrase: string; slot: string; reason: string }[] }): Omit<Checklist, "id"> {
  const seen = new Set<string>();
  const slots = d.slots.slice(0, 15).flatMap((s) => {
    let id = snake(s.id || s.label);
    while (seen.has(id)) id = `${id.slice(0, 27)}_${seen.size}`;
    seen.add(id);
    const label = s.label.trim().slice(0, 60);
    const question = s.question.trim().slice(0, 300);
    if (!label || !question) return [];
    return [{ id, label, question, options: s.options.map((o) => o.trim().slice(0, 80)).filter(Boolean).slice(0, 4), priority: s.priority, kind: s.kind, ...(s.taste ? { taste: true } : {}) }];
  });
  const vague = d.vague
    .map((v) => ({ phrase: v.phrase.trim().slice(0, 40), slot: snake(v.slot), reason: v.reason.trim().slice(0, 200) }))
    // a hedged number ("around 2 lakh") settles a decision, so it is never a vague phrase
    .filter((v) => v.phrase.length >= 2 && seen.has(v.slot) && !/\d|lakh|thousand|hundred|crore/i.test(v.phrase))
    .slice(0, 30);
  return { label: d.label.trim().slice(0, 60) || "Custom checklist", slots, vague };
}
