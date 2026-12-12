/** Reply-loop check: each sample request + its scripted reply, 3 runs. npx vitest run --config vitest.eval.config.mts eval/reply.test.ts */
import { appendFileSync, readFileSync } from "node:fs";
import { test } from "vitest";
import { review } from "../src/lib/review";
import { SAMPLES } from "../src/lib/samples";
for (const f of [".env", ".env.local"]) {
  try {
    for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  } catch {
    /* no file */
  }
}
test("reply loop", async () => {
  for (const s of SAMPLES.filter((x) => x.reply)) {
    const after: number[] = [];
    for (let k = 0; k < 3; k++) after.push((await review([s.text, s.reply!])).readiness.settled);
    appendFileSync("eval/reply-results.log", `${new Date().toISOString()} ${s.id}: after reply ${after.join(", ")} of 9\n`);
  }
}, 600000);
