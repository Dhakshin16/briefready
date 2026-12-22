// A fully worked example (review → assumptions → client reply), built with the
// same offline engine the app uses. Opened with ?demo=<sampleId>.

import { analyzeRules } from "@/lib/engine/analyze";
import { makeAssumption } from "@/lib/engine/assumptions";
import { clientMessage, messageLangFor } from "@/lib/engine/brief";
import { reconcile } from "@/lib/engine/reconcile";
import { mergeAi } from "@/lib/engine/merge";
import { plantedFakes, prepareInput, privacyScan } from "@/lib/pipeline";
import { SAMPLES } from "@/lib/samples";

const SAFE = ["revisions", "acceptance", "hosting", "formats", "refresh", "video_format", "f:online_order"];

export function buildDemo(sampleId: string, opts: { stage?: string | null; firewall?: boolean } = {}) {
  const sample = SAMPLES.find((x) => x.id === sampleId) ?? SAMPLES.find((x) => x.id === "en")!;
  const text = sample.text;
  const t0 = performance.now();
  const { input, chat, names } = prepareInput(text);
  const { redaction } = privacyScan(input, names);
  const first = opts.firewall
    ? { ...mergeAi(redaction, { projectType: "generic", summary: "", vagueTerms: [], items: plantedFakes(redaction) }, { chat }), mode: "offline" as const }
    : analyzeRules(input, { chat });
  if (opts.stage === "review") {
    return {
      text,
      analyzedText: text,
      result: { analysis: first, redaction, ms: Math.round(performance.now() - t0) },
      msgLang: messageLangFor(first.language),
      assumptions: [],
      reply: "",
      changes: [],
      briefEdited: false,
      msgEdited: false,
    };
  }
  const assumptions = first.items.filter((i) => i.status !== "confirmed" && SAFE.includes(i.slot ?? "")).map((i) => makeAssumption(i));
  const msg = clientMessage(first, assumptions, "en", 5);

  // A realistic short reply: answers the first two questions and approves assumptions.
  const lines: string[] = [];
  msg.questionOrder.slice(0, 3).forEach((slot, i) => {
    const q = first.questions.find((x) => (x.slot ?? x.itemId) === slot);
    const answer =
      slot === "deadline" ? "by 15 Feb" : slot === "budget" ? "₹20,000" : slot === "pages" ? "5 pages" : q?.options?.find((o) => !o.includes("___"));
    if (answer) lines.push(`${i + 1}. ${answer}`);
  });
  if (assumptions.length) lines.push("A1 ok");
  const revIdx = assumptions.findIndex((a) => a.slot === "revisions");
  if (revIdx > 0) lines.push(`A${revIdx + 1} no, I want 3 rounds`);
  if (assumptions.length > 1) lines.push(sample.tag === "English" ? "Everything else is fine." : "Baaki sab theek hai.");
  const reply = lines.join("\n");

  const r = reconcile(first, assumptions, reply, msg.questionOrder, msg.assumptionOrder);
  return {
    text,
    analyzedText: text,
    result: { analysis: r.analysis, redaction, ms: Math.round(performance.now() - t0) },
    msgLang: messageLangFor(first.language),
    assumptions: r.assumptions,
    reply,
    changes: r.changes,
    briefEdited: false,
    msgEdited: false,
  };
}
