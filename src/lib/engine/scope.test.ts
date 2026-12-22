import { describe, expect, it } from "vitest";
import { analyzeRules } from "./analyze";
import { checkScope } from "./scope";

const BASE = "I need a 5 page website for my gym: Home, Classes, Trainers, Pricing, Contact. No login needed. Budget is 20k. Deadline 20 Jan. We will give the photos.";
const base = analyzeRules(BASE);
const run = (later: string) => checkScope(base, BASE, later);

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

  it("a message that fits the brief is not scope creep", () => {
    const r = run("Thanks, the 5 pages are fine. Budget is 20k.");
    expect(r.findings.filter((f) => f.kind !== "answered")).toHaveLength(0);
    expect(r.reply).toMatch(/stay the same/);
  });
});
