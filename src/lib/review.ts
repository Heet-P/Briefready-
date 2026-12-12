import { PROVIDER_LABEL, aiAvailable, aiExtract } from "./ai";
import { assemble } from "./assemble";
import { maskContacts } from "./mask";
import { rulesExtract } from "./rules";
import type { Review } from "./types";

export const MAX_INPUT = 8000;
const AI_TIMEOUT_MS = 40_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/**
 * The one review function used by the web API (and later the MCP server).
 * AI proposes, code verifies. If the AI fails, the rule-based review still runs.
 */
export async function review(text: string, opts: { useAI?: boolean } = {}): Promise<Review> {
  const startedAt = Date.now();
  const input = text.slice(0, MAX_INPUT);
  const { masked } = maskContacts(input);
  const useAI = opts.useAI ?? true;

  if (useAI && aiAvailable()) {
    try {
      const { out, provider } = await withTimeout(aiExtract(masked), AI_TIMEOUT_MS);
      return { ...assemble({ text: input, masked, out, mode: "ai", startedAt }), model: PROVIDER_LABEL[provider] };
    } catch (e) {
      console.error("[review] AI failed, using rule-based review:", e instanceof Error ? e.message : e);
      return assemble({
        text: input,
        masked,
        out: rulesExtract(masked),
        mode: "rules",
        notice: "The AI didn't respond in time, so this is a rule-based review. It's more limited, but every quote is still checked.",
        startedAt,
      });
    }
  }
  return assemble({
    text: input,
    masked,
    out: rulesExtract(masked),
    mode: "rules",
    notice: useAI ? "AI is not configured on this server, so this is a rule-based review." : undefined,
    startedAt,
  });
}
