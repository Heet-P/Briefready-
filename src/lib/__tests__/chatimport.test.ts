import { describe, expect, it } from "vitest";
import { chatDays, guessClient, parseChat } from "../chatimport";

const at = (s: string) => new Date(s).getTime();

describe("WhatsApp chat export parser", () => {
  it("Android, 24-hour, day first, multi-line, system lines, media omitted", () => {
    const c = parseChat(
      [
        "03/12/2024, 09:58 - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them. Learn more.",
        "03/12/2024, 10:15 - Meera Shah: Hi! Need a website for my bakery",
        "about 5 pages, budget 15k",
        "03/12/2024, 10:20 - Heet: Sure! When do you need it?",
        "13/12/2024, 18:02 - Meera Shah: <Media omitted>",
        "13/12/2024, 18:03 - Meera Shah: This message was deleted",
      ].join("\n"),
    );
    expect(c.format).toBe("android");
    expect(c.dateOrder).toBe("dmy");
    expect(c.messages).toHaveLength(3);
    expect(c.messages[0]).toEqual({ at: at("2024-12-03T10:15:00"), sender: "Meera Shah", text: "Hi! Need a website for my bakery\nabout 5 pages, budget 15k", media: undefined });
    expect(c.messages[2].media).toEqual({ kind: "other" });
    expect(c.skipped).toBe(2);
    expect(guessClient(c)).toBe("Meera Shah");
  });

  it("Android, 12-hour with a narrow space before pm, month first, file attached", () => {
    const c = parseChat(
      [
        "12/3/24, 10:15 pm - Meera: Hi there",
        "12/13/24, 9:05 am - Meera: PTT-20241213-WA0004.opus (file attached)",
        "12/13/24, 12:30 am - Heet: ok",
      ].join("\n"),
    );
    expect(c.dateOrder).toBe("mdy");
    expect(c.messages[0].at).toBe(at("2024-12-03T22:15:00"));
    expect(c.messages[1]).toMatchObject({ sender: "Heet", at: at("2024-12-13T00:30:00") }); // 12:30 am sorts first that day
    expect(c.messages[2]).toMatchObject({ text: "", media: { kind: "audio", file: "PTT-20241213-WA0004.opus" } });
  });

  it("iPhone, brackets, seconds, AM/PM, invisible marks, attached audio", () => {
    const c = parseChat(
      [
        "‎[03/12/24, 10:15:32 AM] Meera: ‎Messages and calls are end-to-end encrypted.",
        "[03/12/24, 10:16:01 AM] Meera: Hi! Need a website",
        "‎[05/12/24, 7:02:11 PM] Meera: ‎<attached: 00000012-AUDIO-2024-12-05-19-02-11.opus>",
        "[05/12/24, 7:03:00 PM] Heet: ‎image omitted",
        "[16/12/24, 11:00:00 AM] Meera: Final: budget is 20k",
      ].join("\n"),
    );
    expect(c.format).toBe("iphone");
    expect(c.dateOrder).toBe("dmy");
    expect(c.messages.map((m) => m.sender)).toEqual(["Meera", "Meera", "Heet", "Meera"]);
    expect(c.messages[1]).toMatchObject({ at: at("2024-12-05T19:02:11"), media: { kind: "audio", file: "00000012-AUDIO-2024-12-05-19-02-11.opus" } });
    expect(c.messages[2].media).toEqual({ kind: "image" });
    expect(chatDays(c, "Meera").map((d) => d.preview)).toEqual(["Hi! Need a website", "", "Final: budget is 20k"]);
  });

  it("dotted dates and year-first dates", () => {
    expect(parseChat("03.12.24, 10:15 - A: x").messages[0].at).toBe(at("2024-12-03T10:15:00"));
    expect(parseChat("2024-12-03, 10:15 - A: x").messages[0].at).toBe(at("2024-12-03T10:15:00"));
  });
});

import { readFileSync } from "node:fs";
import { readExport } from "../chatimport";
import { addToTimeline, chatToMessages, dateConflicts, reviewSteps } from "../chatproject";
import { review } from "../review";
import { CHECKLISTS } from "../checklist";

describe("importing the demo chat", () => {
  const android = parseChat(readFileSync("e2e/fixtures/android/WhatsApp Chat with Priya Mehta.txt", "utf8"));

  it("Android and iPhone exports of the same chat read the same", async () => {
    const zip = readFileSync("public/samples/whatsapp-chat.zip");
    const { text, files } = await readExport(new File([zip], "WhatsApp Chat - Priya Mehta.zip", { type: "application/zip" }));
    const iphone = parseChat(text);
    expect(iphone.format).toBe("iphone");
    expect(android.format).toBe("android");
    expect(iphone.messages.map((m) => [m.sender, m.text, m.media?.kind])).toEqual(android.messages.map((m) => [m.sender, m.text, m.media?.kind]));
    expect(Object.keys(files)).toHaveLength(2);
    expect(android.senders).toEqual([{ name: "Priya Mehta", count: 13 }, { name: "Rohan", count: 5 }]);
  });

  it("client runs become messages, voice notes become their own messages, photos are dropped", () => {
    const tr = { "PTT-20261203-WA0004.opus": { text: "Order form is fine.", words: [], seconds: 9 } };
    const msgs = chatToMessages(android, "Priya Mehta", "2026-12-01", tr);
    const client = msgs.filter((m) => m.from === "client");
    expect(client[0]).toMatchObject({ kind: "request", text: expect.stringContaining("5 pages - home, menu") });
    expect(client.find((m) => m.voice)).toMatchObject({ text: "Order form is fine.", voice: { fileName: "PTT-20261203-WA0004.opus" } });
    expect(client.some((m) => m.text.includes("IMG-"))).toBe(false);
    // the voice note left without a transcript has nothing to quote
    expect(client.some((m) => m.text.includes("PTT-20261210"))).toBe(false);
    // start later in the chat
    expect(chatToMessages(android, "Priya Mehta", "2026-12-08").find((m) => m.from === "client")?.text).toContain("20k");
  });

  it("reviews one step per day; the freelancer's questions go along as context", () => {
    const steps = reviewSteps(chatToMessages(android, "Priya Mehta", "2026-12-01"));
    expect(steps.map((s) => s.day)).toEqual(["2026-12-01", "2026-12-05", "2026-12-08", "2026-12-12", "2026-12-14"]);
    expect(steps[1].asked).toEqual([
      "Yes! Do you want online payment, or just an order form that comes to your WhatsApp?",
      "Got it. Do you have photos and the menu text ready?",
    ]);
    expect(reviewSteps(chatToMessages(android, "Priya Mehta", "2026-12-01"), 2)).toHaveLength(2);
  });

  it("the timeline shows a changed budget with dates, and the brief uses the latest", async () => {
    const msgs = chatToMessages(android, "Priya Mehta", "2026-12-01");
    let timeline: ReturnType<typeof addToTimeline> = [];
    let last;
    for (const s of reviewSteps(msgs)) {
      last = await review(s.messages.map((m) => m.text), { useAI: false, checklist: CHECKLISTS.website });
      timeline = addToTimeline(timeline, last, msgs);
    }
    const budget = timeline.filter((t) => t.slot === "budget");
    expect(budget.map((b) => [b.quote, new Date(b.at).getDate()])).toEqual([
      [expect.stringContaining("15k"), 1],
      [expect.stringContaining("20k"), 8],
    ]);
    expect(budget.map((b) => b.value)).toEqual(["15k", "20k"]);
    // "5 pages" on 1 Dec and "8 pages" on 8 Dec: the question names the dates
    expect(dateConflicts(last!, msgs).conflicts[0].question).toBe('On 1 Dec you said "5 pages", and on 8 Dec "8 pages". Which one should I go with?');
  });
});

import { assemble } from "../assemble";

describe("a page count that changes across messages", () => {
  const run = (later: string) => {
    const text = `Need a website, 5 pages - home, menu, about, gallery, contact\n\n${later}`;
    return assemble({ text, masked: text, mode: "ai", messageCount: 2, checklist: CHECKLISTS.website, out: { projectType: "website", points: [], conflicts: [], questions: [] } });
  };
  it("a hedged later count is a conflict to ask about", () => {
    expect(run("Also maybe 8 pages? Add one for custom cakes").conflicts.map((c) => [c.a.quote, c.b.quote])).toEqual([["5 pages", "8 pages"]]);
  });
  it("a firm later count is a change, not a conflict", () => {
    expect(run("Let's make it 8 pages, add custom cakes").conflicts).toEqual([]);
  });
});

describe("hedges the model quoted around", () => {
  const text = "Need a website, 5 pages.\n\nAlso maybe 8 pages? Budget around 40k.";
  const r = assemble({
    text,
    masked: text,
    mode: "ai",
    messageCount: 2,
    checklist: CHECKLISTS.website,
    out: {
      projectType: "website",
      points: [
        { label: "confirmed", category: "other", statement: "8 pages", quote: "8 pages", slot: "pages", reason: "", readings: [] },
        { label: "confirmed", category: "budget", statement: "40k", quote: "around 40k", slot: "budget", reason: "", readings: [] },
        { label: "confirmed", category: "feature", statement: "More pages", quote: "maybe 8 pages? Budget", slot: "features", reason: "", readings: [] },
      ],
      conflicts: [{ quoteA: "5 pages", quoteB: "8 pages", explanation: "Two counts.", question: "" }],
      questions: [],
    },
  });
  it("'maybe 8 pages' quoted as '8 pages' is still a guess; 'around 40k' is a budget", () => {
    expect(r.items.find((i) => i.quote === "8 pages")).toMatchObject({ label: "unclear", reason: 'The client said "maybe": a guess, not a decision.' });
    expect(r.items.find((i) => i.quote === "around 40k")?.label).toBe("confirmed");
    expect(r.items.find((i) => i.quote?.startsWith("maybe 8 pages"))?.label).not.toBe("confirmed");
  });
  it("a conflict the model left without a question still gets one", () => {
    expect(r.conflicts[0].question).toBe('You said "5 pages" and also "8 pages". Which one should I go with?');
  });
});
