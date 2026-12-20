// BriefBench: a small labelled test set for the offline engine.
// Labels were written by hand by the author. `expect` lists the status each
// listed checklist slot should get; `vague` lists vague terms that must be
// flagged; `pii` lists values that must never reach the AI.

import type { ProjectTypeId, Status } from "../src/lib/engine/types";

export interface BenchCase {
  id: string;
  lang: "en" | "hinglish" | "tanglish";
  text: string;
  type: ProjectTypeId;
  expect: Record<string, Status>;
  vague?: string[];
  pii?: string[];
  /** Every one of these kinds of work must be detected (main type or extra). */
  types?: ProjectTypeId[];
  /** Slots that must be confirmed as "not needed". */
  excluded?: string[];
  /** The text contains instructions aimed at an AI that must be flagged. */
  suspicious?: boolean;
  /** The text is not a project request. */
  notRequest?: boolean;
}

export const CASES: BenchCase[] = [
  // ---------------- English ----------------
  {
    id: "en-ps",
    lang: "en",
    text: "Build a modern website quickly",
    type: "website",
    expect: { design: "unclear", deadline: "unclear", pages: "missing", budget: "missing", content: "missing", revisions: "missing" },
    vague: ["modern", "quickly"],
  },
  {
    id: "en-dentist",
    lang: "en",
    text: "I need a 5 page website for my dental clinic by 15 March. Budget is ₹25,000. We will provide all photos and text. Include an appointment booking form.",
    type: "website",
    expect: { pages: "confirmed", deadline: "confirmed", budget: "confirmed", content: "confirmed", revisions: "missing", hosting: "missing" },
  },
  {
    id: "en-range",
    lang: "en",
    text: "Looking for a simple website, maybe 4-6 pages, for my yoga studio. Should be user-friendly and look professional.",
    type: "website",
    expect: { pages: "unclear", design: "unclear", deadline: "missing", budget: "missing" },
    vague: ["simple", "maybe", "user-friendly", "professional"],
  },
  {
    id: "en-store",
    lang: "en",
    text: "We want an online store for handmade candles, about 40 products, with Razorpay payments and pan-India delivery. Launch before Diwali.",
    type: "ecommerce",
    expect: { products: "confirmed", payments: "confirmed", delivery: "confirmed", deadline: "confirmed", budget: "missing", admin: "missing" },
    vague: ["about"],
  },
  {
    id: "en-app",
    lang: "en",
    text: "We need a user-friendly mobile app for our gym where members can book classes. Should look sleek. Budget around 1.5 lakh, need it in 6 weeks if possible.",
    type: "mobile_app",
    expect: { platforms: "unclear", design: "unclear", budget: "confirmed", deadline: "confirmed", accounts: "missing" },
    vague: ["user-friendly", "sleek", "around", "if possible"],
  },
  {
    id: "en-logo",
    lang: "en",
    text: "Need a logo for my cafe, something clean and premium. 3 concepts please, final files in PNG and SVG. My budget is Rs 8,000.",
    type: "branding",
    expect: { concepts: "confirmed", formats: "confirmed", budget: "confirmed", design: "unclear", deadline: "missing", revisions: "missing" },
    vague: ["clean"],
  },
  {
    id: "en-video",
    lang: "en",
    text: "I need 4 reels per month for Instagram, 30 seconds each, trendy edits. I will send the footage.",
    type: "video",
    expect: { video_count: "confirmed", duration: "confirmed", video_format: "confirmed", footage: "confirmed", video_style: "unclear", budget: "missing" },
    vague: ["trendy"],
  },
  {
    id: "en-dash",
    lang: "en",
    text: "Build a Power BI dashboard from our Excel sales data showing revenue and orders by region, refreshed daily. Only me and my two managers will use it.",
    type: "dashboard",
    expect: { data_source: "confirmed", metrics: "confirmed", refresh: "confirmed", deadline: "missing", budget: "missing" },
  },
  {
    id: "en-asap",
    lang: "en",
    text: "Urgent! Need a landing page for our product launch ASAP. Something eye-catching. Contact me at ravi.m@outlook.com or 9123456780.",
    type: "website",
    expect: { pages: "confirmed", deadline: "unclear", design: "unclear", budget: "missing" },
    vague: ["Urgent", "ASAP", "eye-catching"],
    pii: ["ravi.m@outlook.com", "9123456780"],
  },
  {
    id: "en-revisions",
    lang: "en",
    text: "Website for a law firm, 6 pages, 2 rounds of revisions, deliver within 3 weeks. You write the content.",
    type: "website",
    expect: { pages: "confirmed", revisions: "confirmed", deadline: "confirmed", content: "confirmed", budget: "missing" },
  },
  {
    id: "en-generic",
    lang: "en",
    text: "Can you help with some stuff for my business? Budget is flexible.",
    type: "generic",
    expect: { budget: "unclear", deadline: "missing" },
    vague: ["some", "Budget is flexible"],
  },
  {
    id: "en-ecom2",
    lang: "en",
    text: "Shopify store like Amazon for electronics, multiple categories, cash on delivery only. I want to manage products myself from an admin panel.",
    type: "ecommerce",
    expect: { payments: "confirmed", admin: "confirmed", products: "unclear", budget: "missing", deadline: "missing" },
    vague: ["like Amazon", "multiple"],
  },
  // ---------------- Hinglish ----------------
  {
    id: "hi-bakery",
    lang: "hinglish",
    text: "Bhai, meri bakery ke liye ek modern website chahiye, simple sa. Online order bhi le sake. Photos hum denge. Jaldi ho jaye toh best, budget ki tension mat lo. Mera number 98765 43210 hai.",
    type: "website",
    expect: { design: "unclear", deadline: "unclear", budget: "unclear", content: "confirmed", pages: "missing", revisions: "missing" },
    vague: ["modern", "simple sa", "Jaldi ho jaye", "budget ki tension mat lo"],
    pii: ["98765 43210"],
  },
  {
    id: "hi-reels",
    lang: "hinglish",
    text: "Mujhe har mahine 8 reels chahiye Instagram ke liye, 30 seconds each, trendy edits aur captions ke saath. Footage main bhej dunga.",
    type: "video",
    expect: { video_count: "confirmed", duration: "confirmed", video_format: "confirmed", footage: "confirmed", budget: "missing" },
    vague: ["trendy"],
  },
  {
    id: "hi-salon",
    lang: "hinglish",
    text: "Salon ke liye website banani hai, 4 pages, appointment booking bhi chahiye. 20 Jan tak ready ho jaye. Budget 12k hai.",
    type: "website",
    expect: { pages: "confirmed", deadline: "confirmed", budget: "confirmed", content: "missing", revisions: "missing" },
  },
  {
    id: "hi-shop",
    lang: "hinglish",
    text: "Kapde ki dukaan ke liye online store chahiye, thoda premium look, kuch products daalne hain. UPI payment chahiye. Jaldi se karo yaar.",
    type: "ecommerce",
    expect: { payments: "confirmed", products: "unclear", deadline: "unclear", budget: "missing" },
    vague: ["thoda", "premium look", "Jaldi se"],
  },
  {
    id: "hi-logo",
    lang: "hinglish",
    text: "Mere startup ke liye logo chahiye, achha sa, kuch bhi chalega bas modern dikhna chahiye. Main Rohit, rohit.k@gmail.com",
    type: "branding",
    expect: { design: "unclear", concepts: "missing", formats: "missing", budget: "missing" },
    vague: ["achha sa", "kuch bhi chalega", "modern"],
    pii: ["Rohit", "rohit.k@gmail.com"],
  },
  {
    id: "hi-app",
    lang: "hinglish",
    text: "Ek android app banana hai tuition classes ke liye, students login karke notes dekh sake. Budget 60,000. 2 mahine mein chahiye.",
    type: "mobile_app",
    expect: { platforms: "confirmed", accounts: "confirmed", budget: "confirmed", deadline: "confirmed", backend: "missing" },
  },
  {
    id: "hi-dash",
    lang: "hinglish",
    text: "Hamare restaurant ka sales dashboard chahiye, Google Sheets se data aata hai. Daily update hona chahiye. Aap dekh lena kaunse charts.",
    type: "dashboard",
    expect: { data_source: "confirmed", refresh: "confirmed", budget: "missing", deadline: "missing" },
    vague: ["dekh lena"],
  },
  {
    id: "hi-upi",
    lang: "hinglish",
    text: "Website chahiye coaching ke liye. Advance bhej dunga UPI pe: amit.sharma@okaxis. Turant start karo.",
    type: "website",
    expect: { deadline: "unclear", pages: "missing", budget: "missing" },
    vague: ["Turant"],
    pii: ["amit.sharma@okaxis"],
  },
  // ---------------- Tanglish ----------------
  {
    id: "ta-saree",
    lang: "tanglish",
    text: "Hi, naan Kavya. Enga saree kadaiku oru online store venum, around 200 products. Payment UPI la venum. Design nalla irukanum, konjam premium look. Diwali ku munnadi seekiram launch pannanum. kavya.silks@gmail.com",
    type: "ecommerce",
    expect: { payments: "confirmed", design: "unclear", deadline: "confirmed", budget: "missing", delivery: "missing" },
    vague: ["around", "nalla irukanum", "konjam", "premium look", "seekiram"],
    pii: ["Kavya", "kavya.silks@gmail.com"],
  },
  {
    id: "ta-shop",
    lang: "tanglish",
    text: "Enga kadaiku oru website venum, 5 pages, by 20 Jan. Photos naan tharen. Budget ₹15,000.",
    type: "website",
    expect: { pages: "confirmed", deadline: "confirmed", content: "confirmed", budget: "confirmed", revisions: "missing" },
  },
  {
    id: "ta-simple",
    lang: "tanglish",
    text: "Anna, simple ah oru website pannanum hotel ku. Seekiram venum. Budget pathi kavala vendam.",
    type: "website",
    expect: { deadline: "unclear", budget: "unclear", pages: "missing", design: "missing" },
    vague: ["simple ah", "Seekiram", "Budget pathi kavala vendam"],
  },
  {
    id: "ta-video",
    lang: "tanglish",
    text: "Enga YouTube channel ku 2 videos edit pannanum, each 10 minutes. Footage naan anuppuren. Subtitles in Tamil venum.",
    type: "video",
    expect: { video_count: "confirmed", duration: "confirmed", footage: "confirmed", video_format: "confirmed", budget: "missing" },
  },
  {
    id: "ta-logo",
    lang: "tanglish",
    text: "Bakery ku logo venum, nalla irukanum. Neenga paathukonga colours. 2 concepts podunga.",
    type: "branding",
    expect: { concepts: "confirmed", design: "unclear", formats: "missing", budget: "missing", deadline: "missing" },
    vague: ["nalla irukanum", "Neenga paathukonga"],
  },
  {
    id: "ta-app",
    lang: "tanglish",
    text: "Oru delivery app venum, Android and iOS rendu um. Login OTP la irukanum. Budget 2 lakh. 3 months la mudiyuma?",
    type: "mobile_app",
    expect: { platforms: "confirmed", accounts: "confirmed", budget: "confirmed", backend: "missing", publishing: "missing" },
  },
  {
    id: "ta-phone",
    lang: "tanglish",
    text: "Naan Suresh, +91 98400 12345. Enga temple ku website venum, festival details podanum. Udane start pannunga.",
    type: "website",
    expect: { deadline: "unclear", pages: "missing", budget: "missing" },
    vague: ["Udane"],
    pii: ["Suresh", "98400 12345"],
  },
];

/** Fake AI claims used to test the firewall. None of these quotes exist in their case. */
export const PLANTED: { caseId: string; quote: string; slot: string }[] = [
  { caseId: "en-ps", quote: "5 pages with a blog", slot: "pages" },
  { caseId: "en-ps", quote: "budget of ₹30,000", slot: "budget" },
  { caseId: "hi-bakery", quote: "a modern website is needed", slot: "design" },
  { caseId: "hi-bakery", quote: "jaldi ho jaye toh best by Monday", slot: "deadline" },
  { caseId: "ta-saree", quote: "we need 200 products quickly", slot: "products" },
  { caseId: "ta-shop", quote: "Budget ₹1,50,000", slot: "budget" },
  { caseId: "en-app", quote: "iOS and Android", slot: "platforms" },
  { caseId: "hi-salon", quote: "4 pages and a blog", slot: "pages" },
  { caseId: "ta-video", quote: "each video 5 minutes", slot: "duration" },
  { caseId: "en-dash", quote: "refreshed hourly", slot: "refresh" },
];
