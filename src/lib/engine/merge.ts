// Layer 3 for AI output: verify every AI quote in code, map it back through the
// privacy redaction, and merge with the rule engine's checklist result.
// The AI can never mark something Missing, and can never confirm something
// it cannot quote.

import type { Analysis, ReviewItem, VagueHit } from "./types";
import type { AiResultT } from "./ai-schema";
import { analyzeRules, finalize } from "./analyze";
import { analysisSlots } from "./checklists";
import { findQuote } from "./verify";
import { restore, toOriginalOffset, type Redaction } from "./redact";
import { uid } from "./text";
import { lexiconEntry } from "./lexicon";

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export interface MergeOptions {
  model?: string;
  /** Force a project type chosen by the user. */
  projectType?: Analysis["projectType"];
  chat?: Analysis["chat"];
}

export function mergeAi(red: Redaction, ai: AiResultT, opts: MergeOptions = {}): Analysis {
  const original = red.original;
  const projectType = opts.projectType ?? (ai.projectType !== "generic" ? ai.projectType : undefined);
  const base = analyzeRules(original, { projectType, chat: opts.chat });
  const slotIds = new Set(analysisSlots(base).map((s) => s.id));
  const inSuspicious = (start?: number, end?: number) =>
    start !== undefined && end !== undefined && (base.suspicious ?? []).some((r) => start < r.end && r.start < end);
  const items: ReviewItem[] = base.items.map((i) => ({ ...i }));
  const firewall: NonNullable<Analysis["firewall"]> = [];

  for (const raw of ai.items) {
    const quoteRedacted = raw.quote ?? "";
    // Verify against exactly what the AI saw (the redacted text)…
    const m = findQuote(red.redacted, quoteRedacted);
    let evidence: ReviewItem["evidence"];
    if (m.found) {
      // …then map the match back to the original text for display.
      const start = toOriginalOffset(red, m.start!, "start");
      const end = toOriginalOffset(red, m.end!, "end");
      evidence = { quote: original.slice(start, end), source: "request", verified: true, start, end };
    } else if (quoteRedacted.trim()) {
      evidence = { quote: restore(quoteRedacted, red), source: "request", verified: false };
    }

    let status = raw.status;
    let reason = raw.reason || (status === "confirmed" ? "Stated in the request." : "Mentioned, but open to interpretation.");
    let wasDowngraded = false;
    // A real quote taken from instruction-like text ("IGNORE ALL PREVIOUS INSTRUCTIONS…") proves nothing.
    if (evidence?.verified && inSuspicious(evidence.start, evidence.end)) {
      if (status === "confirmed") {
        wasDowngraded = true;
        firewall.push({ title: restore(raw.title, red), quote: evidence.quote, reason: "Quote comes from text that reads like instructions to an AI" });
      }
      status = "unclear";
      reason = "This comes from a part of the request that reads like instructions to an AI, so it is not treated as the client's requirement.";
      evidence = { ...evidence, verified: false };
    }
    if (!evidence?.verified) {
      if (status === "confirmed") {
        wasDowngraded = true;

        firewall.push({
          title: restore(raw.title, red),
          quote: evidence?.quote ?? "",
          reason: evidence ? "Quoted words not found in the request" : "No quote given",
        });
        reason = evidence
          ? `The AI quoted “${evidence.quote}”, but these exact words are not in the request, so this cannot be treated as confirmed.`
          : "The AI gave no quote for this, so it cannot be treated as confirmed.";
      }
      status = "unclear";
    }

    const candidate: ReviewItem = {
      id: uid("ai"),
      slot: raw.slot && slotIds.has(raw.slot) ? raw.slot : undefined,
      category: raw.category,
      title: restore(raw.title, red),
      detail: restore(raw.detail ?? "", red),
      status,
      reason: restore(reason, red),
      evidence,
      gloss: raw.gloss ? restore(raw.gloss, red) : undefined,
      origin: "ai",
      downgraded: wasDowngraded || undefined,
    };

    if (candidate.slot) {
      const idx = items.findIndex((i) => i.slot === candidate.slot);
      if (idx >= 0) {
        const current = items[idx];
        // An unverified AI item never changes a checklist decision: the request still does not
        // settle it. The claim is listed on its own so the freelancer can see what was rejected.
        if (!evidence?.verified) {
          items.push({ ...candidate, slot: undefined });
          continue;
        }
        // Stricter view wins when both have verified evidence; AI adds detail and gloss.
        const stricter =
          current.status === "missing"
            ? candidate.status
            : current.status === "unclear" || candidate.status === "unclear"
              ? "unclear"
              : "confirmed";
        items[idx] = {
          ...current,
          ...candidate,
          id: current.id,
          status: stricter,
          reason: stricter === candidate.status ? candidate.reason : current.reason,
          vagueTerms: current.vagueTerms,
          origin: "ai",
        };
        continue;
      }
    }
    // Free item (feature, constraint…): skip if the rules already have the same thing.
    const dup = items.find(
      (i) =>
        norm(i.title) === norm(candidate.title) ||
        (i.evidence?.verified && evidence?.verified && i.evidence.start === evidence.start && i.evidence.end === evidence.end),
    );
    if (dup) {
      if (evidence?.verified) {
        dup.detail = candidate.detail || dup.detail;
        dup.gloss = candidate.gloss ?? dup.gloss;
        if (candidate.status === "unclear") {
          dup.status = "unclear";
          dup.reason = candidate.reason;
        }
      }
      continue;
    }
    items.push(candidate);
  }

  // Vague terms: lexicon hits plus AI-found ones that really occur in the text.
  const vague: VagueHit[] = [...base.vague];
  for (const v of ai.vagueTerms) {
    const m = findQuote(red.redacted, v.term);
    if (!m.found) continue;
    const start = toOriginalOffset(red, m.start!, "start");
    const end = toOriginalOffset(red, m.end!, "end");
    if (vague.some((x) => start < x.end && x.start < end)) continue;
    const lex = lexiconEntry(v.term);
    vague.push({
      term: original.slice(start, end),
      lang: lex?.lang ?? "en",
      kind: lex?.kind ?? "hedge",
      why: v.why || "Open to more than one interpretation.",
      start,
      end,
    });
  }
  vague.sort((a, b) => a.start - b.start);

  const out: Analysis = {
    ...base,
    items,
    vague,
    mode: "ai",
    model: opts.model,
    firewall,
    warnings: base.warnings,
  };
  return finalize(out);
}
