"use client";

import { useMemo } from "react";
import type { ReviewItem, VagueHit } from "@/lib/engine/types";
import type { Redaction } from "@/lib/engine/redact";

interface Mark {
  status?: "confirmed" | "unclear";
  vague?: VagueHit;
  pii?: boolean;
  /** Chat exports: not the client's own words (names, timestamps, the freelancer's messages). */
  dim?: boolean;
  items: string[];
}

interface Seg {
  text: string;
  start: number;
  mark: Mark;
}

export function HighlightedText({
  text,
  items,
  vague,
  redaction,
  selectedId,
  onSelect,
  keep,
}: {
  text: string;
  items: ReviewItem[];
  vague: VagueHit[];
  redaction?: Redaction;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** When set, only these ranges are evidence; everything else is shown dimmed. */
  keep?: { start: number; end: number }[];
}) {
  const segs = useMemo(() => {
    const marks: Mark[] = Array.from({ length: text.length }, () => ({ items: [] }));
    for (const it of items) {
      const ev = it.evidence;
      if (!ev?.verified || ev.source !== "request" || ev.start === undefined || ev.end === undefined) continue;
      if (it.status === "missing") continue;
      for (let i = ev.start; i < ev.end && i < text.length; i++) {
        const m = marks[i];
        m.items.push(it.id);
        if (it.status === "unclear" || !m.status) m.status = it.status === "unclear" ? "unclear" : m.status ?? "confirmed";
      }
    }
    for (const v of vague) for (let i = v.start; i < v.end && i < text.length; i++) marks[i].vague = v;
    for (const p of redaction?.placeholders ?? []) for (let i = p.start; i < p.end && i < text.length; i++) marks[i].pii = true;
    if (keep) {
      for (const m of marks) m.dim = true;
      for (const k of keep) for (let i = k.start; i < k.end && i < text.length; i++) marks[i].dim = false;
    }
    const out: Seg[] = [];
    const key = (m: Mark) => `${m.status ?? ""}|${m.vague ? m.vague.start : ""}|${m.pii ? 1 : 0}|${m.dim ? 1 : 0}|${m.items.join(",")}`;
    for (let i = 0; i < text.length; i++) {
      const last = out[out.length - 1];
      if (last && key(last.mark) === key(marks[i])) last.text += text[i];
      else out.push({ text: text[i], start: i, mark: marks[i] });
    }
    return out;
  }, [text, items, vague, redaction, keep]);

  return (
    <p className="whitespace-pre-wrap break-words text-[15px] leading-8 text-slate-800">
      {segs.map((s) => {
        const { status, vague: v, pii, dim, items: ids } = s.mark;
        const selected = selectedId ? ids.includes(selectedId) : false;
        const cls = [
          status === "confirmed" ? "bg-emerald-100/80 border-b-2 border-emerald-500" : "",
          status === "unclear" ? "bg-amber-100/80 border-b-2 border-amber-500" : "",
          v && !v.resolved ? "decoration-rose-500 decoration-wavy underline underline-offset-4" : "",
          pii ? "rounded bg-slate-800 px-0.5 text-white" : "",
          selected ? "ring-2 ring-indigo-500 rounded-sm" : "",
          ids.length ? "cursor-pointer" : "",
        ].join(" ");
        if (!status && !v && !pii)
          return dim ? (
            <span key={s.start} className="text-slate-400" title="Not the client's words: never used as evidence">
              {s.text}
            </span>
          ) : (
            <span key={s.start}>{s.text}</span>
          );
        return (
          <span
            key={s.start}
            className={cls}
            title={[v ? `Vague: ${v.why}` : "", pii ? "Private — replaced with a placeholder before AI" : "", status ? `Evidence for a ${status} item` : ""].filter(Boolean).join("\n")}
            onClick={ids.length && onSelect ? () => onSelect(ids[ids.length - 1]) : undefined}
          >
            {pii && <span aria-hidden className="mr-0.5 text-[10px]">🔒</span>}
            {s.text}
          </span>
        );
      })}
    </p>
  );
}
