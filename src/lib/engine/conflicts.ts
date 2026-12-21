// Contradiction detector: two statements in the same request that cannot both be true
// ("5 pages" … "10 pages"), an exclusion that another sentence depends on ("no login" …
// "customers can see their order history"), or a scope tension ("simple" + login,
// payments and an admin panel, "kal tak"). Every conflict carries BOTH quotes, each
// verified word-for-word, and becomes the first question to the client.
// Pure code, no AI: the same request always gives the same conflicts.

import type { Clause } from "./text";
import { uid } from "./text";
import { findQuote } from "./verify";
import { isNegated } from "./guards";
import type { Conflict, ConflictQuote, ReviewItem, VagueHit } from "./types";

const NUM_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20,
  ek: 1, do: 2, teen: 3, char: 4, paanch: 5, onnu: 1, rendu: 2, moonu: 3, naalu: 4, anju: 5,
};
const NUM = `(?:\\d+|${Object.keys(NUM_WORDS).join("|")})`;
const toNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : (NUM_WORDS[s.toLowerCase()] ?? NaN));

const APPROX = "(?:around|about|approx\\.?|approximately|roughly|nearly|almost|lagbhag|takriban|maybe|max|maximum|min|minimum|upto|up to|at least|atleast)";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

interface ValueHit {
  value: number;
  label: string;
  start: number;
  end: number;
  sentence: number;
}

function sentenceIndex(sentences: Clause[], pos: number) {
  return sentences.findIndex((s) => pos >= s.start && pos < s.end);
}

function quoteOf(text: string, start: number, end: number): ConflictQuote {
  const quote = text.slice(start, end);
  const m = findQuote(text, quote);
  return { quote, start, end, verified: m.found };
}

/** The clause around a hit, so the quote reads naturally ("we need 10 pages" rather than "10 pages"). */
function clauseAround(text: string, sentences: Clause[], start: number, end: number): { start: number; end: number } {
  const s = sentences[sentenceIndex(sentences, start)];
  if (!s) return { start, end };
  let a = start;
  let b = end;
  while (a > s.start && !/[,;:]/.test(text[a - 1])) a--;
  while (b < s.end && !/[,;:.!?]/.test(text[b])) b++;
  const words = text.slice(a, b).trim().split(/\s+/).length;
  if (words > 12) return { start, end };
  while (/\s/.test(text[a])) a++;
  while (b > a && /\s/.test(text[b - 1])) b--;
  return { start: a, end: b };
}

// ---------- 1. Two different values for the same decision ----------

function countHits(text: string, sentences: Clause[], nouns: string): ValueHit[] {
  const out: ValueHit[] = [];
  const re = new RegExp(`\\b(${NUM})\\s*(?:${nouns})\\b`, "gi");
  for (const m of text.matchAll(re)) {
    const start = m.index!;
    const before = text.slice(Math.max(0, start - 16), start);
    if (new RegExp(`${APPROX}\\s*$`, "i").test(before)) continue; // an estimate, not a value
    if (/\d\s*(?:-|–|to|or|se)\s*$/i.test(before)) continue; // the upper end of a range ("5-7 pages")
    if (/^\s*(?:-|–|to|or|se)\s*\d/i.test(text.slice(start + m[1].length, start + m[1].length + 6))) continue; // lower end
    const value = toNum(m[1]);
    if (!Number.isFinite(value)) continue;
    out.push({ value, label: m[0], start, end: start + m[0].length, sentence: sentenceIndex(sentences, start) });
  }
  return out;
}

const BUDGET_CONTEXT =
  /\b(?:budget|budjet|total|overall|maximum|max|upto|up to|afford|spend|kharcha|de sakt[ae]|de sakti|denge|tharen|tharom|pay you|quote|price|cost|charges|fees?)\b/i;
const PER_UNIT = /\b(?:per|each|har|every|monthly|a month|per month|mahina|mahine|maasam|\/)\b|\/\s*(?:month|post|video|page)/i;

function moneyValue(raw: string): number {
  const m = raw.toLowerCase().replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|thousand|lakhs?|lac|l)?\b/);
  if (!m) return NaN;
  const n = Number(m[1]);
  const unit = m[2] ?? "";
  return unit === "k" || unit === "thousand" ? n * 1000 : /^(?:lakhs?|lac|l)$/.test(unit) ? n * 100_000 : n;
}

function moneyHits(text: string, sentences: Clause[]): ValueHit[] {
  const out: ValueHit[] = [];
  const re = /(?:₹|rs\.?|inr)\s*\d[\d,]*(?:\.\d+)?\s*(?:k|lakhs?|lac|thousand)?\b|\b\d[\d,]*(?:\.\d+)?\s*(?:k|lakhs?|lac|thousand|rupees|rs)\b|(?<=\bbudget\s*(?:is|hai|of|:)?\s*)\d[\d,]*(?:\.\d+)?\s*(?:k|lakhs?|lac|thousand)?\b/gi;
  for (const m of text.matchAll(re)) {
    const si = sentenceIndex(sentences, m.index!);
    const s = sentences[si];
    if (!s || !BUDGET_CONTEXT.test(s.text) || PER_UNIT.test(s.text)) continue;
    const value = moneyValue(m[0]);
    if (!Number.isFinite(value) || value < 100) continue;
    out.push({ value, label: m[0].trim(), start: m.index!, end: m.index! + m[0].trimEnd().length, sentence: si });
  }
  return out;
}

function dateHits(text: string, sentences: Clause[]): ValueHit[] {
  const out: ValueHit[] = [];
  const re = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MONTH_RE}\\b|\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "gi");
  for (const m of text.matchAll(re)) {
    const day = Number(m[1] ?? m[4]);
    const mon = MONTHS.indexOf((m[2] ?? m[3]).slice(0, 3).toLowerCase());
    if (!(day >= 1 && day <= 31) || mon < 0) continue;
    out.push({ value: mon * 100 + day, label: m[0], start: m.index!, end: m.index! + m[0].length, sentence: sentenceIndex(sentences, m.index!) });
  }
  return out;
}

/** First pair of hits in DIFFERENT sentences whose values really differ. */
function firstClash(hits: ValueHit[], differ: (a: number, b: number) => boolean): [ValueHit, ValueHit] | undefined {
  for (let i = 0; i < hits.length; i++)
    for (let j = i + 1; j < hits.length; j++)
      if (hits[i].sentence !== hits[j].sentence && hits[i].sentence >= 0 && hits[j].sentence >= 0 && differ(hits[i].value, hits[j].value))
        return [hits[i], hits[j]];
  return undefined;
}

// ---------- 2. An exclusion that something else depends on ----------

type Ask = (said: string, phrase: string, clause: string) => { question: string; options: string[] };

const DEPENDS: Record<string, { needs: RegExp; label: string; short: string; ask: Ask }> = {
  login: {
    label: "user login",
    short: "User login",
    ask: (said, phrase) => ({
      question: `You said “${said}”, but also asked for “${phrase}”, which needs customers to log in. Should I add login, or leave out “${phrase}”?`,
      options: ["Add login", `Leave out “${phrase}”`],
    }),
    needs:
      /\b(?:(?:order|booking|purchase|payment|class) history|past (?:orders|bookings)|previous (?:orders|bookings)|wish ?lists?|favou?rites|save (?:their |my |the )?(?:address(?:es)?|details|cards?)|my account|user (?:profile|dashboard)|profile page|loyalty (?:points|program(?:me)?)|reward points|members? only|member area|track (?:their|my) orders?)\b/i,
  },
  payments: {
    label: "online payments",
    short: "Online payments",
    ask: (said, _p, clause) => ({
      question: `You said “${said}”, but also “${clause}”, which needs online payments. Should I add a payment gateway, or will customers pay another way (UPI QR, cash on delivery)?`,
      options: ["Add a payment gateway", "They pay another way"],
    }),
    needs: /\b(?:pay online|online payments?|card payments?|pay (?:by|with|using|through|via) (?:card|credit card|debit card|net ?banking)|checkout|razorpay|stripe|payment gateway)\b/i,
  },
  admin: {
    label: "an admin panel",
    short: "Admin panel",
    ask: (said, _p, clause) => ({
      question: `You said “${said}”, but also “${clause}”. Making updates yourself needs an admin panel. Should I add one, or will you send me the changes to make?`,
      options: ["Add an admin panel", "I'll send the changes"],
    }),
    needs:
      /\b(?:(?:i|we|main|hum|naan|naanga|naane)\s+(?:will\s+|can\s+|should\s+be\s+able\s+to\s+|want\s+to\s+|khud\s+)?(?:update|change|edit|add|manage|upload)\s+(?:the\s+)?(?:prices?|menu|products?|items?|content|photos?|stock|rates?|offers?|(?:class\s+)?timings?|schedules?|classes|events?|blog\s+posts?|posts?)|(?:update|change|edit|add|manage)\s+(?:\S+\s+){0,3}?(?:myself|ourselves|khud(?:\s+se)?|naane)|(?:khud|naane|naanga|myself)\s+(?:se\s+)?(?:\S+\s+){0,3}?(?:update|change|add|badal|edit|upload)\w*)\b/i,
  },
  backend: {
    label: "a backend / database",
    short: "Backend / database",
    ask: (said, _p, clause) => ({
      question: `You said “${said}”, but also “${clause}”, which needs a backend to store the data. Should I add one, or leave that part out?`,
      options: ["Add a backend", "Leave that part out"],
    }),
    needs:
      /\b(?:(?:save|store|collect|keep)\s+(?:the\s+)?(?:customer|user|order|form|booking|enquiry)s?'?\s+(?:data|details|entries|info(?:rmation)?|records?)|database|order history|user accounts?)\b/i,
  },
};

function exclusionKey(slot?: string): string | undefined {
  const id = slot?.replace(/^f:/, "");
  if (id === "login" || id === "accounts") return "login";
  if (id === "payments" || id === "admin" || id === "backend") return id;
  return undefined;
}

// ---------- 3. Scope tensions ----------

/** Larger features, with the plain name used in questions. Slot ids that mean the same thing share a name. */
const HEAVY: Record<string, string> = {
  "f:login": "user login",
  accounts: "user login",
  "f:payments": "online payments",
  payments: "online payments",
  "f:admin": "an admin panel",
  admin: "an admin panel",
  backend: "a backend / database",
  "f:online_order": "online ordering",
  "f:booking": "bookings",
  "f:tracking": "order tracking",
  "f:chat": "live chat",
  "f:notifications": "notifications",
  "f:multilingual": "several languages",
  "f:cart": "a shopping cart",
};
const SIMPLE_TERMS = /^(?:simple|basic|simple sa|simple si|simple ah|simple-aa|simple aa)$/i;
const RUSH =
  /\b(?:kal tak|by tomorrow|tomorrow|by today|aaj (?:hi|tak)|tonight|(?:in|within)\s+(?:1|2|3|one|two|three|ek|do|teen)\s*(?:days?|din)|(?:1|2|3|ek|do|teen)\s*(?:days?|din)\s*(?:mein|me|la|kulla|ke andar)|naalaikku|nalaikku|24 hours|48 hours)\b/i;
const LOW_BUDGET =
  /\b(?:low budget|tight budget|small budget|limited budget|cheap|cheapest|sasta|kam budget|budget kam|kam (?:paise|paisa|price|rate)|budget (?:is )?(?:low|less|tight)|kammi budget|budget konjam (?:kammi|kami))\b/i;

function listOf(names: string[]) {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function findConflicts(text: string, sentences: Clause[], items: ReviewItem[], vague: VagueHit[]): Conflict[] {
  const out: Conflict[] = [];
  const widen = (h: { start: number; end: number }) => clauseAround(text, sentences, h.start, h.end);
  const pair = (a: { start: number; end: number }, b: { start: number; end: number }): [ConflictQuote, ConflictQuote] => {
    const wa = widen(a);
    const wb = widen(b);
    return [quoteOf(text, wa.start, wa.end), quoteOf(text, wb.start, wb.end)];
  };

  // 1. Values
  const valueChecks: { slot: string; title: string; hits: ValueHit[]; differ: (a: number, b: number) => boolean; ask: (a: string, b: string) => string }[] = [
    {
      slot: "pages",
      title: "Two different page counts",
      hits: countHits(text, sentences, "pages?|pgs?"),
      differ: (a, b) => a !== b,
      ask: (a, b) => `You wrote “${a}” and also “${b}”. Which total should I plan and quote for?`,
    },
    {
      slot: "screens",
      title: "Two different screen counts",
      hits: countHits(text, sentences, "screens?"),
      differ: (a, b) => a !== b,
      ask: (a, b) => `You wrote “${a}” and also “${b}”. How many screens should the app have in total?`,
    },
    {
      slot: "revisions",
      title: "Two different numbers of revisions",
      hits: countHits(text, sentences, "revisions?|rounds?"),
      differ: (a, b) => a !== b,
      ask: (a, b) => `You wrote “${a}” and also “${b}”. How many rounds of changes should the price include?`,
    },
    {
      slot: "budget",
      title: "Two different budgets",
      hits: moneyHits(text, sentences),
      differ: (a, b) => Math.max(a, b) / Math.min(a, b) >= 1.15,
      ask: (a, b) => `You mentioned “${a}” and also “${b}”. Which is the total budget for this work?`,
    },
    {
      slot: "deadline",
      title: "Two different dates",
      hits: dateHits(text, sentences),
      differ: (a, b) => a !== b,
      ask: (a, b) => `You wrote “${a}” and also “${b}”. Which is the delivery deadline, and is the other a launch or event date?`,
    },
  ];
  for (const c of valueChecks) {
    const clash = firstClash(c.hits, c.differ);
    if (!clash) continue;
    const [qa, qb] = pair(clash[0], clash[1]);
    out.push({
      id: uid("c"),
      kind: "value",
      slot: c.slot,
      title: c.title,
      a: qa,
      b: qb,
      question: c.ask(clash[0].label, clash[1].label),
      options: [clash[0].label, clash[1].label],
      why: "Both values cannot be right, so neither is confirmed until the client chooses.",
    });
  }

  // 2. Exclusions that something else depends on
  const doneKeys = new Set<string>();
  for (const ex of items.filter((i) => i.excluded && i.evidence?.verified && i.evidence.start !== undefined)) {
    const key = exclusionKey(ex.slot);
    const dep = key ? DEPENDS[key] : undefined;
    if (!dep || doneKeys.has(key!)) continue;
    doneKeys.add(key!);
    const exStart = ex.evidence!.start!;
    const exEnd = ex.evidence!.end!;
    for (const s of sentences) {
      const re = new RegExp(dep.needs.source, "gi");
      const m = [...s.text.matchAll(re)].find((x) => {
        const a = s.start + x.index!;
        const b = a + x[0].length;
        // Not the exclusion's own words, and not itself negated ("no order history").
        return !(a < exEnd && exStart < b) && !isNegated(s.text, x.index!, x.index! + x[0].length);
      });
      if (!m) continue;
      const [qa, qb] = pair({ start: exStart, end: exEnd }, { start: s.start + m.index!, end: s.start + m.index! + m[0].length });
      out.push({
        id: uid("c"),
        kind: "exclusion",
        slot: ex.slot,
        title: `${dep.short} excluded, but needed elsewhere`,
        a: qa,
        b: qb,
        ...dep.ask(qa.quote, m[0], qb.quote),
        why: `“${m[0]}” normally depends on ${dep.label}.`,
      });
      break;
    }
  }

  // 3. Scope tensions
  const heavyAll = items.filter((i) => i.slot && HEAVY[i.slot] && !i.excluded && i.status !== "missing" && i.evidence?.verified);
  // One entry per feature: "login" may show up both as a feature and as the "accounts" decision.
  const heavy = heavyAll.filter((i, k) => heavyAll.findIndex((x) => HEAVY[x.slot!] === HEAVY[i.slot!]) === k);
  const heavyNames = heavy.map((i) => HEAVY[i.slot!]);
  const simple = vague.find((v) => v.kind === "scope" && SIMPLE_TERMS.test(v.term));
  if (simple && heavy.length >= 3) {
    const [qa, qb] = pair(simple, heavy[0].evidence as { start: number; end: number });
    out.push({
      id: uid("c"),
      kind: "scope",
      title: `“${simple.term}”, but ${heavy.length} larger features`,
      a: qa,
      b: qb,
      question: `You said “${simple.term}”, but also asked for ${listOf(heavyNames)}. Each adds real work. Should version 1 include all of them, or start smaller and add the rest later?`,
      options: ["All of them in version 1", "Start smaller, add later"],
      why: "A “simple” project with several larger features is usually priced and planned very differently.",
    });
  }
  const rush = sentences.map((s) => ({ s, m: RUSH.exec(s.text) })).find((x) => x.m);
  const pageCount = countHits(text, sentences, "pages?|pgs?|screens?").sort((x, y) => y.value - x.value)[0];
  if (rush && ((pageCount && pageCount.value >= 5) || heavy.length >= 2)) {
    const at = { start: rush.s.start + rush.m!.index, end: rush.s.start + rush.m!.index + rush.m![0].length };
    const big = pageCount && pageCount.value >= 5 ? pageCount : (heavy[0].evidence as { start: number; end: number });
    const scope = [pageCount && pageCount.value >= 5 ? pageCount.label : "", ...heavyNames.slice(0, 3)].filter(Boolean);
    const [qa, qb] = pair(at, big);
    out.push({
      id: uid("c"),
      kind: "scope",
      title: "Very short deadline for this much work",
      a: qa,
      b: qb,
      question: `You need it “${rush.m![0]}”, but the request includes ${listOf(scope)}. Which part must be ready by then, and can the rest follow?`,
      options: ["Everything by then", "A first part by then, the rest later"],
      why: "The deadline is a few days at most, for a scope that usually takes longer.",
    });
  }
  const low = sentences.map((s) => ({ s, m: LOW_BUDGET.exec(s.text) })).find((x) => x.m);
  if (low && heavy.length >= 2) {
    const at = { start: low.s.start + low.m!.index, end: low.s.start + low.m!.index + low.m![0].length };
    const [qa, qb] = pair(at, heavy[0].evidence as { start: number; end: number });
    out.push({
      id: uid("c"),
      kind: "scope",
      title: "Low budget, but larger features",
      a: qa,
      b: qb,
      question: `You mentioned “${low.m![0]}”, and also ${listOf(heavyNames)}. Which features matter most, so I can suggest a version that fits the budget?`,
      options: ["Show me a smaller version", "I can increase the budget"],
      why: "Features like these are what drive the price up.",
    });
  }

  // Never show a conflict we cannot back with two real quotes.
  return out.filter((c) => c.a.verified && c.b.verified && c.a.quote.trim() && c.b.quote.trim());
}
