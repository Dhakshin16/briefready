"use client";

import type { Conflict } from "@/lib/engine/types";

const KIND: Record<Conflict["kind"], string> = {
  value: "Two different values",
  exclusion: "Excluded, but needed",
  scope: "Scope tension",
};

/** Contradictions in the request: two verified quotes side by side, and the question that settles them. */
export function ConflictsPanel({ conflicts, onToggle }: { conflicts: Conflict[]; onToggle: (id: string, resolved: boolean) => void }) {
  if (!conflicts.length) return null;
  const open = conflicts.filter((c) => !c.resolved).length;
  return (
    <section aria-labelledby="conflicts-h" className="rounded-xl border border-orange-200 bg-orange-50/60 p-4">
      <h3 id="conflicts-h" className="text-sm font-semibold text-orange-950">
        ⚡ {conflicts.length} contradiction{conflicts.length > 1 ? "s" : ""} in the request
        {open > 0 && <span className="font-normal text-orange-900"> — asked first in the client message, before any price</span>}
      </h3>
      <ul className="mt-3 space-y-3">
        {conflicts.map((c) => (
          <li key={c.id} className={`rounded-lg bg-white p-3 ring-1 ${c.resolved ? "ring-slate-200 opacity-70" : "ring-orange-200"}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-orange-900">{KIND[c.kind]}</span>
              <strong className="text-sm text-slate-900">{c.title}</strong>
              {c.resolved && (
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                  {c.answer ? "Settled by the client" : "Dismissed"}
                </span>
              )}
            </div>
            <div className="mt-2 grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1fr]">
              <blockquote className="rounded-md bg-orange-50 px-2.5 py-1.5 text-sm text-slate-800 ring-1 ring-orange-100">❝{c.a.quote}❞</blockquote>
              <span aria-hidden className="self-center text-center text-lg text-orange-500">↔</span>
              <blockquote className="rounded-md bg-orange-50 px-2.5 py-1.5 text-sm text-slate-800 ring-1 ring-orange-100">❝{c.b.quote}❞</blockquote>
            </div>
            <p className="mt-1 text-xs text-emerald-700">✓ Both quotes found word-for-word in the request</p>
            {c.resolved && c.answer ? (
              <p className="mt-2 text-sm text-slate-700">
                Client&apos;s answer: <span className="font-medium">“{c.answer}”</span>
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-700">
                <span className="font-medium">Ask:</span> {c.question}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">{c.why}</p>
              {!c.answer && (
                <button
                  type="button"
                  onClick={() => onToggle(c.id, !c.resolved)}
                  className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  {c.resolved ? "Undo" : "Not a contradiction"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
