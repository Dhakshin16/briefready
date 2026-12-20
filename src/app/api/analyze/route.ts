import { connection } from "next/server";
import { z } from "zod";
import { aiAvailable, configuredModels, extractWithGemini } from "@/lib/server/gemini";
import { PROJECT_TYPE_IDS } from "@/lib/engine/ai-schema";

export const maxDuration = 60;

const Body = z.object({
  text: z.string().min(3).max(20000), // chat exports: client-only text, same length as the export
  projectType: z.enum(PROJECT_TYPE_IDS).optional(),
});

// Small in-memory rate limit to protect the free AI quota (per server instance).
const hits = new Map<string, number[]>();
const LIMIT = 30;
const WINDOW_MS = 60 * 60 * 1000;

function limited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  return list.length > LIMIT;
}

export async function GET() {
  await connection(); // read the env at request time, not at build time
  return Response.json({ ai: aiAvailable(), models: aiAvailable() ? configuredModels() : [] });
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return Response.json({ ok: false, error: "Too many AI requests from this address. Offline rules still work." }, { status: 429 });
  }
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return Response.json({ ok: false, error: "Send JSON: { text: string (3–20000 chars) }" }, { status: 400 });
  }
  const out = await extractWithGemini(body.text, body.projectType);
  if (!out.ok) return Response.json(out, { status: out.status === 429 ? 429 : 503 });
  return Response.json(out);
}
