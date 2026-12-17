/**
 * Per-pack evaluation on the Adaption "Invent a Dataset" files in eval/datasets/.
 *   npm run eval:packs                    -> AI mode (needs SARVAM_API_KEY or ANTHROPIC_API_KEY)
 *   EVAL_MODE=rules npm run eval:packs    -> rule mode only
 *   LIMIT=20 FILES=event npm run eval:packs
 * Each row: enhanced_prompt = a client message, enhanced_completion = gold JSON
 * {language, vague, settled, notSettled, conflict, conflictQuotes}.
 * Writes eval/results-packs-<mode>.json and eval/handcheck/<file>.md (20 rows to check by hand).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { test } from "vitest";
import { CHECKLISTS } from "../src/lib/checklist";
import { review } from "../src/lib/review";
import type { BuiltinType, Review } from "../src/lib/types";

for (const f of [".env", ".env.local"]) {
  try {
    for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    /* file not present */
  }
}

const DIR = "eval/datasets";
const useAI = process.env.EVAL_MODE !== "rules";
const LIMIT = Number(process.env.LIMIT) || Infinity;
const ONLY = process.env.FILES?.split(",").map((s) => s.trim().toLowerCase());
const CONCURRENCY = Number(process.env.CONCURRENCY) || 3;

/** RFC 4180 CSV: quoted fields, "" escapes, newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows.filter((r) => r.some((x) => x.trim()));
}

interface Gold {
  language: string;
  vague: string[];
  settled: string[];
  notSettled: string[];
  conflict: boolean;
  conflictQuotes: string[];
}

const packFor = (file: string): BuiltinType | null => (/book|ghostwrit/i.test(file) ? "books" : /event/i.test(file) ? "events" : /website|site/i.test(file) ? "website" : null);
const HEDGED_NUMBER = /\d|[०-९]|lakh|लाख|hazaa?r|हज़ार|हजार|thousand|hundred|सौ/i;

/** The import fixes: drop broken rows, relabel language by script, hedged numbers are not vague. */
function clean(prompt: string, completion: string, ids: string[]): { gold?: Gold; drop?: string; fixes: string[] } {
  const fixes: string[] = [];
  let j: Gold;
  try {
    j = JSON.parse(completion.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return { drop: "bad JSON", fixes };
  }
  const arr = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : null);
  const settled = arr(j.settled);
  const notSettled = arr(j.notSettled);
  if (!settled || !notSettled) return { drop: "settled/notSettled not lists", fixes };
  const all = [...settled, ...notSettled];
  if (all.length !== ids.length || new Set(all).size !== all.length || all.some((x) => !ids.includes(x))) return { drop: "decision ids not exactly once", fixes };
  const deva = /[ऀ-ॿ]/.test(prompt);
  let language = typeof j.language === "string" ? j.language : "";
  if (deva && language !== "hi") (language = "hi"), fixes.push("language");
  if (!deva && language === "hi") (language = "hinglish"), fixes.push("language");
  const vagueIn = arr(j.vague) ?? [];
  const vague = vagueIn.filter((v) => prompt.includes(v) && !HEDGED_NUMBER.test(v));
  if (vague.length !== vagueIn.length) fixes.push("vague");
  const cq = (arr(j.conflictQuotes) ?? []).filter((q) => prompt.includes(q));
  return { gold: { language, vague, settled, notSettled, conflict: !!j.conflict, conflictQuotes: cq }, fixes };
}

async function pool<T, R>(items: T[], n: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);

/** Seeded pick so the hand-check sample is the same on every run. */
function sample<T>(xs: T[], n: number, seed = 17): T[] {
  const a = [...xs];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

test(
  "packs eval",
  async () => {
    const files = readdirSync(DIR).filter((f) => f.endsWith(".csv") && packFor(f) && (!ONLY || ONLY.some((o) => f.toLowerCase().includes(o))));
    const results: Record<string, unknown> = {};
    if (!existsSync("eval/handcheck")) mkdirSync("eval/handcheck");

    for (const file of files) {
      const pack = packFor(file)!;
      const checklist = CHECKLISTS[pack];
      const ids = checklist.slots.map((s) => s.id);
      const raw = parseCsv(readFileSync(`${DIR}/${file}`, "utf8"));
      const header = raw[0].map((h) => h.trim());
      const pi = header.indexOf("enhanced_prompt");
      const ci = header.indexOf("enhanced_completion");
      const drops: Record<string, number> = {};
      const fixes: Record<string, number> = {};
      const rows: { prompt: string; gold: Gold }[] = [];
      for (const r of raw.slice(1)) {
        const c = clean(r[pi] ?? "", r[ci] ?? "", ids);
        for (const f of c.fixes) fixes[f] = (fixes[f] ?? 0) + 1;
        if (c.drop) drops[c.drop] = (drops[c.drop] ?? 0) + 1;
        else if (r[pi]?.trim()) rows.push({ prompt: r[pi].trim(), gold: c.gold! });
      }
      const used = rows.slice(0, LIMIT);

      const t0 = Date.now();
      const reviews = await pool(used, CONCURRENCY, async (row) => {
        const t = Date.now();
        try {
          const r = await review(row.prompt, { useAI, checklist });
          return { r, ms: Date.now() - t };
        } catch (e) {
          return { r: null as Review | null, ms: Date.now() - t, error: e instanceof Error ? e.message : String(e) };
        }
      });

      const m = { settledHit: 0, settledTotal: 0, confirmedSlots: 0, confirmedRight: 0, guesses: 0, notSettledTotal: 0, vagueHit: 0, vagueTotal: 0, conflictHit: 0, conflictTotal: 0, conflictFalse: 0, noConflictTotal: 0, quotesShown: 0, quotesReal: 0, aiRows: 0, errors: 0 };
      const byLang: Record<string, { rows: number; settledHit: number; settledTotal: number; guesses: number; notSettledTotal: number }> = {};
      const detail = used.map((row, i) => {
        const { r } = reviews[i];
        if (!r) {
          m.errors++;
          return { i, error: (reviews[i] as { error?: string }).error };
        }
        if (r.mode === "ai") m.aiRows++;
        const g = row.gold;
        const confirmed = new Set(r.items.filter((x) => x.label === "confirmed" && x.slot && ids.includes(x.slot)).map((x) => x.slot!));
        const missedSettled = g.settled.filter((s) => !confirmed.has(s));
        const guessed = g.notSettled.filter((s) => confirmed.has(s));
        m.settledTotal += g.settled.length;
        m.settledHit += g.settled.length - missedSettled.length;
        m.notSettledTotal += g.notSettled.length;
        m.guesses += guessed.length;
        m.confirmedSlots += confirmed.size;
        m.confirmedRight += [...confirmed].filter((s) => g.settled.includes(s)).length;
        const L = (byLang[g.language] ??= { rows: 0, settledHit: 0, settledTotal: 0, guesses: 0, notSettledTotal: 0 });
        L.rows++;
        L.settledTotal += g.settled.length;
        L.settledHit += g.settled.length - missedSettled.length;
        L.notSettledTotal += g.notSettled.length;
        L.guesses += guessed.length;
        const flagged = [...r.items.filter((x) => x.label === "unclear" && x.quote).map((x) => x.quote!.toLowerCase()), ...r.conflicts.flatMap((c) => [c.a.quote.toLowerCase(), c.b.quote.toLowerCase()])];
        const missedVague = g.vague.filter((v) => !flagged.some((f) => f.includes(v.toLowerCase()) || v.toLowerCase().includes(f)));
        m.vagueTotal += g.vague.length;
        m.vagueHit += g.vague.length - missedVague.length;
        if (g.conflict) {
          m.conflictTotal++;
          if (r.conflicts.length) m.conflictHit++;
        } else {
          m.noConflictTotal++;
          if (r.conflicts.length) m.conflictFalse++;
        }
        for (const it of r.items) if (it.span) (m.quotesShown++, row.prompt.slice(it.span.start, it.span.end) === it.quote && m.quotesReal++);
        for (const c of r.conflicts) for (const q of [c.a, c.b]) (m.quotesShown++, row.prompt.slice(q.span.start, q.span.end) === q.quote && m.quotesReal++);
        return { i, language: g.language, missedSettled, guessed, missedVague, conflict: [g.conflict, r.conflicts.length > 0], mode: r.mode };
      });

      const times = reviews.map((x) => x.ms).sort((a, b) => a - b);
      const summary = {
        pack: checklist.label,
        mode: useAI ? "ai" : "rules",
        rowsInFile: raw.length - 1,
        rowsUsed: used.length,
        dropped: drops,
        fixed: fixes,
        aiAnswered: `${m.aiRows}/${used.length}`,
        errors: m.errors,
        quotesReal: `${pct(m.quotesReal, m.quotesShown)}% (${m.quotesReal}/${m.quotesShown})`,
        guessesShownAsFacts: `${pct(m.guesses, m.notSettledTotal)}% (${m.guesses}/${m.notSettledTotal})`,
        settledRecall: `${pct(m.settledHit, m.settledTotal)}% (${m.settledHit}/${m.settledTotal})`,
        confirmedPrecision: `${pct(m.confirmedRight, m.confirmedSlots)}% (${m.confirmedRight}/${m.confirmedSlots})`,
        vagueRecall: `${pct(m.vagueHit, m.vagueTotal)}% (${m.vagueHit}/${m.vagueTotal})`,
        conflictsCaught: `${m.conflictHit}/${m.conflictTotal}`,
        conflictFalseAlarms: `${m.conflictFalse}/${m.noConflictTotal}`,
        byLanguage: Object.fromEntries(
          Object.entries(byLang).map(([k, v]) => [k, { rows: v.rows, settledRecall: `${pct(v.settledHit, v.settledTotal)}%`, guesses: `${pct(v.guesses, v.notSettledTotal)}%` }]),
        ),
        medianSeconds: (times[Math.floor(times.length / 2)] / 1000).toFixed(1),
        minutes: ((Date.now() - t0) / 60000).toFixed(1),
      };
      results[file] = { summary, rows: detail };
      console.log(file, JSON.stringify(summary, null, 2));

      // hand-check sheet: 20 fixed rows, gold vs BriefReady side by side
      const pick = sample(used.map((_, i) => i), 20).sort((a, b) => a - b);
      const md = [`# Hand check: ${file} (${checklist.label}, ${summary.mode} mode)`, "", "For each row, tick whether the dataset label is right and whether BriefReady is right.", ""];
      for (const i of pick) {
        const r = reviews[i].r;
        const g = used[i].gold;
        md.push(`## Row ${i + 1} (${g.language})`, "", `> ${used[i].prompt.replace(/\n/g, " ")}`, "");
        md.push(`- **Dataset says settled:** ${g.settled.join(", ") || "none"}`, `- **Dataset says vague:** ${g.vague.map((v) => `"${v}"`).join(", ") || "none"}${g.conflict ? `; conflict: ${g.conflictQuotes.map((q) => `"${q}"`).join(" vs ")}` : ""}`);
        if (r) {
          const conf = r.items.filter((x) => x.label === "confirmed" && x.slot);
          md.push(
            `- **BriefReady confirmed:** ${conf.map((x) => `${x.slot} ("${x.quote}")`).join(", ") || "none"}`,
            `- **BriefReady unclear:** ${r.items.filter((x) => x.label === "unclear").map((x) => `"${x.quote ?? x.statement}"`).join(", ") || "none"}${r.conflicts.length ? `; conflict: ${r.conflicts.map((c) => `"${c.a.quote}" vs "${c.b.quote}"`).join("; ")}` : ""}`,
          );
        }
        md.push("", "- [ ] dataset label right  - [ ] BriefReady right  - notes:", "");
      }
      // keep a sheet someone has started ticking
      const sheet = `eval/handcheck/${file.replace(/\.csv$/, "")}.md`;
      if (!existsSync(sheet) || !readFileSync(sheet, "utf8").includes("[x]")) writeFileSync(sheet, md.join("\n"));
    }
    // merge, so a run on some files keeps the others' results
    const out = `eval/results-packs-${useAI ? "ai" : "rules"}.json`;
    const before = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")).results : {};
    writeFileSync(out, JSON.stringify({ results: { ...before, ...results }, ranAt: new Date().toISOString() }, null, 2));
  },
  60 * 60 * 1000,
);
