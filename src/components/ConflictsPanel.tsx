"use client";

import type { Conflict } from "@/lib/engine/types";

const KIND: Record<Conflict["kind"], string> = {
  value: "Two different values",
  exclusion: "Excluded, but needed",
  scope: "Scope tension",
  changed: "Changed later",
};

/** Chat exports: values the client changed between messages. The later message wins. */
function ChangesTimeline({ changes }: { changes: Conflict[] }) {
  if (!changes.length) return null;
  return (
    <section aria-labelledby="changes-h" className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
      <h3 id="changes-h" className="text-sm font-semibold text-sky-950">
        🕒 {changes.length} requirement{changes.length > 1 ? "s" : ""} changed during the chat <span className="font-normal text-sky-900">— the latest message is used</span>
      </h3>
      <ol className="mt-3 space-y-2">
        {changes.map((c) => (
          <li key={c.id} className="rounded-lg bg-white p-3 ring-1 ring-sky-200">
            <strong className="text-sm text-slate-900">{c.title}</strong>
            <div className="mt-2 grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
              <div className="rounded-md bg-slate-50 px-2.5 py-1.5 text-sm text-slate-500 ring-1 ring-slate-200">
                <span className="line-through">❝{c.a.quote}❞</span>
                <span className="block text-xs no-underline">{c.aWhen} · replaced</span>
              </div>
              <span aria-hidden className="text-center text-lg text-sky-600">→</span>
              <div className="rounded-md bg-emerald-50 px-2.5 py-1.5 text-sm text-slate-800 ring-1 ring-emerald-200">
                ❝{c.b.quote}❞<span className="block text-xs text-emerald-800">{c.bWhen} · used in the brief</span>
              </div>
            </div>
            <p className="mt-1 text-xs text-emerald-700">✓ Both quotes found word-for-word in the client&apos;s messages</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Contradictions in the request: two verified quotes side by side, and the question that settles them. */
export function ConflictsPanel({ conflicts: all, onToggle }: { conflicts: Conflict[]; onToggle: (id: string, resolved: boolean) => void }) {
  const changes = all.filter((c) => c.kind === "changed");
  const conflicts = all.filter((c) => c.kind !== "changed");
  if (!conflicts.length) return <ChangesTimeline changes={changes} />;
  const open = conflicts.filter((c) => !c.resolved).length;
  return (
    <>
    <ChangesTimeline changes={changes} />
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
    </>
  );
}
