// Layer 1 + Layer 3 (rules): turns a request into Confirmed / Unclear / Missing
// items with exact evidence, without any AI. Also the base the AI result is merged into.

import type { Analysis, Question, ReviewItem, VagueHit, ProjectTypeId } from "./types";
import { detectProjectType, FEATURES, getProjectType, PROJECT_TYPES, type Slot } from "./checklists";
import { findVague } from "./lexicon";
import { detectLanguage, roughGloss } from "./language";
import { splitClauses, splitSentences, uid, type Clause } from "./text";
import { findQuote } from "./verify";
import { hasDate } from "./patterns";

/** A short, word-aligned window of the sentence around a trigger, used as the quote. */
export function snippet(text: string, sentence: Clause, tStart: number, tEnd: number, maxWords = 12): Clause {
  const s = sentence.text;
  const relStart = Math.max(0, tStart - sentence.start);
  const relEnd = Math.min(s.length, tEnd - sentence.start);
  const words = [...s.matchAll(/\S+/g)].map((m) => ({ start: m.index!, end: m.index! + m[0].length }));
  if (words.length <= maxWords) return trimClause(text, sentence);
  let first = words.findIndex((w) => w.end > relStart);
  let last = words.findIndex((w) => w.end >= relEnd);
  if (first < 0) first = 0;
  if (last < 0) last = words.length - 1;
  while (last - first + 1 < maxWords && (first > 0 || last < words.length - 1)) {
    if (first > 0) first--;
    if (last - first + 1 < maxWords && last < words.length - 1) last++;
  }
  const start = sentence.start + words[first].start;
  const end = sentence.start + words[last].end;
  return trimClause(text, { text: text.slice(start, end), start, end });
}

/** Clauses (comma/semicolon parts) of a sentence, with offsets in the full text. */
function clausesOf(sentence: Clause): Clause[] {
  return splitClauses(sentence.text).map((c) => ({ text: c.text, start: sentence.start + c.start, end: sentence.start + c.end }));
}

/** The comma-clause that contains a trigger; falls back to a word window. */
export function tightQuote(text: string, sentence: Clause, tStart: number, tEnd: number): Clause {
  const c = clausesOf(sentence).find((x) => tStart >= x.start && tStart < x.end);
  if (c && c.text.split(/\s+/).length <= 14 && c.text.split(/\s+/).length >= 2) return trimClause(text, c);
  return snippet(text, sentence, tStart, tEnd, 12);
}

function trimClause(text: string, c: Clause): Clause {
  let { start, end } = c;
  while (start < end && /[\s,;:"'(\-]/.test(text[start])) start++;
  while (end > start && /[\s,;:"')\-.!?]/.test(text[end - 1])) end--;
  return { text: text.slice(start, end), start, end };
}

function evidenceFor(text: string, c: Clause) {
  const m = findQuote(text, c.text);
  return {
    quote: c.text,
    source: "request" as const,
    verified: m.found,
    start: m.found ? m.start : undefined,
    end: m.found ? m.end : undefined,
  };
}

function vagueIn(vague: VagueHit[], start: number, end: number) {
  return vague.filter((v) => v.start >= start && v.end <= end);
}

const VAGUE_KIND_FOR_SLOT: Record<string, string[]> = {
  deadline: ["time"],
  budget: ["budget"],
  design: ["style"],
  video_style: ["style"],
  pages: ["scope", "quantity"],
  functions: ["scope"],
  products: ["quantity"],
  video_count: ["quantity"],
  deliverables_generic: ["scope", "quantity"],
};

interface SlotResult {
  item: ReviewItem;
  slot: Slot;
}

function evaluateSlot(text: string, sentences: Clause[], vague: VagueHit[], slot: Slot): SlotResult {
  let mention: { sentence: Clause; start: number; end: number } | undefined;
  for (const sentence of sentences) {
    // Concrete beats a mere mention.
    if (slot.concrete(sentence.text)) {
      const clause = clausesOf(sentence).find((c) => slot.concrete(c.text));
      let q: Clause;
      if (clause && clause.text.split(/\s+/).length <= 14) q = trimClause(text, clause);
      else {
        const m = sentence.text.match(slot.mention);
        const tStart = sentence.start + (m?.index ?? 0);
        const tEnd = tStart + (m?.[0].length ?? sentence.text.length);
        q = snippet(text, sentence, tStart, tEnd, 14);
      }
      const hits = vagueIn(vague, q.start, q.end).filter((v) => (VAGUE_KIND_FOR_SLOT[slot.id] ?? []).includes(v.kind));
      return {
        slot,
        item: {
          id: uid("s"),
          slot: slot.id,
          category: slot.category,
          title: slot.label,
          detail: q.text,
          status: "confirmed",
          reason: "The request states this specifically.",
          evidence: evidenceFor(text, q),
          gloss: roughGloss(q.text),
          vagueTerms: hits.map((h) => h.term),
          origin: "rules",
        },
      };
    }
    if (!mention) {
      const m = sentence.text.match(slot.mention);
      if (m) mention = { sentence, start: sentence.start + m.index!, end: sentence.start + m.index! + m[0].length };
    }
  }
  if (mention) {
    const q = tightQuote(text, mention.sentence, mention.start, mention.end);
    const kinds = VAGUE_KIND_FOR_SLOT[slot.id];
    const hits = vagueIn(vague, mention.sentence.start, mention.sentence.end).filter((v) => !kinds || kinds.includes(v.kind));
    const why = hits.length
      ? hits[0].why
      : `Mentioned, but the request does not settle ${slot.label.toLowerCase()} precisely.`;
    return {
      slot,
      item: {
        id: uid("s"),
        slot: slot.id,
        category: slot.category,
        title: slot.label,
        detail: q.text,
        status: "unclear",
        reason: why,
        evidence: evidenceFor(text, q),
        gloss: roughGloss(q.text),
        vagueTerms: hits.map((h) => h.term),
        origin: "rules",
      },
    };
  }
  return {
    slot,
    item: {
      id: uid("s"),
      slot: slot.id,
      category: slot.category,
      title: slot.label,
      detail: "",
      status: "missing",
      reason: `Every ${slotOwner(slot)} needs this decision, and the request does not mention it.`,
      origin: "checklist",
    },
  };
}

function slotOwner(slot: Slot) {
  const t = PROJECT_TYPES.find((p) => p.slots.includes(slot));
  return t ? `${t.label.toLowerCase()} project` : "project";
}

/** Mark time/budget vague terms as resolved when the same sentence gives a date or amount. */
function resolveVague(text: string, vague: VagueHit[], sentences: Clause[]) {
  for (const v of vague) {
    const s = sentences.find((x) => v.start >= x.start && v.end <= x.end);
    if (!s) continue;
    if (v.kind === "time" && hasDate(s.text)) v.resolved = true;
  }
  return vague;
}

export interface AnalyzeOptions {
  projectType?: ProjectTypeId;
}

/** Full offline analysis of `text` (pass the ORIGINAL text; offsets refer to it). */
export function analyzeRules(text: string, opts: AnalyzeOptions = {}): Analysis {
  const sentences = splitSentences(text);
  const detected = detectProjectType(text);
  const typeId = opts.projectType ?? detected.id;
  const type = getProjectType(typeId);
  const vague = resolveVague(text, findVague(text), sentences);
  const items: ReviewItem[] = [];

  // 1. The main deliverable itself.
  const sig = type.signals.length ? type.signals[0][0] : null;
  const sigSentence = sig ? sentences.find((s) => new RegExp(sig.source, "i").test(s.text)) : undefined;
  if (sig && sigSentence) {
    const m = sigSentence.text.match(new RegExp(sig.source, "i"))!;
    const q = tightQuote(text, sigSentence, sigSentence.start + m.index!, sigSentence.start + m.index! + m[0].length);
    items.push({
      id: uid("d"),
      category: "deliverable",
      title: type.deliverable,
      detail: `${type.deliverable} is requested.`,
      status: "confirmed",
      reason: "The request names this deliverable.",
      evidence: evidenceFor(text, q),
      gloss: roughGloss(q.text),
      origin: "rules",
    });
  }

  // 2. Features mentioned anywhere.
  const featureItems: ReviewItem[] = [];
  for (const f of FEATURES) {
    const s = sentences.find((x) => f.re.test(x.text));
    if (!s) continue;
    const m = s.text.match(f.re)!;
    const q = tightQuote(text, s, s.start + m.index!, s.start + m.index! + m[0].length);
    const ambiguous = f.ambiguous && !(f.ambiguousUnless && f.ambiguousUnless.test(s.text));
    featureItems.push({
      id: uid("f"),
      slot: `f:${f.id}`,
      category: "feature",
      title: f.label,
      detail: q.text,
      status: ambiguous ? "unclear" : "confirmed",
      reason: ambiguous ? f.ambiguous! : "The request asks for this feature.",
      evidence: evidenceFor(text, q),
      gloss: roughGloss(q.text),
      origin: "rules",
    });
  }

  // 3. Checklist decisions for this project type.
  for (const slot of type.slots) {
    if (slot.id === "functions") {
      if (featureItems.length === 0) {
        items.push(evaluateSlot(text, sentences, vague, slot).item);
      }
      continue; // features stand in for the "core functions" slot
    }
    items.push(evaluateSlot(text, sentences, vague, slot).item);
  }
  items.splice(1, 0, ...featureItems);

  const analysis: Analysis = {
    projectType: typeId,
    projectTypeLabel: type.label,
    language: detectLanguage(text),
    items,
    vague,
    questions: [],
    mode: "offline",
    warnings: [],
    stats: { confirmed: 0, unclear: 0, missing: 0, downgraded: 0, vague: 0 },
  };
  return finalize(analysis);
}

/** Recompute questions and stats after any change to items. */
export function finalize(a: Analysis): Analysis {
  a.questions = buildQuestions(a);
  a.stats = {
    confirmed: a.items.filter((i) => i.status === "confirmed").length,
    unclear: a.items.filter((i) => i.status === "unclear").length,
    missing: a.items.filter((i) => i.status === "missing").length,
    downgraded: Math.max(a.items.filter((i) => i.downgraded).length, a.firewall?.length ?? 0),
    vague: a.vague.filter((v) => !v.resolved).length,
  };
  return a;
}

/** Impact-ranked client questions: price blockers first, then start blockers, then rework risk. */
export function buildQuestions(a: Analysis): Question[] {
  const type = getProjectType(a.projectType);
  const qs: Question[] = [];
  const seen = new Set<string>();
  for (const item of a.items) {
    if (item.status === "confirmed") continue;
    const feature = item.slot?.startsWith("f:") ? FEATURES.find((f) => `f:${f.id}` === item.slot) : undefined;
    const slot: Pick<Slot, "question" | "options" | "impact"> | undefined = item.slot
      ? (type.slots.find((s) => s.id === item.slot) ??
        (feature?.question ? { question: feature.question, options: feature.options, impact: { quote: 3, start: 1, rework: 3 } } : undefined))
      : undefined;
    const impact = slot?.impact ?? { quote: 1, start: 1, rework: 2 };
    const base = impact.quote * 3 + impact.start * 2 + impact.rework * 2;
    const score = base + (item.status === "missing" ? 1 : 0) + (item.downgraded ? 2 : 0);
    const key = item.slot ?? item.title;
    if (seen.has(key)) continue;
    seen.add(key);
    let text = slot?.question;
    if (!text) {
      text = item.evidence?.quote
        ? `You mentioned “${item.evidence.quote}”. Could you tell me exactly what you mean by this?`
        : `Could you confirm: ${item.title.toLowerCase()}?`;
    } else if (item.status === "unclear" && item.vagueTerms?.length) {
      text = `You said “${item.vagueTerms[0]}”. ${text}`;
    }
    const why =
      impact.quote >= 3
        ? "Needed before a price can be given"
        : impact.start >= 2
          ? "Needed before work can start"
          : impact.rework >= 3
            ? "High risk of rework if guessed"
            : "Avoids a later disagreement";
    qs.push({
      id: uid("q"),
      slot: item.slot,
      itemId: item.id,
      text,
      options: slot?.options,
      score,
      priority: "low",
      why,
    });
  }
  qs.sort((x, y) => y.score - x.score);
  qs.forEach((q, i) => {
    q.priority = i < 3 ? "high" : i < 6 ? "medium" : "low";
  });
  return qs;
}
