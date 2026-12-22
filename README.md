# Spec Sense

*Make sense of every client request.* Built for the CodeUnited India 2026 problem statement **BriefReady – Project Brief Review** (this project was called BriefReady until 21 Dec 2026; the repository name and links are unchanged).

**Paste one vague client request — get a verified draft brief.**
Built by **Dhakshin N** (team **IntelliBuild**, Amrita Vishwa Vidyapeetham, Coimbatore) for CodeUnited India 2026, Round 2.

**60-second tour:** https://dhakshin16.github.io/briefready/?tour=1 · **Demo video (74 s):** [docs/SpecSense_Demo.mp4](docs/SpecSense_Demo.mp4) · **Live demo:** https://dhakshin16.github.io/briefready/ (no sign-in; runs the offline engine fully in your browser) · **Worked example:** https://dhakshin16.github.io/briefready/?demo=en · **Round 2 report (PDF):** [docs/BriefReady_Round2_Report.pdf](docs/BriefReady_Round2_Report.pdf)

Spec Sense separates what the client actually said (**Confirmed**) from vague wording (**Unclear**) and decisions nobody mentioned (**Missing**). Every confirmed point carries the client's exact words, checked by code. It then writes an editable brief, a deliverables checklist and a prioritised message to the client, and updates everything when the client replies.

## What makes it different

| | Typical AI brief tool | Spec Sense |
|---|---|---|
| Language | English only | **English, Hinglish, Tanglish** — evidence stays in the client's words with an English gloss |
| Privacy | Paste everything into an AI | **Phones, emails, UPI IDs, names redacted in the browser** before any AI call |
| Assumptions | Silently filled in, or banned | **Assumption register** — each one needs the client's approval, which itself must be quoted |
| Trust | The AI decides | **The AI proposes, code decides**: quotes are verified in the browser; failed claims are downgraded and logged |
| No AI available | Breaks | **Deterministic engine** still produces the full review |
| Input | One clean message | **Whole WhatsApp chat exports** (Android and iPhone): only the client's own words count as evidence, the freelancer's messages and everyone's names never reach the AI, and a later message (“Actually 8 pages bana do”, 14 Dec) replaces an earlier one (“5 pages”, 12 Dec) with both dates shown. Voice notes, images and deleted messages are flagged. |
| Contradictions | Picks one of the two statements | **Contradiction detector** pairs both verified quotes (“5 pages” ↔ “8 pages bana do”, “login nahi chahiye” ↔ “booking history”) and asks before any price |
| Getting answers | The freelancer chases replies | **Client answer link**: the client taps answers on their phone (page in English, Hinglish or Tanglish) and sends them on WhatsApp, already in the format Spec Sense reads back. The data travels in the link's `#` part, which never reaches a server. |
| Is it ready? | A percentage | **“Ready to quote?” verdict** that names exactly which price-changing decisions are still open |
| After the deal | Nothing | **Scope-creep check**: paste a later message (“Actually 8 pages. Also add a blog”) and get what is *changed*, *new* or *contradicts* the agreed brief, with quotes and a polite re-quote reply. Works in Hinglish and Tanglish (“Login bhi chahiye ab”). |

## Try it

1. Click a sample (e.g. *Bakery website · English*, or one in the *Hinglish & Tanglish* row) and press **Review request**.
2. Click highlights in the original text to jump to their items; edit, re-classify, add or delete items.
3. Press **＋ Assume** on an open point (or **Suggest safe defaults**).
4. Open **Draft brief** / **Deliverables checklist** / **Client message** — edit and copy.
5. Press **Fill a sample reply** → **Update the brief from this reply** to see answers and approvals move to Confirmed.
6. Turn on **Firewall test** to plant fake AI claims and watch the quote check reject them.
7. Click *WhatsApp chat (3 days)* (or open `?demo=chat-en&stage=review`; Hinglish version: `?demo=chat`): the freelancer's messages are greyed out, the page count change is shown as a timeline, and the voice note is flagged; type or dictate what the voice note says and it is added as the client's words, marked 🎤 transcribed. Switch “The client is” to the other person to re-read the chat from their side.
8. Click the *Contradictions · English* sample (or open `?demo=conflicts-en&stage=review`; Hinglish version: `?demo=conflicts`) and reply `1. 8 pages` / `2. Add login` to settle them.
9. In **Client message**, use **Client answer link → Preview as client** to answer as the client would on a phone.
10. In **Step 5 · Later messages**, press **Try a sample follow-up** to see scope creep caught against the agreed brief.

## Architecture

```
Browser                                              Server (Next.js route)
───────                                              ──────────────────────
paste ─► redact PII ─► rules pre-scan ─┐
                                       ├─► POST /api/analyze (redacted text only) ─► Gemini, JSON schema
                                       │                                              ◄─ items + quotes + glosses (zod-validated)
          verify every quote ◄─────────┘
          (exact match, mapped back through redaction)
          ─► merge with project-type checklist (defines Missing)
          ─► review UI ─► assumption register ─► brief / checklist / message
          ─► reconcile client reply (quotes verified against the reply)
```

* `src/lib/engine/` — pure TypeScript, no AI: `verify.ts` (quote check), `redact.ts`, `lexicon.ts`, `checklists.ts`, `analyze.ts` (rules), `merge.ts` (AI firewall), `assumptions.ts`, `reconcile.ts`, `brief.ts`, `language.ts`.
* `src/lib/server/gemini.ts` — Gemini call: model chain (default `gemini-helium` → `gemini-3.8-flash` → `gemini-3.5-flash-lite`, all free; `GEMINI_TIER=max` puts paid `gemini-4-carbon` first), low thinking level for speed, cool-down for models that hit quota or access errors, 1-hour cache of identical requests, prompt-injection-aware prompt.
* `src/app/api/analyze/route.ts` — validation and a simple per-IP rate limit.
* `src/components/` — the UI. Drafts are stored only in `localStorage`.

## Evaluation (BriefBench)

`npm run bench` runs a hand-labelled set (56% code-mixed) plus 10 planted fake AI claims and writes [`bench/RESULTS.md`](bench/RESULTS.md).
Held-out set (never used for tuning): quote validity 100%, 0 PII leaks, 96.2% checklist-decision accuracy (94.3% on first run). Stress set of 18 hard requests: 52.6% → 98.2% after the 20 Dec self-audit. Contradiction detector, 16 unseen cases: 85.7% precision, 75% recall. WhatsApp chats, 20 exports written before their first run: client guessed 20/20, 28 of 29 brief checks, 7 of 7 changes of mind (after one fix; first run 6 of 7), 0 pieces of evidence taken from the freelancer, 0 names sent to the AI. Every miss is listed in the results file.

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # unit tests + BriefBench
```

## Tests

* `npm test`: 85 unit tests and 10 BriefBench checks (Vitest).
* `npm run test:e2e`: 23 browser tests (Playwright, Microsoft Edge), including the guided tour, Save as PDF, the client answer link on a phone, the scope-creep check, and an axe WCAG 2.1 AA accessibility scan of 8 screens.
* `npm run test:e2e`: builds the app and drives it in Microsoft Edge with Playwright: the full review → assumptions → client message → reply flow, privacy redaction, the AI firewall, contradictions, a WhatsApp chat with a transcribed voice note, drafts surviving a reload, and the 390 px mobile layout.
* A study kit for 5 freelancers is in [`docs/USER_STUDY.md`](docs/USER_STUDY.md) (not yet run).

## Deploy

* **GitHub Pages (static, offline engine):** `bash scripts/deploy-pages.sh` builds with `PAGES=1` and publishes to the `gh-pages` branch. AI mode is unavailable there because it needs the server route.
* **Vercel (full, with AI):** import the repository in Vercel, add `GEMINI_API_KEY` (optional, and `GEMINI_TIER=max` if the key's project has billing) as environment variables, deploy. No database or other services are needed. Step by step: [`docs/DEPLOY_AI.md`](docs/DEPLOY_AI.md).

## Honesty notes

* AI coding assistants (Claude) were used to help write this code, and I reviewed and tested it. Gemini is used at runtime for extraction.
* Other teams built "BriefReady" projects for this same brief. I read some public READMEs while researching; no code or text from them is used here.
* BriefBench labels were written by me; treat the numbers as a regression suite, not an independent benchmark.
