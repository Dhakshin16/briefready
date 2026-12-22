import { describe, expect, it } from "vitest";
import { analyzeRules } from "./analyze";
import { quoteVerdict } from "./verdict";
import { buildDemo } from "../demo";
import { SAMPLES } from "../samples";

describe("quote verdict", () => {
  it("a vague request is not ready, and names what blocks the price", () => {
    const v = quoteVerdict(analyzeRules("Build a modern website quickly"));
    expect(v.level).toBe("not_ready");
    expect(v.blockers).toEqual(expect.arrayContaining(["Budget", "Deadline"]));
  });
  it("open contradictions always block", () => {
    const v = quoteVerdict(analyzeRules(SAMPLES.find((x) => x.id === "conflicts-en")!.text));
    expect(v.level).toBe("not_ready");
    expect(v.detail).toMatch(/contradicts itself in 3 places/);
  });
  it("after the client's reply the worked example is ready, or close", () => {
    const d = buildDemo("en");
    const v = quoteVerdict(d.result!.analysis, d.assumptions);
    expect(["ready", "almost"]).toContain(v.level);
    expect(v.blockers.length).toBeLessThanOrEqual(1);
  });
  it("a clear request is ready to quote", () => {
    const v = quoteVerdict(
      analyzeRules("I need a 5 page website for my bakery: Home, Menu, About us, Gallery, Contact. Budget is 20k. Deadline 20 Jan. We will give the photos and text. 2 revisions."),
    );
    expect(v.level).not.toBe("not_ready");
  });
});
