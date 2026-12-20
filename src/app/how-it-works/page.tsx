import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How BriefReady works" };

const steps = [
  ["Paste", "Any client message — English, Hinglish or Tanglish, WhatsApp style."],
  ["Redact (in your browser)", "Phone numbers, emails, UPI IDs and names become placeholders like [PHONE_1] before anything leaves the page."],
  ["Pre-scan (rules)", "A vague-term lexicon (INCOSE R7 / NASA / Wiegers weak words + Hindi/Tamil client-speak) and patterns for dates, money and counts."],
  ["Extract (AI, optional)", "Gemini returns JSON items, each with a verbatim quote in the original language plus an English gloss. The request is wrapped as untrusted data."],
  ["Verify (code, in your browser)", "Every quote must be found word-for-word in the request (only case, spaces, quote marks and dashes are normalised). If not, the item is downgraded to Unclear and logged."],
  ["Checklist", "Each project type (website, store, app, branding, video, dashboard) has the decisions it needs. A decision with no evidence is Missing — the AI can never mark something Missing."],
  ["Review & edit", "Highlights show exactly which words support each item. Edit, re-classify, delete or add items."],
  ["Assume", "Turn an open point into an assumption. It stays “awaiting approval” — never shown as agreed."],
  ["Brief, checklist, message", "The brief uses only Confirmed items and writes “To be confirmed” elsewhere. The client message asks the highest-impact questions first, in English, Hinglish or Tanglish framing."],
  ["Reconcile", "Paste the client's reply. Answers (“1. 5 pages”) and approvals (“A2 ok”, “baaki sab theek hai”) move to Confirmed only with a verified quote from the reply."],
];

export default function HowItWorks() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/" prefetch={process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ? false : undefined} className="text-sm font-medium text-indigo-700 hover:underline">
        ← Back to BriefReady
      </Link>
      <h1 className="mt-4 text-3xl font-semibold text-slate-900">How BriefReady works</h1>
      <p className="mt-3 text-slate-600">
        The AI proposes; code decides. BriefReady treats a language model as a helpful but unreliable reader: nothing it says reaches the
        “Confirmed” column unless the client&apos;s exact words are found in the request.
      </p>

      <ol className="mt-8 space-y-3">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-600 text-sm font-semibold text-white">{i + 1}</span>
            <div>
              <p className="font-semibold text-slate-900">{t}</p>
              <p className="text-sm text-slate-600">{d}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">What is different</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-700">
        <li>
          <strong>Code-mixed input.</strong> Hinglish and Tanglish requests are first-class: vague words like “jaldi”, “simple sa” and
          “seekiram” are flagged, and evidence is shown in the client&apos;s own words with a gloss — never silently translated.
        </li>
        <li>
          <strong>Privacy first.</strong> Personal details are removed in the browser. Quotes are verified against the redacted text and then
          mapped back, so you still see the real words.
        </li>
        <li>
          <strong>Assumptions need the client&apos;s approval.</strong> Instead of banning assumptions, BriefReady records them and asks the client to
          approve each one. Approval also needs a verified quote.
        </li>
        <li>
          <strong>Works without AI.</strong> If no AI key is configured or the quota runs out, the deterministic engine still produces a full
          review — and every result is still verified.
        </li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Measured, not claimed</h2>
      <p className="mt-2 text-sm text-slate-700">
        BriefBench is a hand-labelled set of English, Hinglish and Tanglish requests, plus planted fake AI claims. On the held-out part (never used
        for tuning) the offline engine kept quote validity at 100%, leaked no personal data, and classified 94% of checklist decisions correctly.
        The full table and every miss are in <code>bench/RESULTS.md</code> in the source repository.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">Limits</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
        <li>A quote proves the client wrote those words, not that the classification is right — you review the result.</li>
        <li>Romanised Hinglish/Tanglish only; native scripts are detected but not deeply analysed yet.</li>
        <li>Name detection catches self-introductions (“I am…”, “main…”, “naan…”); add other names with “Hide another word”.</li>
        <li>A draft brief is a starting point for a conversation, not a contract.</li>
      </ul>
    </main>
  );
}
