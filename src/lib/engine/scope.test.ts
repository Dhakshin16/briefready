import { describe, expect, it } from "vitest";
import { analyzeRules } from "./analyze";
import { checkScope } from "./scope";
import { SAMPLES } from "../samples";

const BASE = "I need a 5 page website for my gym: Home, Classes, Trainers, Pricing, Contact. No login needed. Budget is 20k. Deadline 20 Jan. We will give the photos.";
const base = analyzeRules(BASE);
const run = (later: string) => checkScope(base, BASE, later);
const runF = (later: string) => run(later).findings;

describe("scope-creep check", () => {
  it("reports each sentence once, most serious first", () => {
    const r = run("Hi, actually make it 8 pages. Also members should see their booking history.");
    expect(r.findings.map((f) => f.kind)).toEqual(["contradicts", "changed"]);
  });

  it("new deliverables and features are scope creep", () => {
    expect(run("Can you also add a blog?").findings[0]).toMatchObject({ kind: "new", title: "Blog / articles" });
    expect(run("Also make a mobile app for Android.").findings).toHaveLength(1);
  });

  it("a changed value is reported with both quotes", () => {
    const r = run("Hi, actually make it 8 pages.");
    const c = r.findings.find((f) => f.kind === "changed");
    expect(c?.quote).toMatch(/8 pages/);
    expect(c?.was).toMatch(/5 page/);
    expect(r.reply).toMatch(/update the quote/);
  });

  it("something the client excluded is flagged when it comes back", () => {
    const r = run("Also members should see their booking history.");
    expect(r.findings.some((f) => f.kind === "contradicts" && /login/i.test(f.title))).toBe(true);
  });

  it("the same amount written differently is not a change", () => {
    expect(run("Budget ₹20,000 is fine").findings.filter((f) => f.kind !== "answered")).toHaveLength(0);
    expect(run("Budget 20 thousand, ok").findings.filter((f) => f.kind !== "answered")).toHaveLength(0);
    expect(run("Can the budget be 25k?").findings[0]?.kind).toBe("changed");
  });

  it("a message that fits the brief is not scope creep", () => {
    const r = run("Thanks, the 5 pages are fine. Budget is 20k.");
    expect(r.findings.filter((f) => f.kind !== "answered")).toHaveLength(0);
    expect(r.reply).toMatch(/stay the same/);
  });
});

describe("scope-creep check in Hinglish and Tanglish", () => {
  const sample = (id: string) => {
    const t = SAMPLES.find((x) => x.id === id)!.text;
    return (later: string) => checkScope(analyzeRules(t), t, later).findings;
  };
  it("a feature the client excluded and now wants is a change", () => {
    const f = sample("conflicts");
    expect(f("Login bhi chahiye ab")[0]).toMatchObject({ kind: "changed", was: "Login nahi chahiye" });
    expect(f("Admin panel bhi bana do")[0]).toMatchObject({ kind: "changed", was: "Admin panel nahi chahiye" });
    expect(runF("Now we need a login for members")[0]?.kind ?? "none").toBe("changed");
  });
  it("Hinglish additions and agreement", () => {
    const f = sample("hinglish");
    expect(f("aur ek blog bhi add karo")[0]).toMatchObject({ kind: "new", title: "Blog / articles" });
    expect(f("Theek hai, sab same rahega")).toHaveLength(0);
  });
  it("Tanglish: a new app and a different product count", () => {
    const f = sample("tanglish");
    expect(f("App um venum Android la")[0]).toMatchObject({ kind: "new", title: "New deliverable: Mobile app" });
    expect(f("Inoru 100 products add pannanum")[0]).toMatchObject({ kind: "changed", was: "around 200 products" });
  });
});
