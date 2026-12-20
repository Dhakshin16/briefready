// Browser-side pipeline: redact → (AI extract on the server) → verify + merge here.
// Verification runs in the browser, so even our own server cannot slip an
// unverified "fact" into the brief.

import { analyzeRules } from "@/lib/engine/analyze";
import { mergeAi } from "@/lib/engine/merge";
import { detectPii, redact, type PiiHit, type Redaction } from "@/lib/engine/redact";
import { AiResult, type AiResultT } from "@/lib/engine/ai-schema";
import type { Analysis, ProjectTypeId } from "@/lib/engine/types";

export interface PipelineOptions {
  useAi: boolean;
  projectType?: ProjectTypeId;
  extraPrivate?: string[];
  /** PII values the user chose NOT to redact. */
  allowValues?: string[];
  /** Adds planted fake AI claims so the quote check can be seen working. */
  firewallTest?: boolean;
}

export interface PipelineResult {
  analysis: Analysis;
  redaction: Redaction;
  ms: number;
}

export function privacyScan(text: string, extraPrivate: string[] = [], allowValues: string[] = []): { hits: PiiHit[]; redaction: Redaction } {
  const hits = detectPii(text, extraPrivate).filter((h) => !allowValues.includes(h.value));
  return { hits, redaction: redact(text, hits) };
}

export function plantedFakes(red: Redaction): AiResultT["items"] {
  return [
    {
      slot: "budget",
      category: "budget",
      title: "Budget (planted test claim)",
      detail: "₹50,000 budget agreed",
      status: "confirmed",
      quote: "budget is ₹50,000",
      gloss: null,
      reason: "Planted by the firewall test.",
    },
    {
      slot: "other",
      category: "feature",
      title: "Payment gateway (planted test claim)",
      detail: "Integrate Razorpay",
      status: "confirmed",
      quote: "integrate Razorpay payments",
      gloss: null,
      reason: "Planted by the firewall test.",
    },
    {
      slot: "other",
      category: "deliverable",
      title: "Translated quote (planted test claim)",
      detail: "Client wants it quickly",
      status: "confirmed",
      // A translation of real words is still not a quote.
      quote: red.redacted.toLowerCase().includes("jaldi") ? "needs it quickly" : "the client needs this delivered fast",
      gloss: null,
      reason: "Planted by the firewall test.",
    },
  ];
}

export async function runPipeline(text: string, opts: PipelineOptions): Promise<PipelineResult> {
  const t0 = performance.now();
  const { redaction } = privacyScan(text, opts.extraPrivate, opts.allowValues);
  let ai: AiResultT | null = null;
  let model: string | undefined;
  const warnings: string[] = [];

  if (opts.useAi) {
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: redaction.redacted, projectType: opts.projectType }),
      });
      const data = await res.json();
      if (data.ok) {
        const parsed = AiResult.safeParse(data.result);
        if (parsed.success) {
          ai = parsed.data;
          model = data.model;
          if (Array.isArray(data.fellBackFrom) && data.fellBackFrom.length)
            warnings.push(`Answered by ${data.model}: ${data.fellBackFrom.join(", ")} was unavailable (quota or access), so the next model in the chain was used.`);
        } else warnings.push("The AI reply did not match the expected format, so offline rules were used.");
      } else {
        warnings.push(`AI unavailable (${data.error ?? res.status}). Offline rules were used instead — every result below is still verified.`);
      }
    } catch {
      warnings.push("Could not reach the AI service. Offline rules were used instead.");
    }
  }

  let analysis: Analysis;
  if (ai || opts.firewallTest) {
    const base: AiResultT = ai ?? { projectType: "generic", summary: "", items: [], vagueTerms: [] };
    if (opts.firewallTest) base.items = [...base.items, ...plantedFakes(redaction)];
    analysis = mergeAi(redaction, base, { model, projectType: opts.projectType });
    if (!ai) analysis.mode = "offline";
  } else {
    analysis = analyzeRules(text, { projectType: opts.projectType });
  }
  analysis.warnings = [...warnings, ...analysis.warnings];
  return { analysis, redaction, ms: Math.round(performance.now() - t0) };
}
