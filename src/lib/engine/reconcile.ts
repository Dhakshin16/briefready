// Answer reconciliation: paste the client's reply and Spec Sense moves answered
// questions and approved assumptions to Confirmed — each backed by an exact
// quote from the reply that code has verified.

import type { Analysis, Assumption, ReviewItem } from "./types";
import { analysisSlots } from "./checklists";
import { splitClauses, splitSentences, type Clause } from "./text";
import { findQuote } from "./verify";
import { finalize } from "./analyze";
import { roughGloss } from "./language";

export interface ReconcileChange {
  kind: "answered" | "approved" | "rejected" | "partial";
  title: string;
  quote: string;
  detail: string;
}

export interface ReconcileResult {
  analysis: Analysis;
  assumptions: Assumption[];
  changes: ReconcileChange[];
  unmatchedLines: string[];
}

const APPROVE =
  /\b(?:yes|yeah|yep|ok|okay|okk|fine|approved?|agree[ds]?|sure|correct|done|go ahead|perfect|good|haan|ha|han|ji|theek(?: hai)?|thik(?: hai)?|chalega|sahi|sari|seri|ok da|aamaa|aama|confirm(?:ed)?)\b|👍|✅/i;
const REJECT =
  /\b(?:no|nope|not|don't|dont|nahi|nahin|mat|change|instead|rather|illa|venda|vendaam|vendam|wrong|reject(?:ed)?)\b|❌/i;
const NOT_REJECT = /\b(?:no (?:problem|issues?|worries|changes)|not a problem|koi (?:baat|problem) nahi|problem illa)\b/i;
const BLANKET =
  /\b(?:all (?:ok|okay|fine|good|approved)|(?:(?:the\s+)?rest|baaki|baki|others?)\s+(?:sab\s+)?(?:is\s+|are\s+|all\s+)?(?:ok|okay|fine|good|theek|thik)|sab (?:ok|theek|thik)(?: hai)?|agree (?:with|to) (?:all|everything)|everything(?:\s+else)?\s+(?:is\s+)?(?:ok|okay|fine|good)|ellam (?:ok|sari|seri)|ellame (?:ok|sari|seri)|all assumptions (?:ok|approved|fine))\b/i;

interface Line {
  clause: Clause;
  qNum?: number;
  aNum?: number;
  body: string;
  /** "… 20 Jan tak chahiye. A1 ok." — a reference found mid-line, not at its start. */
  inline?: boolean;
}

// Mid-line references need a capital A ("A1 ok"), so "a 2-page site" is not read as one.
const INLINE_A = /(?<![\p{L}\d])(?:A|[Aa]ssumption\s*)(\d{1,2})(?![\p{L}\d])\s*[:)\-–]?\s*/gu;

/** Split "A1 ok. A3 nahi, 3 rounds chahiye" out of a free-text line. */
function inlineRefs(clause: Clause): Line[] {
  const out: Line[] = [];
  const hits = [...clause.text.matchAll(INLINE_A)];
  hits.forEach((m, k) => {
    const from = m.index!;
    const bodyStart = from + m[0].length;
    const limit = k + 1 < hits.length ? hits[k + 1].index! : clause.text.length;
    const stop = /[.!?](?:\s|$)/.exec(clause.text.slice(bodyStart, limit));
    const bodyEnd = stop ? bodyStart + stop.index : limit;
    const body = clause.text.slice(bodyStart, bodyEnd).trim();
    const text = clause.text.slice(from, bodyEnd).trimEnd();
    if (!body) return;
    out.push({ clause: { text, start: clause.start + from, end: clause.start + from + text.length }, aNum: Number(m[1]), body, inline: true });
  });
  return out;
}

function parseLines(reply: string): Line[] {
  const lines: Line[] = [];
  const re = /[^\n]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(reply))) {
    const raw = m[0];
    const start = m.index + (raw.length - raw.trimStart().length);
    const text = raw.trim();
    if (!text) continue;
    const clause: Clause = { text, start, end: start + text.length };
    const a = text.match(/^\(?\s*(?:a|assumption)\s*-?\s*(\d{1,2})\s*[).:\-–]?\s*/i);
    const q = !a ? text.match(/^\(?\s*(?:q\s*)?(\d{1,2})\s*[).:\-–]\s*/i) : null;
    if (a) lines.push({ clause, aNum: Number(a[1]), body: text.slice(a[0].length) });
    else if (q) lines.push({ clause, qNum: Number(q[1]), body: text.slice(q[0].length) });
    else {
      lines.push({ clause, body: text });
      lines.push(...inlineRefs(clause));
    }
  }
  // Lines without numbers may hold several answers: split them into sentences too.
  return lines;
}

/**
 * The clause that answers a question, widened over the short list items before it:
 * "Home, About, Menu, Contact - 4 pages" rather than just "Contact - 4 pages".
 */
function answerSpan(sentence: string, concrete: (t: string) => boolean): string {
  const clauses = splitClauses(sentence);
  const k = clauses.findIndex((c) => concrete(c.text));
  if (k < 0) return sentence.trim();
  let first = k;
  while (first > 0 && clauses[first - 1].text.trim().split(/\s+/).length <= 3 && !concrete(clauses[first - 1].text)) first--;
  if (k - first < 2) first = k; // one short clause before it ("Hi sir") is not a list
  return sentence.slice(clauses[first].start, clauses[k].end).trim();
}

function verifiedQuote(reply: string, text: string) {
  const m = findQuote(reply, text);
  return { quote: text, source: "reply" as const, verified: m.found, start: m.start, end: m.end };
}

/**
 * @param questionOrder slot keys (or item ids) in the order the questions were sent (1-based numbering).
 * @param assumptionOrder assumption ids in the order they were sent (A1, A2, …).
 */
export function reconcile(
  analysis: Analysis,
  assumptions: Assumption[],
  reply: string,
  questionOrder: string[],
  assumptionOrder: string[],
): ReconcileResult {
  const slots = analysisSlots(analysis);
  const items: ReviewItem[] = analysis.items.map((i) => ({ ...i }));
  const asm: Assumption[] = assumptions.map((a) => ({ ...a }));
  const changes: ReconcileChange[] = [];
  const unmatched: string[] = [];
  const lines = parseLines(reply);
  const touched = new Set<string>();

  const keyOf = (i: ReviewItem) => i.slot ?? i.id;

  const confirmItem = (item: ReviewItem, quoteText: string, detail: string, kind: ReconcileChange["kind"], reason: string) => {
    const ev = verifiedQuote(reply, quoteText);
    if (!ev.verified) return false;
    item.status = "confirmed";
    item.detail = detail;
    item.reason = reason;
    item.evidence = ev;
    item.gloss = roughGloss(quoteText);
    item.origin = "reply";
    item.downgraded = false;
    item.vagueTerms = [];
    touched.add(keyOf(item));
    changes.push({ kind, title: item.title, quote: quoteText, detail });
    return true;
  };

  // 1. Assumptions referenced as A1, A2 …
  for (const line of lines.filter((l) => l.aNum !== undefined)) {
    const id = assumptionOrder[line.aNum! - 1];
    const a = asm.find((x) => x.id === id);
    if (!a) {
      if (!line.inline) unmatched.push(line.clause.text);
      continue;
    }
    const rejected = REJECT.test(line.body) && !NOT_REJECT.test(line.body);
    const approved = !rejected && APPROVE.test(line.body);
    if (approved) {
      a.status = "approved";
      a.replyQuote = line.clause.text;
      changes.push({ kind: "approved", title: `A${line.aNum}`, quote: line.clause.text, detail: a.text });
    } else if (rejected) {
      a.status = "rejected";
      a.replyQuote = line.clause.text;
      a.correction = line.body;
      changes.push({ kind: "rejected", title: `A${line.aNum}`, quote: line.clause.text, detail: a.text });
      // "A2 no, I want 3 rounds": the correction itself may answer the question.
      const item = items.find((i) => keyOf(i) === a.slot);
      const slot = item ? slots.find((x) => x.id === item.slot) : undefined;
      if (item && slot && item.status !== "confirmed" && slot.concrete(line.body)) {
        const part = line.body.replace(/^(?:no|nope|nahi|nahin|illa|venda|vendam)\b[\s,.:-]*/i, "").trim() || line.body;
        confirmItem(item, part, part, "answered", `The client corrected assumption A${line.aNum}.`);
      }
    } else if (!line.inline) unmatched.push(line.clause.text);
  }

  // 2. Blanket approval of the remaining assumptions.
  const blanket = reply.match(BLANKET);
  if (blanket) {
    for (const a of asm) {
      if (a.status === "pending") {
        a.status = "approved";
        a.replyQuote = blanket[0];
        changes.push({ kind: "approved", title: "Assumption", quote: blanket[0], detail: a.text });
      }
    }
  }

  // Approved assumptions confirm their item, with the approval as evidence.
  for (const a of asm) {
    if (a.status !== "approved" || !a.replyQuote) continue;
    const item = items.find((i) => keyOf(i) === a.slot);
    if (item && item.status !== "confirmed") {
      const ev = verifiedQuote(reply, a.replyQuote);
      if (ev.verified) {
        item.status = "confirmed";
        item.detail = a.text;
        item.reason = "The client approved this assumption in their reply.";
        item.evidence = ev;
        item.origin = "reply";
        item.downgraded = false;
        touched.add(keyOf(item));
      }
    }
  }

  const conflicts = (analysis.conflicts ?? []).map((c) => ({ ...c }));

  // 3. Numbered answers to questions.
  for (const line of lines.filter((l) => l.qNum !== undefined)) {
    const key = questionOrder[line.qNum! - 1];
    // An answer to a contradiction question ("1. Start smaller").
    const conflict = conflicts.find((c) => c.id === key);
    if (conflict) {
      const body = line.body.trim();
      if (body && verifiedQuote(reply, body).verified) {
        conflict.resolved = true;
        conflict.answer = body;
        changes.push({ kind: "answered", title: conflict.title, quote: body, detail: "The client settled the contradiction." });
        // "Add login": the client now wants what they had excluded, so it moves into the requirements.
        const include = conflict.options?.[0] && body.toLowerCase().includes(conflict.options[0].toLowerCase());
        const wantsIt = include || (/\b(?:add|include|yes|haan|han|chahiye|venum|sari|seri|ok)\b/i.test(body) && !/\b(?:leave|drop|no|nahi|nahin|venda|vendam|don'?t|not|without)\b/i.test(body));
        if (conflict.kind === "exclusion" && wantsIt) {
          const ex = items.find((i) => i.excluded && i.slot === conflict.slot);
          if (ex) {
            ex.excluded = false;
            ex.title = ex.title.replace(/: not needed$/, "");
            ex.detail = `Included after all: the client answered “${body}”.`;
            ex.reason = "The client chose to include it once the contradiction was pointed out.";
            ex.evidence = verifiedQuote(reply, body);
            ex.origin = "reply";
            ex.gloss = undefined;
          }
        }
      }
      continue;
    }
    const item = items.find((i) => keyOf(i) === key);
    if (!item || item.status === "confirmed") {
      if (!item) unmatched.push(line.clause.text);
      continue;
    }
    const slot = slots.find((s) => s.id === item.slot);
    const body = line.body.trim();
    if (!body) continue;
    const concrete = slot ? slot.concrete(body) : body.split(/\s+/).length >= 2;
    const optionHit = slot?.options?.find((o) => body.toLowerCase().includes(o.toLowerCase().replace(/[:_ ]+$/, "")));
    if (concrete || optionHit || !slot) {
      confirmItem(item, body, body, "answered", `Answered by the client (question ${line.qNum}).`);
    } else {
      item.status = "unclear";
      item.detail = body;
      item.reason = `The client answered question ${line.qNum}, but the answer is still not specific.`;
      item.evidence = verifiedQuote(reply, body);
      touched.add(keyOf(item));
      changes.push({ kind: "partial", title: item.title, quote: body, detail: "Still needs a specific answer." });
    }
  }

  // 4. Free-text answers: run every open slot's detector on the reply's clauses.
  const freeText = lines.filter((l) => l.qNum === undefined && l.aNum === undefined).map((l) => l.clause);
  // Blank out "A1 ok …" segments so an assumption reference is not also read as a free answer.
  const inlineSpans = lines.filter((l) => l.inline).map((l) => [l.clause.start, l.clause.end] as const);
  const blankInline = (c: Clause): Clause => {
    let t = c.text;
    for (const [a, b] of inlineSpans) {
      const from = Math.max(a, c.start) - c.start;
      const to = Math.min(b, c.end) - c.start;
      if (from < to) t = t.slice(0, from) + " ".repeat(to - from) + t.slice(to);
    }
    return { ...c, text: t };
  };
  const sentences = freeText.map(blankInline).flatMap((c) =>
    splitSentences(c.text).map((s) => ({ text: s.text, start: c.start + s.start, end: c.start + s.end })),
  );
  for (const item of items) {
    if (item.status === "confirmed" || touched.has(keyOf(item))) continue;
    const slot = slots.find((s) => s.id === item.slot);
    if (!slot) continue;
    for (const s of sentences) {
      if (!slot.concrete(s.text)) continue;
      const part = answerSpan(s.text, (t) => slot.concrete(t));
      confirmItem(item, part, part, "answered", "Answered in the client's reply.");
      break;
    }
  }

  // A pending assumption whose question the client has now answered directly: same numbers
  // means the client agreed with it, different numbers mean the answer replaces it.
  for (const a of asm) {
    if (a.status !== "pending" || !a.slot) continue;
    const item = items.find((i) => keyOf(i) === a.slot);
    if (!item || item.status !== "confirmed" || item.evidence?.source !== "reply") continue;
    const nums = item.evidence.quote.match(/\d+/g) ?? [];
    if (!nums.length) continue;
    const agrees = nums.every((n) => new RegExp(`(?<!\\d)${n}(?!\\d)`).test(a.text));
    a.status = agrees ? "approved" : "rejected";
    a.replyQuote = item.evidence.quote;
    if (!agrees) a.correction = item.evidence.quote;
    changes.push({
      kind: agrees ? "approved" : "rejected",
      title: `A${assumptionOrder.indexOf(a.id) + 1}`,
      quote: item.evidence.quote,
      detail: agrees ? `${a.text} (the client's answer matches)` : `${a.text} — replaced by the client's answer`,
    });
  }

  // A two-values contradiction is settled once the client's reply confirms that decision.
  for (const c of conflicts) {
    if (c.resolved || c.kind !== "value" || !c.slot) continue;
    const item = items.find((i) => i.slot === c.slot);
    if (item?.status === "confirmed" && item.evidence?.source === "reply") {
      c.resolved = true;
      c.answer = item.evidence.quote;
    }
  }

  const next: Analysis = finalize({ ...analysis, items, conflicts });
  return { analysis: next, assumptions: asm, changes, unmatchedLines: unmatched };
}
