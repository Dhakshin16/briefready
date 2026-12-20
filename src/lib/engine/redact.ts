// Privacy-first redaction. Runs in the browser BEFORE any AI call, so the
// AI provider never sees the client's email, phone number, UPI ID or name.

export type PiiKind = "email" | "phone" | "upi" | "name" | "business" | "custom";

export interface PiiHit {
  kind: PiiKind;
  value: string;
  start: number;
  end: number;
}

export interface Placeholder extends PiiHit {
  token: string;
}

interface Segment {
  rStart: number;
  rEnd: number;
  oStart: number;
  oEnd: number;
  token?: string;
}

export interface Redaction {
  original: string;
  redacted: string;
  placeholders: Placeholder[];
  segments: Segment[];
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
// UPI handles look like name@bank with no dot in the bank part.
const UPI = /(?<![\w.@-])[A-Za-z0-9._-]{2,}@(?:ok[a-z]+|ybl|ibl|axl|apl|paytm|upi|okaxis|oksbi|okicici|okhdfcbank|axisbank|icici|sbi|hdfcbank|kotak|yesbank|indus|federal|rbl|idfcbank|jupiteraxis|fam|freecharge|airtel|jio|[a-z]{3,10})(?![\w@-]|\.\w)/g;
// Indian mobile numbers (+91 optional, 10 digits starting 6-9) and other long digit runs.
const PHONE = /(?<![\w+])(?:\+?91[\s-]?)?(?:[6-9]\d{2}[\s-]?\d{3}[\s-]?\d{4}|[6-9]\d{4}[\s-]?\d{5})(?!\d)|(?<![\w+])\+\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,4}[\s-]?\d{2,4}(?!\d)/g;

// Indian landlines with an STD code: "044-24567890", "(0422) 234 5678", "080 4123 4567".
const LANDLINE = /(?<![\w+/.-])\(?0\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,5}(?![\d/.-]\d|\d)/g;

// Business names ending in a trade word: "Sri Lakshmi Traders", "Sharma Sweets", "Kavya Boutique".
const BIZ_SUFFIX =
  "Traders|Trading|Enterprises?|Pvt\\.?\\s*Ltd\\.?|Pvt\\.?|Ltd\\.?|Limited|LLP|Stores?|Bakery|Bakers|Boutique|Textiles|Silks|Agenc(?:y|ies)|Associates|Solutions|Technologies|Infotech|Industries|Clinic|Hospital|Restaurant|Cafe|Café|Hotel|Sweets|Jewellers|Jewelers|Constructions?|Foods|Studios?|Academy|Exports|Motors|Pharma|Medicals?|Opticals|Salon|Mart|Supermarket|Caterers|Events";
const BIZ = new RegExp(`(?<![\\p{L}])((?:[A-Z][\\p{L}&'.-]*\\s+){1,3}(?:${BIZ_SUFFIX}))(?![\\p{L}])`, "gu");
// Capitalised words that start a sentence or describe the request, not a name.
const NOT_BIZ_WORDS = new Set(
  "Need Want Looking For From New Online Website Web Hi Hello Hey Dear Please Kindly With And In At Of To Our My I We A An The Build Make Create Design Our Small Local Best Good Modern Simple Premium Home Bhai Sir Madam Can Could Would Will Is This That Your Logo App Shop Store".split(
    " ",
  ),
);

// Self-introductions in English, Hinglish and Tanglish: "I am Priya", "main Priya hoon", "en peru Kavya".
const NAME_PATTERNS: RegExp[] = [
  /\b(?:[Ii] am|[Ii]'m|[Tt]his is|[Mm]y name is|[Mm]yself|[Rr]egards|[Tt]hanks|[Tt]hank you|[Cc]heers)[,:]?\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)/g,
  /\b(?:[Mm]ain|[Mm]ai|[Mm]era naam|[Mm]eraa naam)\s+([A-Z][a-z]{1,20})(?=\s*(?:hoon|hu|hun|here|bol|,|\.|$))/g,
  /\b(?:[Nn]aan|[Ee]n peru|[Ee]n name)\s+([A-Z][a-z]{1,20})/g,
];

// Words that look like names after "I am" but are not ("I am Looking", "This is Urgent").
const NOT_NAMES = new Set(
  "Looking Planning Hoping Interested Building Starting Opening Running Trying Going Writing Reaching Contacting Urgent Important Regarding About The A An Our My We Your Need Bhai Sir Madam Hello Hi Hey Team Website App Shop Bakery Store Company Startup Business Client Please Kindly".split(
    " ",
  ),
);

function overlaps(a: { start: number; end: number }, b: { start: number; end: number }) {
  return a.start < b.end && b.start < a.end;
}

/** Find personal data. `extraTerms` are names or words the user marked by hand. */
export function detectPii(text: string, extraTerms: string[] = []): PiiHit[] {
  const hits: PiiHit[] = [];
  const add = (h: PiiHit) => {
    if (!hits.some((x) => overlaps(x, h))) hits.push(h);
  };
  for (const m of text.matchAll(EMAIL)) add({ kind: "email", value: m[0], start: m.index!, end: m.index! + m[0].length });
  for (const m of text.matchAll(UPI)) add({ kind: "upi", value: m[0], start: m.index!, end: m.index! + m[0].length });
  for (const m of text.matchAll(PHONE)) add({ kind: "phone", value: m[0].trim(), start: m.index!, end: m.index! + m[0].trim().length });
  for (const m of text.matchAll(LANDLINE)) {
    const digits = m[0].replace(/\D/g, "").length;
    if (digits >= 10 && digits <= 12) add({ kind: "phone", value: m[0], start: m.index!, end: m.index! + m[0].length });
  }
  for (const re of NAME_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const name = m[1];
      const first = name.split(/\s+/)[0];
      if (NOT_NAMES.has(first)) continue;
      const start = m.index! + m[0].indexOf(name);
      add({ kind: "name", value: name, start, end: start + name.length });
    }
  }
  for (const m of text.matchAll(BIZ)) {
    const words = m[1].split(/\s+/);
    let skip = 0;
    while (skip < words.length - 1 && NOT_BIZ_WORDS.has(words[skip])) skip++;
    if (skip >= words.length - 1) continue; // only the trade word is left ("Need Bakery")
    const value = words.slice(skip).join(" ");
    const start = m.index! + m[1].indexOf(value);
    add({ kind: "business", value, start, end: start + value.length });
  }
  // Repeat every detected name elsewhere in the text, plus user-marked terms.
  const terms = new Set<string>([
    ...hits.filter((h) => h.kind === "name").map((h) => h.value),
    ...extraTerms.map((t) => t.trim()).filter((t) => t.length >= 2),
  ]);
  for (const term of terms) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu");
    for (const m of text.matchAll(re)) {
      add({
        kind: extraTerms.includes(term) ? "custom" : "name",
        value: m[0],
        start: m.index!,
        end: m.index! + m[0].length,
      });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

const TOKEN_LABEL: Record<PiiKind, string> = {
  email: "EMAIL",
  phone: "PHONE",
  upi: "UPI",
  name: "NAME",
  business: "BUSINESS",
  custom: "PRIVATE",
};

/** Replace personal data with placeholders such as [PHONE_1]. */
export function redact(text: string, hits: PiiHit[]): Redaction {
  const sorted = [...hits].sort((a, b) => a.start - b.start);
  const counters: Record<string, number> = {};
  const byValue = new Map<string, string>();
  const placeholders: Placeholder[] = [];
  const segments: Segment[] = [];
  let out = "";
  let cursor = 0;
  for (const h of sorted) {
    if (h.start < cursor) continue;
    if (h.start > cursor) {
      segments.push({ rStart: out.length, rEnd: out.length + (h.start - cursor), oStart: cursor, oEnd: h.start });
      out += text.slice(cursor, h.start);
    }
    const key = `${h.kind}:${h.value.toLowerCase()}`;
    let token = byValue.get(key);
    if (!token) {
      const label = TOKEN_LABEL[h.kind];
      counters[label] = (counters[label] ?? 0) + 1;
      token = `[${label}_${counters[label]}]`;
      byValue.set(key, token);
    }
    placeholders.push({ ...h, token });
    segments.push({ rStart: out.length, rEnd: out.length + token.length, oStart: h.start, oEnd: h.end, token });
    out += token;
    cursor = h.end;
  }
  if (cursor < text.length) {
    segments.push({ rStart: out.length, rEnd: out.length + (text.length - cursor), oStart: cursor, oEnd: text.length });
    out += text.slice(cursor);
  }
  return { original: text, redacted: out, placeholders, segments };
}

/** Map a character offset in the redacted text back to the original text. */
export function toOriginalOffset(r: Redaction, pos: number, edge: "start" | "end"): number {
  for (const s of r.segments) {
    if (pos >= s.rStart && pos <= s.rEnd) {
      if (s.token) return edge === "start" ? s.oStart : s.oEnd;
      return s.oStart + (pos - s.rStart);
    }
  }
  return Math.min(pos, r.original.length);
}

/** Put the real values back into AI output text that contains placeholders. */
export function restore(text: string, r: Redaction): string {
  let out = text;
  for (const p of r.placeholders) out = out.split(p.token).join(p.value);
  return out;
}

export function noRedaction(text: string): Redaction {
  return redact(text, []);
}
