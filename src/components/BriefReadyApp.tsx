"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Analysis, Assumption, ProjectTypeId, ReviewItem, Status } from "@/lib/engine/types";
import type { Redaction } from "@/lib/engine/redact";
import { finalize } from "@/lib/engine/analyze";
import { PROJECT_TYPES } from "@/lib/engine/checklists";
import { makeAssumption } from "@/lib/engine/assumptions";
import { briefMarkdown, clientMessage, deliverablesChecklist, type MessageLang } from "@/lib/engine/brief";
import { reconcile, type ReconcileChange } from "@/lib/engine/reconcile";
import { uid } from "@/lib/engine/text";
import { prepareInput, privacyScan, runPipeline } from "@/lib/pipeline";
import { SAMPLES } from "@/lib/samples";
import { buildDemo } from "@/lib/demo";
import { TOUR, Tour } from "./Tour";
import { AnswerLinkPanel } from "./AnswerLinkPanel";
import { quoteVerdict } from "@/lib/engine/verdict";
import { ScopeCheck } from "./ScopeCheck";
import { deleteDraft, listDrafts, loadCurrent, saveCurrent, saveDraft, type Draft } from "@/lib/storage";
import { Button, Card, CopyButton, StatusPill, Tabs, Toggle } from "./ui";
import { HighlightedText } from "./HighlightedText";
import { ConflictsPanel } from "./ConflictsPanel";
import { VoiceNotes } from "./VoiceNotes";
import { Sidebar, StatCards, StepHeader, type NavStep, type Stat } from "./Dashboard";
import { insertTranscript, pendingVoiceNotes } from "@/lib/engine/chat";

const STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";
import { ItemCard } from "./ItemCard";
import { Markdown, toPlainText } from "./Markdown";

interface Result {
  analysis: Analysis;
  redaction: Redaction;
  ms: number;
}

interface Snapshot {
  text: string;
  extraPrivate: string[];
  allowValues: string[];
  useAi: boolean;
  projectType: ProjectTypeId | "auto";
  result: Result | null;
  analyzedText: string;
  assumptions: Assumption[];
  briefText: string;
  briefEdited: boolean;
  msgLang: MessageLang;
  msgCount: number;
  msgText: string;
  msgEdited: boolean;
  reply: string;
  changes: ReconcileChange[];
  /** WhatsApp export: the speaker chosen as the client (default: guessed). */
  chatClient?: string;
}

const EMPTY: Snapshot = {
  text: "",
  extraPrivate: [],
  allowValues: [],
  useAi: true,
  projectType: "auto",
  result: null,
  analyzedText: "",
  assumptions: [],
  briefText: "",
  briefEdited: false,
  msgLang: "en",
  msgCount: 5,
  msgText: "",
  msgEdited: false,
  reply: "",
  changes: [],
};

type OutTab = "brief" | "checklist" | "message" | "questions";

export default function BriefReadyApp() {
  const [s, setS] = useState<Snapshot>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  // The static build has no AI route, so it is known to be offline from the start.
  const [aiReady, setAiReady] = useState<boolean | null>(STATIC_EXPORT ? false : null);
  const [busy, setBusy] = useState(false);
  const [firewallTest, setFirewallTest] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<OutTab>("brief");
  const [briefView, setBriefView] = useState<"preview" | "edit">("preview");
  const [privateInput, setPrivateInput] = useState("");
  const [showRedacted, setShowRedacted] = useState(false);
  const [drafts, setDrafts] = useState<Draft<Snapshot>[]>([]);
  const [showDrafts, setShowDrafts] = useState(false);
  const [newItem, setNewItem] = useState("");
  const reviewRef = useRef<HTMLDivElement>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const goTour = useCallback((n: number) => {
    const t = TOUR[n];
    setS({ ...EMPTY, ...buildDemo(t.demo, { stage: t.stage ?? null, firewall: Boolean(t.firewall) }) });
    setTourStep(n);
  }, []);

  const update = useCallback((patch: Partial<Snapshot>) => setS((p) => ({ ...p, ...patch })), []);

  // Load saved work + AI availability.
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const demo = qs.get("demo");
    const cur = loadCurrent<Snapshot>();
    const tour = qs.get("tour") === "1" ? TOUR[0] : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage / demo link / tour link
    if (tour) setS({ ...EMPTY, ...buildDemo(tour.demo, { stage: tour.stage ?? null, firewall: Boolean(tour.firewall) }) });
    else if (demo) setS({ ...EMPTY, ...buildDemo(demo, { stage: qs.get("stage"), firewall: qs.get("firewall") === "1" }) });
    else if (cur) setS({ ...EMPTY, ...cur, msgLang: "en" });
    if (tour) setTourStep(0);
    setDrafts(listDrafts<Snapshot>());
    setLoaded(true);
    // The static GitHub Pages build has no server route: don't ask it (avoids a 404 in the console).
    if (STATIC_EXPORT) return;
    fetch("/api/analyze")
      .then((r) => r.json())
      .then((d) => setAiReady(Boolean(d.ai)))
      .catch(() => setAiReady(false));
  }, []);

  useEffect(() => {
    if (loaded) saveCurrent(s);
  }, [s, loaded]);

  // A pasted WhatsApp export is reduced to the client's own words before anything else.
  const prepared = useMemo(() => prepareInput(s.text, s.chatClient), [s.text, s.chatClient]);
  const privateTerms = useMemo(() => [...s.extraPrivate, ...prepared.names], [s.extraPrivate, prepared.names]);
  const privacy = useMemo(() => privacyScan(prepared.input, privateTerms, []), [prepared.input, privateTerms]);
  const activeHits = privacy.hits.filter((h) => !s.allowValues.includes(h.value));
  const redactedPreview = useMemo(
    () =>
      privacyScan(prepared.input, privateTerms, s.allowValues)
        .redaction.redacted.replace(/[ \t]{2,}/g, " ")
        .replace(/\n\s*\n+/g, "\n")
        .trim(),
    [prepared.input, privateTerms, s.allowValues],
  );

  const analysis = s.result?.analysis ?? null;
  const useAi = s.useAi && aiReady === true;

  const autoBrief = useMemo(
    () => (analysis ? briefMarkdown(analysis, s.assumptions, { original: s.analyzedText }) : ""),
    [analysis, s.assumptions, s.analyzedText],
  );
  const autoMsg = useMemo(
    () => (analysis ? clientMessage(analysis, s.assumptions, s.msgLang, s.msgCount) : null),
    [analysis, s.assumptions, s.msgLang, s.msgCount],
  );
  const briefText = s.briefEdited ? s.briefText : autoBrief;
  const msgText = s.msgEdited ? s.msgText : autoMsg?.text ?? "";

  async function analyze() {
    if (s.text.trim().length < 3) return;
    setBusy(true);
    setSelected(null);
    try {
      const r = await runPipeline(s.text, {
        useAi,
        projectType: s.projectType === "auto" ? undefined : s.projectType,
        extraPrivate: s.extraPrivate,
        allowValues: s.allowValues,
        firewallTest,
        chatClient: s.chatClient,
      });
      update({
        result: r,
        analyzedText: s.text,
        msgLang: "en",
        assumptions: [],
        briefEdited: false,
        msgEdited: false,
        reply: "",
        changes: [],
      });
      setTimeout(() => reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } finally {
      setBusy(false);
    }
  }

  function setItems(fn: (items: ReviewItem[]) => ReviewItem[]) {
    setS((p) => {
      if (!p.result) return p;
      const a = finalize({ ...p.result.analysis, items: fn(p.result.analysis.items.map((i) => ({ ...i }))) });
      return { ...p, result: { ...p.result, analysis: a } };
    });
  }

  // "Not a contradiction" / "Undo": the freelancer has the last word on every flag.
  const toggleConflict = (id: string, resolved: boolean) =>
    setS((p) => {
      if (!p.result) return p;
      const conflicts = (p.result.analysis.conflicts ?? []).map((c) => (c.id === id ? { ...c, resolved } : c));
      return { ...p, result: { ...p.result, analysis: finalize({ ...p.result.analysis, conflicts }) } };
    });

  const updateItem = (id: string, patch: Partial<ReviewItem>) => setItems((items) => items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const deleteItem = (id: string) => {
    const it = analysis?.items.find((i) => i.id === id);
    const key = it?.slot ?? id;
    setItems((items) => items.filter((i) => i.id !== id));
    update({ assumptions: s.assumptions.filter((a) => a.slot !== key) });
  };
  const addItem = (status: Status) => {
    if (!newItem.trim()) return;
    setItems((items) => [
      ...items,
      { id: uid("u"), category: "other", title: newItem.trim(), detail: "", status, reason: "Added by you.", origin: "user", edited: true },
    ]);
    setNewItem("");
  };
  const assume = (item: ReviewItem) => update({ assumptions: [...s.assumptions, makeAssumption(item)] });

  function runReconcile() {
    if (!analysis || !autoMsg || !s.reply.trim()) return;
    const r = reconcile(analysis, s.assumptions, s.reply, autoMsg.questionOrder, autoMsg.assumptionOrder);
    setS((p) => ({
      ...p,
      result: p.result ? { ...p.result, analysis: r.analysis } : p.result,
      assumptions: r.assumptions,
      changes: r.changes,
      briefEdited: false,
      msgEdited: false,
    }));
  }

  function sampleReply(): string {
    if (!autoMsg || !analysis) return "";
    const lines: string[] = [];
    autoMsg.questionOrder.slice(0, 3).forEach((slot, i) => {
      const q = analysis.questions.find((x) => (x.slot ?? x.itemId) === slot);
      const opt = q?.options?.find((o) => !o.includes("___")) ?? q?.options?.[0];
      const answer = slot === "deadline" ? "by 15 Feb" : slot === "budget" ? "₹20,000" : opt;
      if (answer) lines.push(`${i + 1}. ${answer}`);
    });
    const pending = s.assumptions.filter((a) => a.status === "pending");
    autoMsg.assumptionOrder.forEach((id, n) => {
      const a = pending.find((x) => x.id === id);
      if (n === 0) lines.push(`A${n + 1} ok`);
      else if (a?.slot === "revisions") lines.push(`A${n + 1} no, I want 3 rounds`);
    });
    if (autoMsg.assumptionOrder.length > 1) lines.push("Baaki sab theek hai.");
    return lines.join("\n");
  }

  const byStatus = (st: Status) => analysis?.items.filter((i) => i.status === st) ?? [];

  const outTabs: { id: OutTab; label: string }[] = [
    { id: "brief", label: "Draft brief" },
    { id: "checklist", label: "Deliverables checklist" },
    { id: "message", label: "Client message" },
    { id: "questions", label: `Questions (${analysis?.questions.length ?? 0})` },
  ];

  // ---------- Dashboard numbers ----------
  const decisions = analysis ? analysis.stats.confirmed + analysis.stats.unclear + analysis.stats.missing : 0;
  const readiness = analysis && decisions ? { pct: Math.round((analysis.stats.confirmed / decisions) * 100), confirmed: analysis.stats.confirmed, total: decisions } : null;
  const verdict = analysis && !analysis.notRequest ? quoteVerdict(analysis, s.assumptions) : null;
  const openConflicts = analysis?.conflicts?.filter((c) => !c.resolved && c.kind !== "changed").length ?? 0;
  const pendingAssumptions = s.assumptions.filter((a) => a.status === "pending").length;
  const modeLabel = aiReady === null ? "Checking AI…" : aiReady ? "AI + code check" : "Works offline · no AI key needed";
  const navSteps: NavStep[] = [
    { id: "step-request", label: "Paste the request", hint: "A message or a WhatsApp chat", state: analysis ? "done" : "current" },
    { id: "step-review", label: "See what's missing", hint: "Clear, vague or never said", state: !analysis ? "locked" : s.changes.length ? "done" : "current" },
    { id: "step-brief", label: "Brief & questions", hint: "Copy and send to the client", state: !analysis ? "locked" : s.changes.length ? "done" : "todo" },
    { id: "step-reply", label: "Client's reply", hint: "Update the brief", state: !analysis ? "locked" : s.changes.length ? "done" : "todo" },
    { id: "step-scope", label: "Later messages", hint: "Spot extra work", state: !analysis ? "locked" : "todo" },
  ];
  const stats: Stat[] = analysis
    ? [
        { label: "Confirmed", value: analysis.stats.confirmed, caption: "Said clearly, in the client's words", tone: "emerald", icon: "✓" },
        { label: "Unclear", value: analysis.stats.unclear, caption: "Said, but vague", tone: "amber", icon: "?" },
        { label: "Missing", value: analysis.stats.missing, caption: "Never said, but needed", tone: "rose", icon: "!" },
        ...(openConflicts
          ? [{ label: "Contradictions", value: openConflicts, caption: "Ask these first", tone: "orange" as const, icon: "⚡" }]
          : []),
        {
          label: "Questions to ask",
          value: analysis.questions.length,
          caption: pendingAssumptions ? `${pendingAssumptions} default${pendingAssumptions > 1 ? "s" : ""} waiting for the client's OK` : "Most important first",
          tone: "slate",
          icon: "✉",
        },
      ]
    : [];

  return (
    <div className="min-h-screen bg-slate-100/70 lg:pl-64">
      <Sidebar steps={navSteps} readiness={readiness} mode={modeLabel} staticExport={STATIC_EXPORT} />
      {/* ---------- Top bar ---------- */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-3 lg:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">S</span>
            <div>
              <p className="text-base font-semibold leading-tight text-slate-900">Spec Sense</p>
              <p className="hidden text-xs text-slate-500 sm:block">Make sense of every client request</p>
            </div>
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="text-xs text-slate-500">Workspace / {analysis ? analysis.projectTypeLabel : "New brief"}</p>
            <p className="truncate text-sm font-semibold text-slate-900">
              {analysis ? `${analysis.projectTypeLabel} brief · ${analysis.language.label}` : "Turn a vague request into a verified brief"}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span
              className={`hidden rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset sm:inline-flex ${
                aiReady ? "bg-indigo-50 text-indigo-800 ring-indigo-200" : "bg-slate-100 text-slate-700 ring-slate-200"
              }`}
              title={aiReady ? "AI extraction available; every AI claim is still checked by code" : "Running the offline rule engine"}
            >
              {modeLabel}
            </span>
            <Link href="/how-it-works" prefetch={STATIC_EXPORT ? false : undefined} className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 lg:hidden">
              How it works
            </Link>
            <div className="relative">
              <Button size="sm" variant="secondary" onClick={() => setShowDrafts((v) => !v)}>
                Drafts{drafts.length ? ` (${drafts.length})` : ""}
              </Button>
              {showDrafts && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold">Saved in this browser only</p>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!s.text.trim()}
                      onClick={() => setDrafts(saveDraft(s.text.slice(0, 48) || "Untitled", s))}
                    >
                      Save current
                    </Button>
                  </div>
                  {drafts.length === 0 && <p className="text-xs text-slate-500">No saved drafts yet. Your current work is autosaved.</p>}
                  <ul className="max-h-72 space-y-1 overflow-auto">
                    {drafts.map((d) => (
                      <li key={d.id} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-slate-50">
                        <button
                          className="min-w-0 flex-1 text-left"
                          onClick={() => {
                            setS({ ...EMPTY, ...d.snapshot, msgLang: "en" });
                            setShowDrafts(false);
                          }}
                        >
                          <span className="block truncate text-sm text-slate-800">{d.title}</span>
                          <span className="text-[11px] text-slate-500">{new Date(d.savedAt).toLocaleString()}</span>
                        </button>
                        <Button size="sm" variant="danger" onClick={() => setDrafts(deleteDraft<Snapshot>(d.id))} title="Delete draft">
                          ✕
                        </Button>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 border-t border-slate-100 pt-2">
                    <Button size="sm" variant="ghost" onClick={() => { setS(EMPTY); setShowDrafts(false); }}>
                      Start a new brief
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 lg:px-8">
        {/* ---------- Step 1: input ---------- */}
        <Card className="scroll-mt-20 p-5" id="step-request">
          <StepHeader
            step={1}
            as="h1"
            title={<>Paste your client&apos;s message</>}
            description="Spec Sense shows what the client said clearly, what is vague and what is missing, and writes the questions to send back, before you quote a price."
          />
          <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-3 sm:gap-2" aria-label="How it works">
            {[
              ["1", "Paste the message", "A single message or a whole WhatsApp chat."],
              ["2", "See what's missing", "Clear, vague or never said, with the client's exact words."],
              ["3", "Send the questions", "Copy the brief and the questions for your client."],
            ].map(([n, t, d]) => (
              <li key={n} className="flex items-center gap-2.5 rounded-xl sm:items-start bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-200">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-bold text-white">{n}</span>
                <span>
                  <span className="block font-semibold text-slate-900">{t}</span>
                  <span className="hidden text-xs text-slate-600 sm:block">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={() => goTour(0)}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:from-indigo-500 hover:to-violet-500 sm:w-auto"
            >
              ▶ Take the 60-second tour
            </button>
            <button
              className="text-sm font-medium text-indigo-700 hover:underline"
              onClick={() => {
                setS({ ...EMPTY, ...buildDemo("en") });
                setTimeout(() => reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
              }}
            >
              See a fully worked example →
            </button>
          </div>
          {(() => {
            const MAIN = ["ps", "en", "chat-en", "conflicts-en"];
            const chip = (x: (typeof SAMPLES)[number]) => (
              <button
                key={x.id}
                onClick={() => update({ text: x.text, allowValues: [], extraPrivate: [], chatClient: undefined })}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
              >
                {x.label} <span className="text-slate-500">· {x.tag}</span>
              </button>
            );
            const rest = SAMPLES.filter((x) => !MAIN.includes(x.id));
            return (
              <div className="mt-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-medium text-slate-600">Or try an example:</span>
                  {MAIN.map((id) => SAMPLES.find((x) => x.id === id)).filter((x) => x !== undefined).map(chip)}
                </div>
                <details className="group mt-1.5">
                  <summary className="cursor-pointer select-none text-xs font-medium text-indigo-700 hover:underline">
                    More examples ({rest.length}), including Hinglish and Tanglish
                  </summary>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">{rest.map(chip)}</div>
                </details>
              </div>
            );
          })()}
          <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_320px]">
            <div>
              <label htmlFor="req" className="sr-only">Client request</label>
              <textarea
                id="req"
                value={s.text}
                onChange={(e) => update({ text: e.target.value })}
                rows={7}
                maxLength={20000}
                placeholder={"Paste the client's message here, e.g. “Build a modern website quickly”.\nEnglish, Hinglish or Tanglish all work. You can also paste a whole WhatsApp chat export."}
                className="w-full resize-y rounded-xl border border-slate-300 bg-white p-3.5 text-[15px] leading-relaxed text-slate-900 shadow-inner placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <Button variant="primary" onClick={analyze} disabled={busy || s.text.trim().length < 3}>
                  {busy ? "Reviewing…" : "Review request →"}
                </Button>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  Project type (optional)
                  <select
                    value={s.projectType}
                    onChange={(e) => update({ projectType: e.target.value as Snapshot["projectType"] })}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  >
                    <option value="auto">Detect automatically</option>
                    {PROJECT_TYPES.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </label>
                <span className="text-xs text-slate-500">{s.text.length}/20000</span>
              </div>
              {prepared.chat && prepared.parsed && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-emerald-950">
                  <p className="font-semibold">💬 WhatsApp chat detected</p>
                  <p className="mt-0.5 text-xs text-emerald-900">
                    {prepared.parsed.messages.filter((m) => m.speaker).length} messages from {prepared.parsed.speakers.length} people, {prepared.chat.from} – {prepared.chat.to}.
                    Only the client&apos;s own words count as evidence. Your messages, names and timestamps are never used as evidence and never sent to the AI.
                  </p>
                  <label className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    The client is
                    <select
                      aria-label="Which person in the chat is the client"
                      value={prepared.chat.client}
                      onChange={(e) => update({ chatClient: e.target.value })}
                      className="rounded-md border border-emerald-300 bg-white px-2 py-1 text-sm"
                    >
                      {prepared.parsed.speakers.map((x) => (
                        <option key={x.name} value={x.name}>
                          {x.name} ({x.messages} messages)
                        </option>
                      ))}
                    </select>
                    {!s.chatClient && <span className="text-emerald-800">(guessed from who is asking for things)</span>}
                  </label>
                  <VoiceNotes
                    notes={pendingVoiceNotes(s.text, prepared.parsed, prepared.chat.client)}
                    onInsert={(n, words) => update({ text: insertTranscript(s.text, n, words) })}
                  />
                </div>
              )}
            </div>

            {/* Privacy shield */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <span aria-hidden>🔒</span> Your client&apos;s details stay private
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Phone numbers, emails, UPI IDs and names are hidden on your device before any AI could see the text.
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {privacy.hits.length === 0 && <span className="text-xs text-slate-500">Nothing private detected.</span>}
                {privacy.hits.map((h, i) => {
                  const off = s.allowValues.includes(h.value);
                  return (
                    <button
                      key={`${h.value}-${i}`}
                      onClick={() => update({ allowValues: off ? s.allowValues.filter((v) => v !== h.value) : [...s.allowValues, h.value] })}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${off ? "bg-white text-slate-500 line-through ring-slate-200" : "bg-slate-800 text-white ring-slate-800"}`}
                      title={off ? "Will be sent as-is. Click to hide again." : "Hidden from the AI. Click to send as-is."}
                    >
                      {h.kind}: {h.value}
                    </button>
                  );
                })}
              </div>
              <form
                className="mt-2 flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (privateInput.trim()) update({ extraPrivate: [...s.extraPrivate, privateInput.trim()] });
                  setPrivateInput("");
                }}
              >
                <input
                  value={privateInput}
                  onChange={(e) => setPrivateInput(e.target.value)}
                  placeholder="Hide another word (e.g. shop name)"
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                  aria-label="Add a private word"
                />
                <Button size="sm" type="submit">Hide</Button>
              </form>
              <button className="mt-2 text-xs font-medium text-indigo-700 hover:underline" onClick={() => setShowRedacted((v) => !v)}>
                {showRedacted ? "Hide" : "Show"} exactly what the AI receives
              </button>
              {showRedacted && (
                <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap rounded-md bg-white p-2 text-[11px] text-slate-700 ring-1 ring-slate-200">
                  {redactedPreview || "—"}
                </pre>
              )}
              <details className="mt-3 border-t border-slate-200 pt-2" open={firewallTest || useAi || undefined}>
                <summary className="cursor-pointer select-none text-xs font-semibold text-slate-700">Advanced options</summary>
                <div className="mt-2 space-y-2">
                <Toggle
                  checked={useAi}
                  disabled={!aiReady}
                  onChange={(v) => update({ useAi: v })}
                  label="Use AI extraction"
                  hint={aiReady ? "Gemini reads the redacted text; code verifies every quote." : "Not configured here — the offline rule engine runs instead."}
                />
                <Toggle
                  checked={firewallTest}
                  onChange={setFirewallTest}
                  label="Firewall test"
                  hint="Plants 3 fake AI claims to show the quote check rejecting them."
                />
                </div>
              </details>
              <p className="mt-2 text-[11px] text-slate-500">{activeHits.length ? `${activeHits.length} private detail${activeHits.length > 1 ? "s" : ""} will be hidden.` : ""}</p>
            </div>
          </div>
        </Card>

        {/* ---------- Step 2: review ---------- */}
        {analysis && s.result && (
          <div ref={reviewRef} id="step-review" className="scroll-mt-20 space-y-4" aria-live="polite">
            {verdict && (
              <div
                role="status"
                aria-label="Quote verdict"
                className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-4 py-3 ring-1 ${
                  verdict.level === "ready"
                    ? "bg-emerald-50 text-emerald-950 ring-emerald-200"
                    : verdict.level === "almost"
                      ? "bg-amber-50 text-amber-950 ring-amber-200"
                      : "bg-rose-50 text-rose-950 ring-rose-200"
                }`}
              >
                <span className="text-lg" aria-hidden>
                  {verdict.level === "ready" ? "🟢" : verdict.level === "almost" ? "🟡" : "🔴"}
                </span>
                <p className="font-semibold">{verdict.label}</p>
                <p className="text-sm opacity-90">{verdict.detail}</p>
              </div>
            )}
            {!analysis.notRequest && <StatCards stats={stats} />}
            <Card className="p-4">
              <div className="flex flex-wrap items-end gap-2">
                <StepHeader step={2} title="Review: what's clear and what's not" />
                <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-800 ring-1 ring-inset ring-rose-200">
                  〰 {analysis.stats.vague} vague term{analysis.stats.vague === 1 ? "" : "s"}
                </span>
                <span className="ml-auto flex flex-wrap gap-2 text-xs text-slate-500">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">{analysis.projectTypeLabel}</span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">{analysis.language.label}</span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                    {analysis.mode === "ai" ? `AI (${analysis.model}) + code check` : "Checked offline"} · {s.result.ms} ms
                  </span>
                </span>
              </div>
              {analysis.warnings.map((w) => (
                <p key={w} className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">{w}</p>
              ))}
              {!!analysis.firewall?.length && (
                <details id="firewall-log" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-900 ring-1 ring-rose-200" open>
                  <summary className="cursor-pointer font-semibold">
                    Assumption firewall: {analysis.firewall.length} AI claim{analysis.firewall.length > 1 ? "s" : ""} rejected because the quoted words are not in the request
                  </summary>
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {analysis.firewall.map((f, i) => (
                      <li key={i}>
                        <strong>{f.title}</strong> — quoted “<span className="line-through">{f.quote || "nothing"}</span>” → {f.reason}; kept out of Confirmed.
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Card>

            {!analysis.notRequest && (
            <>
            <ConflictsPanel conflicts={analysis.conflicts ?? []} onToggle={toggleConflict} />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              {/* Original text with evidence */}
              <div className="lg:sticky lg:top-20 lg:self-start">
                <Card className="p-4" id="original-text">
                  <h3 className="text-sm font-semibold text-slate-900">{analysis.chat ? "Original chat" : "Original request"}</h3>
                  <p className="mb-2 text-xs text-slate-500">
                    <span className="rounded bg-emerald-100 px-1 text-emerald-900">green</span> = clear,{" "}
                    <span className="rounded bg-amber-100 px-1 text-amber-900">amber</span> = unclear,{" "}
                    <span className="underline decoration-rose-500 decoration-wavy">wavy</span> = vague word,{" "}
                    <span className="rounded bg-slate-800 px-1 text-white">🔒</span> = private, hidden
                    {analysis.chat && (
                      <>
                        , <span className="text-slate-500">grey</span> = not {analysis.chat.client}&apos;s words (never evidence)
                      </>
                    )}
                    . Click a highlight to find its item.
                  </p>
                  <div tabIndex={0} role="region" aria-label={analysis.chat ? "Original chat with highlights" : "Original request with highlights"} className="max-h-[50vh] overflow-auto rounded-lg bg-slate-50 p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
                    <HighlightedText
                      text={s.analyzedText}
                      items={analysis.items}
                      vague={analysis.vague}
                      redaction={s.result.redaction}
                      keep={analysis.chat?.clientSpans}
                      selectedId={selected}
                      onSelect={(id) => {
                        setSelected(id);
                        document.getElementById(`item-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                    />
                  </div>
                  {analysis.vague.length > 0 && (
                    <div className="mt-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Vague terms</h4>
                      <ul className="mt-1 space-y-1">
                        {analysis.vague.map((v, i) => (
                          <li key={i} className="text-xs text-slate-700">
                            <span className={`mr-1 rounded px-1.5 py-0.5 font-semibold ${v.resolved ? "bg-slate-100 text-slate-600 line-through" : "bg-rose-50 text-rose-800"}`}>
                              {v.term}
                            </span>
                            {v.lang !== "en" && <span className="mr-1 text-[10px] uppercase text-slate-500">{v.lang === "hi" ? "Hinglish" : "Tanglish"}</span>}
                            {v.resolved ? "Settled by a date in the same sentence." : v.why}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              </div>

              {/* Item columns */}
              <div className="space-y-4">
                {(["unclear", "missing", "confirmed"] as Status[]).map((st) => {
                  const list = byStatus(st);
                  const heading = {
                    confirmed: "Confirmed: said clearly (the client's exact words)",
                    unclear: "Unclear: the client said it, but it can mean different things",
                    missing: "Missing: never said, but you need it to price the work",
                  }[st];
                  return (
                    <Card key={st} className="p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <StatusPill status={st} count={list.length} />
                        <h3 className="text-sm font-medium text-slate-700">{heading}</h3>
                      </div>
                      {list.length === 0 && <p className="text-sm text-slate-500">None.</p>}
                      <div className="grid gap-2.5 xl:grid-cols-2">
                        {list.map((it) => (
                          <div id={`item-${it.id}`} key={it.id} className="scroll-mt-24">
                            <ItemCard
                              item={it}
                              selected={selected === it.id}
                              hasAssumption={s.assumptions.some((a) => a.slot === (it.slot ?? it.id))}
                              question={analysis.questions.find((q) => q.itemId === it.id || (!!it.slot && q.slot === it.slot))?.text}
                              onSelect={() => setSelected(it.id)}
                              onChange={(p) => updateItem(it.id, p)}
                              onDelete={() => deleteItem(it.id)}
                              onAssume={() => assume(it)}
                            />
                          </div>
                        ))}
                      </div>
                    </Card>
                  );
                })}
                <Card className="p-4">
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      addItem("unclear");
                    }}
                  >
                    <input
                      value={newItem}
                      onChange={(e) => setNewItem(e.target.value)}
                      placeholder="Add something you know from a call (e.g. Needs Tamil + English)"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      aria-label="New item"
                    />
                    <Button onClick={() => addItem("confirmed")} disabled={!newItem.trim()}>Add as confirmed</Button>
                    <Button type="submit" disabled={!newItem.trim()}>Add as unclear</Button>
                  </form>
                </Card>
              </div>
            </div>

            {/* Assumption register */}
            <Card className="p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">Defaults you propose</h3>
                <p className="text-xs text-slate-500">
                  Small decisions you can suggest instead of asking. They count only after the client says OK in their reply.
                </p>
              </div>
              {s.assumptions.length === 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <p className="text-sm text-slate-500">None yet. Click “＋ Default” on any unclear or missing item, or</p>
                  <Button
                    size="sm"
                    onClick={() =>
                      update({
                        assumptions: [
                          ...s.assumptions,
                          ...analysis.items
                            .filter((i) => i.status !== "confirmed" && !s.assumptions.some((a) => a.slot === (i.slot ?? i.id)))
                            .filter((i) => ["revisions", "acceptance", "hosting", "formats", "refresh", "video_format", "f:online_order"].includes(i.slot ?? ""))
                            .map((i) => makeAssumption(i)),
                        ],
                      })
                    }
                  >
                    Suggest safe defaults
                  </Button>
                </div>
              ) : (
                <ol className="mt-3 space-y-2">
                  {s.assumptions.map((a, n) => (
                    <li key={a.id} className="flex flex-wrap items-start gap-2 rounded-lg border border-slate-200 p-2.5">
                      <span className="mt-1 text-xs font-bold text-slate-500">A{n + 1}</span>
                      <textarea
                        value={a.text}
                        rows={1}
                        disabled={a.status !== "pending"}
                        onChange={(e) => update({ assumptions: s.assumptions.map((x) => (x.id === a.id ? { ...x, text: e.target.value } : x)) })}
                        className="min-w-0 flex-1 resize-y rounded-md border border-slate-200 px-2 py-1 text-sm disabled:bg-slate-50"
                        aria-label={`Assumption A${n + 1}`}
                      />
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                          a.status === "approved"
                            ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                            : a.status === "rejected"
                              ? "bg-rose-50 text-rose-800 ring-rose-200"
                              : "bg-violet-50 text-violet-800 ring-violet-200"
                        }`}
                      >
                        {a.status === "approved" ? "✓ Approved by client" : a.status === "rejected" ? "✕ Rejected by client" : "⏳ Assumed: awaiting approval"}
                      </span>
                      {a.status === "pending" && (
                        <Button size="sm" variant="danger" onClick={() => update({ assumptions: s.assumptions.filter((x) => x.id !== a.id) })}>
                          ✕
                        </Button>
                      )}
                      {a.replyQuote && <p className="w-full pl-7 text-xs text-slate-500">Client said: “{a.replyQuote}”</p>}
                    </li>
                  ))}
                </ol>
              )}
            </Card>

            {/* ---------- Step 3: outputs ---------- */}
            <Card className="scroll-mt-20 p-4" id="step-brief">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <StepHeader step={3} title={<>Brief, checklist &amp; client message</>} />
                <Tabs tabs={outTabs} value={tab} onChange={setTab} />
              </div>

              {tab === "brief" && (
                <div className="mt-4">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Tabs
                      tabs={[
                        { id: "preview", label: "Preview" },
                        { id: "edit", label: "✎ Edit" },
                      ]}
                      value={briefView}
                      onChange={setBriefView}
                    />
                    <span className="text-xs text-slate-500">
                      {s.briefEdited ? "Edited by you — review changes won't overwrite it." : "Built only from confirmed items; everything else says “To be confirmed”."}
                    </span>
                    <span className="ml-auto flex flex-wrap gap-2">
                      {s.briefEdited && (
                        <Button size="sm" variant="ghost" onClick={() => update({ briefEdited: false })}>
                          ↺ Regenerate
                        </Button>
                      )}
                      <CopyButton getText={() => briefText} label="Copy markdown" size="sm" />
                      <CopyButton getText={() => toPlainText(briefText)} label="Copy plain text" size="sm" />
                      <Button
                        size="sm"
                        onClick={() => {
                          const blob = new Blob([briefText], { type: "text/markdown" });
                          const a = document.createElement("a");
                          a.href = URL.createObjectURL(blob);
                          a.download = "project-brief.md";
                          a.click();
                          URL.revokeObjectURL(a.href);
                        }}
                      >
                        ⤓ Download .md
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setBriefView("preview");
                          setTimeout(printBrief, 60);
                        }}
                      >
                        ⎙ Save as PDF
                      </Button>
                    </span>
                  </div>
                  {briefView === "edit" ? (
                    <textarea
                      value={briefText}
                      onChange={(e) => update({ briefText: e.target.value, briefEdited: true })}
                      rows={24}
                      className="w-full rounded-xl border border-slate-300 p-3 font-mono text-[13px] leading-relaxed"
                      aria-label="Edit brief"
                    />
                  ) : (
                    <div id="brief-print" className="rounded-xl border border-slate-200 bg-white p-5">
                      <Markdown source={briefText} />
                    </div>
                  )}
                </div>
              )}

              {tab === "checklist" && (
                <div className="mt-4">
                  <div className="mb-2 flex justify-end">
                    <CopyButton
                      size="sm"
                      getText={() =>
                        deliverablesChecklist(analysis, s.assumptions)
                          .map((r) => `${r.done ? "☑" : "☐"} ${r.title}: ${r.text}`)
                          .join("\n")
                      }
                    />
                  </div>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {deliverablesChecklist(analysis, s.assumptions).map((r) => (
                      <li key={r.id} className="flex items-start gap-3 px-4 py-2.5">
                        <span
                          aria-hidden
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border text-xs ${r.done ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300"}`}
                        >
                          {r.done ? "✓" : ""}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900">{r.title}</p>
                          <p className={`text-sm ${r.done ? "text-slate-700" : "text-slate-500 italic"}`}>{r.text}</p>
                        </div>
                        <StatusPill status={r.status} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tab === "message" && autoMsg && (
                <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_260px]">
                  <div>
                    <textarea
                      value={msgText}
                      onChange={(e) => update({ msgText: e.target.value, msgEdited: true })}
                      rows={18}
                      className="w-full rounded-xl border border-slate-300 p-3 text-sm leading-relaxed"
                      aria-label="Client message"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <CopyButton getText={() => msgText} label="Copy message" variant="primary" />
                      <a
                        className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-emerald-800 ring-1 ring-inset ring-emerald-300 hover:bg-emerald-50"
                        href={`https://wa.me/?text=${encodeURIComponent(msgText)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open in WhatsApp
                      </a>
                      {s.msgEdited && (
                        <Button variant="ghost" onClick={() => update({ msgEdited: false })}>↺ Regenerate</Button>
                      )}
                    </div>
                    <AnswerLinkPanel greeting={autoMsg.greeting} questions={autoMsg.questions} assumptions={autoMsg.assumptionTexts} />
                  </div>
                  <div className="space-y-4 rounded-xl bg-slate-50 p-3">
                    <label className="block text-sm font-medium text-slate-800">
                      Questions to ask: {s.msgCount}
                      <input
                        type="range"
                        min={3}
                        max={10}
                        value={s.msgCount}
                        onChange={(e) => update({ msgCount: Number(e.target.value), msgEdited: false })}
                        className="mt-1 w-full accent-indigo-600"
                      />
                    </label>
                    <p className="text-xs text-slate-500">
                      Most important first: what blocks a price, then what blocks starting, then what risks rework. Items covered by an assumption are sent as “A1, A2…” for quick approval instead.
                    </p>
                  </div>
                </div>
              )}

              {tab === "questions" && (
                <ol className="mt-4 space-y-2">
                  {analysis.questions.map((q, n) => (
                    <li key={q.id} className="flex gap-3 rounded-xl border border-slate-200 p-3">
                      <span className="mt-0.5 text-sm font-bold text-slate-500">{n + 1}</span>
                      <div className="flex-1">
                        <p className="text-sm text-slate-900">{q.text}</p>
                        {q.options && <p className="mt-0.5 text-xs text-slate-500">Options: {q.options.join(" · ")}</p>}
                      </div>
                      <div className="text-right">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            q.priority === "high" ? "bg-rose-100 text-rose-800" : q.priority === "medium" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {q.priority}
                        </span>
                        <p className="mt-1 text-[11px] text-slate-500">{q.why}</p>
                      </div>
                    </li>
                  ))}
                  {analysis.questions.length === 0 && <p className="text-sm text-slate-500">Everything is confirmed — no questions left.</p>}
                </ol>
              )}
            </Card>

            {/* ---------- Step 4: reconcile ---------- */}
            <Card className="scroll-mt-20 p-4" id="step-reply">
              <StepHeader
                step={4}
                title={<>Paste the client&apos;s reply</>}
                description={<>When the client answers, paste their reply here. An answer counts only if the client&apos;s exact words are in the reply. Short replies work, like “1. 5 pages”, “A2 ok” or “Deadline is 15 Feb”.</>}
              />
              <div className="mt-3 grid gap-4 lg:grid-cols-2">
                <div>
                  <textarea
                    value={s.reply}
                    onChange={(e) => update({ reply: e.target.value })}
                    rows={6}
                    placeholder={"1. 3–5 pages\n2. by 15 Feb\nA1 ok"}
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                    aria-label="Client reply"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button variant="primary" onClick={runReconcile} disabled={!s.reply.trim()}>
                      Update the brief from this reply
                    </Button>
                    <Button variant="ghost" onClick={() => update({ reply: sampleReply() })}>
                      Fill a sample reply
                    </Button>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-sm font-semibold text-slate-800">What changed</p>
                  {s.changes.length === 0 ? (
                    <p className="mt-1 text-sm text-slate-500">Nothing yet.</p>
                  ) : (
                    <ul className="mt-1 space-y-1.5">
                      {s.changes.map((c, i) => (
                        <li key={i} className="text-sm">
                          <span
                            className={`mr-1.5 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                              c.kind === "approved" || c.kind === "answered"
                                ? "bg-emerald-100 text-emerald-800"
                                : c.kind === "rejected"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {c.kind}
                          </span>
                          <strong>{c.title}</strong> — “{c.quote}”
                          {c.kind !== "answered" && <span className="text-slate-500"> ({c.detail})</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Card>
            {!analysis.notRequest && (
              <ScopeCheck analysis={analysis} baseText={s.reply ? `${s.analyzedText}\n\n${s.reply}` : s.analyzedText} assumptions={s.assumptions} />
            )}
            </>
            )}
          </div>
        )}

        {!analysis && (
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ["🛡", "Code checks every quote", "An AI suggestion becomes “Confirmed” only if its quote is found word-for-word in the request. Otherwise it is downgraded."],
              ["💬", "Hinglish, Tanglish & WhatsApp chats", "Paste mixed-language messages or a whole chat export. Evidence stays in the client's own words with an English gloss."],
              ["✅", "Assumptions need approval", "Propose defaults the client approves line by line (“A2 ok”). Nothing guessed is ever shown as agreed."],
            ].map(([icon, t, d]) => (
              <Card key={t} className="p-4">
                <span aria-hidden className="mb-2 grid h-8 w-8 place-items-center rounded-lg bg-indigo-50 text-base ring-1 ring-inset ring-indigo-100">{icon}</span>
                <p className="text-sm font-semibold text-slate-900">{t}</p>
                <p className="mt-1 text-sm text-slate-600">{d}</p>
              </Card>
            ))}
          </div>
        )}
      </main>
      {tourStep !== null && <Tour
          step={tourStep}
          onStep={goTour}
          onClose={() => setTourStep(null)}
          onFinish={() => {
            setTourStep(null);
            setS(EMPTY);
            window.scrollTo({ top: 0, behavior: "smooth" });
            setTimeout(() => (document.querySelector("[aria-label='Client request']") as HTMLTextAreaElement | null)?.focus(), 400);
          }}
        />}
      <footer className="mx-auto max-w-[1400px] px-4 pb-8 pt-2 text-xs text-slate-600 lg:px-8">
        Spec Sense — built by Dhakshin N (team IntelliBuild) for CodeUnited India 2026 (problem statement: BriefReady – Project Brief Review). Drafts are stored only in your browser. A draft brief is a starting point for a conversation with your client, not a contract.
      </footer>
    </div>
  );
}

/** Print only the brief (the browser's print dialog offers "Save as PDF"), from a hidden frame so the rest of the page adds no blank pages. */
function printBrief() {
  const el = document.getElementById("brief-print");
  if (!el) return;
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map((n) => n.outerHTML)
    .join("");
  doc.open();
  doc.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>Project brief</title>${styles}` +
      `<style>@page{margin:16mm}body{background:#fff}#brief-print{border:0!important;padding:0!important}</style></head>` +
      `<body>${el.outerHTML}<p style="margin-top:24px;font:11px system-ui;color:#64748b">Made with Spec Sense · every confirmed item quotes the client's own words.</p></body></html>`,
  );
  doc.close();
  const go = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  };
  // Wait for the stylesheets to load in the frame.
  setTimeout(go, 300);
}
