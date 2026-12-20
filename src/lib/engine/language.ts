// Language-mix detection and a rough word-by-word gloss for romanised
// Hinglish / Tanglish. Native scripts (Devanagari, Tamil) are detected too.

import type { LanguageMix } from "./types";

const HI = new Set(
  "hai hain ka ki ke ko chahiye chaiye chahie bhi aur nahi nahin kya kar karna karni karo banana banani banao bana bhai ji mein me se sa si jaldi thoda accha achha acha theek thik hoga hona dena lena yeh ye woh wo wala wali waala sab abhi kal paisa paise haan hum mera meri mere apna apni aap tum raha rahe rahi gaya chalega chalegi sake sakte dikhna dikhe dikhni lagna lage kaisa kaise kitna kitne kab kahan jaise matlab bas bilkul zaroor zarur ekdum mast badhiya karwana karwani bhej bhejna denge dunga hoon hu hun tak liye wala".split(
    " ",
  ),
);

const TA = new Set(
  "venum vendum venam pannanum panna pannunga irukanum irukkanum iruku irukku illa illai enna ennaku enakku enaku naan nan neenga unga enga namma oru romba konjam seekiram sikiram seekirama nalla kudunga sollunga da di anna akka thambi aana apram ithu idhu athu adhu inga anga vaanga mudiyuma mudiyum theriyum theriyala sari seri kandippa paathukonga paarunga podunga venuma kadai kadaiku shop-ku ku la le um than dhaan pathi vendam".split(
    " ",
  ),
);

// Words that are also common English — never counted as Hindi/Tamil on their own.
const SHARED = new Set(["me", "to", "the", "a", "hi", "do", "so", "us", "an", "la", "um", "ku", "le", "da", "di"]);

export function detectLanguage(text: string): LanguageMix {
  const deva = (text.match(/[ऀ-ॿ]+/g) ?? []).length;
  const tamil = (text.match(/[஀-௿]+/g) ?? []).length;
  const words = (text.toLowerCase().match(/[a-z']+/g) ?? []).filter((w) => w.length > 1);
  let hi = deva;
  let ta = tamil;
  let en = 0;
  for (const w of words) {
    if (SHARED.has(w)) {
      en++;
      continue;
    }
    if (HI.has(w)) hi++;
    else if (TA.has(w)) ta++;
    else en++;
  }
  const total = Math.max(1, hi + ta + en);
  const pHi = hi / total;
  const pTa = ta / total;
  const pEn = en / total;
  const codeMixed = (pHi >= 0.08 || pTa >= 0.08) && en >= 1 && pEn >= 0.1;
  let label = "English";
  if (codeMixed) label = pHi >= pTa ? "Hinglish (Hindi + English)" : "Tanglish (Tamil + English)";
  else if (pHi > 0.5) label = "Hindi (romanised)";
  else if (pTa > 0.5) label = "Tamil (romanised)";
  // Native script wins: these words are not romanised.
  if ((deva > 0 || tamil > 0) && Math.max(deva, tamil) >= (hi + ta - deva - tamil)) label = deva >= tamil ? "Hindi (native script)" : "Tamil (native script)";
  return {
    en: Math.round(pEn * 100),
    hi: Math.round(pHi * 100),
    ta: Math.round(pTa * 100),
    label,
    codeMixed,
  };
}

const GLOSS: Record<string, string> = {
  // Hinglish
  chahiye: "needed",
  chaiye: "needed",
  chahie: "needed",
  "nahi chahiye": "not needed",
  "nahin chahiye": "not needed",
  "nahi chaiye": "not needed",
  "ki zarurat nahi": "not needed",
  "bhej dunga": "will send",
  "bhej doonga": "will send",
  "bhej dungi": "will send",
  bhejunga: "will send",
  "de dunga": "will give",
  dunga: "will give",
  "main bhej dunga": "I will send",
  "kar dena": "please do",
  "kar do": "please do",
  "ke liye": "for",
  liye: "for",
  ek: "a",
  bhi: "also",
  aur: "and",
  nahi: "not",
  nahin: "not",
  jaldi: "soon",
  "jaldi se": "quickly",
  thoda: "a little",
  accha: "nice",
  achha: "nice",
  acha: "nice",
  sa: "-ish",
  si: "-ish",
  hai: "is",
  hain: "are",
  ho: "be",
  jaye: "done",
  "ho jaye": "gets done",
  hona: "should be",
  hoga: "will be",
  chalega: "will do",
  "kuch bhi chalega": "anything works",
  "dekh lena": "you decide",
  "aap dekh lo": "you decide",
  sake: "can",
  "le sake": "can take",
  "kar sake": "can do",
  dikhna: "look",
  dikhe: "looks",
  order: "order",
  bhai: "bro",
  ji: "(polite)",
  mein: "in",
  me: "in",
  se: "from",
  ka: "of",
  ki: "of",
  ke: "of",
  ko: "to",
  hum: "we",
  main: "I",
  mera: "my",
  meri: "my",
  humari: "our",
  hamara: "our",
  denge: "will give",
  "bhej denge": "will send",
  photos: "photos",
  sab: "all",
  kal: "tomorrow",
  "kal tak": "by tomorrow",
  tak: "by",
  abhi: "now",
  turant: "immediately",
  wala: "-type",
  wali: "-type",
  ekdum: "totally",
  badhiya: "great",
  mast: "cool",
  dukaan: "shop",
  banana: "make",
  banani: "make",
  banao: "make",
  karna: "do",
  "budget ki tension mat lo": "don't worry about budget",
  // Tanglish
  venum: "need",
  vendum: "need",
  pannanum: "should do",
  panna: "do",
  "panna mudiyanum": "should be able to do",
  irukanum: "should be",
  irukkanum: "should be",
  iruku: "is",
  irukku: "is",
  illa: "no",
  romba: "very",
  konjam: "a little",
  seekiram: "quickly",
  sikiram: "quickly",
  seekirama: "quickly",
  nalla: "good",
  oru: "a",
  enga: "our",
  namma: "our",
  naan: "I",
  neenga: "you",
  "neenga paathukonga": "you take care of it",
  kadai: "shop",
  kadaiku: "for the shop",
  ku: "for",
  um: "also",
  la: "in",
  sari: "okay",
  seri: "okay",
  da: "(friendly)",
  anna: "brother",
  pathi: "about",
  tharen: "will give",
  tharom: "will give",
  "naan tharen": "I will give",
  kudukaren: "will give",
  anuppuren: "will send",
  vendam: "not needed",
  "kavala vendam": "no worries",
};

const GLOSS_KEYS = Object.keys(GLOSS).sort((a, b) => b.length - a.length);

/**
 * Rough, word-by-word English gloss used in offline mode. It is labelled as a
 * gloss in the UI and never replaces the original-language quote.
 */
export function roughGloss(text: string): string | undefined {
  // Light reordering before the word-by-word pass: "20 Jan tak chahiye" -> "needed by 20 Jan",
  // and a sentence-final "hai" ("Budget 15000 hai") adds nothing in English.
  const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
  const DATE_TAK = new RegExp(
    `\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:tarikh|tareekh|date))\\s+tak(\\s+(?:chahiye|chaiye|ho jaye|hona chahiye))?\\b`,
    "gi",
  );
  let src = text.replace(DATE_TAK, (_m, d: string, need?: string) => `${need ? "needed " : ""}by ${d.replace(/\s+(?:tarikh|tareekh)$/i, "")}`);
  src = src.replace(/\s+(?:hai|hain)(?=\s*(?:[.!?,]|$))/gi, "");
  const reordered = src !== text;
  const lower = src.toLowerCase();
  let changed = reordered ? 1 : 0;
  let out = "";
  let i = 0;
  outer: while (i < lower.length) {
    if (/[\p{L}]/u.test(lower[i]) && (i === 0 || !/[\p{L}]/u.test(lower[i - 1]))) {
      for (const k of GLOSS_KEYS) {
        if (lower.startsWith(k, i) && !/[\p{L}]/u.test(lower[i + k.length] ?? " ")) {
          out += GLOSS[k];
          i += k.length;
          if (!/^(?:photos|order)$/.test(k)) changed++;
          continue outer;
        }
      }
    }
    out += src[i];
    i++;
  }
  return changed > 0 ? out.replace(/\s+/g, " ").trim() : undefined;
}
