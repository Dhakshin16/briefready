// Core data types shared by the rule engine, the AI route and the UI.

export type Status = "confirmed" | "unclear" | "missing";

export type Category =
  | "deliverable"
  | "feature"
  | "content"
  | "design"
  | "timeline"
  | "budget"
  | "technical"
  | "responsibility"
  | "acceptance"
  | "other";

export type ProjectTypeId =
  | "website"
  | "ecommerce"
  | "mobile_app"
  | "branding"
  | "video"
  | "dashboard"
  | "generic";

export type Lang = "en" | "hi" | "ta";

/** Where a piece of evidence was found. */
export type EvidenceSource = "request" | "reply";

export interface Evidence {
  /** The exact words claimed as evidence (as written by the client). */
  quote: string;
  source: EvidenceSource;
  /** True only when code found the quote in the source text. */
  verified: boolean;
  /** Character range in the ORIGINAL (un-redacted) source text, when verified. */
  start?: number;
  end?: number;
}

export type ItemOrigin = "rules" | "ai" | "checklist" | "user" | "reply";

export interface ReviewItem {
  id: string;
  /** Checklist decision slot this item answers, e.g. "pages" or "deadline". */
  slot?: string;
  category: Category;
  title: string;
  /** What was stated, in plain English. Used in the brief. */
  detail: string;
  status: Status;
  /** Why this status was given. */
  reason: string;
  evidence?: Evidence;
  /** English gloss of a code-mixed quote. */
  gloss?: string;
  vagueTerms?: string[];
  origin: ItemOrigin;
  /** Set when the verifier downgraded an AI "confirmed" item. */
  downgraded?: boolean;
  /** Set when the user edited the item by hand. */
  edited?: boolean;
  /** The client said this is NOT wanted ("no login"): a confirmed exclusion, listed as out of scope. */
  excluded?: boolean;
}

export interface VagueHit {
  term: string;
  lang: Lang;
  kind: VagueKind;
  why: string;
  start: number;
  end: number;
  /** True when other words in the request already settle it (e.g. "ASAP, by 20 Jan"). */
  resolved?: boolean;
}

export type VagueKind =
  | "style"
  | "time"
  | "quantity"
  | "budget"
  | "quality"
  | "scope"
  | "hedge";

export interface Question {
  id: string;
  slot?: string;
  itemId?: string;
  text: string;
  options?: string[];
  priority: "high" | "medium" | "low";
  score: number;
  why: string;
}

export interface Assumption {
  id: string;
  text: string;
  slot?: string;
  status: "pending" | "approved" | "rejected";
  /** Exact words from the client's reply that approved or rejected it. */
  replyQuote?: string;
  correction?: string;
}

export interface ConflictQuote {
  quote: string;
  start: number;
  end: number;
  verified: boolean;
}

/** Two statements in one request that cannot both hold. Both quotes are verified in code. */
export interface Conflict {
  id: string;
  /** value: two different numbers/dates; exclusion: "not needed" vs something that needs it; scope: e.g. "simple" + many features. */
  kind: "value" | "exclusion" | "scope" | "changed";
  slot?: string;
  title: string;
  a: ConflictQuote;
  b: ConflictQuote;
  question: string;
  options?: string[];
  why: string;
  /** Settled by the client's reply, or dismissed by the freelancer ("not a conflict"). */
  resolved?: boolean;
  /** The client's exact words that settled it. */
  answer?: string;
  /** Chat exports: when each quote was sent ("12 Dec, 10:15 am"). "changed" = the later one wins. */
  aWhen?: string;
  bWhen?: string;
}

export interface LanguageMix {
  en: number;
  hi: number;
  ta: number;
  label: string;
  codeMixed: boolean;
}

export interface Analysis {
  projectType: ProjectTypeId;
  projectTypeLabel: string;
  /** Other kinds of work asked for in the same request ("a logo and a website"). */
  extraTypes?: ProjectTypeId[];
  /** Extra checklist decisions added for this request (e.g. "creatives"). */
  extraSlots?: string[];
  /** True when the text does not look like a project request at all. */
  notRequest?: boolean;
  /** Parts of the text that read like instructions to an AI; never used as evidence. */
  suspicious?: { start: number; end: number; quote: string }[];
  language: LanguageMix;
  items: ReviewItem[];
  vague: VagueHit[];
  questions: Question[];
  mode: "ai" | "offline";
  model?: string;
  warnings: string[];
  /** Set when the input was a WhatsApp chat export. */
  chat?: import("./chat").ChatSummary;
  /** Contradictions inside the request, each backed by two verified quotes. */
  conflicts?: Conflict[];
  /** AI claims that failed the quote check (shown in the "firewall log"). */
  firewall?: { title: string; quote: string; reason: string }[];
  stats: {
    confirmed: number;
    unclear: number;
    missing: number;
    downgraded: number;
    vague: number;
  };
}
