// Scope-creep follow-ups (22 Dec). Written BEFORE the first run of checkScope on them,
// and with baselines that are not app samples, so the check was not tuned on these.
// Each case: an agreed request, a later client message, whether the later message
// changes the scope, and a word that the flagged finding should mention.

export interface ScopeCase {
  id: string;
  base: string;
  later: string;
  /** true: the follow-up changes the agreed scope (new, changed or contradicting). */
  creep: boolean;
  /** For creep cases: a word expected in a flagged finding's title or quote. */
  about?: string;
}

const DENTAL = "I need a 5 page website for my dental clinic. Budget 25k. Deadline 30 Jan. No online booking needed.";
const SALON = "Mujhe apne salon ke liye website chahiye, 4 pages. Budget 15k. Login nahi chahiye.";
const STORE = "Enga kadaikku online store venum, 50 products. Budget 30k. COD mattum podhum.";
const LOGO = "Need a logo for my cafe, 3 concepts, 2 revisions. Budget 5k.";
const APP = "Android app for my gym, members can see class schedule. Budget 60k.";

export const SCOPE_CASES: ScopeCase[] = [
  { id: "en-pages", base: DENTAL, later: "Can we make it 7 pages?", creep: true, about: "page" },
  { id: "en-booking-reversal", base: DENTAL, later: "Patients should be able to book appointments online.", creep: true, about: "book" },
  { id: "en-blog", base: DENTAL, later: "Also add a blog section", creep: true, about: "blog" },
  { id: "en-fits", base: DENTAL, later: "Thanks, 5 pages is perfect, deadline 30 Jan works", creep: false },
  { id: "en-deadline", base: DENTAL, later: "Deadline can be 15 Feb instead", creep: true, about: "eadline" },
  { id: "hi-gallery", base: SALON, later: "Ek gallery page bhi add kar do", creep: true, about: "allery" },
  { id: "hi-budget", base: SALON, later: "Budget 12k kar do please", creep: true, about: "udget" },
  { id: "hi-fits", base: SALON, later: "Sab theek hai, aage badho", creep: false },
  { id: "hi-login-reversal", base: SALON, later: "Customers ko login karke apni bookings dekhni hain", creep: true, about: "ogin" },
  { id: "ta-payment", base: STORE, later: "Razorpay payment um venum", creep: true, about: "ayment" },
  { id: "ta-products", base: STORE, later: "100 products aagum", creep: true, about: "roduct" },
  { id: "ta-fits", base: STORE, later: "Ok sari, adhe plan", creep: false },
  { id: "logo-extra", base: LOGO, later: "Also need business cards and a menu design", creep: true, about: "card" },
  { id: "logo-concepts", base: LOGO, later: "Can I get 5 concepts?", creep: true, about: "oncept" },
  { id: "app-ios", base: APP, later: "iOS version also needed", creep: true, about: "iOS" },
  { id: "app-fits", base: APP, later: "Thanks! Android only is fine.", creep: false },
];
