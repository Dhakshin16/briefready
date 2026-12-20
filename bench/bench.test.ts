import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reportMarkdown, runBench, runHeldout } from "./run";

describe("BriefBench", () => {
  const r = runBench();
  const h = runHeldout();
  it("writes the report", () => {
    writeFileSync(new URL("./RESULTS.md", import.meta.url), reportMarkdown(r, h));
  });
  it("never confirms without a verified quote", () => expect(r.quoteValidity).toBe(1));
  it("catches every planted fake AI claim", () => expect(r.plantedCaught).toBe(r.plantedTotal));
  it("never leaks labelled PII", () => expect(r.piiLeaks + h.piiLeaks).toBe(0));
  it("never confirms without a verified quote on held-out cases", () => expect(h.quoteValidity).toBe(1));
});
