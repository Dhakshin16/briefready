import { clientMessage } from "./brief";
import { describe, expect, it } from "vitest";
import { analyzeRules } from "./analyze";
import { SAMPLES } from "../samples";
import { buildDemo } from "../demo";

const text = (id: string) => SAMPLES.find((x) => x.id === id)!.text;

describe("English is a first-class language (21 Dec)", () => {
  it("does not read 'worry about the budget' as an About page", () => {
    const a = analyzeRules("I need a website for my shop. Don't worry about the budget.");
    expect(a.items.find((i) => i.slot === "pages")!.status).toBe("missing");
    const b = analyzeRules("Website with Home, About, Contact pages");
    expect(b.items.find((i) => i.slot === "pages")!.status).not.toBe("missing");
  });

  it("links 'I will update the class timings myself' to an excluded admin panel", () => {
    const a = analyzeRules(text("conflicts-en"));
    const kinds = (a.conflicts ?? []).map((c) => `${c.kind}:${c.slot ?? c.title}`);
    expect(kinds).toContain("value:pages");
    expect((a.conflicts ?? []).filter((c) => c.kind === "exclusion")).toHaveLength(2);
  });

  it("finds the same contradictions in the English and Hinglish gym requests", () => {
    const count = (id: string) => (analyzeRules(text(id)).conflicts ?? []).length;
    expect(count("conflicts-en")).toBe(count("conflicts"));
  });

  it("'Everything else is fine.' approves the remaining assumptions in the English demo", () => {
    const d = buildDemo("en");
    expect(d.reply).toMatch(/Everything else is fine\./);
    expect(d.reply).not.toMatch(/theek/);
    expect(d.assumptions.filter((x) => x.status === "pending")).toHaveLength(0);
  });

  it("defaults to the English bakery for an unknown demo id", () => {
    expect(buildDemo("does-not-exist").text).toBe(text("en"));
  });
});

describe("everything the app writes is English", () => {
  it("Hinglish and Tanglish requests still get an English client message, quoting the client's own words", () => {
    for (const id of ["hinglish", "tanglish"]) {
      const d = buildDemo(id, { stage: "review" });
      expect(d.msgLang).toBe("en");
      const a = analyzeRules(text(id));
      const m = clientMessage(a, []);
      expect(m.text).toMatch(/^Hi! Thanks for reaching out/);
      expect(m.text).not.toMatch(/Namaste|Vanakkam|Dhanyavaad|Nandri/);
    }
  });
});
