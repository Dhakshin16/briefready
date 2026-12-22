// "Can I quote a price yet?" — a plain verdict on top of the readiness percentage.
// A decision blocks a price when its checklist impact on the quote is high (budget,
// deadline, pages, payments…), it is not confirmed in the client's words, and no
// client-approved assumption covers it. Open contradictions always block.

import { analysisSlots } from "./checklists";
import type { Analysis, Assumption } from "./types";

export interface QuoteVerdict {
  level: "ready" | "almost" | "not_ready";
  label: string;
  detail: string;
  blockers: string[];
}

export function quoteVerdict(a: Analysis, assumptions: Assumption[] = []): QuoteVerdict {
  const impact = new Map(analysisSlots(a).map((s) => [s.id, s.impact.quote]));
  const approved = new Set(assumptions.filter((x) => x.status === "approved").map((x) => x.slot));
  const blockers = a.items
    .filter((i) => i.status !== "confirmed" && i.slot && (impact.get(i.slot) ?? 0) >= 2 && !approved.has(i.slot))
    .map((i) => i.title);
  const conflicts = (a.conflicts ?? []).filter((c) => !c.resolved && c.kind !== "changed").length;
  const ask = (n: number) => `${n} thing${n === 1 ? "" : "s"}`;

  if (conflicts)
    return {
      level: "not_ready",
      label: "Not ready to quote",
      detail: `The request contradicts itself in ${conflicts} place${conflicts === 1 ? "" : "s"}. Settle ${conflicts === 1 ? "it" : "them"} first${blockers.length ? `, then ${blockers.join(", ")}` : ""}.`,
      blockers,
    };
  if (blockers.length >= 3)
    return { level: "not_ready", label: "Not ready to quote", detail: `${ask(blockers.length)} that change the price are still open: ${blockers.join(", ")}.`, blockers };
  if (blockers.length)
    return { level: "almost", label: "Almost ready to quote", detail: `Ask ${ask(blockers.length)} first: ${blockers.join(", ")}.`, blockers };
  return { level: "ready", label: "Ready to quote", detail: "Everything that changes the price is confirmed in the client's words or covered by an approved assumption.", blockers };
}
