import { describe, expect, it } from "vitest";
import { decodeForm, encodeForm, makeForm, replyText, whatsappUrl } from "./answerLink";
import { analyzeRules } from "./engine/analyze";
import { clientMessage } from "./engine/brief";
import { makeAssumption } from "./engine/assumptions";
import { reconcile } from "./engine/reconcile";

const REQUEST = "Hi, I need a modern website for my bakery, nothing fancy. Customers should be able to order online. Need it ASAP. My number is 98765 43210.";

function setup() {
  const analysis = analyzeRules(REQUEST);
  const open = analysis.items.filter((i) => i.status !== "confirmed");
  const assumptions = open.slice(0, 2).map((i, n) => ({ ...makeAssumption(i), id: `as${n}` }));
  const msg = clientMessage(analysis, assumptions, "en", 3);
  return { analysis, assumptions, msg };
}

describe("client answer link", () => {
  it("round-trips through the URL fragment, including Hindi and Tamil text", () => {
    const form = makeForm("Namaste! वेबसाइट · வணக்கம்", [{ text: "Kitne pages?", options: ["5", "8"] }], ["A1 text"], "98765 43210");
    const back = decodeForm("#" + encodeForm(form));
    expect(back).toEqual(form);
    expect(back!.w).toBe("919876543210");
    expect(decodeForm("#" + encodeForm(makeForm("Hi", [], ["x"], undefined, "ta")))!.l).toBe("ta");
    expect(makeForm("Hi", [], ["x"]).l).toBeUndefined();
  });

  it("rejects damaged or foreign links instead of crashing", () => {
    expect(decodeForm("")).toBeNull();
    expect(decodeForm("#f=%%%")).toBeNull();
    expect(decodeForm("#f=" + btoa('{"v":2}'))).toBeNull();
    expect(decodeForm("#x=1")).toBeNull();
  });

  it("keeps phone numbers and emails out of the link", () => {
    const form = makeForm("Hi", [{ text: "Call me on 98765 43210 or a@b.com?", options: [] }], []);
    expect(form.q[0].t).not.toMatch(/98765|a@b\.com/);
  });

  it("the client's answers come back in the format the reconciler reads", () => {
    const { analysis, assumptions, msg } = setup();
    const form = decodeForm("#" + encodeForm(makeForm(msg.greeting, msg.questions, msg.assumptionTexts)))!;
    expect(form.q.length).toBe(msg.questionOrder.length);
    const reply = replyText(form, {
      q: form.q.map((x, i) => (i === 0 ? (x.o[0] ?? "5 pages") : "")),
      a: form.a.map((_, i) => (i === 0 ? { ok: true, fix: "" } : { ok: false, fix: "I want 3 rounds" })),
    });
    expect(reply).toMatch(/^1\. /);
    expect(reply).toContain("A1 ok");
    expect(reply).toContain("A2 no, I want 3 rounds");
    const r = reconcile(analysis, assumptions, reply, msg.questionOrder, msg.assumptionOrder);
    expect(r.assumptions.find((a) => a.id === msg.assumptionOrder[0])!.status).toBe("approved");
    expect(r.assumptions.find((a) => a.id === msg.assumptionOrder[1])!.status).toBe("rejected");
    expect(r.changes.some((c) => c.kind === "answered")).toBe(true);
  });

  it("skips unanswered questions and builds a WhatsApp link", () => {
    const form = makeForm("Hi", [{ text: "Q1", options: [] }, { text: "Q2", options: [] }], ["x"]);
    expect(replyText(form, { q: ["", "  20 Jan  "], a: [{ ok: null, fix: "" }] })).toBe("2. 20 Jan");
    expect(whatsappUrl("1. a b", "919876543210")).toBe("https://wa.me/919876543210?text=1.%20a%20b");
  });
});
