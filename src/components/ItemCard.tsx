"use client";

import { useState } from "react";
import type { ReviewItem, Status } from "@/lib/engine/types";
import { Button, StatusPill, STATUS_META } from "./ui";

const ORIGIN_LABEL: Record<ReviewItem["origin"], string> = {
  rules: "Rule engine",
  ai: "AI, verified by code",
  checklist: "Project checklist",
  user: "Added by you",
  reply: "Client reply",
};

export function ItemCard({
  item,
  selected,
  hasAssumption,
  question,
  onSelect,
  onChange,
  onDelete,
  onAssume,
}: {
  item: ReviewItem;
  selected: boolean;
  hasAssumption: boolean;
  /** The question Spec Sense will ask the client about this item, if any. */
  question?: string;
  onSelect: () => void;
  onChange: (patch: Partial<ReviewItem>) => void;
  onDelete: () => void;
  onAssume: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [detail, setDetail] = useState(item.detail);
  const ev = item.evidence;
  const meta = STATUS_META[item.status];

  const move = (status: Status) => {
    onChange({
      status,
      edited: true,
      origin: item.origin === "checklist" && status !== "missing" ? "user" : item.origin,
      reason: status === "confirmed" && !ev?.verified ? "Marked confirmed by you (no quote in the request)." : item.reason,
    });
  };

  return (
    <article
      onClick={onSelect}
      className={`group rounded-xl border bg-white p-3.5 transition ${selected ? `ring-2 ${meta.ring} border-transparent` : "border-slate-200 hover:border-slate-300"}`}
    >
      <div className="flex items-start justify-between gap-2">
        {editing ? (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-md border border-slate-300 px-2 py-1 text-sm font-semibold"
            aria-label="Item title"
          />
        ) : (
          <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
        )}
        <span className="flex shrink-0 items-center gap-1">
          <StatusPill status={item.status} />
          {!editing && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              title="Remove this item"
              aria-label="Remove this item"
              className="grid h-6 w-6 place-items-center rounded-md text-xs text-slate-400 hover:bg-rose-50 hover:text-rose-700"
            >
              ✕
            </button>
          )}
        </span>
      </div>

      {editing ? (
        <textarea
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          rows={2}
          className="mt-2 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
          aria-label="Item detail"
          placeholder="What exactly was agreed"
        />
      ) : (
        item.detail &&
        item.detail !== ev?.quote && <p className="mt-1 text-sm text-slate-700">{item.detail}</p>
      )}

      {ev && (
        <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2">
          <p className="text-sm text-slate-800">
            <span aria-hidden className="mr-1 text-slate-500">❝</span>
            <span className={ev.verified ? "" : "line-through decoration-rose-400"}>{ev.quote}</span>
          </p>
          {item.gloss && <p className="mt-0.5 text-xs text-slate-500">English gloss: {item.gloss}</p>}
          <p className={`mt-1 text-[11px] font-medium ${ev.verified ? "text-emerald-700" : "text-rose-700"}`}>
            {ev.verified
              ? `✓ Exact words found in the ${ev.source === "reply" ? "client's reply" : "request"}`
              : "✕ These words are not in the request"}
          </p>
        </div>
      )}

      {/* A missing item's generic reason ("…needs this decision…") is replaced by the question to ask. */}
      {!(item.status === "missing" && question && item.origin === "checklist") && (
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          {item.downgraded && <span className="mr-1 rounded bg-rose-100 px-1 py-0.5 font-semibold text-rose-800">Downgraded</span>}
          {item.reason}
        </p>
      )}
      {item.status !== "confirmed" && question && (
        <p className="mt-2 rounded-lg bg-indigo-50/70 px-2.5 py-2 text-xs leading-relaxed text-indigo-950 ring-1 ring-inset ring-indigo-100">
          <span className="font-semibold">Ask the client:</span> {question}
        </p>
      )}
      {!!item.vagueTerms?.length && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {item.vagueTerms.map((t) => (
            <span key={t} className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800 ring-1 ring-rose-200">
              vague: {t}
            </span>
          ))}
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2" onClick={(e) => e.stopPropagation()}>
        {editing ? (
          <>
            <span className="mr-auto text-[11px] text-slate-500">Editing</span>
            <Button size="sm" variant="primary" onClick={() => { onChange({ title, detail, edited: true }); setEditing(false); }}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setTitle(item.title); setDetail(item.detail); setEditing(false); }}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <label className="sr-only" htmlFor={`mv-${item.id}`}>Change status</label>
            <select
              id={`mv-${item.id}`}
              value={item.status}
              onChange={(e) => move(e.target.value as Status)}
              title="Move this item"
              className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-xs text-slate-700"
            >
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="missing">Missing</option>
            </select>
            <span className="mr-auto truncate pl-1 text-[11px] text-slate-500">
              {item.edited ? "Edited by you" : item.origin === "rules" || item.origin === "checklist" ? "" : ORIGIN_LABEL[item.origin]}
            </span>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)} title="Edit this item">✎ Edit</Button>
            {item.status !== "confirmed" && !hasAssumption && (
              <Button size="sm" variant="ghost" onClick={onAssume} title="Suggest a default the client only has to approve">
                ＋ Default
              </Button>
            )}
          </>
        )}
      </div>
    </article>
  );
}
