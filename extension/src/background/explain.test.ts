import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeChrome } from "../test/fakeChrome";
import { QalamError } from "../lib/errors";
import { explain } from "./explain";

const layer1 = {
  vocalized: "كِتَاب",
  transliteration: "kitāb",
  root: ["ك", "ت", "ب"],
  pattern: "فِعَال",
  meaning: "book",
  alternatives: [],
};
const compact = { v: "كِتَاب", t: "kitāb", r: ["ك", "ت", "ب"], p: "فِعَال", m: "book", a: [] };
const INSTALL_ID = "0b6f8f9e-6c39-4c2e-9a39-1f7f3f3f3f3f";

let stores: ReturnType<typeof installFakeChrome>;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  stores = installFakeChrome();
  stores.local.installId = INSTALL_ID;
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const request = (selection: string, extra = {}) => ({
  selection,
  context: { before: "قرأت", after: "جديدا" },
  host: "example.com",
  url: "https://example.com/page",
  ...extra,
});
const sentBody = (i = 0) => JSON.parse(String(fetchMock.mock.calls[i]?.[1]?.body)) as Record<string, unknown>;

describe("explain via the Qalam server", () => {
  it("posts only the allowed fields with the install ID, then serves repeats from the local cache", async () => {
    fetchMock.mockResolvedValueOnce(json({ mode: "word", result: layer1 }));
    const first = await explain(request("«كتابا»"));

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://qalam.test/api/v1/explain");
    expect(new Headers(init?.headers).get("x-install-id")).toBe(INSTALL_ID);
    expect(sentBody()).toEqual({
      selection: "كتابا",
      context: { before: "قرأت", after: "جديدا" },
      mode: "word",
      level: "beginner",
      lang: "en",
      arabicType: "msa",
    });
    expect(first).toEqual({ response: { mode: "word", result: layer1 }, selection: "كتابا", type: "msa", trimmed: false });

    expect(await explain(request("«كتابا»"))).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses synced settings, Quran-site detection and picks the mode", async () => {
    stores.sync.lang = "ur";
    stores.sync.level = "advanced";
    fetchMock.mockImplementation(async () => json({ mode: "reverse", query: "library", result: layer1 }));
    await explain(request("العلم نور", { host: "quran.com" })).catch(() => {});
    expect(sentBody(0)).toMatchObject({ mode: "sentence", lang: "ur", level: "advanced", arabicType: "quranic" });
    await explain(request("library"));
    expect(sentBody(1)).toMatchObject({ mode: "reverse", selection: "library" });
  });

  it("passes on the server's friendly error", async () => {
    fetchMock.mockResolvedValueOnce(json({ code: "limit", message: "Come back tomorrow." }, 429));
    await expect(explain(request("كتاب"))).rejects.toEqual(new QalamError("limit", "Come back tomorrow."));
  });

  it("treats an invalid server response as busy and an unreachable server as offline", async () => {
    fetchMock.mockResolvedValueOnce(json({ mode: "word", result: { nope: true } }));
    await expect(explain(request("كتاب"))).rejects.toMatchObject({ code: "busy" });
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(explain(request("قلم"))).rejects.toMatchObject({ code: "offline" });
  });
});

describe("explain with the user's own Groq key", () => {
  beforeEach(() => {
    stores.local.groqKey = "gsk_test";
  });

  const completion = (content: unknown) =>
    json({ choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }] });

  it("calls Groq directly with the shared prompt and expands the compact JSON", async () => {
    fetchMock.mockResolvedValueOnce(completion(compact));
    const out = await explain(request("كتاب"));

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer gsk_test");
    const body = sentBody();
    expect(body).toMatchObject({ max_tokens: 250, temperature: 0.2, response_format: { type: "json_object" } });
    expect(JSON.stringify(body.messages)).toContain("[[كتاب]]");
    expect(out.response).toEqual({ mode: "word", result: layer1 });
  });

  it("retries once on invalid output, then gives a friendly busy error", async () => {
    fetchMock.mockResolvedValueOnce(completion("not json")).mockResolvedValueOnce(completion({ v: "x" }));
    await expect(explain(request("كتاب"))).rejects.toMatchObject({ code: "busy" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("explains a rejected key", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: {} }, 401));
    await expect(explain(request("كتاب"))).rejects.toMatchObject({ code: "invalid", message: expect.stringContaining("Groq key") });
  });

  it("stops at 300 lookups a day", async () => {
    stores.local.ownKeyUsage = { day: new Date().toISOString().slice(0, 10), count: 300 };
    await expect(explain(request("كتاب"))).rejects.toMatchObject({ code: "limit" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
