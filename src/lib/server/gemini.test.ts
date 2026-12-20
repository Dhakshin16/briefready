import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configuredModels, coolDownMs, extractWithGemini, resetGeminiState } from "./gemini";

const GOOD = { projectType: "website", summary: "A website.", items: [], vagueTerms: [] };

function okReply(json: unknown = GOOD) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] }), { status: 200 });
}
function errReply(status: number, body = "") {
  return new Response(body, { status });
}
/** The model name and request body of each call made to the mocked API. */
function calls(fetchMock: ReturnType<typeof vi.fn>) {
  return fetchMock.mock.calls.map(([url, init]) => ({
    model: decodeURIComponent(/models\/([^:]+):/.exec(String(url))![1]),
    body: JSON.parse(String((init as RequestInit).body)),
  }));
}

describe("Gemini model routing", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    resetGeminiState();
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODELS", "");
    vi.stubEnv("GEMINI_MODEL", "");
    vi.stubEnv("GEMINI_TIER", "");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("defaults to the strongest free model with a low thinking level", async () => {
    delete process.env.GEMINI_MODELS;
    delete process.env.GEMINI_MODEL;
    expect(configuredModels()).toEqual(["gemini-helium", "gemini-3.8-flash", "gemini-3.5-flash-lite"]);
    fetchMock.mockResolvedValueOnce(okReply());
    const out = await extractWithGemini("Need a 5 page website for my bakery");
    expect(out.ok && out.model).toBe("gemini-helium");
    const [c] = calls(fetchMock);
    expect(c.body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "low" });
    expect(c.body.generationConfig.temperature).toBeUndefined();
  });

  it("GEMINI_TIER=max puts gemini-4-carbon first", () => {
    delete process.env.GEMINI_MODELS;
    delete process.env.GEMINI_MODEL;
    vi.stubEnv("GEMINI_TIER", "max");
    expect(configuredModels()[0]).toBe("gemini-4-carbon");
  });

  it("falls back on a quota error and then skips the exhausted model", async () => {
    delete process.env.GEMINI_MODELS;
    delete process.env.GEMINI_MODEL;
    fetchMock.mockResolvedValueOnce(errReply(429, '{"error":{"message":"Quota exceeded ... limit: 0"}}')).mockImplementation(async () => okReply());
    const first = await extractWithGemini("Need a website for my shop");
    expect(first.ok && first.model).toBe("gemini-3.8-flash");
    expect(first.ok && first.fellBackFrom).toEqual(["gemini-helium"]);
    await extractWithGemini("Need a different website");
    expect(calls(fetchMock).map((c) => c.model)).toEqual(["gemini-helium", "gemini-3.8-flash", "gemini-3.8-flash"]);
  });

  it("retries a model without thinkingConfig if it rejects it", async () => {
    vi.stubEnv("GEMINI_MODELS", "gemini-helium");
    fetchMock.mockResolvedValueOnce(errReply(400, "Unknown name thinkingConfig")).mockResolvedValueOnce(okReply());
    const out = await extractWithGemini("Need a website");
    expect(out.ok).toBe(true);
    const [a, b] = calls(fetchMock);
    expect(a.body.generationConfig.thinkingConfig).toBeDefined();
    expect(b.body.generationConfig.thinkingConfig).toBeUndefined();
    expect(b.body.generationConfig.temperature).toBe(0.1);
  });

  it("moves on when a model returns invalid JSON", async () => {
    vi.stubEnv("GEMINI_MODELS", "gemini-helium,gemini-3.8-flash");
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "not json" }] } }] })))
      .mockResolvedValueOnce(okReply());
    const out = await extractWithGemini("Need a website");
    expect(out.ok && out.model).toBe("gemini-3.8-flash");
  });

  it("serves an identical request from cache without spending quota", async () => {
    vi.stubEnv("GEMINI_MODELS", "gemini-helium");
    fetchMock.mockImplementation(async () => okReply());
    await extractWithGemini("Need a website for my cafe");
    const again = await extractWithGemini("Need a website for my cafe");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(again.ok && again.cached).toBe(true);
  });

  it("offers checklist slots for every kind of work in the request", async () => {
    vi.stubEnv("GEMINI_MODELS", "gemini-helium");
    fetchMock.mockImplementation(async () => okReply());
    await extractWithGemini("Need a new logo and a 5 page website for my bakery");
    const enumIds: string[] = calls(fetchMock)[0].body.generationConfig.responseJsonSchema.properties.items.items.properties.slot.enum;
    expect(enumIds).toContain("pages"); // website
    expect(enumIds).toContain("brand_items"); // branding
  });

  it("reports no key as unavailable without calling the API", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const out = await extractWithGemini("Need a website");
    expect(out.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cool-downs follow the error type", () => {
    expect(coolDownMs(404, "")).toBe(24 * 60 * 60_000);
    expect(coolDownMs(429, '"retryDelay": "12s"')).toBe(12_000);
    expect(coolDownMs(429, "limit: 0")).toBe(60 * 60_000);
    expect(coolDownMs(503, "")).toBe(30_000);
    expect(coolDownMs(400, "")).toBe(0);
  });
});
