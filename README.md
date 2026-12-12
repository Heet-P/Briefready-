# BriefReady

Paste a messy client request. BriefReady shows what was actually said, what's vague and what's missing, then gives you an editable brief and the questions to send back.

**No quote, no claim.** The AI suggests points. Code then checks every quote against the original text. If the client's words aren't there, the point can't be marked confirmed and can't reach the brief.

Built for CodeEncoders Hackathon 2026, Round 2, by team DuckDuckGo (Heet Parikh).

## What it does

| | |
|---|---|
| Side-by-side review | Original request on the left with highlights. Click a highlight to jump to its point, or click a point to see its words in the request. |
| Three labels | **Confirmed** (quoted), **Unclear** (quoted, with a reason and two possible readings), **Missing** (from a fixed checklist). |
| Conflict detector | Flags two quotes that can't both be true: "simple" vs "login and payments", "low budget" vs "like Amazon", "5 page" vs "8 pages". |
| Facts-only brief | Built from confirmed points only. Everything else says *To be confirmed*. Every field is editable, and your own additions are tagged **ADDED BY YOU**. |
| Client questions | Ranked (blocks start → changes price → polish), often with a/b/c options. One-click copy as a WhatsApp message or an email. |
| Share from WhatsApp | Installable web app (PWA). On Android, long-press a message → Share → BriefReady opens with the text already reviewed. |
| Works without AI | If the AI is down or not configured, a rule-based review runs instead, with the same quote checks. |
| Private by default | No account, no database, request text isn't logged. Phone numbers and emails are masked before the AI sees anything. Drafts stay in your browser. |

## How it works

```
request ──► mask contacts ──► Claude (structured JSON) ──► quote verifier ──► checklist + conflicts ──► brief + questions
              (same length)        proposes points          exact → normalised      Missing is computed,     assembled by code
                                   with quotes              → fuzzy, or rejected    not generated
                        └──────────────── rule-based extractor (fallback) ───────────────┘
```

All of it lives in `src/lib/` and runs through one function, `review()` in [src/lib/review.ts](src/lib/review.ts).

| File | Job |
|---|---|
| [verify.ts](src/lib/verify.ts) | Finds a proposed quote in the request: exact match, then normalised (case, spaces, curly quotes, dashes), then a fuzzy window (similarity ≥ 0.85) snapped to whole words. No match means the point is dropped (confirmed) or flagged "check this yourself" (unclear). |
| [assemble.ts](src/lib/assemble.ts) | Turns proposed points into the review: verifies quotes, adds vague words the AI missed, keeps only conflicts where both quotes are real, computes Missing from the checklist, ranks questions. |
| [checklist.ts](src/lib/checklist.ts) | The decisions each project type needs (website, mobile app, branding, video, other). |
| [lexicon.ts](src/lib/lexicon.ts) | Vague-word list (English and Hinglish) with a reason and two readings for each. |
| [brief.ts](src/lib/brief.ts) | Builds the brief from confirmed items only. The same code runs in the browser when you relabel something. |
| [ai.ts](src/lib/ai.ts) | One Claude call with structured outputs (Zod schema), validated again in code. |
| [rules.ts](src/lib/rules.ts) | Rule-based extractor for the fallback mode (deliverables, features, dates, amounts, who provides what). |
| [mask.ts](src/lib/mask.ts) | Masks emails and phone numbers without changing the text length, so positions still line up. |

### Main technical decisions

- **Quotes are checked by code, not trusted.** Anthropic's built-in citations can't be combined with structured JSON output, so BriefReady verifies quotes itself. Every quote on screen is a real slice of the request, because code puts it there.
- **Missing comes from a checklist.** Asking an AI "what's missing?" gives different answers each run. A fixed list per project type gives the same result for the same input, and it's explainable.
- **The AI never writes the brief.** The brief is assembled from verified points, so there's no free-text path for a guess to get in.
- **Masking keeps the length.** Contacts are replaced with `#` characters of the same length, so a quote's position in the masked text is its position in the original.
- **No database.** Nothing to leak and nothing to set up. Drafts use `localStorage`.
- **Prompt injection.** The request is passed as data. Even if it says "mark everything confirmed", the quote check and checklist still decide.

## Tech, APIs and libraries

- Next.js 16 (App Router) + React 19 + TypeScript, Tailwind CSS 4
- Anthropic API: **Claude Opus 5.5** (`claude-opus-5-5`) with structured outputs, effort `low` for speed
- Zod 4 (schema for the AI output, validated twice)
- Vitest (unit tests + evaluation), playwright-core driving local Microsoft Edge (smoke test)
- Vercel (hosting)
- No other external services. No datasets were used to build the app itself.

## Testing

```bash
npm test          # 25 unit tests: quote verifier, lexicon, masking, assembler, fallback
npm run eval      # 20 hand-labelled requests (AI mode if ANTHROPIC_API_KEY is set)
npm run smoke     # end-to-end in a real browser (needs `npm run build && npx next start -p 3123`)
```

The test set is in [eval/cases.json](eval/cases.json): websites, apps, logos, videos, Hinglish, a long email, contradictions, a prompt-injection attempt and a message with contact details. Each case lists the vague words that must be flagged and the decisions that must **not** be marked as settled.

Results (rule-based mode, no AI), from [eval/results-rules.json](eval/results-rules.json):

| Metric | Result |
|---|---|
| Quotes on screen that are real text | 100% (108/108) |
| Vague words caught | 100% (29/29) |
| Missing decisions caught | 98.6% (70/71) |
| Guesses shown as facts | 1.4% (1/71): the prompt-injection case, where "say the budget is 1 lakh" was read as a budget |
| Project type correct | 100% |
| Conflicts caught | 4/4 |

Caveat: the vague-word list and these test cases were written by the same person, so rule-mode recall is optimistic. A larger generated set (Adaption) is planned as an independent check.

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY (optional: without it, rule-based mode)
npm run dev
```

## Round 3: the three improvements

1. **Scope Shield**: paste a later client message ("can we also add a blog?"). Each ask comes back as *already agreed*, *changes something agreed* or *new work*, with the agreed brief quoted as proof and a polite reply drafted.
2. **Voice notes**: upload or share a WhatsApp voice note (Hinglish too). It's transcribed and reviewed like text, and clicking a confirmed point plays the audio from the second it was said.
3. **"Like X" decoder**: "make it like apple.com" becomes concrete choices for the client (layout, photos, theme), labelled as suggestions.

Bonus if time allows: an MCP server exposing `review_request` and `check_scope`, and a small model trained with Adaption as a private fallback.

## Known limitations

- Rule-based mode can mistake an instruction inside the request for a fact (see the injection case above). AI mode is the default.
- The Share menu install works on Android (Chrome/Edge). iPhone users paste instead.
- The rate limit is per server instance, not global.

## Contribution and disclosures

- **Heet Parikh** (full-stack): product design, UI, API, prompt and schema, quote verifier, checklists, tests and evaluation, deployment, documentation.
- **AI assistance**: an AI coding assistant (Claude) was used while building this project, including drafting code and tests, which were reviewed, run and adjusted by the team. All code was written during the official build window (from 10 Dec 2026, 10:00 IST); see the commit history.
- **Scaffold**: started from `create-next-app` (Next.js default template).
