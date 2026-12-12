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
