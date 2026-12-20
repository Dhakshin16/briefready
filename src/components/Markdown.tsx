// Tiny, safe markdown renderer for the brief preview (headings, lists,
// checkboxes, quotes, bold, italic). No HTML is ever injected.

import { Fragment, type ReactNode } from "react";

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|_[^_]+_|“[^”]+”)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) out.push(<strong key={`${key}-${i++}`}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith("_")) out.push(<em key={`${key}-${i++}`} className="text-slate-500">{t.slice(1, -1)}</em>);
    else out.push(<q key={`${key}-${i++}`} className="rounded bg-slate-100 px-1 font-medium text-slate-800 before:content-none after:content-none">{t}</q>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const lines = source.split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: ReactNode[] } | null = null;
  let quote: string[] = [];
  const flushList = () => {
    if (!list) return;
    const L = list.ordered ? "ol" : "ul";
    blocks.push(
      <L key={`l${blocks.length}`} className={list.ordered ? "my-2 list-decimal space-y-1 pl-6" : "my-2 space-y-1 pl-1"}>
        {list.items}
      </L>,
    );
    list = null;
  };
  const flushQuote = () => {
    if (!quote.length) return;
    blocks.push(
      <blockquote key={`q${blocks.length}`} className="my-2 whitespace-pre-wrap border-l-4 border-indigo-300 bg-indigo-50/60 px-3 py-2 text-slate-700">
        {quote.join("\n")}
      </blockquote>,
    );
    quote = [];
  };
  lines.forEach((ln, idx) => {
    const k = `m${idx}`;
    if (ln.startsWith("> ") || ln === ">") {
      flushList();
      quote.push(ln.slice(2));
      return;
    }
    flushQuote();
    const h = ln.match(/^(#{1,3})\s+(.*)$/);
    const cb = ln.match(/^- \[( |x)\]\s+(.*)$/);
    const ul = ln.match(/^- (.*)$/);
    const ol = ln.match(/^\d+\.\s+(.*)$/);
    if (h) {
      flushList();
      const level = h[1].length;
      const cls = level === 1 ? "mt-1 mb-2 text-xl font-semibold text-slate-900" : "mt-5 mb-1 text-base font-semibold text-slate-900";
      blocks.push(level === 1 ? <h3 key={k} className={cls}>{inline(h[2], k)}</h3> : <h4 key={k} className={cls}>{inline(h[2], k)}</h4>);
    } else if (cb) {
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(
        <li key={k} className="flex gap-2">
          <span aria-hidden className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${cb[1] === "x" ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-400"}`}>
            {cb[1] === "x" ? "✓" : ""}
          </span>
          <span>{inline(cb[2], k)}</span>
        </li>,
      );
    } else if (ul) {
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(
        <li key={k} className="flex gap-2">
          <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
          <span>{inline(ul[1], k)}</span>
        </li>,
      );
    } else if (ol) {
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(<li key={k}>{inline(ol[1], k)}</li>);
    } else if (ln.trim() === "") {
      flushList();
    } else {
      flushList();
      blocks.push(<p key={k} className="my-1">{inline(ln, k)}</p>);
    }
  });
  flushList();
  flushQuote();
  return <div className="text-sm leading-relaxed text-slate-700">{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</div>;
}

/** Strip markdown for pasting into WhatsApp / email. */
export function toPlainText(md: string): string {
  return md
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|\s)_([^_]+)_/g, "$1$2")
    .replace(/^- \[x\]/gm, "☑")
    .replace(/^- \[ \]/gm, "☐")
    .replace(/^> ?/gm, "  ");
}
