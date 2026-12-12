import type { Priority, ProjectType } from "./types";

export interface Slot {
  id: string;
  label: string;
  question: string;
  options: string[];
  priority: Priority;
}

const S = (id: string, label: string, question: string, priority: Priority, options: string[] = []): Slot => ({
  id,
  label,
  question,
  options,
  priority,
});

/**
 * The decisions every request of a given type has to settle before work starts.
 * A slot with no verified, confirmed evidence is reported as Missing.
 */
export const CHECKLISTS: Record<ProjectType, { label: string; slots: Slot[] }> = {
  website: {
    label: "Website",
    slots: [
      S("purpose", "Purpose and audience", "What should a visitor do on the site, and who are they?", "blocking"),
      S("pages", "Pages / sections", "Which pages do you need?", "blocking", ["Home, About, Contact", "Home + 3 to 5 inner pages", "A single long landing page"]),
      S("features", "Features", "Which features must it have?", "blocking", ["Contact form", "Online payments", "Booking", "Login / accounts"]),
      S("content", "Content (text, images)", "Who will provide the text and images?", "cost", ["You send everything", "I write the text", "We use stock images"]),
      S("design", "Style and references", "Can you share 1 or 2 websites you like the look of?", "polish"),
      S("deadline", "Deadline", "When does it need to be live?", "blocking", ["Within a week", "In 2 to 3 weeks", "A specific date"]),
      S("budget", "Budget", "What budget do you have in mind?", "cost"),
      S("hosting", "Domain and hosting", "Do you already have a domain and hosting?", "cost", ["Yes, both", "Domain only", "Neither, please set it up"]),
      S("done", "Definition of done", "How will we know it's finished? For example: approved pages, live on your domain, number of revision rounds.", "blocking"),
    ],
  },
  mobile_app: {
    label: "Mobile app",
    slots: [
      S("purpose", "Purpose and users", "Who will use the app, and what is the main thing they do in it?", "blocking"),
      S("platforms", "Platforms", "Which platforms do you need?", "blocking", ["Android only", "iOS only", "Both"]),
      S("features", "Features", "Which features must the first version have?", "blocking"),
      S("accounts", "Accounts and data", "Do users need to sign up and log in? Where should the data be stored?", "cost", ["No login", "Email / phone login", "Social login"]),
      S("design", "Design and references", "Do you have designs, or apps you'd like it to feel like?", "polish"),
      S("deadline", "Deadline", "When do you need the first version?", "blocking", ["Within 2 weeks", "Within a month", "A specific date"]),
      S("budget", "Budget", "What budget do you have in mind?", "cost"),
      S("publishing", "Store publishing", "Should I publish it to the Play Store / App Store, and do you have developer accounts?", "cost"),
      S("done", "Definition of done", "What has to work for you to accept the app as finished?", "blocking"),
    ],
  },
  branding_design: {
    label: "Branding / design",
    slots: [
      S("deliverables", "Deliverables", "Which items do you need designed?", "blocking", ["Logo only", "Logo + business card", "Full brand kit"]),
      S("purpose", "Brand and audience", "What does the business do, and who are its customers?", "blocking"),
      S("design", "Style and references", "Can you share examples of designs you like (and any you don't)?", "polish"),
      S("content", "Inputs", "What should appear in it: name, tagline, colours you must keep?", "cost"),
      S("formats", "File formats and usage", "Where will it be used, and which file formats do you need?", "cost", ["Print", "Social media", "Website", "All of these"]),
      S("revisions", "Revision rounds", "How many rounds of changes should the price include?", "cost", ["1 round", "2 rounds", "3 rounds"]),
      S("deadline", "Deadline", "When do you need the final files?", "blocking"),
      S("budget", "Budget", "What budget do you have in mind?", "cost"),
    ],
  },
  video: {
    label: "Video",
    slots: [
      S("purpose", "Purpose and platform", "Where will the video be posted, and what should viewers do after watching?", "blocking", ["Instagram / Reels", "YouTube", "Website / ads"]),
      S("length", "Length", "How long should the final video be?", "blocking", ["Under 30 seconds", "1 to 2 minutes", "Longer"]),
      S("content", "Footage and assets", "Who provides the footage, logo and music?", "cost", ["You send the footage", "I shoot it", "Stock footage"]),
      S("design", "Style and references", "Can you share a video whose style you like?", "polish"),
      S("format", "Format", "Which aspect ratio do you need?", "cost", ["Vertical 9:16", "Horizontal 16:9", "Square 1:1"]),
      S("revisions", "Revision rounds", "How many rounds of changes should the price include?", "cost"),
      S("deadline", "Deadline", "When do you need the final video?", "blocking"),
      S("budget", "Budget", "What budget do you have in mind?", "cost"),
    ],
  },
  other: {
    label: "General project",
    slots: [
      S("deliverables", "Deliverables", "What exactly should I hand over at the end?", "blocking"),
      S("purpose", "Purpose", "What problem should this solve, and for whom?", "blocking"),
      S("features", "Scope / features", "What must it include in the first version?", "blocking"),
      S("content", "Inputs and responsibilities", "What will you provide, and what do you expect me to provide?", "cost"),
      S("deadline", "Deadline", "When do you need it?", "blocking"),
      S("budget", "Budget", "What budget do you have in mind?", "cost"),
      S("done", "Definition of done", "How will we decide it's finished?", "blocking"),
    ],
  },
};

export function slotsFor(type: ProjectType): Slot[] {
  return CHECKLISTS[type].slots;
}

export function slotIdsFor(type: ProjectType): Set<string> {
  return new Set(slotsFor(type).map((s) => s.id));
}

/** Rough project-type guess from keywords, used by the rule-based fallback. */
export function guessProjectType(text: string): ProjectType {
  const t = text.toLowerCase();
  const score = (words: string[]) =>
    words.reduce((n, w) => n + (new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, "u").test(t) ? 1 : 0), 0);
  const scores: [ProjectType, number][] = [
    ["mobile_app", score(["mobile app", "app", "android", "ios", "play store", "app store", "application"])],
    ["website", score(["website", "web site", "landing page", "webpage", "web page", "site", "wordpress", "shopify", "e-commerce", "ecommerce", "blog", "portfolio site"])],
    ["branding_design", score(["logo", "branding", "brand identity", "business card", "poster", "flyer", "brochure design", "packaging"])],
    ["video", score(["video", "reel", "reels", "youtube", "edit", "editing", "animation", "shorts"])],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  return scores[0][1] > 0 ? scores[0][0] : "other";
}
