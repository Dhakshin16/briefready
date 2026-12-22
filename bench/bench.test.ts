import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reportMarkdown, runBench, runChats, runConflicts, runHeldout, runScope, runStress } from "./run";

describe("BriefBench", () => {
  const r = runBench();
  const h = runHeldout();
  const st = runStress();
  const cf = runConflicts();
  const ch = runChats();
  const sc = runScope();
  it("writes the report", () => {
    writeFileSync(new URL("./RESULTS.md", import.meta.url), reportMarkdown(r, h, st, cf, ch, sc));
  });
  it("never confirms without a verified quote", () => expect(r.quoteValidity).toBe(1));
  it("catches every planted fake AI claim", () => expect(r.plantedCaught).toBe(r.plantedTotal));
  it("never leaks labelled PII", () => expect(r.piiLeaks + h.piiLeaks + st.piiLeaks).toBe(0));
  it("never confirms without a verified quote on stress cases", () => expect(st.quoteValidity).toBe(1));
  it("backs every contradiction with two verified quotes", () => expect(cf.quotesVerified).toBe(cf.quotesTotal));
  it("never takes chat evidence from anyone but the client", () => expect(ch.evidenceLeaks).toBe(0));
  it("never sends a chat speaker's name to the AI", () => expect(ch.nameLeaks).toBe(0));
  it("raises no scope-creep false alarm on follow-ups that change nothing", () => expect(sc.falseAlarms).toBe(0));
  it("never confirms without a verified quote on held-out cases", () => expect(h.quoteValidity).toBe(1));
});
