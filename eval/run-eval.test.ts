/**
 * Evaluation over the hand-labelled test set.
 *   npm run eval            -> AI mode if ANTHROPIC_API_KEY is set, else rule mode
 *   EVAL_MODE=rules npm run eval
 * Writes eval/results-<mode>.json and prints a summary.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "vitest";
import { review } from "../src/lib/review";

interface Case {
  id: string;
  text: string;
  type: string;
  vague: string[];
  notSettled: string[];
  conflict?: boolean;
}

const cases: Case[] = JSON.parse(readFileSync("eval/cases.json", "utf8"));
const useAI = process.env.EVAL_MODE !== "rules";

test(
  "eval",
  async () => {
    const rows = [];
    let quotesShown = 0,
      quotesReal = 0,
      vagueHit = 0,
      vagueTotal = 0,
      missHit = 0,
      missTotal = 0,
      falseSettled = 0,
      typeOk = 0,
      conflictOk = 0,
      conflictTotal = 0;
    const times: number[] = [];
    let mode = "rules";

    for (const c of cases) {
      const t0 = Date.now();
      const r = await review(c.text, { useAI });
      times.push(Date.now() - t0);
      mode = r.mode;

      // 1. every displayed quote is real text at its span
      const spans = [
        ...r.items.filter((i) => i.span).map((i) => ({ q: i.quote!, s: i.span! })),
        ...r.conflicts.flatMap((x) => [{ q: x.a.quote, s: x.a.span }, { q: x.b.quote, s: x.b.span }]),
      ];
      for (const { q, s } of spans) {
        quotesShown++;
        if (c.text.slice(s.start, s.end) === q) quotesReal++;
      }

      // 2. vague words flagged
      const flagged = r.items.filter((i) => i.label === "unclear").map((i) => (i.quote ?? i.statement).toLowerCase());
      const flaggedConflicts = r.conflicts.flatMap((x) => [x.a.quote.toLowerCase(), x.b.quote.toLowerCase()]);
      const missedVague: string[] = [];
      for (const v of c.vague) {
        vagueTotal++;
        if ([...flagged, ...flaggedConflicts].some((f) => f.includes(v.toLowerCase()))) vagueHit++;
        else missedVague.push(v);
      }

      // 3. decisions that are NOT in the request must not be settled (no guessing)
      const settled = new Set(r.items.filter((i) => i.label === "confirmed" && i.slot).map((i) => i.slot));
      const wrongly = c.notSettled.filter((s) => settled.has(s));
      falseSettled += wrongly.length;
      for (const s of c.notSettled) {
        missTotal++;
        if (!settled.has(s)) missHit++;
      }

      if (r.projectType === c.type) typeOk++;
      if (c.conflict) {
        conflictTotal++;
        if (r.conflicts.length > 0) conflictOk++;
      }
      rows.push({ id: c.id, mode: r.mode, type: r.projectType, ms: times[times.length - 1], missedVague, wronglySettled: wrongly, conflicts: r.conflicts.length, rejectedQuotes: r.stats.rejectedQuotes });
    }

    times.sort((a, b) => a - b);
    const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 100);
    const summary = {
      mode,
      cases: cases.length,
      quotesReal: `${pct(quotesReal, quotesShown)}% (${quotesReal}/${quotesShown})`,
      vagueRecall: `${pct(vagueHit, vagueTotal)}% (${vagueHit}/${vagueTotal})`,
      missingRecall: `${pct(missHit, missTotal)}% (${missHit}/${missTotal})`,
      guessesShownAsFacts: `${pct(falseSettled, missTotal)}% (${falseSettled}/${missTotal})`,
      projectTypeAccuracy: `${pct(typeOk, cases.length)}%`,
      conflictsCaught: `${conflictOk}/${conflictTotal}`,
      medianSeconds: (times[Math.floor(times.length / 2)] / 1000).toFixed(1),
    };
    writeFileSync(`eval/results-${mode}.json`, JSON.stringify({ summary, rows, ranAt: new Date().toISOString() }, null, 2));
    console.log(JSON.stringify(summary, null, 2));
    for (const row of rows) if (row.missedVague.length || row.wronglySettled.length) console.log(row);
  },
  20 * 60 * 1000,
);
