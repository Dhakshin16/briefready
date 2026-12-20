// Contradiction-detector cases. Labels: "value:<slot>", "exclusion:<feature>" or "scope".
// "dev" cases were used while building the detector; "unseen" cases were written before the
// first run on them and are never tuned against (misses are reported, not fixed).

export interface ConflictCase {
  id: string;
  set: "dev" | "unseen";
  text: string;
  expect: string[];
}

export const CONFLICT_CASES: ConflictCase[] = [
  // ---- dev ----
  { id: "d-pages", set: "dev", text: "Need a 5 page website for my bakery. Actually make it 10 pages with a gallery.", expect: ["value:pages"] },
  { id: "d-budget", set: "dev", text: "Budget is 20k. Please finish by 15 Jan. My total budget is ₹35,000 max.", expect: ["value:budget"] },
  { id: "d-login", set: "dev", text: "No login needed, keep it simple. Customers should be able to see their order history and save their address.", expect: ["exclusion:login"] },
  { id: "d-pay-ta", set: "dev", text: "Payment gateway venda. Customers checkout with card on the site.", expect: ["exclusion:payments"] },
  { id: "d-admin-hi", set: "dev", text: "Admin panel nahi chahiye. Main khud prices update karunga daily.", expect: ["exclusion:admin"] },
  { id: "d-simple", set: "dev", text: "Simple sa website chahiye with login, online payment, booking and admin panel.", expect: ["scope"] },
  { id: "d-rush", set: "dev", text: "Need an online store with 8 pages, payments and order tracking by tomorrow.", expect: ["scope"] },
  { id: "d-lowbudget", set: "dev", text: "Low budget hai, but need login, payments and a mobile app style booking.", expect: ["scope"] },
  { id: "d-sample", set: "dev", text: "Hi, main Arjun. Mere gym ke liye simple sa website chahiye, 5 pages. Login nahi chahiye. Members apni booking history dekh sakein aur online payment bhi kar sakein. Admin panel nahi chahiye, main khud class timings update karunga. Actually 8 pages bana do. Budget 15k hai.", expect: ["value:pages", "exclusion:login", "exclusion:admin"] },
  { id: "d-neg-list", set: "dev", text: "Need a 5 page website: home, about, menu, gallery, contact. Budget 15000. Deliver by 20 Jan.", expect: [] },
  { id: "d-neg-range", set: "dev", text: "Budget 10-15k. 3 to 5 pages.", expect: [] },
  { id: "d-neg-perunit", set: "dev", text: "Each Instagram post ₹500, total budget ₹10,000 for the month.", expect: [] },

  // ---- unseen (written before the first run) ----
  { id: "u-pages", set: "unseen", text: "Need a website for my dental clinic, 4 pages only. Home, services, doctors, contact, gallery and blog — 6 pages total.", expect: ["value:pages"] },
  { id: "u-pay-ta", set: "unseen", text: "Enga hotel ku website venum. Budget 25000. Room booking online la pay pannanum. Payment gateway vendam.", expect: ["exclusion:payments"] },
  { id: "u-rev-hi", set: "unseen", text: "Logo chahiye 2 revisions ke saath. Final file se pehle 4 rounds of changes chahiye honge.", expect: ["value:revisions"] },
  { id: "u-dates", set: "unseen", text: "Deadline is 10 March. We are launching that week. Please deliver by 5 March.", expect: ["value:deadline"] },
  { id: "u-simple", set: "unseen", text: "Simple website for my coaching centre with student login, fee payment online, test series and admin panel.", expect: ["scope"] },
  { id: "u-rush", set: "unseen", text: "Need an online store with 50 products, payment gateway and order tracking. Can you finish it in 2 days?", expect: ["scope"] },
  { id: "u-fav", set: "unseen", text: "No user accounts please. Customers should be able to save their favourites.", expect: ["exclusion:login"] },
  { id: "u-lowbudget-hi", set: "unseen", text: "Budget kam hai bhai, but app mein login, payments aur chat sab chahiye.", expect: ["scope"] },
  { id: "u-neg-6pages", set: "unseen", text: "Need a 6 page website. Pages: Home, About, Services, Portfolio, Blog, Contact. Budget ₹30,000.", expect: [] },
  { id: "u-neg-hi", set: "unseen", text: "Website chahiye, 5 pages. Har page pe ek contact button. Budget 20k, delivery 15 March tak.", expect: [] },
  { id: "u-neg-brochure", set: "unseen", text: "No login needed — it's just a brochure site with a contact form and map.", expect: [] },
  { id: "u-neg-reels", set: "unseen", text: "Need 3 reels per week, ₹800 per reel. Monthly budget ₹10,000.", expect: [] },
  { id: "u-neg-simple", set: "unseen", text: "Simple sa portfolio website, 3 pages, contact form. Budget 12k.", expect: [] },
  { id: "u-neg-launch", set: "unseen", text: "Launch event on 20 Jan. Website must be ready by 18 Jan for testing, and live on 20 Jan.", expect: [] },
  { id: "u-neg-admin", set: "unseen", text: "Online store with payments and login. Admin panel bhi chahiye, main khud products update karunga.", expect: [] },
  { id: "u-neg-ta", set: "unseen", text: "Naan already logo vechirukken, logo venda. Website mattum podhum, 4 pages.", expect: [] },
];
