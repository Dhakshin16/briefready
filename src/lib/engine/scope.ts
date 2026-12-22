// Scope-creep check: compare a LATER client message with the agreed brief.
// Everything is reported with the client's exact words from the later message.
//   new         — a deliverable or decision the agreed brief never had ("also add a blog")
//   changed     — a decided value is now different ("5 pages" → "8 pages")
//   contradicts — something the client excluded is now needed ("no login" → "members see bookings")
//   answered    — an open point of the brief is now settled (good news, not creep)

import { analyzeRules } from "./analyze";
import type { Analysis, Assumption, ReviewItem } from "./types";

export interface ScopeFinding {
  kind: "new" | "changed" | "contradicts" | "answered";
  title: string;
  /** Exact words from the later message. */
  quote: string;
  /** What the agreed brief said, when there was something. */
  was?: string;
}

export interface ScopeReport {
  findings: ScopeFinding[];
  /** A polite reply the freelancer can send, in English. */
  reply: string;
}

const key = (i: ReviewItem) => i.slot ?? i.title.toLowerCase();
const mentioned = (i: ReviewItem) => i.status !== "missing" && !!i.evidence?.quote;

export function checkScope(baseline: Analysis, baseText: string, later: string, assumptions: Assumption[] = []): ScopeReport {
  const findings: ScopeFinding[] = [];
  const now = analyzeRules(later, { projectType: baseline.projectType });
  const agreed = new Map(baseline.items.filter(mentioned).map((i) => [key(i), i]));
  const approvedSlots = new Set(assumptions.filter((a) => a.status === "approved").map((a) => a.slot));
  const seen = new Set<string>();

  // 1. Values and exclusions: run the contradiction detector over brief + later message,
  //    and keep only conflicts with one quote on each side.
  const joined = `${baseText}\n\n${later}`;
  const cut = baseText.length + 2;
  const both = analyzeRules(joined, { projectType: baseline.projectType });
  for (const c of both.conflicts ?? []) {
    const [first, second] = c.a.start < c.b.start ? [c.a, c.b] : [c.b, c.a];
    if (!(first.start < cut && second.start >= cut)) continue;
    if (c.kind === "value" || c.kind === "changed") {
      findings.push({ kind: "changed", title: c.title.replace(/^Two different /i, "").replace(/^./, (x) => x.toUpperCase()), quote: second.quote, was: first.quote });
      if (c.slot) seen.add(c.slot);
    } else if (c.kind === "exclusion") {
      findings.push({ kind: "contradicts", title: c.title, quote: second.quote, was: first.quote });
    }
  }

  // 2. Items of the later message, one by one.
  for (const i of now.items.filter(mentioned)) {
    const k = key(i);
    if (seen.has(k)) continue;
    seen.add(k);
    const before = agreed.get(k);
    const quote = i.evidence!.quote;
    if (!before) {
      const open = baseline.items.find((b) => key(b) === k);
      if (open && !approvedSlots.has(k)) {
        if (i.status === "confirmed") findings.push({ kind: "answered", title: i.title, quote });
      } else if (!open) findings.push({ kind: "new", title: i.title, quote });
      else findings.push({ kind: "new", title: i.title, quote, was: "covered by an approved assumption" });
    } else if (i.status === "confirmed" && before.status !== "confirmed") {
      findings.push({ kind: "answered", title: i.title, quote, was: before.evidence?.quote });
    }
  }

  // Project type changed or a whole new deliverable appeared (e.g. "also make an app").
  const own = analyzeRules(later);
  if (own.projectType !== baseline.projectType && own.projectType !== "generic" && !baseline.extraTypes?.includes(own.projectType)) {
    const d = own.items.find((i) => i.category === "deliverable" && mentioned(i));
    if (d && !findings.some((f) => f.quote === d.evidence!.quote)) findings.unshift({ kind: "new", title: d.title, quote: d.evidence!.quote });
  }

  const order = { contradicts: 0, changed: 1, new: 2, answered: 3 };
  findings.sort((x, y) => order[x.kind] - order[y.kind]);
  // One sentence, one finding: "members see their booking history" is reported once, as the contradiction.
  const quotes = new Set<string>();
  const unique = findings.filter((f) => (quotes.has(f.quote) ? false : (quotes.add(f.quote), true)));
  return { findings: unique, reply: draftReply(unique) };
}

function draftReply(f: ScopeFinding[]): string {
  const extra = f.filter((x) => x.kind !== "answered");
  const done = f.filter((x) => x.kind === "answered");
  if (!extra.length)
    return done.length
      ? `Thanks, noted: ${done.map((x) => `“${x.quote}”`).join(", ")}. This fits what we agreed, so the price and timeline stay the same.`
      : "Thanks! This fits what we agreed, so the price and timeline stay the same.";
  const lines = ["Thanks for the update! A few of these are different from what we agreed, so I want to confirm before I start on them:", ""];
  extra.forEach((x, n) => {
    if (x.kind === "changed") lines.push(`${n + 1}. You now said “${x.quote}”; earlier it was “${x.was}”. I'll update the quote for this.`);
    else if (x.kind === "contradicts") lines.push(`${n + 1}. Earlier you said “${x.was}”, but “${x.quote}” needs it. Shall I add it? It changes the price and time.`);
    else lines.push(`${n + 1}. “${x.quote}” is new. Happy to add it as an extra; I'll share the added cost and time.`);
  });
  lines.push("", "Everything else stays as agreed. Shall I go ahead with these changes?");
  return lines.join("\n");
}
