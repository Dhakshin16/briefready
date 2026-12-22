"use client";

import { useEffect, useMemo, useState } from "react";
import { decodeForm, replyText, whatsappUrl, type AnswerForm, type Answers } from "@/lib/answerLink";

/** The page a client opens from the answer link. Nothing is stored or sent anywhere except the WhatsApp message they choose to send. */
export function ClientAnswer() {
  const [form, setForm] = useState<AnswerForm | null | undefined>(undefined);
  const [ans, setAns] = useState<Answers>({ q: [], a: [] });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const read = () => {
      const f = decodeForm(window.location.hash);
      setForm(f);
      if (f) setAns({ q: f.q.map(() => ""), a: f.a.map(() => ({ ok: null, fix: "" })) });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const reply = useMemo(() => (form ? replyText(form, ans) : ""), [form, ans]);
  const answered = ans.q.filter((x) => x.trim()).length + ans.a.filter((x) => x.ok !== null).length;
  const total = form ? form.q.length + form.a.length : 0;

  if (form === undefined)
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-lg px-4 pt-6">
          <p className="text-sm text-slate-500">&nbsp;</p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">A few quick questions before the price</h1>
          <p className="mt-2 text-sm text-slate-600">Loading your questions…</p>
        </div>
      </main>
    );
  if (form === null)
    return (
      <main className="mx-auto max-w-lg px-5 py-16 text-center">
        <h1 className="text-xl font-semibold text-slate-900">This link is incomplete</h1>
        <p className="mt-2 text-slate-600">Please ask the person who sent it to share the full link again. Some apps cut long links short.</p>
      </main>
    );

  const setQ = (i: number, v: string) => setAns((p) => ({ ...p, q: p.q.map((x, k) => (k === i ? v : x)) }));
  const setA = (i: number, patch: Partial<Answers["a"][number]>) =>
    setAns((p) => ({ ...p, a: p.a.map((x, k) => (k === i ? { ...x, ...patch } : x)) }));

  return (
    <main className="min-h-screen bg-slate-50 pb-44">
      <div className="mx-auto max-w-lg px-4 pt-6">
        <p className="text-sm text-slate-500">{form.g}</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">A few quick questions before the price</h1>
        <p className="mt-2 text-sm text-slate-600">
          Answer what you can. Skip anything you&apos;re not sure about. It takes about a minute.
        </p>

        {form.q.length > 0 && (
          <section aria-label="Questions" className="mt-6 space-y-4">
            {form.q.map((q, i) => (
              <div key={i} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <label htmlFor={`q${i}`} className="block font-medium text-slate-900">
                  <span className="mr-1.5 text-indigo-600">{i + 1}.</span>
                  {q.t}
                </label>
                {q.o.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {q.o.filter((o) => !/_{2,}/.test(o)).map((o) => (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setQ(i, o)}
                        aria-pressed={ans.q[i] === o}
                        className={`rounded-full px-3 py-1.5 text-sm ring-1 ${ans.q[i] === o ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  id={`q${i}`}
                  value={ans.q[i] ?? ""}
                  onChange={(e) => setQ(i, e.target.value)}
                  placeholder="Or type your answer"
                  className="mt-3 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-[15px]"
                />
              </div>
            ))}
          </section>
        )}

        {form.a.length > 0 && (
          <section aria-label="Things I will assume" className="mt-8">
            <h2 className="font-semibold text-slate-900">Unless you say otherwise, I&apos;ll go with:</h2>
            <div className="mt-3 space-y-3">
              {form.a.map((a, i) => (
                <div key={i} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                  <p className="text-slate-800">
                    <span className="mr-1.5 font-semibold text-indigo-600">A{i + 1}.</span>
                    {a}
                  </p>
                  <div className="mt-3 flex gap-2" role="group" aria-label={`Assumption A${i + 1}`}>
                    <button
                      type="button"
                      onClick={() => setA(i, { ok: true })}
                      aria-pressed={ans.a[i]?.ok === true}
                      className={`flex-1 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${ans.a[i]?.ok === true ? "bg-emerald-600 text-white ring-emerald-600" : "text-slate-700 ring-slate-300"}`}
                    >
                      ✓ That&apos;s fine
                    </button>
                    <button
                      type="button"
                      onClick={() => setA(i, { ok: false })}
                      aria-pressed={ans.a[i]?.ok === false}
                      className={`flex-1 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${ans.a[i]?.ok === false ? "bg-amber-500 text-white ring-amber-500" : "text-slate-700 ring-slate-300"}`}
                    >
                      ✎ Change it
                    </button>
                  </div>
                  {ans.a[i]?.ok === false && (
                    <input
                      autoFocus
                      aria-label={`What should A${i + 1} be instead?`}
                      value={ans.a[i].fix}
                      onChange={(e) => setA(i, { fix: e.target.value })}
                      placeholder="What should it be instead?"
                      className="mt-3 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-[15px]"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <p className="mt-8 text-center text-xs text-slate-500">
          🔒 Your answers are not saved anywhere. They only go into the WhatsApp message you choose to send.
          <br />
          Made with Spec Sense
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 p-3 backdrop-blur">
        <div className="mx-auto max-w-lg">
          <p className="mb-2 text-xs text-slate-500">
            {answered} of {total} answered{reply ? " · your reply:" : ""}
          </p>
          {reply && (
            <pre aria-label="Your reply" className="mb-2 max-h-20 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-2 font-sans text-xs text-slate-700">
              {reply}
            </pre>
          )}
          <div className="flex gap-2">
            <a
              href={reply ? whatsappUrl(reply, form.w) : undefined}
              aria-disabled={!reply}
              target="_blank"
              rel="noreferrer"
              className={`flex-1 rounded-xl px-4 py-3 text-center font-semibold text-white ${reply ? "bg-emerald-600 hover:bg-emerald-500" : "pointer-events-none bg-slate-300"}`}
            >
              Send on WhatsApp
            </a>
            <button
              type="button"
              disabled={!reply}
              onClick={async () => {
                await navigator.clipboard.writeText(reply);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 ring-1 ring-slate-300 disabled:opacity-40"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
