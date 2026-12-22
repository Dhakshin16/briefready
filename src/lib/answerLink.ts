// Client answer link: the questions and assumptions travel in the URL fragment (#…),
// which browsers never send to a server. The client answers on their phone and sends
// the reply on WhatsApp, already in the "1. … / A1 ok" format that reconcile() reads.

import { detectPii } from "./engine/redact";

export interface AnswerForm {
  v: 1;
  /** Greeting line, e.g. "Hi! Thanks for your message about the website." */
  g: string;
  q: { t: string; o: string[] }[];
  a: string[];
  /** Freelancer's WhatsApp number (digits only), optional. */
  w?: string;
  /** Language of the page's own words: English, Hinglish or Tanglish (matches the client message). */
  l?: "en" | "hi" | "ta";
}

export interface Answers {
  q: string[];
  /** "ok", "" (not answered) or the client's correction. */
  a: { ok: boolean | null; fix: string }[];
}

const MAX_LEN = 600;

/** Phone numbers and emails are removed before anything is put in a link that may be forwarded. */
function scrub(s: string): string {
  const hits = detectPii(s).filter((h) => h.kind !== "name");
  let out = s;
  for (const h of [...hits].sort((x, y) => y.start - x.start)) out = out.slice(0, h.start) + "…" + out.slice(h.end);
  return out.slice(0, MAX_LEN);
}

function toB64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(s: string): string {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function makeForm(
  greeting: string,
  questions: { text: string; options: string[] }[],
  assumptions: string[],
  whatsapp?: string,
  lang: "en" | "hi" | "ta" = "en",
): AnswerForm {
  const digits = (whatsapp ?? "").replace(/\D/g, "");
  return {
    v: 1,
    g: scrub(greeting),
    q: questions.map((x) => ({ t: scrub(x.text), o: x.options.map(scrub).slice(0, 6) })),
    a: assumptions.map(scrub),
    ...(digits.length >= 10 ? { w: digits.length === 10 ? `91${digits}` : digits } : {}),
    ...(lang !== "en" ? { l: lang } : {}),
  };
}

export function encodeForm(form: AnswerForm): string {
  return "f=" + toB64Url(JSON.stringify(form));
}

/** Returns null for a missing, damaged or unknown link instead of throwing. */
export function decodeForm(hash: string): AnswerForm | null {
  const m = hash.replace(/^#/, "").match(/(?:^|&)f=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const f = JSON.parse(fromB64Url(m[1])) as AnswerForm;
    if (f?.v !== 1 || !Array.isArray(f.q) || !Array.isArray(f.a)) return null;
    if (!f.q.every((x) => typeof x?.t === "string" && Array.isArray(x.o)) || !f.a.every((x) => typeof x === "string")) return null;
    return f;
  } catch {
    return null;
  }
}

/** Builds the reply text Spec Sense already understands: "1. 5 pages", "A1 ok", "A2 no, 3 rounds". */
export function replyText(form: AnswerForm, ans: Answers): string {
  const lines: string[] = [];
  form.q.forEach((_, i) => {
    const v = (ans.q[i] ?? "").replace(/\s+/g, " ").trim();
    if (v) lines.push(`${i + 1}. ${v}`);
  });
  form.a.forEach((_, i) => {
    const x = ans.a[i];
    if (!x || x.ok === null) return;
    const fix = x.fix.replace(/\s+/g, " ").trim();
    lines.push(x.ok ? `A${i + 1} ok` : `A${i + 1} no${fix ? `, ${fix}` : ""}`);
  });
  return lines.join("\n");
}

export function whatsappUrl(text: string, number?: string): string {
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
}

/** The answer page's own words in the client's language. Replies stay in the "1. … / A1 ok" format either way. */
export const PAGE_TEXT = {
  en: {
    title: "A few quick questions before the price",
    intro: "Answer what you can. Skip anything you're not sure about. It takes about a minute.",
    type: "Or type your answer",
    assume: "Unless you say otherwise, I'll go with:",
    ok: "That's fine",
    change: "Change it",
    instead: "What should it be instead?",
    privacy: "Your answers are not saved anywhere. They only go into the WhatsApp message you choose to send.",
    answered: (a: number, t: number) => `${a} of ${t} answered`,
    reply: "your reply:",
    send: "Send on WhatsApp",
    copy: "Copy",
    copied: "Copied",
  },
  hi: {
    title: "Price batane se pehle kuch chhote sawaal",
    intro: "Jo pata ho woh bata dijiye, baaki skip kar sakte hain. Bas ek minute lagega.",
    type: "Ya apna jawab likhiye",
    assume: "Aap kuch alag nahi bolte toh main yeh maan ke chalunga:",
    ok: "Theek hai",
    change: "Badalna hai",
    instead: "Iski jagah kya chahiye?",
    privacy: "Aapke jawab kahin save nahi hote. Woh sirf us WhatsApp message mein jaate hain jo aap bhejte hain.",
    answered: (a: number, t: number) => `${t} mein se ${a} ka jawab diya`,
    reply: "aapka reply:",
    send: "WhatsApp pe bhejiye",
    copy: "Copy",
    copied: "Copy ho gaya",
  },
  ta: {
    title: "Price solradhuku munnadi konjam kelvigal",
    intro: "Theriyadhadhu ellam skip pannalaam. Oru nimisham dhaan aagum.",
    type: "Illa unga badhil type pannunga",
    assume: "Neenga vera edhuvum sollalana, idha vechu start pannuren:",
    ok: "Sari",
    change: "Maathanum",
    instead: "Idhukku badhila enna venum?",
    privacy: "Unga badhilgal enga-yum save aagadhu. Neenga anuppura WhatsApp message-la mattum dhaan pogum.",
    answered: (a: number, t: number) => `${t}-la ${a} ku badhil sonneenga`,
    reply: "unga reply:",
    send: "WhatsApp-la anuppunga",
    copy: "Copy",
    copied: "Copy aachu",
  },
} as const;
