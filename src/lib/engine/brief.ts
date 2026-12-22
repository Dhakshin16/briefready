// Output builders: the draft brief, the deliverables checklist and the
// ready-to-send client message. The brief uses ONLY confirmed items;
// everything else is written as "To be confirmed".

import type { Analysis, Assumption, Question, ReviewItem } from "./types";
import { getProjectType } from "./checklists";
import { unverifiedAi } from "./analyze";

export const TBC = "To be confirmed";

const DELIVERABLE_CATS = new Set(["deliverable", "feature", "content", "technical", "design"]);

export interface ChecklistRow {
  id: string;
  title: string;
  done: boolean;
  text: string;
  status: ReviewItem["status"];
  assumed?: boolean;
}

export function deliverablesChecklist(a: Analysis, assumptions: Assumption[] = []): ChecklistRow[] {
  return a.items
    .filter((i) => DELIVERABLE_CATS.has(i.category) && !i.excluded && !unverifiedAi(i))
    .map((i) => {
      const asm = assumptions.find((x) => x.slot === (i.slot ?? i.id) && x.status === "pending");
      return {
        id: i.id,
        title: i.title,
        done: i.status === "confirmed",
        status: i.status,
        assumed: !!asm,
        text: i.status === "confirmed" ? i.detail || i.evidence?.quote || i.title : asm ? `${TBC} (assumed: ${asm.text})` : TBC,
      };
    });
}

function confirmedBy(a: Analysis, slot: string): ReviewItem | undefined {
  return a.items.find((i) => i.slot === slot && i.status === "confirmed");
}

function line(i: ReviewItem) {
  const q = i.evidence?.verified ? ` — “${i.evidence.quote}”${i.evidence.source === "reply" ? " (client reply)" : ""}` : "";
  const g = i.gloss ? ` [gloss: ${i.gloss}]` : "";
  return `- **${i.title}:** ${i.detail || i.evidence?.quote || ""}${q}${g}`;
}

export interface BriefOptions {
  original: string;
  title?: string;
}

export function briefMarkdown(a: Analysis, assumptions: Assumption[], opts: BriefOptions): string {
  const confirmed = a.items.filter((i) => i.status === "confirmed" && !i.excluded);
  const excluded = a.items.filter((i) => i.excluded);
  // AI claims that failed the quote check stay in the review screen only: their words are not the client's.
  const unclear = a.items.filter((i) => i.status === "unclear" && !unverifiedAi(i));
  const missing = a.items.filter((i) => i.status === "missing");
  const pending = assumptions.filter((x) => x.status === "pending");
  const approved = assumptions.filter((x) => x.status === "approved");
  const out: string[] = [];
  out.push(`# ${opts.title || `${a.projectTypeLabel} project brief`} (draft)`);
  out.push(
    `_${a.stats.confirmed} confirmed · ${a.stats.unclear} unclear · ${a.stats.missing} missing · language: ${a.language.label} · prepared with Spec Sense_`,
  );
  out.push("");
  if (a.chat) {
    // A chat export: quote only the client's own messages, with when each was sent.
    out.push("## Original request (client's messages)");
    out.push(a.chat.clientSpans.map((m) => `> [${m.when}${m.voice ? " · voice note, transcribed" : ""}] ${opts.original.slice(m.start, m.end).replace(/\n/g, " ").trim()}`).join("\n"));
  } else {
    out.push("## Original request");
    out.push(opts.original.split("\n").map((l) => `> ${l}`).join("\n"));
  }
  out.push("");
  const changed = (a.conflicts ?? []).filter((c) => c.kind === "changed");
  const open = (a.conflicts ?? []).filter((c) => !c.resolved && c.kind !== "changed");
  const settled = (a.conflicts ?? []).filter((c) => c.resolved && c.answer && c.kind !== "changed");
  if (a.chat) {
    out.push("## Source");
    out.push(
      `WhatsApp chat, ${a.chat.from} – ${a.chat.to} (${a.chat.days} day${a.chat.days > 1 ? "s" : ""}). Evidence is taken only from the client's ${a.chat.clientMessages} messages; the other ${a.chat.otherMessages} messages are context only.`,
    );
    out.push("");
  }
  if (changed.length) {
    out.push("## Changes during the chat (latest message used)");
    for (const c of changed) out.push(`- **${c.title}:** ~~“${c.a.quote}”~~ (${c.aWhen}) → **“${c.b.quote}”** (${c.bWhen})`);
    out.push("");
  }
  if (open.length || settled.length) {
    out.push("## Contradictions in the request");
    for (const c of open) out.push(`- ⚠ **${c.title}:** “${c.a.quote}” ↔ “${c.b.quote}” — to be resolved with the client.`);
    for (const c of settled) out.push(`- ✓ **${c.title}:** “${c.a.quote}” ↔ “${c.b.quote}” — settled by the client: “${c.answer}”`);
    out.push("");
  }
  out.push("## Summary");
  const deliverables = a.items.filter((i) => i.category === "deliverable" && i.status === "confirmed" && !i.slot);
  out.push(`- **Project:** ${deliverables.length ? deliverables.map((d) => d.title).join(" + ") : TBC}`);
  out.push(`- **Deadline:** ${confirmedBy(a, "deadline")?.detail ?? TBC}`);
  out.push(`- **Budget:** ${confirmedBy(a, "budget")?.detail ?? TBC}`);
  out.push(`- **Content provided by:** ${confirmedBy(a, "content")?.detail ?? confirmedBy(a, "footage")?.detail ?? TBC}`);
  out.push(`- **Definition of done:** ${confirmedBy(a, "acceptance")?.detail ?? TBC}`);
  out.push("");
  out.push("## Confirmed requirements");
  out.push(confirmed.length ? confirmed.map(line).join("\n") : `- ${TBC}`);
  out.push("");
  if (excluded.length) {
    out.push("## Out of scope (the client said not needed)");
    out.push(excluded.map((i) => `- ${i.title.replace(/: not needed$/, "")}${i.evidence?.verified ? ` — “${i.evidence.quote}”` : ""}`).join("\n"));
    out.push("");
  }
  out.push("## Deliverables checklist");
  for (const r of deliverablesChecklist(a, assumptions)) out.push(`- [${r.done ? "x" : " "}] **${r.title}:** ${r.text}`);
  out.push("");
  if (unclear.length) {
    out.push("## Unclear — needs the client's answer");
    for (const i of unclear) {
      const q = i.evidence ? `“${i.evidence.quote}”` : "";
      out.push(`- **${i.title}:** ${q} — ${i.reason}${i.downgraded ? " _(AI claim failed quote check)_" : ""}`);
    }
    out.push("");
  }
  if (missing.length) {
    out.push("## Missing — not mentioned at all");
    for (const i of missing) out.push(`- **${i.title}:** ${TBC}`);
    out.push("");
  }
  if (pending.length || approved.length) {
    out.push("## Assumption register");
    assumptions.forEach((x, n) => {
      const label =
        x.status === "approved"
          ? `Approved by client — “${x.replyQuote}”`
          : x.status === "rejected"
            ? `Rejected by client — “${x.replyQuote}”`
            : "Assumed: awaiting client approval";
      out.push(`- A${n + 1}. ${x.text} — _${label}_`);
    });
    out.push("");
  }
  const qs = a.questions;
  if (qs.length) {
    out.push("## Questions for the client (most important first)");
    qs.forEach((q, n) => out.push(`${n + 1}. ${q.text} _(${q.priority} — ${q.why})_`));
  }
  return out.join("\n");
}

export type MessageLang = "en" | "hi" | "ta";

/** The client message (and answer page) default to the client's own style: Hinglish for Hinglish, Tanglish for Tanglish. */
export function messageLangFor(l: { label: string; hi: number; ta: number }): MessageLang {
  if (/^(?:Tanglish|Tamil)/.test(l.label)) return "ta";
  if (/^(?:Hinglish|Hindi)/.test(l.label)) return "hi";
  return "en";
}

const COPY: Record<MessageLang, { hi: (what: string) => string; ask: string; assume: string; reply: string; thanks: string }> = {
  en: {
    hi: (w) => `Hi! Thanks for reaching out about the ${w}.`,
    ask: "Before I share the price and timeline, could you confirm a few things?",
    assume: "To save time, I'll go ahead with these unless you say otherwise:",
    reply: "You can reply in short, like:",
    thanks: "Thank you!",
  },
  hi: {
    hi: (w) => `Namaste! ${w} ke baare mein message karne ke liye thank you.`,
    ask: "Price aur timeline batane se pehle, please yeh kuch cheezein confirm kar dijiye:",
    assume: "Time bachane ke liye, agar aap kuch alag nahi bolte toh main yeh maan ke chalunga:",
    reply: "Aap short mein aise reply kar sakte hain:",
    thanks: "Dhanyavaad!",
  },
  ta: {
    hi: (w) => `Vanakkam! ${w} pathi message pannathuku nandri.`,
    ask: "Price, timeline solradhuku munnadi, konjam details confirm pannunga:",
    assume: "Neenga vera edhuvum sollalana, idha vechu start pannuren:",
    reply: "Ippadi short-ah reply pannalaam:",
    thanks: "Nandri!",
  },
};

export function clientMessage(
  a: Analysis,
  assumptions: Assumption[],
  lang: MessageLang = "en",
  maxQuestions = 5,
): {
  text: string;
  questionOrder: string[];
  assumptionOrder: string[];
  /** The same questions and assumptions as structured data, in the same order (for the client answer link). */
  greeting: string;
  questions: { text: string; options: string[] }[];
  assumptionTexts: string[];
} {
  const type = getProjectType(a.projectType);
  const c = COPY[lang];
  const pending = assumptions.filter((x) => x.status === "pending");
  const assumedSlots = new Set(pending.map((x) => x.slot));
  const qs: Question[] = a.questions.filter((q) => !assumedSlots.has(q.slot ?? q.itemId ?? "")).slice(0, maxQuestions);
  const out: string[] = [];
  const names = a.items.filter((i) => i.category === "deliverable" && !i.slot && i.status === "confirmed").map((i) => i.title.toLowerCase());
  out.push(c.hi(names.length ? names.join(" and ") : type.deliverable.toLowerCase()));
  out.push(c.ask);
  out.push("");
  qs.forEach((q, n) => {
    out.push(`${n + 1}. ${q.text}`);
    if (q.options?.length) out.push(`   (e.g. ${q.options.join(" / ")})`);
  });
  if (pending.length) {
    out.push("");
    out.push(c.assume);
    pending.forEach((x, n) => out.push(`A${n + 1}. ${x.text}`));
  }
  out.push("");
  const sample = [
    qs[0] ? `1. ${qs[0].options?.[1] ?? "…"}` : "",
    qs[1] ? `2. ${qs[1].options?.[0] ?? "…"}` : "",
    pending[0] ? "A1 ok" : "",
    pending[1] ? "A2 no, …" : "",
  ].filter(Boolean);
  if (sample.length) {
    out.push(c.reply);
    out.push(sample.join("\n"));
    out.push("");
  }
  out.push(c.thanks);
  return {
    text: out.join("\n"),
    questionOrder: qs.map((q) => q.slot ?? q.itemId ?? ""),
    assumptionOrder: pending.map((x) => x.id),
    greeting: out[0],
    questions: qs.map((q) => ({ text: q.text, options: q.options ?? [] })),
    assumptionTexts: pending.map((x) => x.text),
  };
}
