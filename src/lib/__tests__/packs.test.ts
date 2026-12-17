import { describe, expect, it } from "vitest";
import { assemble } from "../assemble";
import { CHECKLISTS, guessProjectType } from "../checklist";
import { rulesExtract } from "../rules";
import type { AiReviewT } from "../schema";
import type { Checklist } from "../types";

const rules = (t: string, forced?: Parameters<typeof rulesExtract>[1]) =>
  assemble({ text: t, masked: t, out: rulesExtract(t, forced), mode: "rules", checklist: typeof forced === "object" ? forced : undefined });
const settled = (r: ReturnType<typeof assemble>) => new Set(r.items.filter((i) => i.label === "confirmed" && i.slot).map((i) => i.slot));
const unclearQuotes = (r: ReturnType<typeof assemble>) => r.items.filter((i) => i.label === "unclear").map((i) => i.quote);

describe("Events pack", () => {
  const t = "Hi, we are planning our college fest on 12th Oct in Pune. Expecting around 400 students, budget is 3 lakh. We want good food and a grand stage.";

  it("is picked for an event request and settles date, guests and budget from rules", () => {
    expect(guessProjectType(t)).toBe("events");
    const r = rules(t);
    expect(r.projectType).toBe("events");
    expect(r.checklist?.id).toBe("events");
    const s = settled(r);
    for (const id of ["event_type", "date", "audience", "budget"]) expect(s.has(id)).toBe(true);
    expect(s.has("food")).toBe(false);
  });

  it("flags the pack's own vague phrases", () => {
    const q = unclearQuotes(rules(t));
    expect(q).toContain("good food");
    expect(q).toContain("grand");
  });

  it("still lists what was never said as Missing", () => {
    const missing = rules(t).items.filter((i) => i.label === "missing").map((i) => i.slot);
    expect(missing).toEqual(expect.arrayContaining(["registration", "sponsors", "done"]));
  });

  it("does not take over a website request that mentions an event", () => {
    expect(guessProjectType("Need a website for my wedding planning business with a gallery")).toBe("website");
  });
});

describe("Books pack", () => {
  const t = "Looking for a ghostwriter for my memoir, about 50,000 words. Need it by 15 March, budget ₹2,00,000. It should be engaging and not too long.";

  it("settles genre, length, deadline and budget; length words are not website pages", () => {
    const r = rules(t);
    expect(r.projectType).toBe("books");
    const s = settled(r);
    for (const id of ["genre", "length", "deadline", "budget"]) expect(s.has(id)).toBe(true);
    expect(r.items.find((i) => i.slot === "length" && i.label === "confirmed")?.quote).toBe("about 50,000 words");
  });

  it("flags taste words against voice and length", () => {
    const r = rules(t);
    expect(r.items.find((i) => i.quote === "engaging")?.slot).toBe("voice");
    expect(r.items.find((i) => i.quote === "not too long")?.slot).toBe("length");
  });

  it("keeps '200 pages' as Pages for a website", () => {
    const w = "Need a website with 5 pages and a contact form";
    const r = rules(w, "website");
    expect(r.items.find((i) => i.quote === "5 pages")?.slot).toBe("pages");
  });
});

describe("Decision kinds drive the guards", () => {
  const custom: Checklist = {
    id: "custom",
    label: "Photo shoot",
    slots: [
      { id: "shoot_date", label: "Shoot date", question: "When is the shoot?", options: [], priority: "blocking", kind: "date" },
      { id: "photos", label: "Number of edited photos", question: "How many edited photos?", options: [], priority: "blocking", kind: "number" },
      { id: "fee", label: "Fee", question: "What is the fee?", options: [], priority: "cost", kind: "amount" },
      { id: "location", label: "Location", question: "Where?", options: [], priority: "blocking", kind: "text" },
    ],
    vague: [{ phrase: "natural look", slot: "location", reason: "Means different light and places to different people." }],
  };
  const t = "Need a product shoot soon, lots of edited photos, natural look. Fee around 15k.";
  const ai: AiReviewT = {
    projectType: "other",
    points: [
      { label: "confirmed", category: "deadline", statement: "Shoot soon", quote: "soon", slot: "shoot_date", reason: "", readings: [] },
      { label: "confirmed", category: "deliverable", statement: "Many photos", quote: "lots of edited photos", slot: "photos", reason: "", readings: [] },
      { label: "confirmed", category: "budget", statement: "Fee 15k", quote: "Fee around 15k", slot: "fee", reason: "", readings: [] },
    ],
    conflicts: [],
    questions: [],
  };

  it("a date or number decision is not confirmed by words without one", () => {
    const r = assemble({ text: t, masked: t, out: ai, mode: "ai", checklist: custom });
    const by = (q: string) => r.items.find((i) => i.quote === q);
    expect(by("soon")?.label).toBe("unclear");
    expect(by("lots of edited photos")?.label).toBe("unclear");
    expect(by("lots of edited photos")?.reason).toBe("No number given.");
    expect(by("Fee around 15k")?.label).toBe("confirmed");
  });

  it("a custom checklist sets the brief, Missing and the label", () => {
    const r = assemble({ text: t, masked: t, out: ai, mode: "ai", checklist: custom });
    expect(r.projectType).toBe("custom");
    expect(r.projectTypeLabel).toBe("Photo shoot");
    expect(r.brief.map((f) => f.slot)).toEqual(["shoot_date", "photos", "fee", "location"]);
    expect(r.items.find((i) => i.quote === "natural look")?.label).toBe("unclear");
    expect(r.readiness).toEqual({ settled: 1, total: 4 });
  });

  it("a deadline point with an unknown slot lands on the checklist's date decision", () => {
    const out: AiReviewT = { ...ai, points: [{ label: "confirmed", category: "deadline", statement: "By 3 May", quote: "Fee around 15k", slot: "timeline", reason: "", readings: [] }] };
    const r = assemble({ text: t, masked: t, out, mode: "ai", checklist: custom });
    expect(r.items.find((i) => i.label !== "missing" && i.quote === "Fee around 15k")?.slot).toBe("shoot_date");
  });
});

describe("Hindi", () => {
  it("counts Devanagari numbers and flags Hindi speed words", () => {
    const t = "हमें 15 मार्च को एक शादी का इवेंट करना है, करीब 300 लोग होंगे, सब कुछ जल्दी चाहिए";
    const r = rules(t);
    expect(r.projectType).toBe("events");
    const s = settled(r);
    expect(s.has("audience")).toBe(true);
    expect(s.has("date")).toBe(true);
    expect(unclearQuotes(r)).toContain("जल्दी");
  });
});

describe("every built-in checklist", () => {
  it("gives each decision a kind", () => {
    for (const cl of Object.values(CHECKLISTS)) for (const s of cl.slots) expect(s.kind, `${cl.id}.${s.id}`).toBeTruthy();
  });
});

describe("AI checklist drafts", () => {
  it("are tidied into valid checklists", async () => {
    const { cleanDraft } = await import("../checklist");
    const { ChecklistIn } = await import("../schema");
    const d = cleanDraft({
      label: " Wedding photography ",
      slots: [
        { id: "Shoot Date", label: "Shoot date", question: "When?", options: ["", "Sat"], priority: "blocking", kind: "date", taste: false },
        { id: "shoot_date", label: "Second", question: "Again?", options: [], priority: "cost", kind: "text", taste: true },
        { id: "", label: "Budget", question: "How much?", options: [], priority: "cost", kind: "amount", taste: false },
      ],
      vague: [
        { phrase: "around 2 lakhs", slot: "budget", reason: "x" },
        { phrase: "something timeless", slot: "shoot_date_2", reason: "taste" },
        { phrase: "nice", slot: "nope", reason: "unknown slot" },
      ],
    });
    expect(d.slots.map((s) => s.id)).toEqual(["shoot_date", "shoot_date_1", "budget"]);
    expect(d.slots[0].options).toEqual(["Sat"]);
    expect(d.vague?.map((v) => v.phrase)).toEqual([]);
    expect(ChecklistIn.safeParse(d).success).toBe(true);
  });
});

describe("rough times and runaway quotes", () => {
  const t = "Fundraiser dinner sometime in late January, around 150 guests.";
  const out: AiReviewT = {
    projectType: "events",
    points: [
      { label: "confirmed", category: "deadline", statement: "Late January", quote: "late January", slot: "date", reason: "", readings: [] },
      { label: "unclear", category: "other", statement: "", quote: Array(40).fill("mostly members...").join(" "), slot: "none", reason: "", readings: [] },
    ],
    conflicts: [],
    questions: [],
  };
  const r = assemble({ text: t, masked: t, out, mode: "ai" });

  it("'late January' does not settle an event date, and the vague hit lands on that date", () => {
    expect(r.items.filter((i) => i.slot === "date").every((i) => i.label === "unclear")).toBe(true);
    expect(r.items.find((i) => i.quote === "late January")?.reason).toBe("A rough time, not a date.");
  });

  it("a month alone ('date in Dec', 'next month') is not a date, but 'next Friday' can be", () => {
    const check = (text: string, quote: string) => {
      const o: AiReviewT = {
        projectType: "events",
        points: [{ label: "confirmed", category: "deadline", statement: quote, quote, slot: "date", reason: "", readings: [] }],
        conflicts: [],
        questions: [],
      };
      return assemble({ text, masked: text, out: o, mode: "ai" }).items.find((i) => i.quote === quote)?.label;
    };
    expect(check("60 guests, date in Dec, budget 20k.", "date in Dec")).toBe("unclear");
    expect(check("15 guests, date next month, budget 2.5 lakhs.", "date next month")).toBe("unclear");
    expect(check("We are in decent shape, event on 4 March.", "event on 4 March")).toBe("confirmed");
  });

  it("drops a quote the model repeated into a paragraph", () => {
    expect(r.items.some((i) => (i.statement ?? "").includes("mostly members"))).toBe(false);
  });
});

describe("statements and slot names from the model", () => {
  const t = "Fundraiser dinner on 25 January, around 150 guests, budget 1.5 lakh.";
  const whole = t.repeat(2);
  const out: AiReviewT = {
    projectType: "events",
    points: [{ label: "confirmed", category: "other", statement: whole, quote: "around 150 guests", slot: "guest_count_audience", reason: "", readings: [] }],
    conflicts: [],
    questions: [{ slot: "event_date", question: "Which day exactly?", options: [], priority: "blocking" }],
  };
  const r = assemble({ text: t, masked: t, out, mode: "ai" });

  it("a statement that pastes the whole request falls back to the quote", () => {
    expect(r.brief.find((f) => f.slot === "audience")?.value).toBe("around 150 guests");
  });

  it("'event_date' is the date decision, so its default question is not asked twice", () => {
    expect(r.questions.filter((q) => q.slot === "date").length).toBeLessThanOrEqual(1);
  });
});

describe("project titles", () => {
  it("name the book or event, not the greeting", async () => {
    const { titleFrom } = await import("../project");
    expect(titleFrom("Hi! We are the Rotaract club, planning a fundraiser dinner sometime in late January.")).toBe("Fundraiser dinner");
    expect(titleFrom("I want a website where people can see our cakes and place orders")).toBe("Website");
    expect(titleFrom("Hello sir, need help with my thesis formatting.")).toBe("Need help with my thesis formatting");
    expect(titleFrom("Need a website for my bakery, modern look")).toBe("Website for my bakery");
  });
});

describe("book blueprint", () => {
  it("sizes a chapter scaffold from the agreed length and keeps the client's words", async () => {
    const { bookBlueprint, wordsFrom } = await import("../format");
    expect(wordsFrom("about 50,000 words")).toBe(50000);
    expect(wordsFrom("40k words")).toBe(40000);
    expect(wordsFrom("लगभग 200 पेज")).toBe(50000);
    expect(wordsFrom("short")).toBeNull();
    const md = bookBlueprint({
      projectLabel: "Book / ghostwriting",
      title: "Memoir",
      date: "17 Dec 2026",
      fields: [
        { slot: "length", label: "Length", value: "about 50,000 words", display: "about 50,000 words", quotes: ["about 50,000 words"] },
        { slot: "outline", label: "Chapter plan", value: null, display: null, quotes: [] },
      ],
      deliverables: [],
      notes: [],
      questions: [{ id: "q", text: "Who is the reader?", options: [], priority: "blocking" }],
      conflicts: [],
    });
    expect(md).toContain("14 chapters");
    expect(md).toContain("### Chapter 14: (working title)");
    expect(md).toContain('**Length:** "about 50,000 words"');
    expect(md).toContain("Status: _To be confirmed_");
    expect(md).toContain("1. Who is the reader?");
  });
});

describe("taste decisions and references", () => {
  it("'like [book]' in Hindi doesn't confirm the book's voice", () => {
    const t = "लगभग 200 पेज की किताब चाहिए, 'द अल्केमिस्ट' जैसी वाइब्स चाहिए।";
    const out: AiReviewT = {
      projectType: "books",
      points: [{ label: "confirmed", category: "other", statement: "Vibes like The Alchemist", quote: "'द अल्केमिस्ट' जैसी वाइब्स चाहिए", slot: "voice", reason: "", readings: [] }],
      conflicts: [],
      questions: [],
    };
    const r = assemble({ text: t, masked: t, out, mode: "ai" });
    const v = r.items.find((i) => i.slot === "voice" && i.label !== "missing");
    expect(v?.label).toBe("unclear");
  });
});

describe("the promised hackathon example", () => {
  it("'a hackathon like last year's, around 200 students, sometime in Feb' becomes a brief with clear questions", () => {
    const t = "We want a hackathon like last year's, around 200 students, sometime in Feb.";
    const r = rules(t, "events");
    const s = settled(r);
    expect(s.has("event_type")).toBe(true);
    expect(s.has("audience")).toBe(true);
    expect(s.has("date")).toBe(false);
    const unclear = unclearQuotes(r);
    expect(unclear).toContain("like last year");
    expect(unclear.some((q) => /sometime/.test(q ?? ""))).toBe(true);
    expect(r.questions.some((q) => q.slot === "date")).toBe(true);
  });
});

describe("hand-check fixes", () => {
  it("a word or page count is not read as a budget", () => {
    const r = rules("Memoir, around 45k words, 10k followers on Instagram. Budget 2 lakh.", "books");
    const budgets = r.items.filter((i) => i.slot === "budget").map((i) => i.quote);
    expect(budgets.some((q) => /45k|10k/.test(q ?? ""))).toBe(false);
    expect(budgets.some((q) => /2 lakh/.test(q ?? ""))).toBe(true);
  });

  it("a number right after 'maybe around' or 'maybe 4-' is not confirmed", () => {
    const t = "My budget is very tight, maybe around 10k. We need maybe 4-5 pages.";
    const out: AiReviewT = {
      projectType: "website",
      points: [
        { label: "confirmed", category: "budget", statement: "10k", quote: "10k", slot: "budget", reason: "", readings: [] },
        { label: "confirmed", category: "deliverable", statement: "5 pages", quote: "5 pages", slot: "pages", reason: "", readings: [] },
      ],
      conflicts: [],
      questions: [],
    };
    const r = assemble({ text: t, masked: t, out, mode: "ai" });
    expect(r.items.filter((i) => i.label === "confirmed")).toHaveLength(0);
  });

  it("an unclear point whose quote is not in the request is dropped", () => {
    const t = "Need an ebook on weight loss.";
    const out: AiReviewT = {
      projectType: "books",
      points: [
        { label: "unclear", category: "other", statement: "", quote: "", slot: "none", reason: "", readings: [] },
        { label: "unclear", category: "deadline", statement: "No deadline given", quote: "No deadline mentioned in request.", slot: "deadline", reason: "", readings: [] },
      ],
      conflicts: [],
      questions: [],
    };
    const r = assemble({ text: t, masked: t, out, mode: "ai" });
    expect(r.items.filter((i) => i.label === "unclear")).toHaveLength(0);
  });
});
