// Layer 1 + Layer 3 (rules): turns a request into Confirmed / Unclear / Missing
// items with exact evidence, without any AI. Also the base the AI result is merged into.

import type { Analysis, Question, ReviewItem, VagueHit, ProjectTypeId } from "./types";
import { analysisSlots, CREATIVES_RE, detectExtraTypes, detectProjectType, FEATURES, getProjectType, type Slot } from "./checklists";
import { hasAsk, instructionAt, isNegated } from "./guards";
import { findVague } from "./lexicon";
import { detectLanguage, roughGloss } from "./language";
import { splitClauses, splitSentences, uid, type Clause } from "./text";
import { findQuote } from "./verify";
import { hasDate, hasMoney } from "./patterns";
import { findConflicts } from "./conflicts";
import { messageAt, type ChatSummary } from "./chat";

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

function evaluateSlot(text: string, sentences: Clause[], vague: VagueHit[], slot: Slot, typeLabel: string): SlotResult {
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
      const mm = slot.negatable ? q.text.match(slot.mention) : null;
      if (mm && isNegated(q.text, mm.index!, mm.index! + mm[0].length)) return { slot, item: excludedItem(text, slot, q) };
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
    if (slot.negatable) {
      const clause = clausesOf(mention.sentence).find((c) => mention.start >= c.start && mention.start < c.end) ?? mention.sentence;
      if (isNegated(clause.text, mention.start - clause.start, mention.end - clause.start)) return { slot, item: excludedItem(text, slot, q) };
    }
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
      reason: `A ${typeLabel.toLowerCase()} project needs this decision, and the request does not mention it.`,
      origin: "checklist",
    },
  };
}


/** A decision the client settled by saying they do NOT want it ("no login", "payment nahi chahiye"). */
function excludedItem(text: string, slot: Slot, q: Clause): ReviewItem {
  return {
    id: uid("s"),
    slot: slot.id,
    category: slot.category,
    title: `${slot.label}: not needed`,
    detail: "Not needed (the client excluded it).",
    status: "confirmed",
    reason: "The client said this is not needed.",
    evidence: evidenceFor(text, q),
    gloss: roughGloss(q.text),
    origin: "rules",
    excluded: true,
  };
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
  /** For a WhatsApp export: `text` is the client-only text, and this says when each message was sent. */
  chat?: ChatSummary;
}

/** Full offline analysis of `text` (pass the ORIGINAL text; offsets refer to it). */
export function analyzeRules(text: string, opts: AnalyzeOptions = {}): Analysis {
  // 0. Text that reads like instructions to an AI is shown, but never used as evidence.
  const suspicious: NonNullable<Analysis["suspicious"]> = [];
  const sentences: Clause[] = [];
  for (const s of splitSentences(text)) {
    const at = instructionAt(s.text);
    if (at < 0) {
      sentences.push(s);
      continue;
    }
    suspicious.push({ start: s.start + at, end: s.end, quote: s.text.slice(at).trim() });
    const keep = s.text.slice(0, at);
    if (keep.trim().split(/\s+/).length >= 3) sentences.push({ text: keep, start: s.start, end: s.start + keep.length });
  }
  // Same length as `text`, with suspicious parts blanked, so offsets still line up.
  let safe = text;
  for (const r of suspicious) safe = safe.slice(0, r.start) + " ".repeat(r.end - r.start) + safe.slice(r.end);

  const detected = detectProjectType(safe);
  const typeId = opts.projectType ?? detected.id;
  const type = getProjectType(typeId);
  const extraTypes = detectExtraTypes(safe, typeId);
  const extraSlots = CREATIVES_RE.test(safe) ? ["creatives"] : [];
  const slots = analysisSlots({ projectType: typeId, extraTypes, extraSlots });
  const vague = resolveVague(text, findVague(safe), sentences);
  const items: ReviewItem[] = [];
  const warnings: string[] = [];

  const language = detectLanguage(text);
  const nativeScript = /native script/.test(language.label);
  const notRequest =
    !nativeScript &&
    !opts.projectType && detected.score === 0 && !extraTypes.length && !extraSlots.length && !hasAsk(safe) && !hasMoney(safe) && !hasDate(safe);

  // 1. The deliverables themselves: the main type plus any other kind of work asked for.
  for (const t of [type, ...extraTypes.map(getProjectType)]) {
    const sig = t === type ? (t.signals.length ? t.signals[0][0] : null) : (t.extraSignal ?? null);
    if (!sig) continue;
    const re = new RegExp(sig.source, "i");
    const sigSentence = sentences.find((s) => re.test(s.text));
    if (!sigSentence) continue;
    const m = sigSentence.text.match(re)!;
    const q = tightQuote(text, sigSentence, sigSentence.start + m.index!, sigSentence.start + m.index! + m[0].length);
    items.push({
      id: uid("d"),
      category: "deliverable",
      title: t.deliverable,
      detail: `${t.deliverable} is requested.`,
      status: "confirmed",
      reason: t === type ? "The request names this deliverable." : "The request also asks for this, so its checklist is added too.",
      evidence: evidenceFor(text, q),
      gloss: roughGloss(q.text),
      origin: "rules",
    });
  }
  const nDeliverables = items.length;

  // 2. Features mentioned anywhere — or explicitly ruled out ("no login").
  const featureItems: ReviewItem[] = [];
  for (const f of FEATURES) {
    const s = sentences.find((x) => f.re.test(x.text));
    if (!s) continue;
    const m = s.text.match(f.re)!;
    const tStart = s.start + m.index!;
    const tEnd = tStart + m[0].length;
    const q = tightQuote(text, s, tStart, tEnd);
    const clause = clausesOf(s).find((c) => tStart >= c.start && tStart < c.end) ?? s;
    if (isNegated(clause.text, tStart - clause.start, tEnd - clause.start)) {
      featureItems.push({
        id: uid("f"),
        slot: `f:${f.id}`,
        category: "feature",
        title: `${f.label}: not needed`,
        detail: "Not needed (the client excluded it).",
        status: "confirmed",
        reason: "The client said this is not needed.",
        evidence: evidenceFor(text, q),
        gloss: roughGloss(q.text),
        origin: "rules",
        excluded: true,
      });
      continue;
    }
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

  // 3. Checklist decisions for every type of work in the request.
  const label = [type.label, ...extraTypes.map((t) => getProjectType(t).label)].join(" + ");
  const kinds = [type, ...extraTypes.map(getProjectType)];
  // "A website project needs this decision": name the kind of work the decision belongs to.
  const ownerLabel = (id: string) => (kinds.find((k) => k.slots.some((x) => x.id === id)) ?? type).label;
  for (const slot of slots) {
    if (slot.id === "functions") {
      if (!featureItems.some((i) => !i.excluded)) {
        // "Online payment nahi chahiye" says what is NOT wanted; it is not a mention of the core functions.
        const spans = featureItems.filter((i) => i.excluded && i.evidence?.start !== undefined).map((i) => [i.evidence!.start!, i.evidence!.end!]);
        const masked = sentences.map((c) => {
          let t = c.text;
          for (const [a, b] of spans) {
            const from = Math.max(a, c.start) - c.start;
            const to = Math.min(b, c.end) - c.start;
            if (from < to) t = t.slice(0, from) + " ".repeat(to - from) + t.slice(to);
          }
          return { ...c, text: t };
        });
        items.push(evaluateSlot(text, masked, vague, slot, ownerLabel(slot.id)).item);
      }
      continue; // features stand in for the "core functions" slot
    }
    items.push(evaluateSlot(text, sentences, vague, slot, ownerLabel(slot.id)).item);
  }
  items.splice(nDeliverables, 0, ...featureItems);

  // 4. Contradictions. A decision with two different values is not confirmed by either.
  const conflicts = notRequest ? [] : findConflicts(text, sentences, items, vague);
  for (const c of conflicts.filter((x) => x.kind === "value" && x.slot)) {
    const item = items.find((i) => i.slot === c.slot && !i.excluded);
    if (!item) continue;
    // In a chat, two values in different messages are a change of mind: the later one wins.
    const ma = opts.chat && messageAt(opts.chat, c.a.start);
    const mb = opts.chat && messageAt(opts.chat, c.b.start);
    if (ma && mb && ma !== mb) {
      const [early, late, ew, lw] = mb.stamp >= ma.stamp ? [c.a, c.b, ma, mb] : [c.b, c.a, mb, ma];
      Object.assign(c, {
        kind: "changed",
        title: c.title.replace(/^Two different /, "").replace(/^./, (x: string) => x.toUpperCase()) + " changed during the chat",
        a: early,
        b: late,
        aWhen: ew.when,
        bWhen: lw.when,
        resolved: true,
        answer: late.quote,
        why: `The later message (${lw.when}) replaces the earlier one (${ew.when}).`,
      });
      item.status = "confirmed";
      item.reason = `Changed during the chat: “${late.quote}” (${lw.when}) replaces “${early.quote}” (${ew.when}).`;
      item.detail = late.quote;
      item.evidence = { quote: late.quote, source: "request", verified: true, start: late.start, end: late.end };
      item.gloss = roughGloss(late.quote);
      item.vagueTerms = [];
      continue;
    }
    item.status = "unclear";
    item.reason = `The request gives two different values: “${c.a.quote}” and “${c.b.quote}”.`;
    item.evidence = { quote: c.a.quote, source: "request", verified: true, start: c.a.start, end: c.a.end };
    item.gloss = roughGloss(c.a.quote);
  }

  // 4b. Chats: a decision stated in several messages takes the latest one, even when the two
  // values are not directly comparable ("15 tarikh kulla" … next day "30 November kulla").
  if (opts.chat && !notRequest) latestWins(text, opts.chat, items, conflicts);

  if (opts.chat) {
    const voice = opts.chat.clientSpans.filter((x) => x.voice);
    for (const it of items) {
      const ev = it.evidence;
      if (ev?.start == null || !voice.some((v) => ev.start! >= v.start && ev.start! < v.end)) continue;
      it.reason = `🎤 From a voice note you transcribed. ${it.reason ?? ""}`.trim();
    }
    const m = opts.chat.media;
    const names: Record<string, string> = { voice: "voice note", image: "image", video: "video", document: "document", sticker: "sticker", other: "attachment" };
    const parts = Object.entries(m).map(([k, n]) => `${n} ${names[k]}${n! > 1 ? "s" : ""}`);
    if (parts.length)
      warnings.push(`The client also sent ${parts.join(", ")} in this chat. Spec Sense cannot read them, so check them for requirements before quoting.`);
    if (opts.chat.transcribed)
      warnings.push(
        `${opts.chat.transcribed} voice note${opts.chat.transcribed > 1 ? "s were" : " was"} transcribed by you. Quotes from ${opts.chat.transcribed > 1 ? "them" : "it"} are your transcription, not words the client typed, and are marked 🎤 on their items.`,
      );
    if (opts.chat.deleted) warnings.push(`The client deleted ${opts.chat.deleted} message${opts.chat.deleted > 1 ? "s" : ""} in this chat. Ask whether anything in ${opts.chat.deleted > 1 ? "them" : "it"} still applies.`);
  }

  if (suspicious.length) {
    const q = suspicious[0].quote;
    warnings.push(
      `Part of this request reads like instructions to an AI (“${q.length > 70 ? q.slice(0, 70) + "…" : q}”). It is treated as plain text and never used as evidence, so nothing in it can become Confirmed. Check with the client whether it was meant.`,
    );
  }
  if (nativeScript) {
    warnings.push(
      "This request is written in Devanagari or Tamil script. Spec Sense currently reads Hindi and Tamil typed in English letters (Hinglish / Tanglish); native-script support is planned. Treat this review as incomplete.",
    );
  }
  if (notRequest) {
    warnings.push(
      "This doesn’t look like a project request yet: no deliverable, task, date or budget was found. Paste the client’s actual message, or try one of the samples.",
    );
  }

  const analysis: Analysis = {
    projectType: typeId,
    projectTypeLabel: label,
    extraTypes: extraTypes.length ? extraTypes : undefined,
    extraSlots: extraSlots.length ? extraSlots : undefined,
    notRequest: notRequest || undefined,
    suspicious: suspicious.length ? suspicious : undefined,
    language,
    items: notRequest ? [] : items,
    conflicts,
    chat: opts.chat,
    vague,
    questions: [],
    mode: "offline",
    warnings,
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

/** An AI claim whose quote was not found in the text: shown for review, never used in the brief or questions. */
export function unverifiedAi(i: ReviewItem): boolean {
  return i.origin === "ai" && !i.evidence?.verified;
}

/** Impact-ranked client questions: price blockers first, then start blockers, then rework risk. */
export function buildQuestions(a: Analysis): Question[] {
  const slots = analysisSlots(a);
  const qs: Question[] = [];
  const seen = new Set<string>();
  // Contradictions come first: nothing can be priced while two statements disagree.
  for (const c of a.conflicts ?? []) {
    if (c.resolved) continue;
    if (c.kind === "value" && c.slot && a.items.some((i) => i.slot === c.slot && i.status === "confirmed")) continue;
    const key = c.kind === "value" && c.slot ? c.slot : c.id;
    if (seen.has(key)) continue;
    seen.add(key);
    qs.push({
      id: uid("q"),
      slot: c.kind === "value" ? c.slot : undefined,
      itemId: c.kind === "value" ? undefined : c.id,
      text: c.question,
      options: c.options,
      score: 100,
      priority: "high",
      why: "Two statements in the request disagree",
    });
  }
  for (const item of a.items) {
    if (item.status === "confirmed" || unverifiedAi(item)) continue;
    const feature = item.slot?.startsWith("f:") ? FEATURES.find((f) => `f:${f.id}` === item.slot) : undefined;
    const slot: Pick<Slot, "question" | "options" | "impact"> | undefined = item.slot
      ? (slots.find((s) => s.id === item.slot) ??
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

const LATEST_SLOTS = ["deadline", "budget", "pages", "revisions"] as const;

/** Re-reads each client message on its own and lets the latest statement of a decision win. */
function latestWins(text: string, chat: ChatSummary, items: ReviewItem[], conflicts: Analysis["conflicts"] & object) {
  const spans = chat.clientSpans.slice(-60);
  if (spans.length < 2) return;
  const byMessage = spans.map((m) => {
    let only = "";
    for (let i = 0; i < text.length; i++) only += (i >= m.start && i < m.end) || text[i] === "\n" ? text[i] : " ";
    return { m, items: analyzeRules(only).items };
  });
  const digits = (q: string) => (q.match(/\d+(?:[.,]\d+)?/g) ?? []).join(",");
  for (const slot of LATEST_SLOTS) {
    const item = items.find((i) => i.slot === slot && !i.excluded);
    if (!item || conflicts.some((c) => c.slot === slot)) continue;
    const said = byMessage
      .map(({ m, items: its }) => ({ m, it: its.find((i) => i.slot === slot && i.status === "confirmed" && i.evidence?.verified) }))
      .filter((x): x is { m: typeof x.m; it: ReviewItem } => !!x.it);
    if (said.length < 2) continue;
    const first = said[0];
    const last = said[said.length - 1];
    const a = first.it.evidence!;
    const b = last.it.evidence!;
    if (digits(a.quote) === digits(b.quote) && last.m.stamp !== first.m.stamp) continue; // same value repeated
    if (item.evidence?.start === b.start) continue;
    conflicts.push({
      id: uid("c"),
      kind: "changed",
      slot,
      title: `${item.title} changed during the chat`,
      a: { quote: a.quote, start: a.start!, end: a.end!, verified: true },
      b: { quote: b.quote, start: b.start!, end: b.end!, verified: true },
      aWhen: first.m.when,
      bWhen: last.m.when,
      question: "",
      why: `The later message (${last.m.when}) replaces the earlier one (${first.m.when}).`,
      resolved: true,
      answer: b.quote,
    });
    Object.assign(item, {
      status: "confirmed",
      detail: b.quote,
      reason: `Changed during the chat: “${b.quote}” (${last.m.when}) replaces “${a.quote}” (${first.m.when}).`,
      evidence: { ...b, source: "request", verified: true },
      gloss: roughGloss(b.quote),
      vagueTerms: [],
    });
  }
}
