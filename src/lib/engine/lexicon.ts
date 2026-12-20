// Vague-term lexicon in English, Hinglish and Tanglish.
// English entries are seeded from published weak-word guidance (INCOSE rule R7,
// NASA SE Handbook App. C, Wiegers) and extended with common client-speak.

import type { Lang, VagueHit, VagueKind } from "./types";
import { wordRe } from "./text";

export interface VagueEntry {
  term: string;
  lang: Lang;
  kind: VagueKind;
  why: string;
}

const E = (term: string, kind: VagueKind, why: string, lang: Lang = "en"): VagueEntry => ({ term, lang, kind, why });

export const LEXICON: VagueEntry[] = [
  // ---- style / look ----
  E("modern", "style", "“Modern” means different things to different people: no reference site, colours or style are given."),
  E("clean", "style", "“Clean” is a matter of taste, not a measurable style."),
  E("sleek", "style", "“Sleek” is subjective; ask for reference designs."),
  E("stylish", "style", "“Stylish” is subjective; ask for reference designs."),
  E("attractive", "style", "“Attractive” is subjective; ask for reference designs."),
  E("beautiful", "style", "“Beautiful” is subjective; ask for reference designs."),
  E("eye-catching", "style", "“Eye-catching” is subjective; ask for reference designs."),
  E("premium look", "style", "“Premium look” needs references or a brand guide."),
  E("professional", "style", "“Professional” does not say what look or features are expected."),
  E("cool", "style", "“Cool” is subjective."),
  E("nice", "style", "“Nice” gives no measurable expectation."),
  E("good looking", "style", "“Good looking” is subjective."),
  E("trendy", "style", "“Trendy” changes over time; ask for examples."),
  E("minimal", "style", "“Minimal” can mean few pages, few features or a sparse design."),
  // ---- simplicity / scope ----
  E("simple", "scope", "“Simple” could mean few pages, few features or a plain design."),
  E("basic", "scope", "“Basic” does not list which features are included."),
  E("user-friendly", "quality", "“User-friendly” is a classic unverifiable requirement (INCOSE R7)."),
  E("user friendly", "quality", "“User friendly” is a classic unverifiable requirement (INCOSE R7)."),
  E("easy to use", "quality", "“Easy to use” cannot be tested without a definition."),
  E("easy", "quality", "“Easy” is unverifiable without a definition (Wiegers)."),
  E("intuitive", "quality", "“Intuitive” cannot be tested without a definition."),
  E("fast", "quality", "“Fast” has no number attached (load time? delivery time?)."),
  E("responsive", "quality", "“Responsive” may mean mobile-friendly layout or quick to load."),
  E("secure", "quality", "“Secure” does not say what must be protected or how."),
  E("scalable", "quality", "“Scalable” has no user or traffic numbers."),
  E("seo friendly", "quality", "“SEO friendly” does not say what SEO work is included."),
  E("high quality", "quality", "“High quality” has no acceptance criteria."),
  E("world-class", "quality", "“World-class” is not measurable."),
  E("like amazon", "scope", "“Like Amazon” could mean a huge feature set; ask which parts."),
  E("like flipkart", "scope", "“Like Flipkart” could mean a huge feature set; ask which parts."),
  E("like zomato", "scope", "“Like Zomato” could mean a huge feature set; ask which parts."),
  E("like swiggy", "scope", "“Like Swiggy” could mean a huge feature set; ask which parts."),
  E("similar to", "scope", "“Similar to …” does not say which parts should be copied."),
  E("all features", "scope", "“All features” does not list the features."),
  E("everything", "scope", "“Everything” does not define the scope."),
  E("etc", "scope", "“etc.” leaves the list open-ended."),
  E("and so on", "scope", "“And so on” leaves the list open-ended."),
  E("as needed", "hedge", "“As needed” leaves the decision to someone unnamed."),
  E("as appropriate", "hedge", "“As appropriate” is a loophole phrase (ISO 29148)."),
  E("if possible", "hedge", "“If possible” makes the requirement optional."),
  E("maybe", "hedge", "“Maybe” makes this point undecided."),
  E("probably", "hedge", "“Probably” makes this point undecided."),
  E("something like", "hedge", "“Something like” is an approximation, not a decision."),
  E("kind of", "hedge", "“Kind of” is an approximation, not a decision."),
  // ---- quantity ----
  E("some", "quantity", "“Some” gives no number (INCOSE R7)."),
  E("a few", "quantity", "“A few” gives no number."),
  E("few", "quantity", "“Few” gives no number."),
  E("several", "quantity", "“Several” gives no number (INCOSE R7)."),
  E("many", "quantity", "“Many” gives no number."),
  E("multiple", "quantity", "“Multiple” gives no number."),
  E("lots of", "quantity", "“Lots of” gives no number."),
  E("approximately", "quantity", "“Approximately” leaves the exact figure open (INCOSE R7)."),
  E("around", "quantity", "“Around” leaves the exact figure open."),
  // ---- time ----
  E("asap", "time", "“ASAP” gives no date."),
  E("as soon as possible", "time", "“As soon as possible” gives no date."),
  E("quickly", "time", "“Quickly” gives no date."),
  E("quick", "time", "“Quick” gives no date."),
  E("soon", "time", "“Soon” gives no date."),
  E("urgent", "time", "“Urgent” gives no date."),
  E("urgently", "time", "“Urgently” gives no date."),
  E("at the earliest", "time", "“At the earliest” gives no date."),
  E("whenever", "time", "“Whenever” leaves the deadline open."),
  E("next month", "time", "“Next month” is a range, not a deadline date."),
  E("this month", "time", "“This month” is a range, not a deadline date."),
  // ---- budget ----
  E("flexible budget", "budget", "No budget amount is stated."),
  E("budget is flexible", "budget", "No budget amount is stated."),
  E("affordable", "budget", "“Affordable” gives no amount."),
  E("cheap", "budget", "“Cheap” gives no amount."),
  E("low budget", "budget", "“Low budget” gives no amount."),
  E("reasonable price", "budget", "“Reasonable price” gives no amount."),
  E("reasonable", "budget", "“Reasonable” gives no amount."),
  E("limited budget", "budget", "“Limited budget” gives no amount."),

  // ---- Hinglish ----
  E("jaldi", "time", "“Jaldi” (soon) gives no date.", "hi"),
  E("jaldi se", "time", "“Jaldi se” (quickly) gives no date.", "hi"),
  E("jaldi ho jaye", "time", "“Jaldi ho jaye” (if it’s done soon) gives no date.", "hi"),
  E("turant", "time", "“Turant” (immediately) gives no date.", "hi"),
  E("abhi chahiye", "time", "“Abhi chahiye” (needed now) gives no date.", "hi"),
  E("kal tak", "time", "“Kal tak” (by tomorrow) — confirm the exact date and scope.", "hi"),
  E("simple sa", "scope", "“Simple sa” (something simple) does not define pages or features.", "hi"),
  E("simple si", "scope", "“Simple si” (something simple) does not define pages or features.", "hi"),
  E("achha sa", "style", "“Achha sa” (something nice) is subjective.", "hi"),
  E("accha sa", "style", "“Accha sa” (something nice) is subjective.", "hi"),
  E("badhiya", "style", "“Badhiya” (great) is subjective.", "hi"),
  E("mast", "style", "“Mast” (cool) is subjective.", "hi"),
  E("ekdum modern", "style", "“Ekdum modern” (very modern) gives no reference design.", "hi"),
  E("kuch bhi chalega", "hedge", "“Kuch bhi chalega” (anything works) hands the decision back to you — get it approved.", "hi"),
  E("dekh lena", "hedge", "“Dekh lena” (you decide) is not a decision — record it as an assumption.", "hi"),
  E("aap dekh lo", "hedge", "“Aap dekh lo” (you decide) is not a decision — record it as an assumption.", "hi"),
  E("thoda", "quantity", "“Thoda” (a little) gives no number.", "hi"),
  E("bahut saare", "quantity", "“Bahut saare” (lots of) gives no number.", "hi"),
  E("budget ki tension mat lo", "budget", "“Budget ki tension mat lo” (don’t worry about budget) gives no amount.", "hi"),
  E("budget flexible hai", "budget", "“Budget flexible hai” gives no amount.", "hi"),
  E("sasta", "budget", "“Sasta” (cheap) gives no amount.", "hi"),
  E("kam budget", "budget", "“Kam budget” (low budget) gives no amount.", "hi"),

  // ---- Tanglish ----
  E("seekiram", "time", "“Seekiram” (quickly) gives no date.", "ta"),
  E("sikiram", "time", "“Sikiram” (quickly) gives no date.", "ta"),
  E("seekirama", "time", "“Seekirama” (quickly) gives no date.", "ta"),
  E("udane", "time", "“Udane” (immediately) gives no date.", "ta"),
  E("nalla", "style", "“Nalla” (good/nice) is subjective.", "ta"),
  E("nalla irukanum", "style", "“Nalla irukanum” (should look good) is subjective.", "ta"),
  E("super ah", "style", "“Super ah” is subjective.", "ta"),
  E("simple ah", "scope", "“Simple ah” (simple) does not define pages or features.", "ta"),
  E("simple-aa", "scope", "“Simple-aa” (simple) does not define pages or features.", "ta"),
  E("simple aa", "scope", "“Simple aa” (simple) does not define pages or features.", "ta"),
  E("konjam", "quantity", "“Konjam” (a little) gives no number.", "ta"),
  E("neenga paathukonga", "hedge", "“Neenga paathukonga” (you take care of it) is not a decision — record it as an assumption.", "ta"),
  E("budget pathi kavala vendam", "budget", "“Budget pathi kavala vendam” (don’t worry about budget) gives no amount.", "ta"),
];

// Longer phrases first so "jaldi ho jaye" wins over "jaldi".
const SORTED = [...LEXICON].sort((a, b) => b.term.length - a.term.length);
const COMPILED = SORTED.map((e) => ({ e, re: wordRe(e.term) }));

// "about 40 products", "roughly 3 weeks": approximations before a number.
const APPROX = /(?<![\p{L}])(?:about|roughly|nearly|approx\.?|lagbhag|takriban)(?=\s+(?:₹|rs\.?\s*)?\d)/giu;

export function findVague(text: string): VagueHit[] {
  const hits: VagueHit[] = [];
  for (const m of text.matchAll(APPROX)) {
    hits.push({
      term: m[0],
      lang: /lagbhag|takriban/i.test(m[0]) ? "hi" : "en",
      kind: "quantity",
      why: `“${m[0]}” makes the number approximate — confirm the exact figure.`,
      start: m.index!,
      end: m.index! + m[0].length,
    });
  }
  for (const { e, re } of COMPILED) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      const start = m.index!;
      const end = start + m[0].length;
      if (hits.some((h) => start < h.end && h.start < end)) continue;
      hits.push({ term: m[0], lang: e.lang, kind: e.kind, why: e.why, start, end });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

export function lexiconEntry(term: string): VagueEntry | undefined {
  const t = term.toLowerCase().replace(/\s+/g, " ").trim();
  return LEXICON.find((e) => e.term === t);
}
