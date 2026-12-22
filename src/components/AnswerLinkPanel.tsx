"use client";

import { useMemo, useState } from "react";
import { encodeForm, makeForm, whatsappUrl } from "@/lib/answerLink";
import { CopyButton } from "./ui";

/** Freelancer side: turns the client message's questions and assumptions into a link the client answers on their phone. */
export function AnswerLinkPanel({
  greeting,
  questions,
  assumptions,
  lang = "en",
}: {
  lang?: "en" | "hi" | "ta";
  greeting: string;
  questions: { text: string; options: string[] }[];
  assumptions: string[];
}) {
  const [num, setNum] = useState("");
  const link = useMemo(() => {
    if (typeof window === "undefined") return "";
    const base = new URL("answer/", window.location.origin + window.location.pathname.replace(/[^/]*$/, ""));
    return `${base.href}#${encodeForm(makeForm(greeting, questions, assumptions, num, lang))}`;
  }, [greeting, questions, assumptions, num, lang]);
  const invite = `${greeting}\nCould you answer a few quick questions before I share the price? It takes about a minute:\n${link}`;

  if (!questions.length && !assumptions.length) return null;
  return (
    <section aria-labelledby="answer-link-h" className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
      <h3 id="answer-link-h" className="text-sm font-semibold text-indigo-950">
        📲 Client answer link <span className="ml-1 rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">New</span>
      </h3>
      <p className="mt-1 text-xs text-indigo-900/80">
        Instead of a long message, send a link. The client taps answers on their phone and sends them back on WhatsApp, already in the
        “1. … / A1 ok” format. Paste their reply in step 4. The questions travel inside the link itself: no account, and nothing is stored on a server.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-xs font-medium text-slate-700">
          Your WhatsApp number (optional, so the reply comes straight to you)
          <input
            value={num}
            onChange={(e) => setNum(e.target.value)}
            inputMode="tel"
            placeholder="98765 43210"
            className="mt-1 block w-48 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </label>
        <span className="ml-auto" />
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg px-3 py-1.5 text-sm font-medium text-indigo-800 ring-1 ring-inset ring-indigo-300 hover:bg-white"
        >
          Preview as client ↗
        </a>
        <CopyButton getText={() => link} label="Copy link" size="sm" />
        <a
          href={whatsappUrl(invite)}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500"
        >
          Send link on WhatsApp
        </a>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Page language follows the message language ({lang === "hi" ? "Hinglish" : lang === "ta" ? "Tanglish" : "English"}). {questions.length} question{questions.length === 1 ? "" : "s"} and {assumptions.length} assumption{assumptions.length === 1 ? "" : "s"}, same order as the message above. Phone numbers and emails are removed from the link.
      </p>
    </section>
  );
}
