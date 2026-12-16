import type { BriefField, Conflict, Question } from "./types";

const letters = "abcdefgh";

export function questionsForWhatsApp(questions: Question[]): string {
  const lines = ["Hi! Thanks for sending the details. Before I start, a few quick questions:", ""];
  questions.forEach((q, i) => {
    lines.push(`${i + 1}. ${q.text}`);
    if (q.options.length) lines.push("   " + q.options.map((o, j) => `(${letters[j]}) ${o}`).join("  "));
  });
  if (questions.some((q) => q.options.length)) {
    lines.push("", 'You can just reply like "1a, 2b".');
  }
  return lines.join("\n");
}

export function questionsForEmail(questions: Question[], projectLabel: string): string {
  const lines = [
    "Subject: A few questions before we start",
    "",
    "Hi,",
    "",
    `Thanks for reaching out about the ${projectLabel.toLowerCase()}. To make sure I build what you have in mind, could you help me with a few details?`,
    "",
  ];
  questions.forEach((q, i) => {
    lines.push(`${i + 1}. ${q.text}`);
    if (q.options.length) lines.push(`   Options: ${q.options.map((o, j) => `${letters[j]}) ${o}`).join(", ")}`);
  });
  lines.push("", "Once I have these, I'll send over a short brief and a quote.", "", "Thanks!");
  return lines.join("\n");
}

export interface BriefExport {
  projectLabel: string;
  fields: (BriefField & { display: string | null })[];
  deliverables: string[];
  notes: { text: string; addedByUser: boolean }[];
  questions: Question[];
  conflicts: Conflict[];
}

export function briefToText(b: BriefExport, markdown: boolean): string {
  const h = (s: string, level = 2) => (markdown ? `${"#".repeat(level)} ${s}` : s.toUpperCase());
  const bold = (s: string) => (markdown ? `**${s}**` : s);
  const out: string[] = [];
  out.push(h(`Project brief: ${b.projectLabel}`, 1), "");
  out.push(
    markdown
      ? "_Draft built only from what the client confirmed. Anything marked \"To be confirmed\" still needs an answer._"
      : "Draft built only from what the client confirmed. Anything marked \"To be confirmed\" still needs an answer.",
    "",
  );
  out.push(h("Details"));
  for (const f of b.fields) {
    const value = f.display ?? "To be confirmed";
    const src = f.addedByUser ? " (added by me)" : f.quotes.length ? ` (client: "${f.quotes.join('", "')}")` : "";
    out.push(`- ${bold(f.label + ":")} ${value}${f.display ? src : ""}`);
  }
  if (b.deliverables.length) {
    out.push("", h("Deliverables"));
    for (const d of b.deliverables) out.push(markdown ? `- [ ] ${d}` : `[ ] ${d}`);
  }
  if (b.notes.length) {
    out.push("", h("Notes"));
    for (const n of b.notes) out.push(`- ${n.text}${n.addedByUser ? " (added by me)" : ""}`);
  }
  if (b.conflicts.length) {
    out.push("", h("To resolve"));
    for (const c of b.conflicts) out.push(`- "${c.a.quote}" vs "${c.b.quote}": ${c.explanation}`);
  }
  if (b.questions.length) {
    out.push("", h("Open questions"));
    b.questions.forEach((q, i) => out.push(`${i + 1}. ${q.text}`));
  }
  return out.join("\n");
}

/** Short, client-friendly summary to confirm the brief on WhatsApp. */
export function briefForClient(projectLabel: string, fields: { label: string; display: string | null }[]): string {
  const settled = fields.filter((f) => f.display);
  const open = fields.filter((f) => !f.display).map((f) => f.label.toLowerCase());
  const lines = [`Hi! Here's what I've understood for your ${projectLabel.toLowerCase()}:`, ""];
  for (const f of settled) lines.push(`• ${f.label}: ${f.display}`);
  if (open.length) lines.push("", `Still to decide later: ${open.join(", ")}.`);
  lines.push("", "Reply OK if this is right, or tell me what to change, and I'll get started.");
  return lines.join("\n");
}

/** Rough word count from a length answer: "50,000 words", "about 200 pages", "40k words", "200 पेज". */
export function wordsFrom(length: string | null): number | null {
  if (!length) return null;
  const m = length.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k)?\s*(words?|शब्द|pages?|पेज|पन्ने|पन्नों)/i);
  if (!m) return null;
  const n = parseFloat(m[1]) * (m[2] ? 1000 : 1);
  return /page|पेज|पन्न/i.test(m[3]) ? Math.round(n * 250) : Math.round(n);
}

/**
 * A book blueprint in Markdown for manuscript tools (Inkloom, Scrivener, Google Docs):
 * the agreed facts, a chapter scaffold sized to the length, the client's own words and what's still open.
 */
export function bookBlueprint(b: BriefExport & { title: string; date: string }): string {
  const get = (slot: string) => b.fields.find((f) => f.slot === slot);
  const val = (slot: string) => get(slot)?.display ?? "_To be confirmed_";
  const words = wordsFrom(get("length")?.display ?? null);
  const chapters = words ? Math.min(30, Math.max(6, Math.round(words / 3500))) : null;
  const out: string[] = [];
  out.push(`# Book blueprint: ${b.title}`, "", `_From the client's own words, checked by BriefReady · ${b.date}. Anything marked "To be confirmed" still needs an answer._`, "");
  const known = (slot: string) => get(slot)?.display;
  out.push(
    "## Concept",
    "",
    [known("genre") ? `A ${known("genre")}` : "A book (genre to be confirmed)", known("reader") ? `for ${known("reader")}` : "for a reader still to be named", words ? `of about ${words.toLocaleString("en-IN")} words` : ""]
      .filter(Boolean)
      .join(" ") + ".",
    "",
  );
  out.push("## The book", "", "| | |", "|---|---|");
  for (const f of b.fields) out.push(`| **${f.label}** | ${(f.display ?? "_To be confirmed_").replace(/\|/g, "/")} |`);
  out.push("", "## Chapter plan", "", `Status: ${val("outline")}`);
  if (chapters && words) {
    out.push("", `About ${words.toLocaleString("en-IN")} words → ${chapters} chapters of about ${Math.round(words / chapters / 100) * 100} words.`, "");
    for (let i = 1; i <= chapters; i++) out.push(`### Chapter ${i}: (working title)`, "- Purpose:", "- Key story or idea:", "- Source material:", "");
  } else {
    out.push("", "_Chapter scaffold appears once the length is agreed._", "");
  }
  out.push("## Voice", "", val("voice"), "", "## Source material and interviews", "", val("research"), "");
  const quotes = b.fields.filter((f) => f.display && f.quotes.length);
  if (quotes.length) {
    out.push("## In the client's words", "");
    for (const f of quotes) out.push(`- **${f.label}:** ${f.quotes.map((q) => `"${q}"`).join(", ")}`);
    out.push("");
  }
  if (b.notes.length) {
    out.push("## Notes", "");
    for (const n of b.notes) out.push(`- ${n.text}${n.addedByUser ? " (added by me)" : ""}`);
    out.push("");
  }
  if (b.conflicts.length) {
    out.push("## To resolve", "");
    for (const c of b.conflicts) out.push(`- "${c.a.quote}" vs "${c.b.quote}": ${c.explanation}`);
    out.push("");
  }
  if (b.questions.length) {
    out.push("## Open questions for the client", "");
    b.questions.forEach((q, i) => out.push(`${i + 1}. ${q.text}`));
    out.push("");
  }
  return out.join("\n");
}
