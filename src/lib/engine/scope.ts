// Scope-creep check: compare a LATER client message with the agreed brief.
// Everything is reported with the client's exact words from the later message.
//   new         — a deliverable or decision the agreed brief never had ("also add a blog")
//   changed     — a decided value is now different ("5 pages" → "8 pages")
//   contradicts — something the client excluded is now needed ("no login" → "members see bookings")
//   answered    — an open point of the brief is now settled (good news, not creep)

import { analyzeRules } from "./analyze";
import { analysisSlots } from "./checklists";
import { PAYMENT_RE, PLATFORM_RE } from "./patterns";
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
  const slotLabels = new Map(analysisSlots(baseline).map((x) => [x.id, x.label]));

  // 1. Values and exclusions: run the contradiction detector over brief + later message,
  //    and keep only conflicts with one quote on each side.
  const joined = `${baseText}\n\n${later}`;
  const cut = baseText.length + 2;
  const both = analyzeRules(joined, { projectType: baseline.projectType });
  for (const c of both.conflicts ?? []) {
    const [first, second] = c.a.start < c.b.start ? [c.a, c.b] : [c.b, c.a];
    if (!(first.start < cut && second.start >= cut)) continue;
    if (c.kind === "value" || c.kind === "changed") {
      const label = c.slot ? slotLabels.get(c.slot) : undefined;
      findings.push({ kind: "changed", title: label ?? c.title.replace(/^Two different /i, "").replace(/^./, (x) => x.toUpperCase()), quote: second.quote, was: first.quote });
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
    } else if (before.excluded && !i.excluded) {
      // "Login nahi chahiye" … later "Login bhi chahiye ab": the client changed their mind.
      findings.push({ kind: "changed", title: `${i.title}: excluded before, wanted now`, quote, was: before.evidence?.quote });
    } else if (!before.excluded && i.excluded) {
      findings.push({ kind: "changed", title: `${i.title}: wanted before, removed now`, quote, was: before.evidence?.quote });
    } else if (i.status === "confirmed" && before.status === "confirmed" && differs(before.evidence?.quote, quote)) {
      // Both stated a value and they differ: "50 products" → "100 products", "Android" → "iOS also".
      findings.push({ kind: "changed", title: i.title, quote, was: before.evidence?.quote });
    } else if (i.status === "confirmed" && before.status !== "confirmed") {
      // "around 200 products" … "100 more products": a different number is a change, not just an answer.
      const nums = (t?: string) => (t?.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/,/g, "")).join("|");
      const changedNumber = nums(before.evidence?.quote) && nums(quote) && nums(before.evidence?.quote) !== nums(quote);
      findings.push({ kind: changedNumber ? "changed" : "answered", title: i.title, quote, was: before.evidence?.quote });
    }
  }

  // Project type changed or a whole new deliverable appeared (e.g. "also make an app").
  const own = analyzeRules(later);
  if (own.projectType !== baseline.projectType && own.projectType !== "generic" && !baseline.extraTypes?.includes(own.projectType)) {
    const d = own.items.find((i) => i.category === "deliverable" && mentioned(i)) ?? own.items.find(mentioned);
    if (d) {
      const q = d.evidence!.quote;
      // A whole new deliverable outranks the smaller findings from the same sentence.
      for (let k = findings.length - 1; k >= 0; k--) if (findings[k].quote === q) findings.splice(k, 1);
      findings.unshift({ kind: "new", title: `New deliverable: ${own.projectTypeLabel}`, quote: q });
    }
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

/** Two confirmed statements of one decision differ when their numbers, platforms or payment methods differ. */
function differs(a = "", b = ""): boolean {
  // "25k", "₹25,000" and "25 thousand" are the same number; "1.5 lakh" is 150000.
  const nums = (t: string) =>
    [...t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?|l)?\b/gi)]
      .map((m) => {
        const n = parseFloat(m[1].replace(/,/g, ""));
        const unit = (m[2] ?? "").toLowerCase();
        return String(Math.round(n * (unit === "k" || unit === "thousand" ? 1e3 : unit ? 1e5 : 1)));
      })
      .sort()
      .join("|");
  const words = (t: string, re: RegExp) =>
    [...t.matchAll(new RegExp(re.source, "gi"))].map((m) => m[0].toLowerCase().replace(/\s+/g, "")).sort().join("|");
  const na = nums(a), nb = nums(b);
  if (na && nb && na !== nb) return true;
  for (const re of [PLATFORM_RE, PAYMENT_RE]) {
    const wa = words(a, re), wb = words(b, re);
    if (wb && wa !== wb && !wa.includes(wb)) return true;
  }
  return false;
}
