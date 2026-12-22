"use client";

import Link from "next/link";
import type { ReactNode } from "react";

export type StepState = "done" | "current" | "todo" | "locked";

export interface NavStep {
  id: string;
  label: string;
  hint: string;
  state: StepState;
}

const STEP_DOT: Record<StepState, string> = {
  done: "bg-emerald-500 text-white",
  current: "bg-indigo-500 text-white ring-4 ring-indigo-500/25",
  todo: "bg-slate-700 text-slate-200",
  locked: "bg-slate-800 text-slate-500",
};

function scrollToStep(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Left navigation for large screens: workflow steps, readiness and mode. */
export function Sidebar({
  steps,
  readiness,
  mode,
  staticExport,
}: {
  steps: NavStep[];
  readiness: { pct: number; confirmed: number; total: number } | null;
  mode: string;
  staticExport: boolean;
}) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-slate-900 text-slate-300 lg:flex" aria-label="Workflow">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-lg shadow-indigo-900/40">
          S
        </span>
        <div>
          <p className="text-[15px] font-semibold leading-tight text-white">Spec Sense</p>
          <p className="text-[11px] text-slate-400">Make sense of every client request</p>
        </div>
      </div>

      <nav className="mt-2 px-3">
        <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Workflow</p>
        <ol className="space-y-1">
          {steps.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                disabled={s.state === "locked"}
                onClick={() => scrollToStep(s.id)}
                aria-current={s.state === "current" ? "step" : undefined}
                className={`group flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left transition ${
                  s.state === "current" ? "bg-white/[0.07] text-white" : "hover:bg-white/[0.04]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${STEP_DOT[s.state]}`}>
                  {s.state === "done" ? "✓" : i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{s.label}</span>
                  <span className="block text-[11px] leading-snug text-slate-400">{s.hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {readiness && (
        <div className="mx-4 mt-6 rounded-xl bg-white/[0.05] p-4 ring-1 ring-white/10">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Brief readiness</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-white">{readiness.pct}%</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-700" aria-hidden>
            <div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-emerald-400 transition-all" style={{ width: `${readiness.pct}%` }} />
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            {readiness.confirmed} of {readiness.total} decisions confirmed in the client&apos;s words
          </p>
        </div>
      )}

      <div className="mt-auto space-y-3 px-5 py-5 text-[11px] text-slate-400">
        <Link href="/how-it-works" prefetch={staticExport ? false : undefined} className="block text-sm text-slate-300 hover:text-white">
          How it works →
        </Link>
        <p className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
          {mode}
        </p>
        <p>Private details are hidden in your browser. Drafts never leave this device.</p>
      </div>
    </aside>
  );
}

/** Heading for one workflow section. */
export function StepHeader({
  step,
  title,
  description,
  as = "h2",
  actions,
}: {
  step: number;
  title: ReactNode;
  description?: ReactNode;
  as?: "h1" | "h2";
  actions?: ReactNode;
}) {
  const H = as;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600">Step {step}</p>
        <H className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">{title}</H>
        {description && <div className="mt-1 text-sm text-slate-500">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface Stat {
  label: string;
  value: string | number;
  caption: string;
  tone: "indigo" | "emerald" | "amber" | "rose" | "orange" | "slate";
  icon: string;
  /** 0–100: draws a progress bar under the value. */
  progress?: number;
}

const TONE: Record<Stat["tone"], { icon: string; bar: string; value: string }> = {
  indigo: { icon: "bg-indigo-50 text-indigo-600 ring-indigo-100", bar: "bg-indigo-500", value: "text-slate-900" },
  emerald: { icon: "bg-emerald-50 text-emerald-600 ring-emerald-100", bar: "bg-emerald-500", value: "text-slate-900" },
  amber: { icon: "bg-amber-50 text-amber-600 ring-amber-100", bar: "bg-amber-500", value: "text-slate-900" },
  rose: { icon: "bg-rose-50 text-rose-600 ring-rose-100", bar: "bg-rose-500", value: "text-slate-900" },
  orange: { icon: "bg-orange-50 text-orange-600 ring-orange-100", bar: "bg-orange-500", value: "text-slate-900" },
  slate: { icon: "bg-slate-100 text-slate-600 ring-slate-200", bar: "bg-slate-500", value: "text-slate-900" },
};

/** Key numbers of the current review, as a row of cards. */
export function StatCards({ stats }: { stats: Stat[] }) {
  return (
    <div className={`grid grid-cols-2 gap-3 ${stats.length > 4 ? "sm:grid-cols-3 xl:grid-cols-5" : "sm:grid-cols-4"}`} role="list" aria-label="Review summary">
      {stats.map((s) => {
        const t = TONE[s.tone];
        return (
          <div key={s.label} role="listitem" className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">{s.label}</p>
              <span aria-hidden className={`grid h-7 w-7 place-items-center rounded-lg text-sm ring-1 ring-inset ${t.icon}`}>
                {s.icon}
              </span>
            </div>
            <p className={`mt-1.5 text-2xl font-semibold tabular-nums tracking-tight ${t.value}`}>{s.value}</p>
            {s.progress !== undefined && (
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div className={`h-full rounded-full ${t.bar} transition-all`} style={{ width: `${Math.max(0, Math.min(100, s.progress))}%` }} />
              </div>
            )}
            <p className="mt-1.5 text-[11px] leading-snug text-slate-500">{s.caption}</p>
          </div>
        );
      })}
    </div>
  );
}
