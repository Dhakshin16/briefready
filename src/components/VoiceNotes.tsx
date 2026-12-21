"use client";

import { useEffect, useRef, useState } from "react";

export interface PendingVoice {
  when: string;
  header: string;
  insertAt: number;
}

// The Web Speech API is not in TypeScript's DOM types; only what we use is declared.
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const LANGS = [
  { id: "en-IN", label: "English" },
  { id: "hi-IN", label: "Hindi / Hinglish" },
  { id: "ta-IN", label: "Tamil / Tanglish" },
];

/**
 * Spec Sense cannot hear voice notes. The freelancer plays each one and types (or dictates)
 * what the client said; it is inserted into the chat as a clearly tagged line at the voice
 * note's time, so it is analysed like the client's words and shown as a transcription.
 */
export function VoiceNotes({ notes, onInsert }: { notes: PendingVoice[]; onInsert: (n: PendingVoice, words: string) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [words, setWords] = useState("");
  const [lang, setLang] = useState("hi-IN");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [canDictate, setCanDictate] = useState(false);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    // Read after mount, so the server render and the first client render match.
    const t = setTimeout(() => setCanDictate(recognitionCtor() !== null), 0);
    return () => {
      clearTimeout(t);
      rec.current?.stop();
    };
  }, []);

  if (!notes.length) return null;

  function dictate() {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    if (listening) {
      rec.current?.stop();
      return;
    }
    setError("");
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = false;
    r.continuous = true;
    const before = words;
    r.onresult = (e) => {
      let said = "";
      for (let i = 0; i < e.results.length; i++) if (e.results[i].isFinal) said += e.results[i][0].transcript + " ";
      setWords(`${before} ${said}`.trim());
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "Microphone permission was refused." : `Dictation stopped (${e.error}).`);
    r.onend = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }

  function close() {
    rec.current?.stop();
    setOpen(null);
    setWords("");
    setError("");
  }

  return (
    <div className="mt-2 border-t border-emerald-200 pt-2">
      <p className="text-xs font-medium text-emerald-950">🎤 {notes.length} voice note{notes.length > 1 ? "s" : ""} from the client — Spec Sense cannot hear them</p>
      <ul className="mt-1 space-y-1.5">
        {notes.map((n, i) => (
          <li key={n.insertAt} className="text-xs">
            {open === i ? (
              <div className="rounded-lg bg-white p-2 ring-1 ring-emerald-200">
                <label htmlFor={`vn-${i}`} className="font-medium text-slate-700">
                  What does the voice note from {n.when} say? Play it and type or dictate the client&apos;s words.
                </label>
                <textarea
                  id={`vn-${i}`}
                  value={words}
                  onChange={(e) => setWords(e.target.value)}
                  rows={2}
                  maxLength={1000}
                  placeholder="e.g. Contact page pe Google map bhi daal do"
                  className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
                />
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {canDictate && (
                    <>
                      <select aria-label="Dictation language" value={lang} onChange={(e) => setLang(e.target.value)} className="rounded border border-slate-300 px-1.5 py-1">
                        {LANGS.map((l) => (
                          <option key={l.id} value={l.id}>{l.label}</option>
                        ))}
                      </select>
                      <button type="button" onClick={dictate} className={`rounded-md px-2 py-1 font-medium ring-1 ${listening ? "bg-rose-600 text-white ring-rose-600" : "bg-white text-slate-700 ring-slate-300"}`}>
                        {listening ? "■ Stop" : "🎙 Dictate"}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={!words.trim()}
                    onClick={() => {
                      onInsert(n, words);
                      close();
                    }}
                    className="rounded-md bg-emerald-700 px-2 py-1 font-medium text-white disabled:opacity-40"
                  >
                    Add to the chat
                  </button>
                  <button type="button" onClick={close} className="text-slate-500 underline">Cancel</button>
                </div>
                {canDictate && <p className="mt-1 text-[11px] text-slate-500">Dictation uses your browser&apos;s speech service. Typing keeps everything on this device.</p>}
                {error && <p className="mt-1 text-rose-700">{error}</p>}
              </div>
            ) : (
              <button type="button" onClick={() => { close(); setOpen(i); }} className="text-emerald-800 underline">
                Add what the voice note from {n.when} says
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
