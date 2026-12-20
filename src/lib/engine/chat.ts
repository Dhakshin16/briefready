// WhatsApp chat exports: briefs in India rarely arrive as one message. They arrive as a
// chat over several days, with both people talking, voice notes, and changes of mind.
// This module reads an exported chat (Android and iPhone formats), works out who the
// client is, and produces a same-length "client-only" text: every character that is not
// the client's own words (headers, names, the freelancer's messages, system lines) is
// blanked to a space. Offsets therefore still point into the original export, so every
// quote is verified against, and highlighted in, the text the user pasted.

export interface ChatMessage {
  /** Offsets of the message body in the original text. */
  start: number;
  end: number;
  /** Offsets of the whole line(s), header included. */
  lineStart: number;
  speaker: string;
  /** Sortable minute stamp (yyyymmddhhmm) and a short label like "14 Dec, 6:02 pm". */
  stamp: number;
  when: string;
  kind: "text" | "media" | "deleted" | "system";
  /** A voice note's content, typed or dictated by the freelancer (see VOICE_TAG). */
  transcribed?: boolean;
  media?: "voice" | "image" | "video" | "document" | "sticker" | "other";
}

export interface ParsedChat {
  messages: ChatMessage[];
  speakers: { name: string; messages: number; score: number }[];
  /** Guessed client: the person whose messages read most like requirements. */
  client: string;
  dateOrder: "dmy" | "mdy";
}

export interface ChatSummary {
  client: string;
  others: string[];
  clientMessages: number;
  otherMessages: number;
  from: string;
  to: string;
  days: number;
  media: Partial<Record<NonNullable<ChatMessage["media"]>, number>>;
  deleted: number;
  /** Voice notes whose content the freelancer added. */
  transcribed: number;
  /** Client message boundaries, for the timeline. */
  clientSpans: { start: number; end: number; stamp: number; when: string; voice?: boolean }[];
}

const LRM = "[\\u200e\\u200f]?";
const DATE = "(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{2,4})";
const TIME = "(\\d{1,2}):(\\d{2})(?::\\d{2})?[\\s\\u202f\\u00a0]*([ap]\\.?\\s?m\\.?)?";
// Android: "12/12/24, 10:15 pm - Ramesh: hi"   iPhone: "[12/12/24, 10:15:32 PM] Ramesh: hi"
const ANDROID = new RegExp(`^${LRM}${DATE},?\\s+${TIME}\\s+-\\s+(.*)$`, "i");
const IOS = new RegExp(`^${LRM}\\[${DATE},?\\s+${TIME}\\]\\s+(.*)$`, "i");

const MEDIA: [RegExp, NonNullable<ChatMessage["media"]>][] = [
  [/audio omitted|voice (?:message|note)|ptt-\S+\.(?:opus|ogg)|\.opus\b/i, "voice"],
  [/image omitted|photo omitted|-photo-|\.(?:jpe?g|png|webp)\b/i, "image"],
  [/video omitted|\.mp4\b/i, "video"],
  [/document omitted|\.(?:pdf|docx?|xlsx?|pptx?)\b/i, "document"],
  [/sticker omitted|gif omitted|\.webp\b/i, "sticker"],
  [/<media omitted>|<attached:|\(file attached\)/i, "other"],
];
const DELETED = /^(?:this message was deleted|you deleted this message)\.?$/i;

/** Marks a line the freelancer added with what a voice note says. It is counted as the client's words. */
export const VOICE_TAG = "🎤 Voice note (transcribed):";

/** Words that mark a message as a request (used to guess which speaker is the client). */
const ASK_WORDS =
  /\b(?:need|want|require|please|pls|chahiye|chaiye|venum|vendum|banana|bana do|website|site|app|logo|store|shop|budget|deadline|pages?|design|kar do|pannanum|price|cost|asap|jaldi|seekiram)\b/gi;

function header(line: string) {
  const m = ANDROID.exec(line) ?? IOS.exec(line);
  if (!m) return null;
  const rest = m[7];
  const colon = rest.indexOf(": ");
  // No "Name: " part means a system line ("Messages and calls are end-to-end encrypted").
  const speaker = colon > 0 && colon <= 60 ? rest.slice(0, colon).trim() : "";
  return { a: Number(m[1]), b: Number(m[2]), y: Number(m[3]), h: Number(m[4]), min: Number(m[5]), ampm: m[6], speaker, bodyOffset: speaker ? line.length - rest.length + colon + 2 : line.length };
}

/** True when the text looks like an exported chat (at least two message headers). */
export function isChat(text: string): boolean {
  let n = 0;
  for (const line of text.split("\n")) if (header(line.replace(/\r$/, ""))?.speaker && ++n >= 2) return true;
  return false;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseChat(text: string): ParsedChat | null {
  if (!isChat(text)) return null;
  const raw: (NonNullable<ReturnType<typeof header>> & { lineStart: number; bodyStart: number })[] = [];
  let pos = 0;
  const ends: number[] = [];
  for (const full of text.split("\n")) {
    const line = full.replace(/\r$/, "");
    const h = header(line);
    if (h) {
      if (raw.length) ends.push(pos - 1);
      raw.push({ ...h, lineStart: pos, bodyStart: pos + h.bodyOffset });
    }
    pos += full.length + 1;
  }
  if (raw.length) ends.push(text.length);

  // dd/mm or mm/dd? Any first number above 12 settles it; Indian exports default to dd/mm.
  const dateOrder: "dmy" | "mdy" = raw.some((r) => r.a > 12) ? "dmy" : raw.some((r) => r.b > 12) ? "mdy" : "dmy";
  const messages: ChatMessage[] = raw.map((r, i) => {
    const day = dateOrder === "dmy" ? r.a : r.b;
    const month = dateOrder === "dmy" ? r.b : r.a;
    const year = r.y < 100 ? 2000 + r.y : r.y;
    let hour = r.h % 24;
    const pm = r.ampm && /^p/i.test(r.ampm);
    if (r.ampm) hour = (r.h % 12) + (pm ? 12 : 0);
    let end = ends[i];
    while (end > r.bodyStart && /\s/.test(text[end - 1])) end--;
    const body = text.slice(r.bodyStart, end).trim();
    const media = MEDIA.find(([re]) => re.test(body))?.[1];
    const transcribed = body.startsWith(VOICE_TAG);
    const kind: ChatMessage["kind"] = !r.speaker
      ? "system"
      : transcribed
        ? "text"
        : DELETED.test(body)
          ? "deleted"
          : media && body.length < 120
            ? "media"
            : "text";
    const h12 = ((hour + 11) % 12) + 1;
    return {
      // A transcription's evidence starts after the tag, so quotes are only the spoken words.
      start: transcribed ? r.bodyStart + text.slice(r.bodyStart).indexOf(VOICE_TAG) + VOICE_TAG.length : r.bodyStart,
      transcribed: transcribed || undefined,
      end: Math.max(r.bodyStart, end),
      lineStart: r.lineStart,
      speaker: r.speaker,
      stamp: ((year * 100 + month) * 100 + day) * 10000 + hour * 100 + r.min,
      when: `${day} ${MONTHS[(month - 1 + 12) % 12]}, ${h12}:${String(r.min).padStart(2, "0")} ${hour >= 12 ? "pm" : "am"}`,
      kind,
      media: kind === "media" ? media : undefined,
    };
  });

  // The client is the one stating needs. A freelancer's questions ("What's your budget?
  // How many pages?") use the same words, so sentences ending in "?" do not count, and
  // whoever opens the chat gets a small head start (clients usually write first).
  const bySpeaker = new Map<string, { name: string; messages: number; score: number }>();
  const opener = messages.find((m) => m.speaker && m.kind === "text")?.speaker;
  for (const m of messages) {
    if (!m.speaker) continue;
    const s = bySpeaker.get(m.speaker) ?? { name: m.speaker, messages: 0, score: m.speaker === opener ? 2 : 0 };
    s.messages++;
    if (m.kind === "text")
      for (const sentence of text.slice(m.start, m.end).split(/(?<=[.!?\n])\s+/))
        if (!/\?\s*$/.test(sentence)) s.score += (sentence.match(ASK_WORDS) ?? []).length;
    bySpeaker.set(m.speaker, s);
  }
  const speakers = [...bySpeaker.values()].sort((x, y) => y.score - x.score || y.messages - x.messages);
  return { messages, speakers, client: speakers[0]?.name ?? "", dateOrder };
}

/**
 * Same length as `text`, with everything except the client's own message text blanked.
 * Line breaks are kept, so sentences never run across messages.
 */
export function clientOnlyText(text: string, chat: ParsedChat, client = chat.client): string {
  const keep = new Uint8Array(text.length);
  for (const m of chat.messages) if (m.speaker === client && m.kind === "text") keep.fill(1, m.start, m.end);
  let out = "";
  for (let i = 0; i < text.length; i++) out += keep[i] || text[i] === "\n" ? text[i] : " ";
  return out;
}

export function summarizeChat(chat: ParsedChat, client = chat.client): ChatSummary {
  const own = chat.messages.filter((m) => m.speaker === client);
  const others = chat.speakers.map((s) => s.name).filter((n) => n !== client);
  const media: ChatSummary["media"] = {};
  for (const m of own) if (m.media) media[m.media] = (media[m.media] ?? 0) + 1;
  // A voice note followed by its transcription is covered.
  const transcribed = own.filter((m) => m.transcribed).length;
  if (media.voice) media.voice = Math.max(0, media.voice - transcribed) || undefined;
  if (!media.voice) delete media.voice;
  const dated = chat.messages.filter((m) => m.speaker);
  const dayOf = (m: ChatMessage) => Math.floor(m.stamp / 10000);
  return {
    client,
    others,
    clientMessages: own.filter((m) => m.kind === "text").length,
    otherMessages: chat.messages.filter((m) => m.speaker && m.speaker !== client && m.kind === "text").length,
    from: dated[0]?.when ?? "",
    to: dated[dated.length - 1]?.when ?? "",
    days: new Set(dated.map(dayOf)).size,
    media,
    deleted: own.filter((m) => m.kind === "deleted").length,
    transcribed,
    clientSpans: own.filter((m) => m.kind === "text").map((m) => ({ start: m.start, end: m.end, stamp: m.stamp, when: m.when, voice: m.transcribed })),
  };
}

/** The client message that contains an offset, if any. */
export function messageAt(summary: ChatSummary, pos: number) {
  return summary.clientSpans.find((s) => pos >= s.start && pos < s.end);
}

/** Client voice notes not yet transcribed, with where a transcription line should go. */
export function pendingVoiceNotes(text: string, chat: ParsedChat, client = chat.client) {
  const own = chat.messages.filter((m) => m.speaker === client);
  return own
    .filter((m, i) => m.media === "voice" && !own[i + 1]?.transcribed)
    .map((m) => {
      const nl = text.indexOf("\n", m.end);
      return { when: m.when, header: text.slice(m.lineStart, m.start), insertAt: nl === -1 ? text.length : nl };
    });
}

/** The pasted chat with a transcription line inserted right after the voice note. */
export function insertTranscript(text: string, at: { header: string; insertAt: number }, words: string): string {
  const clean = words.replace(/\s+/g, " ").trim();
  if (!clean) return text;
  return `${text.slice(0, at.insertAt)}\n${at.header}${VOICE_TAG} ${clean}${text.slice(at.insertAt)}`;
}
