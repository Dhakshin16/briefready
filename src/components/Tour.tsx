"use client";

import { useEffect } from "react";

export interface TourStep {
  /** Demo to load (sample id), with options. */
  demo: string;
  stage?: "review";
  firewall?: boolean;
  /** CSS selector of the part of the page to show. */
  target: string;
  title: string;
  body: string;
}

/** A short walk through the features that set Spec Sense apart, for judges and first-time visitors. */
export const TOUR: TourStep[] = [
  {
    demo: "conflicts-en",
    stage: "review",
    target: "section[aria-labelledby='conflicts-h']",
    title: "1 · Contradictions, caught before you quote",
    body: "The client asked for 5 pages and later 8, said “No login needed” but wants members to see their booking history, and ruled out an admin panel but will update timings “myself”. Both quotes are shown side by side, checked word for word, and asked first.",
  },
  {
    demo: "chat-en",
    stage: "review",
    target: "section[aria-labelledby='changes-h']",
    title: "2 · A whole WhatsApp chat, not one message",
    body: "Paste an exported chat. Only the client's own words count: your messages (even your own price) are greyed out and never sent to the AI. A value changed in a later message is shown with both dates, and voice notes and deleted messages are flagged.",
  },
  {
    demo: "hinglish",
    stage: "review",
    target: "#original-text",
    title: "3 · Hinglish and Tanglish, quoted as written",
    body: "“Jaldi ho jaye”, “budget ki tension mat lo”, “simple sa”: vague words are flagged in the client's own language, with an English gloss. The phone number is hidden in your browser before anything could reach an AI.",
  },
  {
    demo: "tanglish",
    stage: "review",
    firewall: true,
    target: "#firewall-log",
    title: "4 · The AI cannot invent facts",
    body: "Three fake AI claims are planted: an invented budget, an invented payment gateway, and a translation passed off as a quote. Code checks every quote against the request, so all three are rejected and none reaches Confirmed.",
  },
  {
    demo: "en",
    target: "#step-reply",
    title: "5 · The client's reply settles it",
    body: "The client answers “1. 5 pages … A4 no, I want 3 rounds … Everything else is fine.” Each answer and approval moves to Confirmed only with the reply's exact words, and the brief updates itself.",
  },
  {
    demo: "en",
    target: "#step-scope",
    title: "6 · Scope creep, caught with quotes",
    body: "Weeks later: “Actually make it 8 pages. Can you also add a blog?” Click “Try a sample follow-up”: Spec Sense compares it with what was agreed, marks what is changed or new, and drafts a polite re-quote message.",
  },
];

const RING = ["ring-4", "ring-indigo-400", "ring-offset-4", "rounded-xl", "transition-shadow"];

export function Tour({ step, onStep, onClose, onFinish }: { step: number; onStep: (n: number) => void; onClose: () => void; onFinish: () => void }) {
  const s = TOUR[step];

  // Scroll to and highlight the feature once the demo has rendered.
  useEffect(() => {
    let el: Element | null = null;
    const t = setTimeout(() => {
      el = document.querySelector(s.target);
      if (!el) return;
      el.classList.add(...RING);
      const top = el.getBoundingClientRect().top + window.scrollY - 84;
      window.scrollTo({ top, behavior: "smooth" });
    }, 250);
    return () => {
      clearTimeout(t);
      el?.classList.remove(...RING);
    };
  }, [s]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && step < TOUR.length - 1) onStep(step + 1);
      if (e.key === "ArrowLeft" && step > 0) onStep(step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, onStep, onClose]);

  const last = step === TOUR.length - 1;
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="tour-title"
      className="fixed inset-x-3 bottom-3 z-40 rounded-2xl bg-slate-900 p-4 text-slate-200 shadow-2xl ring-1 ring-white/10 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[400px]"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-300">
          Tour · {step + 1} of {TOUR.length}
        </p>
        <button type="button" onClick={onClose} className="rounded px-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close the tour">
          ✕
        </button>
      </div>
      <h2 id="tour-title" className="mt-1 text-base font-semibold text-white">{s.title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{s.body}</p>
      <div className="mt-3 flex items-center gap-2">
        <div className="flex gap-1" aria-hidden>
          {TOUR.map((_, i) => (
            <span key={i} className={`h-1.5 w-5 rounded-full ${i <= step ? "bg-indigo-400" : "bg-slate-700"}`} />
          ))}
        </div>
        <span className="ml-auto" />
        {step > 0 && (
          <button type="button" onClick={() => onStep(step - 1)} className="rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:bg-white/10">
            Back
          </button>
        )}
        <button
          type="button"
          onClick={() => (last ? onFinish() : onStep(step + 1))}
          className="rounded-lg bg-indigo-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-400"
        >
          {last ? "Try your own request" : "Next →"}
        </button>
      </div>
    </div>
  );
}
