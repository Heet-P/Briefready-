# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Solo freelancers (web/app developers, designers, video and content freelancers, often students or early-career) who receive short, vague project requests over WhatsApp, Instagram DMs, email or marketplace chat. Typical scene: a client message lands on the phone; the freelancer shares it to BriefReady from WhatsApp on Android, skims the review, then finishes the brief and sends questions from a laptop. Phone and laptop matter equally. Secondary: small-studio founders handing a brief to a builder; hackathon judges testing the deployed link.

## Product Purpose
Turn one pasted (or shared) client request into a draft brief that separates what the client actually said from what is vague or missing, without presenting assumptions as facts. Success: the freelancer sends the right clarifying questions within about two minutes, and the brief contains only confirmed facts, with every open field marked "To be confirmed".

## Positioning
No quote, no claim. The AI only proposes points; deterministic code checks every quote against the original request and rejects any that are not really there. Missing decisions come from a fixed checklist per project type, conflicts need two real quotes, and the brief is assembled by code from verified points only. A general AI chat writes a confident brief full of invented defaults; BriefReady cannot.

## Operating Context
Chat-first, informal intake, usually on a phone, no project-management tool. Requests often mix English and Hindi (Hinglish). Output leaves the app by copy-paste: WhatsApp messages, emails, Markdown into Notion/GitHub. Installed as a PWA on Android to receive shares.

## Capabilities and Constraints
- One request in (max ~8,000 characters), no login, no database; drafts in browser localStorage only; contacts masked before AI.
- Labels: Confirmed (quoted), Unclear (quoted, reason, two readings), Missing (from checklist), Conflict (two quotes).
- Editable brief with "Added by you" provenance; relabelling to Confirmed asks for a source note.
- Ranked client questions (blocks start / changes price / polish) with a/b/c options; copy for WhatsApp or email; copy brief as text or Markdown.
- Readiness: settled checklist decisions out of total.
- AI: Sarvam-105B (default) or Claude; rule-based fallback when AI is unavailable, shown with a notice.
- Stack: Next.js 16, React 19, Tailwind 4, Vercel. Round 3 adds Scope Shield, voice notes, "like X" decoder.

## Brand Commitments
Name: BriefReady (only binding commitment; tagline, colours and type are open per 12 Dec 2026 answer).

## Evidence on Hand
Hand-labelled test set (eval/cases.json) and results (eval/results-ai.json, eval/results-rules.json). Sample requests in src/lib/samples.ts are synthetic. No testimonials, customers or user quotes yet; do not invent any.

## Product Principles
- The client's own words are the evidence and stay visible next to every conclusion.
- Never present a guess as a fact; open decisions are shown as open.
- The human decides: nothing is sent automatically, and edits are attributed.
- Fast enough for the first reply: useful on a phone in under a minute.
- Dependable over playful: the brief gets forwarded to clients.

## Accessibility & Inclusion
Labels must never rely on colour alone; keyboard navigation; WCAG AA contrast; works on low-end Android phones; Hinglish input treated as first-class.
