// Project-type decision checklists. "Missing" is defined here, not by the AI:
// a required decision with no verified evidence is Missing.

import type { Category, ProjectTypeId } from "./types";
import {
  ASPECT_RE,
  COLOR_RE,
  countOf,
  hasDate,
  hasMoney,
  PAYMENT_RE,
  PLATFORM_RE,
  typoAlt,
  URL_RE,
} from "./patterns";

// Misspellings seen in real chat messages ("wesbite", "bugdet", "revison").
const T_WEBSITE = typoAlt("website");
const T_BUDGET = typoAlt("budget", ["budge"]);
const T_REVISION = typoAlt("revision");
const T_DASHBOARD = typoAlt("dashboard");
const T_ECOMMERCE = typoAlt("ecommerce");
const T_VIDEO = typoAlt("video", ["vide"]);
const T_DEADLINE = typoAlt("deadline");

export interface Impact {
  /** Blocks giving a price. */
  quote: number;
  /** Blocks starting work. */
  start: number;
  /** Risk of rework if guessed wrong. */
  rework: number;
}

export interface Slot {
  id: string;
  label: string;
  category: Category;
  /** Detects that the client mentioned this decision at all. */
  mention: RegExp;
  /** True when the clause is specific enough to confirm the decision. */
  concrete: (clause: string) => boolean;
  question: string;
  options?: string[];
  impact: Impact;
  /** "No login" / "payments not needed" settles this decision as a confirmed exclusion. */
  negatable?: boolean;
}

const PROVIDES =
  /\b(?:we|i|client|hum|main|naan|naanga|nanga|our team)\s+(?:will\s+|shall\s+|can\s+)?(?:provide|give|send|share|supply|write|denge|de denge|bhej denge|bhejenge|de dunga|de dungi|bhej dunga|bhej dungi|bhejunga|bhejungi|dunga|dungi|tharen|tharom|kudukaren|anuppuren|anupuren)\b|\b(?:provided by|from our side|humari taraf se|hum denge|we have (?:the )?(?:content|photos|images|text|logo))\b|\b(?:you|aap|neenga)\s+(?:will\s+|should\s+)?(?:write|create|arrange|source)\b/i;

const CREATIVE_NOUNS =
  "(?:instagram |insta |facebook |linkedin |social media |whatsapp |festival |print )?(?:posts|banners?|flyers?|brochures?|posters?|creatives?|thumbnails?|pamphlets?|standees?|stickers?)";
/** Posts, banners, flyers: a counted or qualified mention ("3 instagram posts", "some festival posts"). */
export const CREATIVES_RE =
  /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|ek|do|teen|char|paanch|rendu|moonu|some|few|kuch)\s+(?:instagram |insta |facebook |linkedin |social media |whatsapp |festival |print )?(?:posts?|banners?|flyers?|brochures?|posters?|creatives?|thumbnails?|pamphlets?|standees?|stickers?)|(?:instagram|insta|facebook|linkedin|social media|festival)\s+(?:posts|creatives?|banners?|posters?))\b/i;

const S = {
  deadline: {
    id: "deadline",
    label: "Deadline",
    category: "timeline",
    mention:
      new RegExp(`\\b(?:${T_DEADLINE}|launch|go live|asap|quickly|quick|soon|urgent|urgently|jaldi|turant|kal tak|seekiram|sikiram|udane|timeline|ready by|deliver by|done by|launch date)\\b`, "i"),
    concrete: (c: string) => hasDate(c),
    question: "By what date do you need it delivered or live? Is there a launch or event it must be ready for?",
    options: ["Within 1 week", "2–3 weeks", "About a month", "A specific date: ___"],
    impact: { quote: 2, start: 2, rework: 1 },
  },
  budget: {
    id: "budget",
    label: "Budget",
    category: "budget",
    mention: new RegExp(`\\b(?:${T_BUDGET}|budjet|price|pricing|cost|charges|fees?|pay|paisa|paise|amount|rate|quote|₹|rs\\.?|inr)\\b|₹`, "i"),
    concrete: (c: string) => hasMoney(c),
    question: "What budget range have you planned for this?",
    options: ["Under ₹10,000", "₹10,000–25,000", "₹25,000–50,000", "Above ₹50,000"],
    impact: { quote: 3, start: 1, rework: 1 },
  },
  content: {
    id: "content",
    label: "Content owner (text, images)",
    category: "responsibility",
    mention:
      /\b(?:content|photos?|images?|pictures?|text|copy|copywriting|write[- ]?ups?|descriptions?|material|assets|footage|logo files?)\b/i,
    concrete: (c: string) => PROVIDES.test(c),
    question: "Who will provide the text and images — will you send them, or should I create or source them?",
    options: ["I will send all content", "Please write/source it (extra cost)", "Mix of both"],
    impact: { quote: 2, start: 2, rework: 1 },
  },
  acceptance: {
    id: "acceptance",
    label: "Definition of done / approval",
    category: "acceptance",
    mention: /\b(?:approv\w*|sign[- ]?off|acceptance|done when|final(?:ise|ize)?|criteria|test(?:ing)?|handover)\b/i,
    concrete: (c: string) => /\b(?:done when|accepted when|approve after|acceptance criteria|sign[- ]?off (?:after|when|by))\b/i.test(c),
    question: "How will we agree the work is finished — what will you check before approving it?",
    options: ["Review on a test link, then approve", "Approve each page/part separately", "Other: ___"],
    impact: { quote: 1, start: 0, rework: 3 },
  },
  revisions: {
    id: "revisions",
    label: "Number of revisions",
    category: "acceptance",
    mention: new RegExp(`\\b(?:(?:${T_REVISION})s?|revison?s?|changes|iterations?|rounds?|corrections?|modifications?)\\b`, "i"),
    concrete: (c: string) => countOf(c, `(?:${T_REVISION})s?|revisons?|rounds?|changes|iterations?|corrections?`) || /\b(?:unlimited|no) revisions?\b/i.test(c),
    question: "How many rounds of changes should the price include?",
    options: ["1 round", "2 rounds", "3 rounds"],
    impact: { quote: 2, start: 0, rework: 2 },
  },
  pages: {
    id: "pages",
    label: "Pages / sections",
    category: "deliverable",
    // "About" only as a page ("About us", "about page", "Home, About, Contact"), never "don't worry about the budget".
    mention: /\b(?:pages?|pgs?|sections?|home ?page|about(?:\s+us|\s+page|(?=\s*[,/&]))|contact(?: us)?|services|gallery|landing page|one[- ]page|single[- ]page|menu page)\b/i,
    concrete: (c: string) =>
      countOf(c, "pages?|pgs?|sections?|screens?") ||
      /\b(?:one|single|1)[- ]?page\b|landing page/i.test(c) ||
      (c.match(/\b(?:home|about|contact|services|gallery|menu|blog|faq|pricing|portfolio|team|careers)\b/gi)?.length ?? 0) >= 3,
    question: "How many pages do you need, and which ones (e.g. Home, About, Services, Contact)?",
    options: ["1 page (landing)", "3–5 pages", "6–10 pages", "More than 10"],
    impact: { quote: 3, start: 2, rework: 2 },
  },
  functions: {
    id: "functions",
    label: "Core functions",
    category: "feature",
    mention: /\b(?:feature|function|functionality|form|booking|book|order|payment|login|cart|chat|blog|search|whatsapp|le sake|kar sake|panna mudiyanum)\b/i,
    concrete: () => false, // settled by the feature dictionary
    question: "Should visitors be able to do anything on the site (contact form, booking, online orders, payments), or is it information only?",
    options: ["Information only", "Contact/enquiry form", "Booking or orders", "Online payments"],
    impact: { quote: 3, start: 2, rework: 3 },
  },
  design: {
    id: "design",
    label: "Look & feel / references",
    category: "design",
    mention:
      /\b(?:design|look|style|theme|colou?rs?|template|reference|modern|clean|sleek|minimal|premium|attractive|beautiful|professional|eye-catching|stylish|trendy|vibe|feel)\b|\b(?:achha|accha|acha) (?:sa|si|dikh\w*|lag\w*|look\w*|design)\b|\bnalla (?:irukanum|irukkanum|iruka|look\w*|design)\b/i,
    concrete: (c: string) =>
      URL_RE.test(c) || (COLOR_RE.test(c) && /\b(?:colou?rs?|theme|brand|palette)\b/i.test(c)) || /\b(?:brand guide|style guide|figma)\b/i.test(c),
    question: "Can you share 2–3 websites or designs you like, and any brand colours or logo?",
    options: ["I'll send reference links", "Use my logo/colours", "You suggest 2 options"],
    impact: { quote: 1, start: 2, rework: 3 },
  },
  hosting: {
    id: "hosting",
    negatable: true,
    label: "Domain & hosting",
    category: "technical",
    mention: /\b(?:host(?:ing)?|domain|server|godaddy|hostinger|bigrock|vercel|netlify|web address|url)\b/i,
    concrete: (c: string) => URL_RE.test(c) || /\b(?:we have|already have|hamare paas|enkitta)\b.*\b(?:domain|hosting)\b/i.test(c),
    question: "Do you already have a domain name and hosting, or should I arrange them?",
    options: ["I have both", "I have a domain only", "Please arrange both"],
    impact: { quote: 1, start: 1, rework: 0 },
  },
  products: {
    id: "products",
    label: "Number of products",
    category: "deliverable",
    mention: /\b(?:products?|items?|catalog(?:ue)?|sku|stock|inventory)\b/i,
    concrete: (c: string) => countOf(c, "products?|items?|skus?"),
    question: "Roughly how many products will the store have at launch?",
    options: ["Under 20", "20–100", "100–500", "500+"],
    impact: { quote: 2, start: 1, rework: 1 },
  },
  payments: {
    id: "payments",
    negatable: true,
    label: "Payments",
    category: "feature",
    mention: /\b(?:payments?|pay|checkout|upi|razorpay|cod|cash on delivery|gpay|paytm)\b/i,
    concrete: (c: string) => PAYMENT_RE.test(c),
    question: "How should customers pay — UPI/Razorpay, card, cash on delivery, or a mix?",
    options: ["UPI / Razorpay", "Cash on delivery", "Both"],
    impact: { quote: 2, start: 1, rework: 2 },
  },
  delivery: {
    id: "delivery",
    negatable: true,
    label: "Delivery / shipping",
    category: "feature",
    mention: /\b(?:deliver(?:y|ies)|shipping|courier|pin ?code|pickup|dispatch)\b/i,
    concrete: (c: string) => /\b(?:pin ?code|courier|shiprocket|delhivery|local delivery|pickup only|pan[- ]india|city only)\b/i.test(c),
    question: "Where will you deliver — your city only, pan-India, or pickup — and do you need delivery charges by PIN code?",
    options: ["City only", "Pan-India", "Pickup only"],
    impact: { quote: 1, start: 1, rework: 1 },
  },
  admin: {
    id: "admin",
    negatable: true,
    label: "Admin / self-updates",
    category: "feature",
    mention: /\b(?:admin|manage|update (?:products|prices|content)|cms|edit (?:myself|ourselves)|khud update)\b/i,
    concrete: (c: string) => /\b(?:admin panel|cms|manage|update)\b/i.test(c),
    question: "Will you update products, prices or content yourself (admin panel), or will I make the updates?",
    options: ["Yes, I need an admin panel", "No, you update it"],
    impact: { quote: 2, start: 1, rework: 2 },
  },
  platforms: {
    id: "platforms",
    label: "Platforms (Android / iOS / web)",
    category: "technical",
    mention: /\b(?:android|ios|iphone|mobile|app ?store|play ?store|both platforms|web app)\b/i,
    concrete: (c: string) => PLATFORM_RE.test(c) || /\bweb app\b/i.test(c),
    question: "Which platforms do you need — Android, iOS, or both?",
    options: ["Android only", "iOS only", "Both", "Web app first"],
    impact: { quote: 3, start: 2, rework: 2 },
  },
  accounts: {
    id: "accounts",
    negatable: true,
    label: "User accounts / login",
    category: "feature",
    mention: /\b(?:login|log in|sign ?up|signup|account|register|otp|profile)\b/i,
    concrete: (c: string) => /\b(?:login|sign ?up|otp|register)\b/i.test(c),
    question: "Do users need to sign up or log in (e.g. with phone OTP), or can they use it without an account?",
    options: ["No login", "Phone OTP login", "Email login"],
    impact: { quote: 2, start: 1, rework: 2 },
  },
  backend: {
    id: "backend",
    negatable: true,
    label: "Data & admin backend",
    category: "technical",
    mention: /\b(?:database|backend|server|api|admin|data)\b/i,
    concrete: (c: string) => /\b(?:firebase|supabase|mongodb|mysql|postgres|existing api|admin panel)\b/i.test(c),
    question: "Where will the app's data live, and do you need an admin panel to manage it?",
    options: ["You choose (e.g. Firebase)", "We have an existing backend/API", "Need an admin panel too"],
    impact: { quote: 2, start: 1, rework: 2 },
  },
  publishing: {
    id: "publishing",
    negatable: true,
    label: "Store publishing",
    category: "responsibility",
    mention: /\b(?:publish|play ?store|app ?store|release|upload to store)\b/i,
    concrete: (c: string) => /\b(?:developer account|we have (?:a )?(?:play|apple)|publish (?:it|the app) (?:for|on))\b/i.test(c),
    question: "Should I publish the app to the stores, and do you have Google Play / Apple developer accounts?",
    options: ["Please publish; I have accounts", "Please publish; create accounts", "No publishing needed"],
    impact: { quote: 1, start: 0, rework: 1 },
  },
  brand_items: {
    id: "brand_items",
    label: "Branding deliverables",
    category: "deliverable",
    mention: /\b(?:logo|visiting card|business card|letterhead|brand guide|brand kit|social media kit|banner|packaging|stationery)\b/i,
    concrete: (c: string) => /\b(?:logo|visiting card|business card|letterhead|brand guide|banner|packaging)\b/i.test(c),
    question: "Which items do you need — only a logo, or also visiting cards, social media templates, a brand guide?",
    options: ["Logo only", "Logo + visiting card", "Full brand kit"],
    impact: { quote: 3, start: 1, rework: 1 },
  },
  concepts: {
    id: "concepts",
    label: "Number of concepts",
    category: "deliverable",
    mention: /\b(?:concepts?|options?|variations?|designs? to choose)\b/i,
    concrete: (c: string) => countOf(c, "concepts?|options?|variations?|designs?"),
    question: "How many initial design options would you like to choose from?",
    options: ["2 concepts", "3 concepts", "5 concepts"],
    impact: { quote: 2, start: 0, rework: 1 },
  },
  formats: {
    id: "formats",
    label: "File formats",
    category: "technical",
    mention: /\b(?:png|svg|jpe?g|pdf|ai file|source files?|vector|formats?|print[- ]ready)\b/i,
    concrete: (c: string) => /\b(?:png|svg|jpe?g|pdf|ai file|source files?|vector)\b/i.test(c),
    question: "Which files do you need at the end — PNG/JPG only, or also vector/source files (SVG, AI, PDF) for printing?",
    options: ["PNG/JPG", "PNG + SVG/PDF", "All source files"],
    impact: { quote: 1, start: 0, rework: 1 },
  },
  video_count: {
    id: "video_count",
    label: "Number of videos",
    category: "deliverable",
    mention: /\b(?:videos?|reels?|shorts?|episodes?|clips?)\b/i,
    concrete: (c: string) => /\b(?:\d+|one|two|three|four|five|six|ten|ek|do|teen)\s*(?:videos?|reels?|shorts?|episodes?)\b/i.test(c),
    question: "How many videos do you need, and is this one-time or every week/month?",
    options: ["1 video", "4 per month", "8+ per month"],
    impact: { quote: 3, start: 1, rework: 1 },
  },
  duration: {
    id: "duration",
    label: "Video length",
    category: "deliverable",
    mention: /\b(?:minutes?|mins?|seconds?|secs?|length|duration|long|short)\b/i,
    concrete: (c: string) => /\b\d+\s*(?:minutes?|mins?|seconds?|secs?|s)\b/i.test(c),
    question: "How long should each final video be?",
    options: ["Under 30 seconds", "30–60 seconds", "1–3 minutes", "Longer"],
    impact: { quote: 2, start: 1, rework: 2 },
  },
  footage: {
    id: "footage",
    label: "Raw footage source",
    category: "responsibility",
    mention: /\b(?:footage|clips|raw|shoot|shooting|record|recorded|stock)\b/i,
    concrete: (c: string) => PROVIDES.test(c) || /\b(?:we have (?:the )?(?:footage|clips)|already shot|stock footage)\b/i.test(c),
    question: "Will you send the raw footage, or should I shoot or use stock clips?",
    options: ["I will send footage", "Use stock footage", "Need shooting too"],
    impact: { quote: 2, start: 2, rework: 1 },
  },
  video_style: {
    id: "video_style",
    label: "Editing style, music & captions",
    category: "design",
    mention: /\b(?:style|music|transitions?|subtitles?|captions?|effects|edit like|vibe|cinematic|trendy)\b/i,
    concrete: (c: string) => URL_RE.test(c) || /\b(?:subtitles?|captions?) (?:in|needed)|\bno music\b/i.test(c),
    question: "Can you share a reference video for the editing style, and do you need captions or background music?",
    options: ["I'll send a reference", "Captions needed", "Music needed"],
    impact: { quote: 1, start: 1, rework: 3 },
  },
  video_format: {
    id: "video_format",
    label: "Platform & aspect ratio",
    category: "technical",
    mention: /\b(?:youtube|instagram|reels?|shorts|linkedin|facebook|vertical|horizontal|format|aspect)\b/i,
    concrete: (c: string) => ASPECT_RE.test(c) || /\b(?:youtube|instagram|reels?|shorts)\b/i.test(c),
    question: "Where will the videos be posted (Instagram Reels, YouTube, both) so I can export the right size?",
    options: ["Reels/Shorts (vertical)", "YouTube (horizontal)", "Both"],
    impact: { quote: 1, start: 1, rework: 2 },
  },
  data_source: {
    id: "data_source",
    label: "Data source",
    category: "technical",
    mention: /\b(?:data|excel|sheets?|csv|database|sql|api|tally|erp|crm)\b/i,
    concrete: (c: string) => /\b(?:excel|google sheets?|csv|mysql|postgres|sql server|tally|zoho|salesforce|api)\b/i.test(c),
    question: "Where does the data come from — Excel/Google Sheets, a database, or another system?",
    options: ["Excel / Google Sheets", "Database", "Another tool/API"],
    impact: { quote: 2, start: 2, rework: 2 },
  },
  metrics: {
    id: "metrics",
    label: "Metrics / KPIs",
    category: "feature",
    mention: /\b(?:metrics?|kpis?|sales|revenue|profit|orders|attendance|performance|charts?|reports?|track)\b/i,
    concrete: (c: string) => (c.match(/\b(?:sales|revenue|profit|orders|attendance|stock|expenses|leads|conversion|customers)\b/gi)?.length ?? 0) >= 2,
    question: "Which numbers must the dashboard show (e.g. daily sales, top products, profit by month)?",
    options: ["I'll send a list", "Sales & revenue", "Operations & stock"],
    impact: { quote: 2, start: 2, rework: 3 },
  },
  refresh: {
    id: "refresh",
    label: "Refresh frequency",
    category: "technical",
    mention: /\b(?:daily|weekly|monthly|real[- ]?time|live|refresh|update|automatic)\b/i,
    concrete: (c: string) => /\b(?:daily|weekly|monthly|hourly|real[- ]?time)\b/i.test(c),
    question: "How often should the data update — live, daily or weekly?",
    options: ["Live", "Daily", "Weekly"],
    impact: { quote: 1, start: 0, rework: 1 },
  },
  dash_users: {
    id: "dash_users",
    label: "Who uses it / access",
    category: "responsibility",
    mention: /\b(?:users?|team|managers?|owner|access|share|login|view)\b/i,
    concrete: (c: string) => countOf(c, "users?|people|members|managers?") || /\b(?:only me|just me|owner only|my team)\b/i.test(c),
    question: "Who will use the dashboard, and should access be restricted with a login?",
    options: ["Only me", "My team (with login)", "Public link"],
    impact: { quote: 1, start: 0, rework: 1 },
  },
  creatives: {
    id: "creatives",
    label: "Social media / print creatives",
    category: "deliverable",
    mention: CREATIVES_RE,
    concrete: (c: string) => countOf(c, CREATIVE_NOUNS),
    question: "How many posts, banners or other creatives do you need, in which sizes, and is this one-time or monthly?",
    options: ["One-time set", "Monthly (e.g. 12 posts)", "Festival/occasion posts"],
    impact: { quote: 3, start: 1, rework: 1 },
  },
  deliverables_generic: {
    id: "deliverables_generic",
    label: "Exact deliverables",
    category: "deliverable",
    mention: /\b(?:need|want|build|make|create|design|develop|chahiye|banana|venum|pannanum)\b/i,
    concrete: (c: string) => countOf(c, "[a-z]+s"),
    question: "Could you list exactly what you expect to receive at the end?",
    impact: { quote: 3, start: 2, rework: 2 },
  },
} satisfies Record<string, Slot>;

export interface ProjectType {
  id: ProjectTypeId;
  label: string;
  /** Words that indicate this project type, with weights. */
  signals: [RegExp, number][];
  /** A clear request for this kind of work, used to spot a second deliverable in the same request. */
  extraSignal?: RegExp;
  slots: Slot[];
  deliverable: string;
}

export const PROJECT_TYPES: ProjectType[] = [
  {
    id: "ecommerce",
    label: "Online store",
    deliverable: "E-commerce website",
    signals: [
      [new RegExp(`\\b(?:e-?commerce|${T_ECOMMERCE}|online (?:store|shop)|sell (?:online|products)|shopify|woocommerce)\\b`, "i"), 4],
      [/\b(?:cart|checkout|products?|catalog(?:ue)?)\b/i, 1.5],
    ],
    extraSignal: /\b(?:e-?commerce (?:site|website|store)|online (?:store|shop)|shopify store|woocommerce)\b/i,
    slots: [S.products, S.payments, S.delivery, S.admin, S.pages, S.design, S.content, S.hosting, S.deadline, S.budget, S.acceptance, S.revisions],
  },
  {
    id: "mobile_app",
    label: "Mobile app",
    deliverable: "Mobile app",
    signals: [
      [/\b(?:mobile app|android app|ios app|iphone app|app for|an app|app banana|app venum|application)\b/i, 4],
      [/\b(?:android|ios|play ?store|app ?store|flutter)\b/i, 2],
      [/\bapp\b/i, 1.5],
    ],
    extraSignal: /\b(?:mobile app|android app|ios app|iphone app|an app|app banana|app venum)\b/i,
    slots: [S.platforms, S.functions, S.accounts, S.backend, S.design, S.content, S.publishing, S.deadline, S.budget, S.acceptance, S.revisions],
  },
  {
    id: "branding",
    label: "Logo & branding",
    deliverable: "Logo / brand identity",
    signals: [
      [/\b(?:logo|branding|brand identity|visiting card|business card|brand kit|letterhead)\b/i, 4],
    ],
    extraSignal: /\b(?:logo|branding|brand identity|visiting cards?|business cards?|brand kit|letterhead)\b/i,
    slots: [S.brand_items, S.design, S.concepts, S.formats, S.revisions, S.deadline, S.budget, S.acceptance],
  },
  {
    id: "video",
    label: "Video editing",
    deliverable: "Edited video(s)",
    signals: [
      [new RegExp(`\\b(?:(?:${T_VIDEO})s?|reels?|youtube|shorts|editing|editor|vlog)\\b`, "i"), 3],
    ],
    extraSignal: /\b(?:videos?|reels|youtube shorts|video editing|vlogs?)\b/i,
    slots: [S.video_count, S.duration, S.footage, S.video_style, S.video_format, S.deadline, S.budget, S.revisions, S.acceptance],
  },
  {
    id: "dashboard",
    label: "Dashboard / reports",
    deliverable: "Dashboard",
    signals: [
      [new RegExp(`\\b(?:${T_DASHBOARD}|power ?bi|tableau|analytics|mis report|reports? automation|looker)\\b`, "i"), 4],
      [/\b(?:kpis?|metrics|charts?)\b/i, 1.5],
    ],
    extraSignal: /\b(?:dashboard|power ?bi dashboard|mis report)\b/i,
    slots: [S.data_source, S.metrics, S.refresh, S.dash_users, S.design, S.deadline, S.budget, S.acceptance],
  },
  {
    id: "website",
    label: "Website",
    deliverable: "Website",
    signals: [
      [new RegExp(`\\b(?:${T_WEBSITE}|web ?site|webpage|web page|landing page|portfolio site|site)\\b`, "i"), 3],
      [/\b(?:wordpress|wix|webflow|domain|hosting)\b/i, 1],
    ],
    extraSignal: new RegExp(`\\b(?:${T_WEBSITE}|web ?site|webpage|landing page)\\b`, "i"),
    slots: [S.pages, S.functions, S.design, S.content, S.hosting, S.deadline, S.budget, S.acceptance, S.revisions],
  },
  {
    id: "generic",
    label: "General project",
    deliverable: "Project deliverable",
    signals: [],
    slots: [S.deliverables_generic, S.deadline, S.budget, S.content, S.acceptance, S.revisions],
  },
];

export function getProjectType(id: ProjectTypeId): ProjectType {
  return PROJECT_TYPES.find((p) => p.id === id) ?? PROJECT_TYPES[PROJECT_TYPES.length - 1];
}

// "I already have a logo", "reels for my website": the word is context, not the work asked for.
const POSSESSED_BEFORE =
  /\b(?:already (?:have|has|got)|(?:have|has|got) (?:a|an|the|our|my)|existing|current|old|for (?:my|our|the|his|her|their)|on (?:my|our|the)|from (?:my|our|the)|with (?:a|an|the|my|our))\s+(?:\S+\s+)?$/i;

export function detectProjectType(text: string): { id: ProjectTypeId; score: number } {
  let best: { id: ProjectTypeId; score: number } = { id: "generic", score: 0 };
  for (const p of PROJECT_TYPES) {
    let score = 0;
    for (const [re, w] of p.signals) {
      let n = 0;
      for (const m of text.matchAll(new RegExp(re.source, "gi"))) {
        if (n >= 3) break;
        // Context mentions still count a little, so "redesign for my website" stays a website job.
        score += POSSESSED_BEFORE.test(text.slice(Math.max(0, m.index! - 40), m.index!)) ? w * 0.25 : w;
        n++;
      }
    }
    if (score > best.score) best = { id: p.id, score };
  }
  return best;
}

// Words before a project word that make it context, not a request:
// "for my website", "we already have an app", "website with product videos".
const CONTEXT_BEFORE =
  /\b(?:have|has|had|existing|current|already|old|my|our|their|for|on|from|in|into|to|with|of|share|send|provide|give|upload|embed|show|play|like)\b(?:\s+\S+){0,2}\s*$/i;

/** Other kinds of work requested alongside the main one ("a logo AND a 5-page website"). */
export function detectExtraTypes(text: string, primary: ProjectTypeId): ProjectTypeId[] {
  const out: ProjectTypeId[] = [];
  for (const p of PROJECT_TYPES) {
    if (p.id === primary || p.id === "generic" || !p.extraSignal) continue;
    // An online store already includes a website.
    if ((primary === "ecommerce" && p.id === "website") || (primary === "website" && p.id === "ecommerce")) continue;
    const re = new RegExp(p.extraSignal.source, "gi");
    for (const m of text.matchAll(re)) {
      const clauseStart = Math.max(text.lastIndexOf(",", m.index!), text.lastIndexOf(".", m.index!), text.lastIndexOf("\n", m.index!)) + 1;
      if (CONTEXT_BEFORE.test(text.slice(Math.max(clauseStart, m.index! - 40), m.index!))) continue;
      out.push(p.id);
      break;
    }
  }
  return out;
}

/** Every checklist decision that applies to an analysis: main type, extra types, extra deliverables. */
export function analysisSlots(a: { projectType: ProjectTypeId; extraTypes?: ProjectTypeId[]; extraSlots?: string[] }): Slot[] {
  const seen = new Set<string>();
  const out: Slot[] = [];
  const all = Object.values(S) as Slot[];
  const add = (sl: Slot) => {
    if (!seen.has(sl.id)) {
      seen.add(sl.id);
      out.push(sl);
    }
  };
  getProjectType(a.projectType).slots.forEach(add);
  for (const t of a.extraTypes ?? []) getProjectType(t).slots.forEach(add);
  for (const id of a.extraSlots ?? []) {
    const sl = all.find((x) => x.id === id);
    if (sl) add(sl);
  }
  return out;
}

export const SLOTS = S;

// ---------------- Feature dictionary ----------------

export interface FeatureDef {
  id: string;
  label: string;
  re: RegExp;
  /** If set, the feature is mentioned but HOW it should work is unclear. */
  ambiguous?: string;
  ambiguousUnless?: RegExp;
  question?: string;
  options?: string[];
  assume?: string;
}

export const FEATURES: FeatureDef[] = [
  {
    id: "online_order",
    label: "Online ordering",
    re: /\b(?:online orders?|order online|take orders|ordering|order bhi|order le sake|order kar sake|order pannanum|orders?)\b/i,
    ambiguous: "Ordering is mentioned, but not how: online payment, a WhatsApp message, or an enquiry form?",
    // "WhatsApp pe order le lenge" already says how.
    ambiguousUnless: new RegExp(`${PAYMENT_RE.source}|\\b(?:whats ?app|enquiry form|order form|call (?:us|me|karke))\\b`, "i"),
    question: "How should customers order — pay online on the site, or send the order on WhatsApp / an order form and pay on delivery?",
    options: ["Pay online (UPI/card)", "Order on WhatsApp", "Order form + pay on delivery"],
    assume: "Orders are sent as a WhatsApp message with the cart details; no online payment in this version.",
  },
  {
    id: "payments",
    label: "Online payments",
    re: /\b(?:payments?|pay online|online pay|checkout|razorpay|upi|stripe|paypal|gpay|paytm|phonepe)\b/i,
    ambiguous: "Payments are mentioned without a payment method or gateway.",
    ambiguousUnless: PAYMENT_RE,
    question: "Which payment methods do you need — UPI, cards, net banking, cash on delivery?",
    options: ["UPI only", "UPI + cards (Razorpay)", "Also cash on delivery"],
    assume: "Razorpay checkout supporting UPI and cards; gateway fees paid by the client.",
  },
  { id: "contact_form", label: "Contact / enquiry form", re: /\b(?:contact form|enquiry form|inquiry form|lead form|enquiry|inquiry)\b/i },
  {
    id: "booking",
    label: "Booking / appointments",
    re: /\b(?:booking|book (?:a |an )?(?:table|slot|appointment|session)|appointments?|reservations?|slot booking)\b/i,
    ambiguous: "Booking is mentioned, but not whether it needs a calendar, payment or just a request form.",
    ambiguousUnless: /\b(?:calendar|calendly|time slots?|payment|request form)\b/i,
    question: "For bookings, should customers pick an exact time slot from a calendar, or just send a booking request you confirm?",
    options: ["Request form, I confirm", "Live calendar slots", "Slots + advance payment"],
    assume: "Customers send a booking request form; the owner confirms by phone or WhatsApp.",
  },
  { id: "login", label: "User login / accounts", re: /\b(?:login|log in|sign ?up|signup|user accounts?|register|otp)\b/i },
  { id: "menu", label: "Menu / price list", re: /\b(?:menu|price list|rate card|services list)\b/i },
  { id: "gallery", label: "Photo gallery", re: /\b(?:gallery|photo section|portfolio section|photos? of (?:our|the) work)\b/i },
  { id: "blog", label: "Blog / articles", re: /\b(?:blog|articles|news section)\b/i },
  { id: "whatsapp", label: "WhatsApp button / chat", re: /\b(?:whatsapp)\b/i },
  { id: "map", label: "Location map", re: /\b(?:google map|map|location|directions)\b/i },
  { id: "reviews", label: "Reviews / testimonials", re: /\b(?:reviews|testimonials|ratings)\b/i },
  { id: "search", label: "Search / filters", re: /\b(?:search|filters?)\b/i },
  { id: "cart", label: "Shopping cart", re: /\b(?:cart|add to cart)\b/i },
  { id: "admin", label: "Admin panel", re: /\b(?:admin panel|admin dashboard|cms|manage (?:products|orders|content))\b/i },
  { id: "notifications", label: "Notifications", re: /\b(?:notifications?|alerts?|sms updates|email updates|push notifications?)\b/i },
  { id: "chat", label: "Chat / chatbot", re: /\b(?:chatbot|live chat|chat support|in-app chat)\b/i },
  { id: "multilingual", label: "Multiple languages", re: /\b(?:multi-?lingual|tamil and english|hindi and english|both languages|in tamil|in hindi|regional languages?)\b/i },
  { id: "tracking", label: "Order / delivery tracking", re: /\b(?:tracking|track (?:orders?|delivery))\b/i },
];
