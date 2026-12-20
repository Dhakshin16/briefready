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
];
