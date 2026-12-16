import { describe, expect, it } from "vitest";
import { findReplyCode, packAsk, packReply, replyToMessage, unpackAsk, unpackReply, type ReplyLink } from "../answerlink";
import { lockPicked, review } from "../review";
import { CHECKLISTS } from "../checklist";
import { assemble } from "../assemble";

const questions = [
  { id: "q1", text: "How many pages do you need?", options: ["3 pages", "5 pages", "8 pages"], slot: "pages" },
  { id: "q2", text: "When do you need it?", options: [], slot: "deadline" },
  { id: "q3", text: "Do you have a logo?", options: ["Yes", "No"], slot: "content" },
];

const reply: ReplyLink = {
  v: 1,
  k: "reply",
  pid: "p_1",
  lang: "hi-IN",
  a: [
    { q: "q1", kind: "option", opt: 1 },
    { q: "q2", kind: "voice", text: "15 जनवरी तक चाहिए", en: "Needed by 15 January" },
  ],
  at: 1,
};

describe("client answer link", () => {
  it("questions and answers survive the trip through the link", async () => {
    const ask = { v: 1 as const, k: "ask" as const, pid: "p_1", t: "बेकरी वेबसाइट", l: "Website", q: questions, at: 1 };
    expect(await unpackAsk(await packAsk(ask))).toEqual(ask);
    const code = await packReply(reply);
    expect(await unpackReply(code)).toEqual(reply);
    // a pasted WhatsApp summary carries the return link
    expect(findReplyCode(`My answers…\nOpen in BriefReady: https://x.app/#r=${code}`)).toBe(code);
  });

  it("rejects a question link where answers are expected", async () => {
    const ask = await packAsk({ v: 1, k: "ask", pid: "p", t: "x", l: "x", q: [], at: 1 });
    await expect(unpackReply(ask)).rejects.toThrow();
  });

  it("a tapped option is recorded as 'Client chose (b)', spoken words stay in the client's script", () => {
    const m = replyToMessage(reply, questions);
    expect(m.text).toBe("1. Client chose (b): 5 pages\n2. 15 जनवरी तक चाहिए");
    expect(m.english).toBe("2. Needed by 15 January"); // only the translated line
    expect(m.picked).toEqual([{ slot: "pages", quote: "Client chose (b): 5 pages", statement: "5 pages" }]);
    expect(m.voice).toBe(true);
  });

  it("the tapped option settles its decision, quoted from the reply", async () => {
    const m = replyToMessage(reply, questions);
    const r = await review(["Need a website for my bakery.", m.text], { useAI: false, checklist: CHECKLISTS.website, picked: m.picked });
    const pages = r.items.find((i) => i.slot === "pages" && i.label === "confirmed");
    expect(pages?.quote).toBe("Client chose (b): 5 pages");
    expect(r.text.includes(pages!.quote!)).toBe(true);
    // the spoken Hindi answer settles the deadline, quoted in the client's own script
    expect(r.items.find((i) => i.slot === "deadline")).toMatchObject({ label: "confirmed", quote: "15 जनवरी तक" });
  });

  it("no other point can reuse a tapped answer for a different decision", () => {
    const picked = [{ slot: "deadline", quote: "Client chose (b): Within 1 month", statement: "Within 1 month" }];
    const pt = (slot: string, quote: string) => ({ label: "confirmed" as const, category: "other" as const, statement: "", quote, slot, reason: "", readings: [] });
    const kept = lockPicked([pt("budget", "Client chose (b): Within 1 month"), pt("deadline", "Within 1 month"), pt("budget", "around 40k")], picked);
    expect(kept.map((p) => p.slot)).toEqual(["deadline", "budget"]);
  });

  it("a follow-up question with leaked model markup is cleaned, and not re-asked once answered", () => {
    const text = "Need a website for my bakery.\n\n1. Client chose (a): 3 to 5 pages";
    const r = assemble({
      text,
      masked: text,
      mode: "ai",
      checklist: CHECKLISTS.website,
      out: {
        projectType: "website",
        points: [{ label: "confirmed", category: "other", statement: "3 to 5 pages", quote: "Client chose (a): 3 to 5 pages", slot: "pages", reason: "", readings: [] }],
        conflicts: [],
        questions: [
          { slot: "none", question: '>How many pages should the website have?</arg_key><arg_value>["3 to 5 pages", "More than 5 pages"]', options: [], priority: "blocking" },
          { slot: "none", question: '>Should the site take orders?</arg_key><arg_value>["Yes, online ordering", "No, just a menu"]', options: [], priority: "blocking" },
        ],
      },
    });
    expect(r.questions.some((q) => /how many pages/i.test(q.text))).toBe(false);
    const orders = r.questions.find((q) => q.text.startsWith("Should the site take orders?"));
    expect(orders).toMatchObject({ text: "Should the site take orders?", options: ["Yes, online ordering", "No, just a menu"] });
  });

  it("an option that isn't in the reply text can't become a claim", async () => {
    const r = await review(["Need a website for my bakery.", "1. 15 जनवरी तक"], {
      useAI: false,
      checklist: CHECKLISTS.website,
      picked: [{ slot: "pages", quote: "Client chose (c): 8 pages", statement: "8 pages" }],
    });
    expect(r.items.some((i) => i.slot === "pages" && i.label === "confirmed")).toBe(false);
  });
});
