import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reportMarkdown, runBench, runConflicts, runHeldout, runStress } from "./run";

describe("BriefBench", () => {
  const r = runBench();
  const h = runHeldout();
  const st = runStress();
  const cf = runConflicts();
  it("writes the report", () => {
    writeFileSync(new URL("./RESULTS.md", import.meta.url), reportMarkdown(r, h, st, cf));
  });
  it("never confirms without a verified quote", () => expect(r.quoteValidity).toBe(1));
  it("catches every planted fake AI claim", () => expect(r.plantedCaught).toBe(r.plantedTotal));
  it("never leaks labelled PII", () => expect(r.piiLeaks + h.piiLeaks + st.piiLeaks).toBe(0));
  it("never confirms without a verified quote on stress cases", () => expect(st.quoteValidity).toBe(1));
  it("backs every contradiction with two verified quotes", () => expect(cf.quotesVerified).toBe(cf.quotesTotal));
  it("never confirms without a verified quote on held-out cases", () => expect(h.quoteValidity).toBe(1));
});
