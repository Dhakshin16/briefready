// Detectors for concrete values: dates, money, counts, platforms.
// A clause containing one of these for the right slot is specific enough to confirm.

const MONTHS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAYS = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";

export const DATE_RE = new RegExp(
  [
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s*(?:of\\s+)?(?:${MONTHS})\\b`,
    `\\b(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`,
    `\\b\\d{1,2}[/.]\\d{1,2}(?:[/.]\\d{2,4})?\\b`,
    `\\b\\d{1,2}-\\d{1,2}-\\d{2,4}\\b`,
    `\\b\\d{4}-\\d{2}-\\d{2}\\b`,
    `\\b(?:by|before|on|till|until)\\s+(?:next\\s+)?(?:${DAYS})\\b`,
    `\\b(?:within|in|under)\\s+(?:\\d+|one|two|three|four|five|six|seven|ten)\\s*(?:days?|weeks?|months?|din|hafte|mahine|naal|vaaram)\\b`,
    `\\b(?:\\d+|ek|do|teen|char|rendu|moonu)\\s*(?:days?|weeks?|months?|din|hafte|mahine|mahina|naal|vaaram|maasam)\\s*(?:mein|me|la|kulla|within|ke andar)\\b`,
    `\\b(?:diwali|pongal|christmas|new year|holi|onam|eid)\\b`,
    // "by next week", "before the end of this month", "by tomorrow"
    `\\b(?:by|before|till|until|within)\\s+(?:the\\s+)?(?:end\\s+of\\s+)?(?:the\\s+)?(?:next|this|coming)\\s+(?:week|month|weekend|${DAYS})\\b`,
    `\\b(?:by|before|till|until)\\s+(?:the\\s+)?end\\s+of\\s+(?:the\\s+)?(?:week|month)\\b`,
    `\\b(?:by|before|till|until)\\s+(?:tomorrow|today|tonight|day after tomorrow)\\b`,
    // Hinglish / Tanglish: "15 tarikh tak", "20th date kulla", "agle hafte tak", "next week la"
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s*(?:tarikh|tareekh|taarikh|tarik|thethi|tethi|date)\\b`,
    `\\b(?:agle|agla|agli|aane wale)\\s+(?:hafte|hafta|mahine|mahina|week|month|${DAYS})\\b`,
    `\\b(?:next|adutha|aduththa|agle|agla)\\s+(?:week|month|vaaram|maasam|hafte|hafta|mahine|mahina)\\s*(?:la|kulla|ku|tak|ke andar|mein|me)\\b`,
  ].join("|"),
  "i",
);

export const MONEY_RE =
  /(?:₹|rs\.?|inr|\$|usd)\s*\d[\d,]*(?:\.\d+)?\s*(?:k|l|lakh|lakhs|lac|thousand)?|\b\d[\d,]*(?:\.\d+)?\s*(?:k|lakh|lakhs|lac|thousand|rupees|rs|inr)\b|\bbudget\s*(?:is|hai|of|around|:)?\s*\d[\d,]*/i;

export const COUNT_RE =
  /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch|onnu|rendu|moonu)\s*(?:-\s*\d+\s*)?(?:pages?|screens?|sections?|products?|items?|videos?|reels?|logos?|concepts?|revisions?|rounds?|languages?|minutes?|mins?|seconds?|secs?|users?|charts?|reports?)\b/i;

export const RANGE_RE = /\b\d+\s*(?:-|to|or|se)\s*\d+\s*(?:pages?|screens?|videos?|days?|weeks?|minutes?|mins?)\b/i;

export const PLATFORM_RE =
  /\b(?:android|ios|iphone|both platforms|play ?store|app ?store|wordpress|shopify|wix|webflow|react|next\.?js|flutter|power ?bi|tableau|excel|google sheets|looker|figma)\b/i;

export const PAYMENT_RE = /\b(?:razorpay|upi|paytm|phonepe|gpay|google pay|stripe|paypal|cash on delivery|cod|card payments?|net ?banking)\b/i;

// Website references (not email addresses).
export const URL_RE = /\bhttps?:\/\/\S+|\bwww\.\S+|(?<![@.\w-])[a-z0-9-]+\.(?:com|in|co|io|org|net)\b(?!@)/i;

export const ASPECT_RE = /\b(?:16:9|9:16|1:1|4:5|vertical|horizontal|portrait|landscape|reels? format|shorts format|1080p|4k)\b/i;

export const COLOR_RE = /\b(?:red|blue|green|yellow|orange|purple|pink|black|white|gold|golden|brown|grey|gray|maroon|navy|teal|pastel)\b/i;

/** Common misspellings of a key word: one letter dropped or two neighbours swapped ("wesbite", "webiste"). */
export function typoAlt(word: string, exclude: string[] = []): string {
  const v = new Set([word]);
  for (let i = 0; i < word.length; i++) v.add(word.slice(0, i) + word.slice(i + 1));
  for (let i = 0; i < word.length - 1; i++) v.add(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2));
  return [...v]
    .filter((x) => x.length >= 4 && !exclude.includes(x))
    .sort((a, b) => b.length - a.length)
    .join("|");
}

export function hasDate(s: string) {
  return DATE_RE.test(s);
}
export function hasMoney(s: string) {
  return MONEY_RE.test(s);
}
export function hasCount(s: string) {
  return COUNT_RE.test(s) && !RANGE_RE.test(s);
}
export function hasRange(s: string) {
  return RANGE_RE.test(s);
}

const NUM = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|ek|do|teen|char|paanch|onnu|rendu|moonu|naalu|anju)";

/** True when the text gives an exact count of one of `nouns` (ranges like "5-7 pages" do not count). */
export function countOf(s: string, nouns: string): boolean {
  // "around 200 products" is an estimate, not an exact count.
  const exact = new RegExp(`(?<!(?:around|about|approx\\.?|approximately|roughly|nearly|almost|lagbhag|takriban|kitne|maybe)\\s+)\\b${NUM}\\s*(?:${nouns})\\b`, "i");
  const range = new RegExp(`\\b${NUM}\\s*(?:-|to|or|se|–)\\s*${NUM}\\s*(?:${nouns})\\b`, "i");
  return exact.test(s) && !range.test(s);
}

export function rangeOf(s: string, nouns: string): boolean {
  return new RegExp(`\\b${NUM}\\s*(?:-|to|or|se|–)\\s*${NUM}\\s*(?:${nouns})\\b`, "i").test(s);
}
