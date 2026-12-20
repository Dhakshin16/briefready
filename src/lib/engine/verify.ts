// The assumption firewall: code — not the AI — decides whether a quote is real.

import { normalizeWithMap } from "./text";

export interface QuoteMatch {
  found: boolean;
  /** Offsets in the source string passed in. */
  start?: number;
  end?: number;
  reason?: string;
}

const MAX_GAP = 160; // max characters skipped by an ellipsis

function cleanQuote(q: string): string {
  return q
    .trim()
    .replace(/^["'“”‘’`]+/, "")
    .replace(/["'“”‘’`]+$/, "")
    .replace(/[.,;:!?]+$/, "")
    .trim();
}

/**
 * Check that `quote` really appears in `source`.
 * Tolerates only case, whitespace, quote-mark and dash differences, plus "…"
 * for skipped words. Translations, paraphrases and spelling changes fail.
 */
export function findQuote(source: string, quote: string): QuoteMatch {
  const q = cleanQuote(quote ?? "");
  if (q.length < 2) return { found: false, reason: "empty quote" };
  const src = normalizeWithMap(source);
  const parts = q
    .split(/\s*(?:…|\.{3,})\s*/)
    .map((p) => normalizeWithMap(p).norm.replace(/^[.,;:!?\s]+|[.,;:!?\s]+$/g, ""))
    .filter((p) => p.length > 0);
  if (parts.length === 0) return { found: false, reason: "empty quote" };

  // Try every occurrence of the first part, then chain the rest within MAX_GAP.
  let from = 0;
  while (from <= src.norm.length) {
    const first = src.norm.indexOf(parts[0], from);
    if (first < 0) break;
    let end = first + parts[0].length;
    let ok = true;
    for (let i = 1; i < parts.length; i++) {
      const next = src.norm.indexOf(parts[i], end);
      if (next < 0 || next - end > MAX_GAP) {
        ok = false;
        break;
      }
      end = next + parts[i].length;
    }
    if (ok) {
      return { found: true, start: src.map[first], end: src.map[end - 1] + 1 };
    }
    from = first + 1;
  }
  return { found: false, reason: "quote not found in the text" };
}
