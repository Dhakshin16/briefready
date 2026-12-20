import { describe, expect, it } from "vitest";
import { clientOnlyText, isChat, parseChat, summarizeChat } from "./chat";
import { analyzeRules } from "./analyze";
import { briefMarkdown } from "./brief";
import { prepareInput, privacyScan } from "../pipeline";
import { SAMPLES } from "../samples";

const chatSample = SAMPLES.find((x) => x.id === "chat")!.text;

const IOS = [
  "[02/01/27, 9:05:11 AM] Meena Iyer: Vanakkam! En boutique-ku oru website venum",
  "[02/01/27, 9:06:40 AM] Karthik: Sure, how many pages?",
  "[02/01/27, 9:10:02 AM] Meena Iyer: 4 pages podhum",
  "[05/01/27, 8:30:15 PM] Meena Iyer: ‎audio omitted",
  "[05/01/27, 8:31:00 PM] Meena Iyer: 6 pages venum, blog um add pannunga",
].join("\n");

describe("WhatsApp chat exports", () => {
  it("parses Android exports, guesses the client and counts media", () => {
    const chat = parseChat(chatSample)!;
    expect(chat).not.toBeNull();
    expect(chat.client).toBe("Ravi");
    const sum = summarizeChat(chat);
    expect(sum.days).toBe(3);
    expect(sum.media).toEqual({ image: 1, voice: 1 });
    expect(sum.deleted).toBe(1);
    expect(sum.otherMessages).toBe(2);
  });

  it("parses iPhone exports with seconds, AM/PM and multi-word names", () => {
    const chat = parseChat(IOS)!;
    expect(chat.client).toBe("Meena Iyer");
    expect(chat.messages.filter((m) => m.speaker).length).toBe(5);
    expect(summarizeChat(chat).media).toEqual({ voice: 1 });
    expect(chat.messages[3].when).toBe("5 Jan, 8:30 pm");
  });

  it("keeps offsets: client-only text has the same length and the client's words in place", () => {
    const chat = parseChat(chatSample)!;
    const only = clientOnlyText(chatSample, chat);
    expect(only.length).toBe(chatSample.length);
    const i = chatSample.indexOf("Budget 15k hai");
    expect(only.slice(i, i + 14)).toBe("Budget 15k hai");
    // The freelancer's own price and question are blanked, as are names and timestamps.
    expect(only).not.toMatch(/25k|Should I add|Anu:|Ravi:|12\/12\/26/);
  });

  it("never takes evidence from the freelancer's messages", () => {
    // The freelancer proposes a budget and payments; only the client's words count.
    const text = [
      "01/02/27, 11:00 am - Priya: Hi, I need a website for my yoga studio",
      "01/02/27, 11:05 am - Dev: Great. My price is ₹40,000, deadline 10 March, with online payments via Razorpay.",
      "01/02/27, 11:20 am - Priya: ok let me think",
    ].join("\n");
    const { input, chat } = prepareInput(text);
    const a = analyzeRules(input, { chat });
    const budget = a.items.find((i) => i.slot === "budget")!;
    const deadline = a.items.find((i) => i.slot === "deadline")!;
    expect(budget.status).toBe("missing");
    expect(deadline.status).toBe("missing");
    expect(a.items.some((i) => /payment/i.test(i.title) && i.status === "confirmed")).toBe(false);
  });

  it("treats a later message as a change of mind, not a contradiction", () => {
    const { input, chat } = prepareInput(chatSample);
    const a = analyzeRules(input, { chat });
    const pages = a.items.find((i) => i.slot === "pages")!;
    expect(pages.status).toBe("confirmed");
    expect(pages.evidence?.quote).toBe("Actually 8 pages bana do");
    const change = a.conflicts!.find((c) => c.kind === "changed")!;
    expect(change).toMatchObject({ aWhen: "12 Dec, 10:15 am", bWhen: "14 Dec, 6:02 pm", resolved: true });
    expect(a.conflicts!.filter((c) => c.kind === "value")).toHaveLength(0);
    // ...and every quote is still word-for-word in what the user pasted.
    for (const q of [change.a, change.b]) expect(chatSample.slice(q.start, q.end)).toBe(q.quote);
    expect(a.warnings.join(" ")).toMatch(/1 image, 1 voice note/);
    expect(a.warnings.join(" ")).toMatch(/deleted 1 message/);
  });

  it("the same two values in ONE message stay a contradiction", () => {
    const text = "10/03/27, 4:00 pm - Asha: Website ke 5 pages chahiye. Actually 8 pages bana do\n10/03/27, 4:01 pm - Vik: ok";
    const { input, chat } = prepareInput(text);
    const a = analyzeRules(input, { chat });
    expect(a.conflicts!.some((c) => c.kind === "value" && c.slot === "pages")).toBe(true);
    expect(a.items.find((i) => i.slot === "pages")!.status).toBe("unclear");
  });

  it("hides every speaker name from the AI, including names inside messages", () => {
    const { input, names } = prepareInput(chatSample);
    const red = privacyScan(input, names).redaction.redacted;
    expect(red).not.toMatch(/\bAnu\b|\bRavi\b/);
    expect(red).toMatch(/Budget 15k hai/);
  });

  it("lets the user pick the other person as the client", () => {
    const { chat } = prepareInput(chatSample, "Anu");
    expect(chat!.client).toBe("Anu");
    expect(chat!.clientMessages).toBe(2);
  });

  it("reads 12/25/26 dates as month/day", () => {
    const text = "12/25/26, 10:00 am - Sam: need a logo\n12/26/26, 9:00 am - Sam: by next week please";
    expect(parseChat(text)!.dateOrder).toBe("mdy");
    expect(parseChat(text)!.messages[0].when).toBe("25 Dec, 10:00 am");
  });

  it("does not mistake an ordinary message for a chat", () => {
    expect(isChat("Need a website by 12/12/26, 5 pages. Budget 20k")).toBe(false);
    expect(prepareInput("Build a modern website quickly").chat).toBeUndefined();
  });

  it("quotes only the client's messages, with times, in the brief", () => {
    const { input, chat } = prepareInput(chatSample);
    const md = briefMarkdown(analyzeRules(input, { chat }), [], { original: chatSample });
    expect(md).toMatch(/## Original request \(client's messages\)/);
    expect(md).toMatch(/\[14 Dec, 6:02 pm\] Actually 8 pages bana do/);
    expect(md).not.toMatch(/25k for this/);
    expect(md).toMatch(/~~“5 pages”~~ \(12 Dec, 10:15 am\) → \*\*“Actually 8 pages bana do”\*\*/);
  });
});

describe("voice notes", () => {
  it("inserts a transcription after the voice note and counts it as the client's words", async () => {
    const { pendingVoiceNotes, insertTranscript, VOICE_TAG } = await import("./chat");
    const chat = parseChat(chatSample)!;
    const pending = pendingVoiceNotes(chatSample, chat);
    expect(pending).toHaveLength(1);
    expect(pending[0].when).toBe("13 Dec, 7:05 pm");
    const text = insertTranscript(chatSample, pending[0], "Contact page pe Google map bhi daal do,  aur 3 revisions chahiye");
    expect(text).toContain(`13/12/26, 7:05 pm - Ravi: ${VOICE_TAG} Contact page pe Google map bhi daal do, aur 3 revisions chahiye`);
    const again = parseChat(text)!;
    expect(pendingVoiceNotes(text, again)).toHaveLength(0);

    const { input, chat: sum } = prepareInput(text);
    expect(sum!.media).toEqual({ image: 1 });
    expect(sum!.transcribed).toBe(1);
    const a = analyzeRules(input, { chat: sum });
    const rev = a.items.find((i) => i.slot === "revisions")!;
    expect(rev.status).toBe("confirmed");
    expect(rev.evidence!.quote).not.toContain(VOICE_TAG);
    expect(text.slice(rev.evidence!.start!, rev.evidence!.end!)).toBe(rev.evidence!.quote);
    expect(rev.reason).toMatch(/^🎤 From a voice note you transcribed/);
    expect(a.warnings.join(" ")).toMatch(/1 voice note was transcribed by you/);
    expect(a.warnings.join(" ")).not.toMatch(/voice note in this chat|voice note,/);
    const md = briefMarkdown(a, [], { original: text });
    expect(md).toMatch(/\[13 Dec, 7:05 pm · voice note, transcribed\] Contact page pe Google map/);
  });
});

describe("latest message wins in a chat", () => {
  it("replaces a deadline restated later in a different form", () => {
    const text = [
      "05/11/27, 7:00 pm - Selvi: Enga restaurant-ku website venum, 15 tarikh kulla",
      "05/11/27, 7:10 pm - Prakash: Konjam kashtam",
      "06/11/27, 8:00 am - Selvi: Sari, 30 November kulla mudinga podhum",
    ].join("\n");
    const { input, chat } = prepareInput(text);
    const a = analyzeRules(input, { chat });
    expect(a.items.find((i) => i.slot === "deadline")!.evidence!.quote).toMatch(/30 November/);
    expect(a.conflicts!.find((c) => c.kind === "changed")).toMatchObject({ slot: "deadline", aWhen: "5 Nov, 7:00 pm", bWhen: "6 Nov, 8:00 am" });
  });

  it("does not report a change when the same value is repeated", () => {
    const text = ["05/04/28, 9:00 am - Bina: Website for my bakery, budget 18k", "05/04/28, 9:30 am - Om: noted", "08/04/28, 6:00 pm - Bina: Reminder: budget 18k only"].join("\n");
    const { input, chat } = prepareInput(text);
    expect(analyzeRules(input, { chat }).conflicts!.some((c) => c.kind === "changed")).toBe(false);
  });
});
