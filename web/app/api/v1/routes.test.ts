import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeRedis } from "@/test/fakeRedis";

const redis = createFakeRedis();
vi.mock("@/lib/redis", () => ({ getRedis: () => redis }));

const callModel = vi.fn();
vi.mock("@/lib/keypool", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/keypool")>()),
  callModel: (...args: unknown[]) => callModel(...args),
}));

const checkLimits = vi.fn();
const checkReportLimit = vi.fn();
vi.mock("@/lib/ratelimit", () => ({
  checkLimits: (...a: unknown[]) => checkLimits(...a),
  checkReportLimit: (...a: unknown[]) => checkReportLimit(...a),
}));

const explainRoute = await import("./explain/route");
const detailsRoute = await import("./details/route");
const reportRoute = await import("./report/route");
const { PoolBusyError } = await import("@/lib/keypool");

const SITE = "https://qalam.vercel.app";
const EXT = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";
const INSTALL = "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e";

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`${SITE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-install-id": INSTALL, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const explainBody = { selection: "كتاب", mode: "word", level: "beginner", lang: "en", arabicType: "msa" };
const KITAB = { v: "كِتَابٌ", t: "kitābun", r: ["ك", "ت", "ب"], p: "فِعَال", m: "book", a: [] };
const reply = (o: unknown) => ({ content: JSON.stringify(o), usage: { totalTokens: 1 }, entryId: "k1" });

beforeEach(() => {
  redis.clear();
  callModel.mockReset();
  checkLimits.mockReset().mockResolvedValue({ success: true });
  checkReportLimit.mockReset().mockResolvedValue({ success: true });
  vi.stubEnv("ALLOWED_EXTENSION_ORIGIN", EXT);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/v1/explain", () => {
  it("returns layer 1 with CORS for the extension origin", async () => {
    callModel.mockResolvedValueOnce(reply(KITAB));
    const res = await explainRoute.POST(post("/api/v1/explain", explainBody, { origin: EXT }));

    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe(EXT);
    expect(await res.json()).toMatchObject({ mode: "word", result: { meaning: "book" } });
    expect(checkLimits).toHaveBeenCalledWith(INSTALL, "unknown");
  });

  it("allows the site's own origin and passes the client IP to the limiter", async () => {
    callModel.mockResolvedValueOnce(reply(KITAB));
    const res = await explainRoute.POST(
      post("/api/v1/explain", explainBody, { origin: SITE, "x-forwarded-for": "203.0.113.7, 10.0.0.1" }),
    );
    expect(res.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(checkLimits).toHaveBeenCalledWith(INSTALL, "203.0.113.7");
  });

  it("refuses other origins before doing any work", async () => {
    const res = await explainRoute.POST(post("/api/v1/explain", explainBody, { origin: "https://evil.example" }));
    expect(res.status).toBe(400);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(checkLimits).not.toHaveBeenCalled();
  });

  it.each([
    ["missing install id", post("/api/v1/explain", explainBody, { "x-install-id": "" })],
    ["non-UUID install id", post("/api/v1/explain", explainBody, { "x-install-id": "abc" })],
    ["malformed JSON", post("/api/v1/explain", "{nope")],
    ["invalid body", post("/api/v1/explain", { ...explainBody, level: "expert" })],
    ["oversized body", post("/api/v1/explain", { ...explainBody, pad: "x".repeat(20_000) })],
  ])("returns a friendly invalid error for %s", async (_, request) => {
    const res = await explainRoute.POST(request);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ code: "invalid", message: expect.stringMatching(/couldn't read/) });
    expect(checkLimits).not.toHaveBeenCalled();
  });

  it("returns the limit message with Retry-After and no counts", async () => {
    checkLimits.mockResolvedValueOnce({ success: false, resetAt: Date.now() + 3_600_000 });
    const res = await explainRoute.POST(post("/api/v1/explain", explainBody));

    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(3500);
    const body = await res.json();
    expect(body).toEqual({
      code: "limit",
      message: "You've used today's free lookups. Come back tomorrow or add your own free Groq key in settings.",
    });
    expect(JSON.stringify(body)).not.toMatch(/\d/);
    expect(callModel).not.toHaveBeenCalled();
  });

  it("maps a busy pool to 503 busy", async () => {
    callModel.mockRejectedValue(new PoolBusyError("exhausted"));
    const res = await explainRoute.POST(post("/api/v1/explain", explainBody));
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("busy");
  });

  it("maps unexpected failures to offline without leaking the error", async () => {
    checkLimits.mockRejectedValueOnce(new Error("redis exploded with secret token xyz"));
    const res = await explainRoute.POST(post("/api/v1/explain", explainBody));
    const text = await res.text();
    expect(res.status).toBe(503);
    expect(JSON.parse(text).code).toBe("offline");
    expect(text).not.toContain("xyz");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("xyz");
  });
});

describe("OPTIONS preflight", () => {
  const preflight = (origin: string) =>
    explainRoute.OPTIONS(new Request(`${SITE}/api/v1/explain`, { method: "OPTIONS", headers: { origin } }));

  it("allows the extension with the needed headers", async () => {
    const res = preflight(EXT);
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(EXT);
    expect(res.headers.get("access-control-allow-headers")).toContain("x-install-id");
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
  });

  it("rejects unknown origins", () => {
    expect(preflight("https://evil.example").status).toBe(403);
  });

  it("accepts a comma-separated list of extension origins and ignores malformed entries", () => {
    const dev = "chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba";
    vi.stubEnv("ALLOWED_EXTENSION_ORIGIN", ` ${EXT}/ , ${dev}, https://evil.example, *`);
    expect(preflight(EXT).status).toBe(204);
    expect(preflight(dev).status).toBe(204);
    expect(preflight("https://evil.example").status).toBe(403);
    expect(preflight("*").status).toBe(403);
  });

  it("is exported by every route", () => {
    expect(detailsRoute.OPTIONS).toBeTypeOf("function");
    expect(reportRoute.OPTIONS).toBeTypeOf("function");
  });
});

describe("POST /api/v1/details", () => {
  it("returns layers 2+3 and does not count as a lookup", async () => {
    callModel.mockResolvedValueOnce(
      reply({ c: [{ s: "كِتَاب", g: "book" }], r: "كتب", p: "فِعَال", pos: "n", g: "m", nb: "s", pl: "كُتُب", fam: [] }),
    );
    const res = await detailsRoute.POST(
      post("/api/v1/details", { word: "كِتَاب", lang: "en", level: "beginner", arabicType: "msa" }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ pos: "noun", plural: "كُتُب" });
    expect(checkLimits).not.toHaveBeenCalled();
  });
});

describe("POST /api/v1/report", () => {
  it("stores only word, answer and note", async () => {
    const res = await reportRoute.POST(post("/api/v1/report", { word: "ذهب", answer: "gold", note: "should be went" }));
    expect(res.status).toBe(200);
    const stored = [...redis.hashes.get("v1:reports")!.values()].map((v) => JSON.parse(v));
    expect(stored).toEqual([{ word: "ذهب", answer: "gold", note: "should be went" }]);
    expect(JSON.stringify(stored)).not.toContain(INSTALL);
  });

  it("is rate limited", async () => {
    checkReportLimit.mockResolvedValueOnce({ success: false, resetAt: Date.now() + 1000 });
    const res = await reportRoute.POST(post("/api/v1/report", { word: "ذهب", answer: "gold" }));
    expect(res.status).toBe(429);
    expect(redis.hashes.size).toBe(0);
  });
});
