// Shape of the AI extraction (Layer 2). Shared by the API route (which asks the
// model for exactly this JSON) and the browser (which verifies it).

import { z } from "zod";

export const CATEGORIES = [
  "deliverable",
  "feature",
  "content",
  "design",
  "timeline",
  "budget",
  "technical",
  "responsibility",
  "acceptance",
  "other",
] as const;

export const PROJECT_TYPE_IDS = ["website", "ecommerce", "mobile_app", "branding", "video", "dashboard", "generic"] as const;

export const AiItem = z.object({
  slot: z.string().nullable().optional(),
  category: z.enum(CATEGORIES).catch("other"),
  title: z.string().min(1).max(120),
  detail: z.string().max(400).default(""),
  status: z.enum(["confirmed", "unclear"]).catch("unclear"),
  quote: z.string().max(400).default(""),
  gloss: z.string().max(400).nullable().optional(),
  reason: z.string().max(300).default(""),
});

export const AiVague = z.object({
  term: z.string().min(1).max(80),
  why: z.string().max(240).default(""),
});

export const AiResult = z.object({
  projectType: z.enum(PROJECT_TYPE_IDS).catch("generic"),
  summary: z.string().max(400).default(""),
  items: z.array(AiItem).max(40).default([]),
  vagueTerms: z.array(AiVague).max(30).default([]),
});

export type AiResultT = z.infer<typeof AiResult>;
export type AiItemT = z.infer<typeof AiItem>;

/** JSON Schema sent to the model (kept to the subset every provider supports). */
export function aiJsonSchema(slotIds: string[]) {
  return {
    type: "object",
    properties: {
      projectType: { type: "string", enum: [...PROJECT_TYPE_IDS] },
      summary: { type: "string", description: "One neutral English sentence describing what the client asked for." },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            slot: {
              type: "string",
              enum: [...slotIds, "other"],
              description: "Which checklist decision this item settles, or 'other'.",
            },
            category: { type: "string", enum: [...CATEGORIES] },
            title: { type: "string", description: "Short English label, e.g. 'Online ordering'." },
            detail: { type: "string", description: "What the client stated, in plain English. No guessing." },
            status: {
              type: "string",
              enum: ["confirmed", "unclear"],
              description: "confirmed = stated specifically; unclear = mentioned but vague, hedged or open to interpretation.",
            },
            quote: {
              type: "string",
              description:
                "EXACT words copied from the request, in the ORIGINAL language and spelling (never translated, never corrected). Keep placeholders like [PHONE_1] as-is.",
            },
            gloss: { type: "string", description: "English meaning of the quote if it is not English; otherwise empty." },
            reason: { type: "string", description: "Why this status: for unclear, what is ambiguous." },
          },
          required: ["slot", "category", "title", "detail", "status", "quote", "gloss", "reason"],
        },
      },
      vagueTerms: {
        type: "array",
        items: {
          type: "object",
          properties: {
            term: { type: "string", description: "Exact vague word or phrase as written in the request." },
            why: { type: "string", description: "Why it is ambiguous, in one short English sentence." },
          },
          required: ["term", "why"],
        },
      },
    },
    required: ["projectType", "summary", "items", "vagueTerms"],
  };
}
