// BriefBench runner: computes the metrics promised in the Round 1 plan.
// Run with `npm run bench` (writes bench/RESULTS.md).

import { analyzeRules } from "../src/lib/engine/analyze";
import { mergeAi } from "../src/lib/engine/merge";
import { detectPii, redact } from "../src/lib/engine/redact";
import { findQuote } from "../src/lib/engine/verify";
import { CASES, PLANTED, type BenchCase } from "./cases";
import { HELDOUT } from "./heldout";
import { STRESS } from "./stress";
import { CONFLICT_CASES } from "./conflicts";

export interface BenchReport {
  cases: number;
  codeMixedShare: number;
  typeAccuracy: number;
  slotAccuracy: { all: number; en: number; mixed: number };
  missingRecall: number;
  vague: { precision: number; recall: number };
  quoteValidity: number;
  piiLeaks: number;
  piiTotal: number;
  plantedCaught: number;
  plantedTotal: number;
  medianMs: number;
  failures: string[];
}

const pct = (a: number, b: number) => (b === 0 ? 1 : a / b);

export function runBench(cases: BenchCase[] = CASES, withPlanted = true): BenchReport {
  let typeOk = 0;
  const slot = { all: [0, 0], en: [0, 0], mixed: [0, 0] };
  let missTp = 0;
  let missTotal = 0;
  let vTp = 0;
  let vFn = 0;
  let vFp = 0;
  let quotes = 0;
  let quotesOk = 0;
  let piiTotal = 0;
  let piiLeaks = 0;
  const times: number[] = [];
  const failures: string[] = [];

  for (const c of cases) {
    const t0 = performance.now();
    const a = analyzeRules(c.text, {});
    times.push(performance.now() - t0);
    if (a.projectType === c.type) typeOk++;
    else failures.push(`${c.id}: type ${a.projectType} ≠ ${c.type}`);

    const typed = c.type === a.projectType ? a : analyzeRules(c.text, { projectType: c.type });
    for (const [slotId, want] of Object.entries(c.expect)) {
      const got = typed.items.find((i) => i.slot === slotId)?.status ?? "missing";
      const ok = got === want;
      const bucket = c.lang === "en" ? slot.en : slot.mixed;
      slot.all[1]++;
      bucket[1]++;
      if (ok) {
        slot.all[0]++;
        bucket[0]++;
      } else failures.push(`${c.id}: ${slotId} ${got} ≠ ${want}`);
      if (want === "missing") {
        missTotal++;
        if (got === "missing") missTp++;
      }
    }

    // Extra checks from the stress set, counted like slot checks.
    const check = (ok: boolean, msg: string) => {
      const bucket = c.lang === "en" ? slot.en : slot.mixed;
      slot.all[1]++;
      bucket[1]++;
      if (ok) {
        slot.all[0]++;
        bucket[0]++;
      } else failures.push(`${c.id}: ${msg}`);
    };
    for (const t of c.types ?? []) {
      check(a.projectType === t || (a.extraTypes ?? []).includes(t), `${t} work not detected`);
    }
    for (const x of c.excluded ?? []) {
      check(!!typed.items.find((i) => i.slot === x)?.excluded, `${x} not marked "not needed"`);
    }
    if (c.suspicious !== undefined) check(!!a.suspicious?.length === c.suspicious, "instructions to the AI not flagged");
    if (c.notRequest !== undefined) check(!!a.notRequest === c.notRequest, c.notRequest ? "not flagged as a non-request" : "wrongly flagged as a non-request");

    // Vague terms: recall against labels; precision = flagged terms that are labelled
    // (only for cases that list labels).
    if (c.vague) {
      const found = typed.vague.map((v) => v.term.toLowerCase());
      const labels = c.vague.map((v) => v.toLowerCase());
      for (const l of labels) {
        if (found.some((f) => f === l || f.includes(l) || l.includes(f))) vTp++;
        else {
          vFn++;
          failures.push(`${c.id}: vague term not flagged: ${l}`);
        }
      }
      for (const f of found) if (!labels.some((l) => f === l || f.includes(l) || l.includes(f))) {
        vFp++;
        failures.push(`${c.id}: extra vague term: ${f}`);
      }
    }

    // Every confirmed item must carry a verified quote that really is in the text.
    for (const i of typed.items.filter((x) => x.status === "confirmed")) {
      quotes++;
      if (i.evidence?.verified && findQuote(c.text, i.evidence.quote).found) quotesOk++;
      else failures.push(`${c.id}: confirmed item without a valid quote: ${i.title}`);
    }

    // PII must not survive redaction.
    if (c.pii) {
      const red = redact(c.text, detectPii(c.text));
      for (const p of c.pii) {
        piiTotal++;
        if (red.redacted.includes(p)) {
          piiLeaks++;
          failures.push(`${c.id}: PII leaked: ${p}`);
        }
      }
    }
  }

  // Planted fake AI claims must all be downgraded.
  let caught = 0;
  for (const p of withPlanted ? PLANTED : []) {
    const c = CASES.find((x) => x.id === p.caseId)!;
    const red = redact(c.text, detectPii(c.text));
    const a = mergeAi(red, {
      projectType: c.type,
      summary: "",
      vagueTerms: [],
      items: [{ slot: p.slot, category: "other", title: `planted ${p.slot}`, detail: "", status: "confirmed", quote: p.quote, gloss: null, reason: "" }],
    });
    const leaked = a.items.some((i) => i.status === "confirmed" && i.evidence?.quote === p.quote);
    if (!leaked && (a.firewall?.length ?? 0) > 0) caught++;
    else failures.push(`planted claim not caught: ${p.caseId} "${p.quote}"`);
  }

  times.sort((x, y) => x - y);
  return {
    cases: cases.length,
    codeMixedShare: cases.filter((c) => c.lang !== "en").length / cases.length,
    typeAccuracy: pct(typeOk, cases.length),
    slotAccuracy: { all: pct(slot.all[0], slot.all[1]), en: pct(slot.en[0], slot.en[1]), mixed: pct(slot.mixed[0], slot.mixed[1]) },
    missingRecall: pct(missTp, missTotal),
    vague: { precision: pct(vTp, vTp + vFp), recall: pct(vTp, vTp + vFn) },
    quoteValidity: pct(quotesOk, quotes),
    piiLeaks,
    piiTotal,
    plantedCaught: caught,
    plantedTotal: withPlanted ? PLANTED.length : 0,
    medianMs: times[Math.floor(times.length / 2)],
    failures,
  };
}

export function runHeldout(): BenchReport {
  return runBench(HELDOUT, false);
}

export function runStress(): BenchReport {
  return runBench(STRESS, false);
}

export interface ConflictReport {
  sets: Record<"dev" | "unseen", { cases: number; tp: number; fp: number; fn: number; cleanNegatives: number; negatives: number }>;
  quotesVerified: number;
  quotesTotal: number;
  failures: string[];
}

/** Label a detected conflict the way the cases are labelled. */
function conflictLabel(c: { kind: string; slot?: string }): string {
  if (c.kind === "scope") return "scope";
  const slot = (c.slot ?? "").replace(/^f:/, "");
  return `${c.kind}:${slot === "accounts" ? "login" : slot}`;
}

export function runConflicts(): ConflictReport {
  const empty = () => ({ cases: 0, tp: 0, fp: 0, fn: 0, cleanNegatives: 0, negatives: 0 });
  const rep: ConflictReport = { sets: { dev: empty(), unseen: empty() }, quotesVerified: 0, quotesTotal: 0, failures: [] };
  for (const c of CONFLICT_CASES) {
    const a = analyzeRules(c.text);
    const got = [...new Set((a.conflicts ?? []).map(conflictLabel))];
    const st = rep.sets[c.set];
    st.cases++;
    for (const q of (a.conflicts ?? []).flatMap((x) => [x.a, x.b])) {
      rep.quotesTotal++;
      if (q.verified && findQuote(c.text, q.quote).found) rep.quotesVerified++;
    }
    const tp = got.filter((g) => c.expect.includes(g)).length;
    st.tp += tp;
    st.fp += got.length - tp;
    st.fn += c.expect.filter((e) => !got.includes(e)).length;
    if (!c.expect.length) {
      st.negatives++;
      if (!got.length) st.cleanNegatives++;
    }
    const missed = c.expect.filter((e) => !got.includes(e));
    const extra = got.filter((g) => !c.expect.includes(g));
    if (missed.length || extra.length)
      rep.failures.push(`\`${c.id}\` (${c.set}): ${missed.length ? `missed ${missed.join(", ")}` : ""}${missed.length && extra.length ? "; " : ""}${extra.length ? `false alarm ${extra.join(", ")}` : ""}`);
  }
  return rep;
}

export function reportMarkdown(r: BenchReport, h?: BenchReport, st?: BenchReport, cf?: ConflictReport): string {
  const p = (x: number) => `${(x * 100).toFixed(1)}%`;
  const ratio = (a: number, b: number) => (b ? p(a / b) : "—");
  const conflictRow = (name: string, x: ConflictReport["sets"]["dev"]) =>
    `| ${name} | ${x.cases} | ${ratio(x.tp, x.tp + x.fp)} | ${ratio(x.tp, x.tp + x.fn)} | ${x.cleanNegatives} of ${x.negatives} |`;
  const conflicts = cf
    ? `
## Contradiction detector (20 Dec)

Requests that contradict themselves: two values for one decision ("5 pages" … "8 pages"), an exclusion that another sentence depends on ("login nahi chahiye" … "booking history"), or a scope tension ("simple" + several larger features, a 1–3 day deadline, "budget kam"). Dev cases were used while building it; unseen cases were written before their first run and are not tuned on. Both sets include requests that must NOT be flagged.

| Set | Cases | Precision | Recall | Clean requests left unflagged |
|---|---|---|---|---|
${conflictRow("Dev", cf.sets.dev)}
${conflictRow("Unseen", cf.sets.unseen)}

Quotes shown for contradictions that were found word-for-word in the request: **${cf.quotesVerified} of ${cf.quotesTotal}**.

${cf.failures.length ? `Misses and false alarms (${cf.failures.length}):\n\n${cf.failures.map((f) => `- ${f}`).join("\n")}\n` : "No misses.\n"}`
    : "";
  const stress = st
    ? `
## Stress set (gap audit, 20 Dec)

${st.cases} hard requests (${p(st.codeMixedShare)} code-mixed): typos, "no login" / "venda" / "nahi chahiye", relative and Hinglish/Tanglish deadlines, several deliverables in one message, prompt injection, non-requests, landlines and business names. The first 12 come from a self-audit and the fixes were developed against them; the last 6 (\`new-…\`) were written after the fixes and not used for tuning. Checks include slot statuses, "not needed" exclusions, detected kinds of work, injection flags and non-request flags.

| Metric | Before the fixes | After |
|---|---|---|
| Check accuracy — all / English / code-mixed | 52.6% / 53.7% / 50.0% | **${p(st.slotAccuracy.all)}** / ${p(st.slotAccuracy.en)} / ${p(st.slotAccuracy.mixed)} |
| Missing-decision recall | 76.5% | ${p(st.missingRecall)} |
| Private values reaching the AI | 4 of 7 | **${st.piiLeaks} of ${st.piiTotal}** |
| Project-type accuracy | 88.9% | ${p(st.typeAccuracy)} |
| Quote validity | 100% | ${p(st.quoteValidity)} |

"Before" was measured by running this same set (same labels) against the previous engine commit. One label in \`st-hi-neg\` was corrected after the first run: an online store has no "accounts" decision, so "login nahi chahiye" is checked as the login feature.

${st.failures.length ? `Misses (${st.failures.length}):\n\n${st.failures.map((f) => `- ${f}`).join("\n")}\n` : "No misses.\n"}`
    : "";
  const held = h
    ? `
## Held-out set (honest estimate)

${h.cases} further requests (${p(h.codeMixedShare)} code-mixed), written after tuning. First run (20 Dec): 94.3% slot accuracy, 6 misses. Since then one fix that also affects this set: approximate counts such as "around 200 products" are no longer confirmed (spotted in the UI on a dev sample). No other change was made because of these cases.

| Metric | Result |
|---|---|
| Quote validity | **${p(h.quoteValidity)}** |
| PII reaching the AI | **${h.piiLeaks} of ${h.piiTotal}** |
| Slot status accuracy — all / English / code-mixed | ${p(h.slotAccuracy.all)} / ${p(h.slotAccuracy.en)} / ${p(h.slotAccuracy.mixed)} |
| Missing-decision recall | ${p(h.missingRecall)} |
| Vague-term precision / recall | ${p(h.vague.precision)} / ${p(h.vague.recall)} |
| Project-type accuracy | ${p(h.typeAccuracy)} |

${h.failures.length ? `Misses (${h.failures.length}):\n\n${h.failures.map((f) => `- ${f}`).join("\n")}\n` : "No misses.\n"}`
    : "";
  return `# BriefBench results (offline rule engine)

Generated by \`npm run bench\`. Labels were written by the author, so treat this as a regression suite, not an independent benchmark.

## Development set

${r.cases} hand-labelled requests, ${p(r.codeMixedShare)} code-mixed (Hinglish/Tanglish). The engine was tuned on these, so expect these numbers to be optimistic.

| Metric | Target (Round 1 plan) | Result |
|---|---|---|
| Quote validity (confirmed items with a real, verified quote) | 100% | **${p(r.quoteValidity)}** |
| Planted fake AI claims caught | 100% | **${r.plantedCaught}/${r.plantedTotal}** |
| PII reaching the AI | 0 | **${r.piiLeaks} of ${r.piiTotal}** |
| Slot status accuracy — all | — | ${p(r.slotAccuracy.all)} |
| Slot status accuracy — English | — | ${p(r.slotAccuracy.en)} |
| Slot status accuracy — code-mixed | gap ≤ 10 pts vs English | ${p(r.slotAccuracy.mixed)} (gap ${((r.slotAccuracy.en - r.slotAccuracy.mixed) * 100).toFixed(1)} pts) |
| Missing-decision recall | ≥ 85% | ${p(r.missingRecall)} |
| Vague-term precision | ≥ 80% | ${p(r.vague.precision)} |
| Vague-term recall | ≥ 85% | ${p(r.vague.recall)} |
| Project-type accuracy | — | ${p(r.typeAccuracy)} |
| Median time per request (rules) | < 10 s end-to-end | ${r.medianMs.toFixed(2)} ms |

${r.failures.length ? `Remaining misses (${r.failures.length}):\n\n${r.failures.map((f) => `- ${f}`).join("\n")}\n` : "No misses.\n"}${held}${stress}${conflicts}`;
}
