// Assumption register: a freelancer may proceed on an assumption only if the
// client explicitly approves it. Until then it is never shown as Confirmed.

import type { Assumption, ReviewItem } from "./types";
import { FEATURES } from "./checklists";
import { uid } from "./text";

export const DEFAULT_ASSUMPTIONS: Record<string, string> = {
  deadline: "Delivery within 3 weeks of receiving all content.",
  budget: "Final price quoted after this scope is agreed; 50% advance, 50% on delivery.",
  content: "You provide all text and photos; I add up to 5 free stock images where needed.",
  acceptance: "Work is accepted after you review it on a test link and approve it on WhatsApp or email.",
  revisions: "2 rounds of changes are included; further rounds are charged separately.",
  pages: "5 pages: Home, About, Products/Services, Gallery, Contact.",
  functions: "Information website with a contact form and WhatsApp button; no online payments.",
  design: "I show 2 homepage style options based on your logo colours; you pick one.",
  hosting: "You buy the domain and hosting in your name; I set them up.",
  products: "Up to 30 products at launch; I upload them from a list you send.",
  payments: "Razorpay checkout supporting UPI and cards; gateway fees paid by you.",
  delivery: "Local delivery in your city only, with a flat delivery charge.",
  admin: "A simple admin panel to add or edit products and see orders.",
  platforms: "Android app first; iOS can follow as a separate phase.",
  accounts: "Customers log in with phone number + OTP.",
  backend: "Firebase backend with a basic admin panel.",
  publishing: "I publish the app on Play Store using your developer account.",
  brand_items: "Logo only (visiting cards and social templates quoted separately).",
  concepts: "3 initial logo concepts; you pick one to refine.",
  formats: "Final files in PNG, SVG and PDF.",
  video_count: "This order covers one video.",
  duration: "Final video length 30–60 seconds.",
  footage: "You send the raw footage; I use stock clips only where needed.",
  video_style: "Captions included, with royalty-free background music.",
  video_format: "Vertical 9:16 export for Instagram Reels / YouTube Shorts.",
  data_source: "Data comes from one Excel / Google Sheet that you maintain.",
  metrics: "Up to 6 KPIs, agreed as a written list before building.",
  refresh: "Data refreshes once a day.",
  dash_users: "Only you have access, through a login.",
  deliverables_generic: "The exact deliverables are listed in writing and agreed before work starts.",
};

export function suggestAssumption(item: ReviewItem): string {
  if (item.slot?.startsWith("f:")) {
    const f = FEATURES.find((x) => `f:${x.id}` === item.slot);
    if (f?.assume) return f.assume;
  }
  if (item.slot && DEFAULT_ASSUMPTIONS[item.slot]) return DEFAULT_ASSUMPTIONS[item.slot];
  return `${item.title}: ${item.detail || "to be decided"} (my proposal — please confirm).`;
}

export function makeAssumption(item: ReviewItem, text?: string): Assumption {
  return { id: uid("a"), slot: item.slot ?? item.id, text: text ?? suggestAssumption(item), status: "pending" };
}
