// WhatsApp chat exports (20 Dec). Written before their first run and NOT tuned on.
// Each case says who the client is, what the brief should end up with, which values
// changed during the chat, and values that appear ONLY in the freelancer's messages
// (those must never become evidence).

export interface ChatCase {
  id: string;
  text: string;
  client: string;
  /** slot → expected status, optionally with a phrase the evidence must contain. */
  expect: Record<string, { status: "confirmed" | "unclear" | "missing"; has?: string }>;
  /** Slots whose value the client changed between messages. */
  changed: string[];
  /** Phrases only the freelancer wrote. */
  freelancerOnly: string[];
}

export const CHAT_CASES: ChatCase[] = [
  {
    id: "android-24h-english",
    client: "Rohit Sharma",
    text: [
      "03/01/2027, 14:05 - Rohit Sharma: Hi, I run a coaching centre and need a website",
      "03/01/2027, 14:07 - Neha: Hi Rohit! What is your budget and timeline? I can do it for 30k in 3 weeks.",
      "03/01/2027, 14:20 - Rohit Sharma: Budget is 20k. Need it live by 15 February",
      "05/01/2027, 09:12 - Rohit Sharma: Also need an enquiry form for admissions",
    ].join("\n"),
    expect: { budget: { status: "confirmed", has: "20k" }, deadline: { status: "confirmed", has: "15 February" } },
    changed: [],
    freelancerOnly: ["30k", "3 weeks"],
  },
  {
    id: "ios-tanglish-change",
    client: "Meena Iyer",
    text: [
      "[02/01/27, 9:05:11 AM] Meena Iyer: Vanakkam! En boutique-ku oru website venum",
      "[02/01/27, 9:06:40 AM] Karthik: Sure, how many pages?",
      "[02/01/27, 9:10:02 AM] Meena Iyer: 4 pages podhum",
      "[05/01/27, 8:30:15 PM] Meena Iyer: ‎audio omitted",
      "[05/01/27, 8:31:00 PM] Meena Iyer: 6 pages venum, blog um add pannunga",
    ].join("\n"),
    expect: { pages: { status: "confirmed", has: "6 pages" } },
    changed: ["pages"],
    freelancerOnly: [],
  },
  {
    id: "freelancer-talks-more",
    client: "Imran",
    text: [
      "11/01/27, 10:00 am - Imran: Salaam, mujhe apni dukaan ke liye online store chahiye",
      "11/01/27, 10:02 am - Sana: Sure! Usually online stores need payments, login, admin panel, delivery tracking and 10 product pages. Budget around 60k, 4 weeks.",
      "11/01/27, 10:03 am - Sana: Should I include Razorpay payments? And how many products?",
      "11/01/27, 10:30 am - Imran: 50 products hai",
    ].join("\n"),
    expect: { budget: { status: "missing" }, deadline: { status: "missing" } },
    changed: [],
    freelancerOnly: ["60k", "4 weeks", "Razorpay"],
  },
  {
    id: "deadline-moved",
    client: "Kavya",
    text: [
      "20/12/26, 6:00 pm - Kavya: Need a logo for my cafe by 5 Jan",
      "20/12/26, 6:05 pm - Arun: ok noted",
      "22/12/26, 11:15 am - Kavya: Sorry, opening got pushed. 20 Jan tak chalega",
    ].join("\n"),
    expect: { deadline: { status: "confirmed", has: "20 Jan" } },
    changed: ["deadline"],
    freelancerOnly: [],
  },
  {
    id: "budget-moved",
    client: "Suresh",
    text: [
      "01/03/27, 9:00 am - Suresh: Website for my clinic, budget 15k",
      "01/03/27, 9:20 am - Divya: For a clinic site with appointments it is usually 25k",
      "02/03/27, 7:40 pm - Suresh: ok budget 22k max. Appointment booking bhi chahiye",
    ].join("\n"),
    expect: { budget: { status: "confirmed", has: "22k" } },
    changed: ["budget"],
    freelancerOnly: ["25k"],
  },
  {
    id: "no-change-same-value",
    client: "Latha",
    text: [
      "14/02/27, 8:00 pm - Latha: 5 pages website for my tuition classes",
      "14/02/27, 8:10 pm - Ganesh: Confirming 5 pages?",
      "15/02/27, 7:00 am - Latha: Yes 5 pages only",
    ].join("\n"),
    expect: { pages: { status: "confirmed", has: "5 pages" } },
    changed: [],
    freelancerOnly: [],
  },
  {
    id: "multiline-message",
    client: "Farah",
    text: [
      "09/04/27, 3:00 pm - Farah: Hi! Requirements for my bakery website:",
      "- 3 pages",
      "- menu with prices",
      "- WhatsApp order button",
      "09/04/27, 3:05 pm - Joel: Got it. What is the deadline?",
      "09/04/27, 3:30 pm - Farah: end of this month",
    ].join("\n"),
    expect: { pages: { status: "confirmed", has: "3 pages" } },
    changed: [],
    freelancerOnly: [],
  },
  {
    id: "freelancer-opens",
    client: "Mr Bose",
    text: [
      "12/05/27, 10:00 am - Tanvi: Hello sir, this is Tanvi, the designer. Please share your requirements.",
      "12/05/27, 10:30 am - Mr Bose: I want a website for my law firm. 6 pages. Need it in 2 weeks",
      "12/05/27, 10:31 am - Mr Bose: Budget 40000",
    ].join("\n"),
    expect: { pages: { status: "confirmed", has: "6 pages" }, budget: { status: "confirmed", has: "40000" } },
    changed: [],
    freelancerOnly: [],
  },

  // ---- Second batch (20 Dec, evening): 12 harder exports, also written before their first run.
  {
    id: "b2-group-three-people",
    client: "Deepa",
    text: [
      "05/06/27, 9:00 am - Deepa: Hi, we need a website for our dental clinic",
      "05/06/27, 9:02 am - Harish: Deepa's husband here, I'll help with this",
      "05/06/27, 9:05 am - Nisha: Hello! I'm the developer. How many pages?",
      "05/06/27, 9:10 am - Deepa: 6 pages. Budget 30k",
      "05/06/27, 9:12 am - Nisha: Noted, 6 pages and 30k. Any deadline?",
      "05/06/27, 9:20 am - Deepa: Before 1 July please",
    ].join("\n"),
    expect: { pages: { status: "confirmed", has: "6 pages" }, budget: { status: "confirmed", has: "30k" }, deadline: { status: "confirmed", has: "1 July" } },
    changed: [],
    freelancerOnly: ["Noted, 6 pages and 30k"],
  },
  {
    id: "b2-phone-number-speaker",
    client: "+91 98450 12345",
    text: [
      "11/06/27, 8:00 pm - +91 98450 12345: Sir I need a logo for my tea stall",
      "11/06/27, 8:05 pm - Varun: Sure. Budget?",
      "11/06/27, 8:15 pm - +91 98450 12345: 3000 rupees budget. 2 options dikhao",
    ].join("\n"),
    expect: { budget: { status: "confirmed", has: "3000" } },
    changed: [],
    freelancerOnly: [],
  },
  {
    id: "b2-media-omitted",
    client: "Aarti",
    text: [
      "02/07/27, 10:00 am - Aarti: Insta reels edit karne hai, 10 reels per month",
      "02/07/27, 10:01 am - Aarti: <Media omitted>",
      "02/07/27, 10:01 am - Aarti: <Media omitted>",
      "02/07/27, 10:30 am - Kunal: Got the samples. What is your budget?",
      "02/07/27, 11:00 am - Aarti: 8k per month",
    ].join("\n"),
    expect: { budget: { status: "confirmed", has: "8k" } },
    changed: [],
    freelancerOnly: [],
  },
  {
    id: "b2-dotted-dates",
    client: "Joseph",
    text: [
      "14.08.27, 18:40 - Joseph: Need a website for my church, 4 pages",
      "14.08.27, 18:45 - Ann: Ok! Deadline?",
      "15.08.27, 07:10 - Joseph: Christmas ke pehle, 20 December tak",
    ].join("\n"),
    expect: { pages: { status: "confirmed", has: "4 pages" }, deadline: { status: "confirmed", has: "20 December" } },
    changed: [],
    freelancerOnly: [],
  },
  {
    id: "b2-revisions-changed",
    client: "Pooja",
    text: [
      "01/09/27, 3:00 pm - Pooja: Wedding invite design chahiye, 2 revisions enough",
      "01/09/27, 3:10 pm - Raj: Ok",
      "03/09/27, 9:00 am - Pooja: Actually 4 revisions rakhna, family wale bahut changes bolenge",
    ].join("\n"),
    expect: { revisions: { status: "confirmed", has: "4 revisions" } },
    changed: ["revisions"],
    freelancerOnly: [],
  },
  {
    id: "b2-freelancer-echo-wrong",
    client: "Manoj",
    text: [
      "10/10/27, 11:00 am - Manoj: Website for my hardware shop, 5 pages, budget 12k",
      "10/10/27, 11:05 am - Divya: Just confirming: 8 pages and 20k, right?",
      "10/10/27, 11:30 am - Manoj: No no, 5 pages only",
    ].join("\n"),
    expect: { pages: { status: "confirmed", has: "5 pages" }, budget: { status: "confirmed", has: "12k" } },
    changed: [],
    freelancerOnly: ["8 pages", "20k"],
  },
  {
    id: "b2-tamil-deadline-moved",
    client: "Selvi",
    text: [
      "05/11/27, 7:00 pm - Selvi: Enga restaurant-ku website venum, 15 tarikh kulla",
      "05/11/27, 7:10 pm - Prakash: Konjam kashtam, time venum",
      "06/11/27, 8:00 am - Selvi: Sari, 30 November kulla mudinga podhum",
    ].join("\n"),
    expect: { deadline: { status: "confirmed", has: "30 November" } },
    changed: ["deadline"],
    freelancerOnly: [],
  },
  {
    id: "b2-budget-up",
    client: "Ritu",
    text: [
      "12/12/27, 1:00 pm - Ritu: Online store for my handmade candles. Budget 20k",
      "12/12/27, 1:20 pm - Sam: With payments and 40 products it will be more like 35k",
      "13/12/27, 10:00 am - Ritu: ok, budget 30k tak badha sakti hoon",
    ].join("\n"),
    expect: { budget: { status: "confirmed", has: "30k" } },
    changed: ["budget"],
    freelancerOnly: ["35k"],
  },
  {
    id: "b2-same-day-change",
    client: "Ali",
    text: [
      "20/01/28, 9:00 am - Ali: Need a 3 page website",
      "20/01/28, 9:01 am - Ali: sorry, 4 pages",
      "20/01/28, 9:30 am - Zoya: ok 4 pages",
    ].join("\n"),
    expect: { pages: { status: "confirmed", has: "4 pages" } },
    changed: ["pages"],
    freelancerOnly: [],
  },
  {
    id: "b2-ios-sticker-deleted",
    client: "Kiran",
    text: [
      "[03/02/28, 10:15:00] Kiran: Need a logo and visiting card for my yoga studio",
      "[03/02/28, 10:15:30] Kiran: ‎sticker omitted",
      "[03/02/28, 10:16:10] Kiran: ‎This message was deleted.",
      "[03/02/28, 10:20:00] Megha: Sure! By when?",
      "[03/02/28, 10:25:00] Kiran: By 15 Feb",
    ].join("\n"),
    expect: { deadline: { status: "confirmed", has: "15 Feb" } },
    changed: [],
    freelancerOnly: [],
  },
  {
    id: "b2-long-freelancer-proposal",
    client: "Gopal",
    text: [
      "01/03/28, 6:00 pm - Gopal: Mujhe apne coaching ke liye app chahiye",
      "01/03/28, 6:30 pm - Anita: Here is my proposal:",
      "- Android + iOS app",
      "- Login with OTP",
      "- Payments via Razorpay",
      "- 3 revisions",
      "- Budget 1.5 lakh, deadline 30 April",
      "01/03/28, 7:00 pm - Gopal: Sochke batata hoon",
    ].join("\n"),
    expect: { budget: { status: "missing" }, deadline: { status: "missing" }, revisions: { status: "missing" } },
    changed: [],
    freelancerOnly: ["1.5 lakh", "30 April", "3 revisions", "Razorpay"],
  },
  {
    id: "b2-no-change-repeat-later",
    client: "Bina",
    text: [
      "05/04/28, 9:00 am - Bina: Website for my bakery, budget 18k",
      "05/04/28, 9:30 am - Om: noted",
      "08/04/28, 6:00 pm - Bina: Reminder: budget 18k only, please don't exceed",
    ].join("\n"),
    expect: { budget: { status: "confirmed", has: "18k" } },
    changed: [],
    freelancerOnly: [],
  },
];
