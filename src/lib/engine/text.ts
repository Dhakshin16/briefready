// Text helpers: normalisation with an index map, and clause splitting.

const QUOTE_MAP: Record<string, string> = {
  "‘": "'",
  "’": "'",
  "‚": "'",
  "‛": "'",
  "“": '"',
  "”": '"',
  "„": '"',
  "′": "'",
  "″": '"',
  "–": "-",
  "—": "-",
  "−": "-",
  " ": " ",
};

export interface Normalized {
  /** Lower-cased text with unified quotes/dashes and collapsed whitespace. */
  norm: string;
  /** map[i] = index in the original string of norm[i]. */
  map: number[];
}

/**
 * Normalise text for comparison. Only case, whitespace, quote marks and dashes
 * are changed — never spelling — so evidence stays exact (e.g. "jaldi" never
 * matches "quickly").
 */
export function normalizeWithMap(input: string): Normalized {
  let norm = "";
  const map: number[] = [];
  let lastWasSpace = true; // trims leading whitespace
  for (let i = 0; i < input.length; i++) {
    let ch = input[i];
    ch = QUOTE_MAP[ch] ?? ch;
    if (/\s/.test(ch)) {
      if (lastWasSpace) continue;
      norm += " ";
      map.push(i);
      lastWasSpace = true;
      continue;
    }
    norm += ch.toLowerCase();
    map.push(i);
    lastWasSpace = false;
  }
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

export function normalize(input: string): string {
  return normalizeWithMap(input).norm;
}

export interface Clause {
  text: string;
  start: number;
  end: number;
}

/** True if the character at i is a separator that should NOT split (1,000 / 2.5 / Rs. / e.g.). */
function protectedSep(input: string, i: number): boolean {
  const ch = input[i];
  const prev = input[i - 1] ?? "";
  const next = input[i + 1] ?? "";
  if ((ch === "," || ch === ".") && /\d/.test(prev) && /\d/.test(next)) return true;
  if (ch === ".") {
    const before = input.slice(Math.max(0, i - 4), i).toLowerCase();
    if (/(?:^|[^a-z])(?:rs|no|e\.g|i\.e|etc|approx|vs|mr|mrs|dr|st)$/.test(before)) return true;
    if (/[a-z0-9]/i.test(next)) return true; // urls, emails, "next.js"
  }
  return false;
}

function splitOn(input: string, seps: string): Clause[] {
  const out: Clause[] = [];
  let segStart = 0;
  const push = (from: number, to: number) => {
    let start = from;
    let end = to;
    while (start < end && /[\s"'(\-]/.test(input[start])) start++;
    while (end > start && /[\s"')\-.!?]/.test(input[end - 1])) end--;
    if (end - start >= 2) out.push({ text: input.slice(start, end), start, end });
  };
  for (let i = 0; i < input.length; i++) {
    if (seps.includes(input[i]) && !protectedSep(input, i)) {
      push(segStart, i + 1);
      segStart = i + 1;
    }
  }
  push(segStart, input.length);
  return out;
}

/**
 * Split a request into clauses: sentences, lines, and comma/semicolon parts.
 * Offsets refer to the input string. Numbers like 15,000 are kept whole.
 */
export function splitClauses(input: string): Clause[] {
  return splitOn(input, ".!?;\n,");
}

/** Split into sentences (keeps commas) — used for wider context windows. */
export function splitSentences(input: string): Clause[] {
  return splitOn(input, ".!?\n");
}

let counter = 0;
export function uid(prefix = "i"): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}`;
}

/** Escape a string for use inside a RegExp. */
export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Build a word-boundary regex that also works next to punctuation and Hinglish suffixes. */
export function wordRe(term: string, flags = "gi"): RegExp {
  const body = escapeRe(term).replace(/\\ /g, "[\\s-]+").replace(/ /g, "[\\s-]+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, flags.includes("u") ? flags : flags + "u");
}
