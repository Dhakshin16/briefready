"use client";

import { useState } from "react";
import { checkScope, type ScopeReport } from "@/lib/engine/scope";
import type { Analysis, Assumption } from "@/lib/engine/types";
import { StepHeader } from "./Dashboard";
import { Button, Card, CopyButton } from "./ui";

const BADGE: Record<ScopeReport["findings"][number]["kind"], [string, string]> = {
  contradicts: ["Contradicts the brief", "bg-orange-100 text-orange-900 ring-orange-300"],
  changed: ["Changed", "bg-amber-100 text-amber-900 ring-amber-300"],
  new: ["New: extra work", "bg-rose-100 text-rose-900 ring-rose-300"],
  answered: ["Settles an open point", "bg-emerald-100 text-emerald-900 ring-emerald-300"],
};

const SAMPLE = "Hi! Actually make it 8 pages. Can you also add a blog?";

/** Step 5: a later client message is compared with the agreed brief, to catch scope creep before work starts on it. */
export function ScopeCheck({ analysis, baseText, assumptions }: { analysis: Analysis; baseText: string; assumptions: Assumption[] }) {
  const [text, setText] = useState("");
  const [report, setReport] = useState<ScopeReport | null>(null);
  const run = (t = text) => t.trim().length > 2 && setReport(checkScope(analysis, baseText, t, assumptions));
  const extra = report?.findings.filter((f) => f.kind !== "answered").length ?? 0;

  return (
    <Card className="scroll-mt-20 p-4" id="step-scope">
      <StepHeader
        step={5}
        title={<>Later messages: catch scope creep</>}
        description="Weeks later the client writes again. Paste it here: Spec Sense compares it with the agreed brief and quotes what is new or different, before you start on it for free."
      />
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setReport(null);
        }}
        rows={3}
        placeholder="e.g. Hi! Actually make it 8 pages. Can you also add a blog?"
        aria-label="Follow-up from the client"
        className="mt-3 w-full rounded-xl border border-slate-300 p-3 text-sm"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={() => run()} disabled={text.trim().length < 3}>
          Check against the brief
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setText(SAMPLE);
            run(SAMPLE);
          }}
        >
          Try a sample follow-up
        </Button>
      </div>

      {report && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2" aria-live="polite">
          <div>
            <p className={`text-sm font-semibold ${extra ? "text-rose-800" : "text-emerald-800"}`}>
              {extra ? `⚠ ${extra} change${extra === 1 ? "" : "s"} to the agreed scope` : "✓ No scope creep: this fits the agreed brief"}
            </p>
            <ul className="mt-2 space-y-2">
              {report.findings.map((f, i) => (
                <li key={i} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ${BADGE[f.kind][1]}`}>{BADGE[f.kind][0]}</span>
                  <span className="ml-2 font-medium text-slate-900">{f.title}</span>
                  <p className="mt-1.5 text-slate-800">“{f.quote}”</p>
                  {f.was && <p className="mt-0.5 text-xs text-slate-500">Agreed brief: “{f.was}”</p>}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-500">Every quote is the client&apos;s exact words. A changed value or a new item is a reason to re-quote, not to argue.</p>
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-800" htmlFor="scope-reply">
              Suggested reply
            </label>
            <textarea id="scope-reply" readOnly value={report.reply} rows={Math.min(16, report.reply.split("\n").length + 4)} className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm" />
            <div className="mt-2 flex gap-2">
              <CopyButton getText={() => report.reply} label="Copy reply" size="sm" />
              <a
                href={`https://wa.me/?text=${encodeURIComponent(report.reply)}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-emerald-800 ring-1 ring-inset ring-emerald-300 hover:bg-emerald-50"
              >
                Open in WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
