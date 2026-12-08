import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ─── In-memory Redis fake (only the calls keypool uses) ──────────────────────

const store = new Map<string, number | string>();
const ttls = new Map<string, number>();

const fakeRedis = {
  mget: async (...keys: string[]) => keys.map((k) => store.get(k) ?? null),
  set: async (key: string, value: number | string, opts?: { ex?: number }) => {
    store.set(key, value);
    if (opts?.ex) ttls.set(key, opts.ex);
    return "OK";
  },
  pipeline() {
    const ops: (() => unknown)[] = [];
    const p = {
      incrby(key: string, by: number) {
        ops.push(() => {
          const next = Number(store.get(key) ?? 0) + by;
          store.set(key, next);
          return next;
        });
        return p;
      },
      expire(key: string, ttl: number) {
        ops.push(() => (ttls.set(key, ttl), 1));
        return p;
      },
      set(key: string, value: number, opts?: { ex?: number }) {
        ops.push(() => {
          store.set(key, value);
          if (opts?.ex) ttls.set(key, opts.ex);
          return "OK";
        });
        return p;
      },
      async exec() {
        return ops.map((op) => op());
      },
    };
    return p;
  },
};

vi.mock("./redis", () => ({ getRedis: () => fakeRedis }));

// ─── Helpers ─────────────────────────────────────────────────────────────────

const NOW = new Date("2026-12-07T10:30:15Z").getTime();
const MINUTE = Math.floor(NOW / 60_000);
const DATE = "2026-12-07";

const entry = (id: string, tpd = 200_000) => ({
  id,
  baseURL: `https://${id}.example.com/v1`,
  apiKey: `secret-${id}`,
  model: "m",
  limits: { rpm: 30, rpd: 1000, tpm: 8000, tpd },
});

function ok(content = '{"ok":1}', totalTokens = 500, headers: Record<string, string> = {}) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content } }],
      usage: { prompt_tokens: 300, completion_tokens: totalTokens - 300, total_tokens: totalTokens },
    }),
    { status: 200, headers },
  );
}

const status = (code: number, headers: Record<string, string> = {}) => new Response("{}", { status: code, headers });

/** Host of the URL each fetch call hit, in order: tells us which entry was tried. */
const hostsCalled = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.map((c) => new URL(String(c[0])).hostname.split(".")[0]);

const input = { messages: [{ role: "user" as const, content: "hi" }], maxTokens: 250, estimateTokens: 700 };

async function load(pool: unknown[], budget = 1_000_000) {
  vi.stubEnv("KEY_POOL", JSON.stringify(pool));
  vi.stubEnv("DAILY_GLOBAL_TOKEN_BUDGET", String(budget));
  vi.resetModules();
  return import("./keypool");
}

let fetchMock: ReturnType<typeof vi.fn>;
let warnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  store.clear();
  ttls.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("callModel", () => {
  it("picks the entry with the most remaining daily tokens", async () => {
    const { callModel } = await load([entry("a"), entry("b"), entry("c")]);
    store.set(`kp:tok:day:a:${DATE}`, 150_000);
    store.set(`kp:tok:day:b:${DATE}`, 10_000);
    store.set(`kp:tok:day:c:${DATE}`, 90_000);
    fetchMock.mockResolvedValueOnce(ok());

    const res = await callModel(input);

    expect(res).toEqual({
      content: '{"ok":1}',
      usage: { promptTokens: 300, completionTokens: 200, totalTokens: 500 },
      entryId: "b",
    });
    expect(hostsCalled(fetchMock)).toEqual(["b"]);
  });

  it("sends JSON mode, temperature 0.2, max_tokens and the bearer key", async () => {
    const { callModel } = await load([entry("a")]);
    fetchMock.mockResolvedValueOnce(ok());
    await callModel(input);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://a.example.com/v1/chat/completions");
    expect(init.headers.authorization).toBe("Bearer secret-a");
    expect(JSON.parse(init.body)).toMatchObject({
      model: "m",
      max_tokens: 250,
      temperature: 0.2,
      response_format: { type: "json_object" },
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("records usage in minute, day, request and global counters", async () => {
    const { callModel } = await load([entry("a")]);
    fetchMock.mockResolvedValueOnce(ok(undefined, 640));
    await callModel(input);

    expect(store.get(`kp:tok:min:a:${MINUTE}`)).toBe(640);
    expect(store.get(`kp:tok:day:a:${DATE}`)).toBe(640);
    expect(store.get(`kp:req:day:a:${DATE}`)).toBe(1);
    expect(store.get(`kp:global:day:${DATE}`)).toBe(640);
    expect(ttls.get(`kp:tok:min:a:${MINUTE}`)).toBe(120);
  });

  it("uses x-ratelimit-remaining-* headers as the source of truth", async () => {
    const { callModel } = await load([entry("a")]);
    fetchMock.mockResolvedValueOnce(
      ok(undefined, 500, { "x-ratelimit-remaining-tokens": "6000", "x-ratelimit-remaining-requests": "990" }),
    );
    await callModel(input);

    expect(store.get(`kp:tok:min:a:${MINUTE}`)).toBe(2000); // 8000 - 6000
    expect(store.get(`kp:req:day:a:${DATE}`)).toBe(10); // 1000 - 990
  });

  it("never lets a header lower the requests an entry has counted (keys sharing one account)", async () => {
    // Two entries split one Groq account: per-entry rpd 500, but Groq reports the
    // account's remaining requests out of 1000.
    const { callModel } = await load([{ ...entry("a"), limits: { ...entry("a").limits, rpd: 500 } }]);
    store.set(`kp:req:day:a:${DATE}`, 41);
    fetchMock.mockResolvedValueOnce(ok(undefined, 500, { "x-ratelimit-remaining-requests": "958" }));
    await callModel(input);

    expect(store.get(`kp:req:day:a:${DATE}`)).toBe(42); // own count, not 500 - 958
  });

  it("skips cooled-down and disabled entries", async () => {
    const { callModel } = await load([entry("a"), entry("b"), entry("c")]);
    store.set("kp:cool:a", 1);
    store.set("kp:off:b", 401);
    fetchMock.mockResolvedValueOnce(ok());

    expect((await callModel(input)).entryId).toBe("c");
    expect(hostsCalled(fetchMock)).toEqual(["c"]);
  });

  it("skips entries whose minute or day budget can't fit the estimate", async () => {
    const { callModel } = await load([entry("a"), entry("b"), entry("c", 100_000)]);
    store.set(`kp:tok:min:a:${MINUTE}`, 7_500); // 7500 + 700 > 8000 tpm
    store.set(`kp:tok:day:b:${DATE}`, 199_500); // 199500 + 700 > 200000 tpd
    fetchMock.mockResolvedValueOnce(ok());

    expect((await callModel(input)).entryId).toBe("c");
  });

  it("on 429 cools the entry for retry-after seconds and tries the next", async () => {
    const { callModel } = await load([entry("a", 300_000), entry("b")]);
    fetchMock.mockResolvedValueOnce(status(429, { "retry-after": "42" })).mockResolvedValueOnce(ok());

    expect((await callModel(input)).entryId).toBe("b");
    expect(hostsCalled(fetchMock)).toEqual(["a", "b"]);
    expect(store.get("kp:cool:a")).toBe(1);
    expect(ttls.get("kp:cool:a")).toBe(42);
  });

  it("on 429 without retry-after uses the longest x-ratelimit-reset-* header", async () => {
    const { callModel } = await load([entry("a", 300_000), entry("b")]);
    fetchMock
      .mockResolvedValueOnce(
        status(429, { "x-ratelimit-reset-requests": "2m59.56s", "x-ratelimit-reset-tokens": "7.66s" }),
      )
      .mockResolvedValueOnce(ok());

    await callModel(input);
    expect(ttls.get("kp:cool:a")).toBe(180); // ceil(179.56)
  });

  it("on 401 disables the entry for 24 hours and tries the next", async () => {
    const { callModel } = await load([entry("a", 300_000), entry("b")]);
    fetchMock.mockResolvedValueOnce(status(401)).mockResolvedValueOnce(ok());

    expect((await callModel(input)).entryId).toBe("b");
    expect(store.get("kp:off:a")).toBe(401);
    expect(ttls.get("kp:off:a")).toBe(86_400);
  });

  it("on 5xx or timeout cools the entry for 30 seconds", async () => {
    const { callModel } = await load([entry("a", 300_000), entry("b", 250_000), entry("c")]);
    fetchMock
      .mockResolvedValueOnce(status(503))
      .mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"))
      .mockResolvedValueOnce(ok());

    expect((await callModel(input)).entryId).toBe("c");
    expect(ttls.get("kp:cool:a")).toBe(30);
    expect(ttls.get("kp:cool:b")).toBe(30);
  });

  it("gives up after 3 entries", async () => {
    const { callModel, PoolBusyError } = await load([entry("a"), entry("b"), entry("c"), entry("d"), entry("e")]);
    fetchMock.mockResolvedValue(status(500));

    await expect(callModel(input)).rejects.toBeInstanceOf(PoolBusyError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("is busy when every entry is unavailable, without calling fetch", async () => {
    const { callModel, PoolBusyError } = await load([entry("a"), entry("b")]);
    store.set("kp:cool:a", 1);
    store.set("kp:off:b", 403);

    await expect(callModel(input)).rejects.toBeInstanceOf(PoolBusyError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("enforces DAILY_GLOBAL_TOKEN_BUDGET across all entries", async () => {
    const { callModel } = await load([entry("a"), entry("b")], 10_000);
    store.set(`kp:global:day:${DATE}`, 9_500);

    await expect(callModel(input)).rejects.toMatchObject({ name: "PoolBusyError", reason: "budget" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats a malformed 200 body as a failure and moves on", async () => {
    const { callModel } = await load([entry("a", 300_000), entry("b")]);
    fetchMock.mockResolvedValueOnce(new Response("not json", { status: 200 })).mockResolvedValueOnce(ok());

    expect((await callModel(input)).entryId).toBe("b");
    expect(store.get("kp:cool:a")).toBe(1);
  });

  it("never logs API keys", async () => {
    const { callModel } = await load([entry("a"), entry("b"), entry("c")]);
    fetchMock
      .mockResolvedValueOnce(status(401))
      .mockResolvedValueOnce(status(429))
      .mockRejectedValueOnce(new Error("boom"));

    await expect(callModel(input)).rejects.toThrow();
    const logged = JSON.stringify(warnSpy.mock.calls);
    expect(logged).not.toContain("secret-");
    expect(warnSpy).toHaveBeenCalled();
  });

  it("rejects an invalid KEY_POOL without echoing its contents", async () => {
    vi.stubEnv("KEY_POOL", '[{"id":"a","apiKey":"secret-zzz"}]');
    vi.stubEnv("DAILY_GLOBAL_TOKEN_BUDGET", "1000");
    vi.resetModules();
    const { callModel } = await import("./keypool");

    const err = await callModel(input).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toMatch(/Invalid key pool config/);
    expect((err as Error).message).not.toContain("secret-zzz");
  });
});

describe("header parsing", () => {
  it("parses provider durations", async () => {
    const { parseDuration } = await load([entry("a")]);
    expect(parseDuration("7.66s")).toBeCloseTo(7.66);
    expect(parseDuration("2m59.56s")).toBeCloseTo(179.56);
    expect(parseDuration("1h2m")).toBe(3720);
    expect(parseDuration("120ms")).toBeCloseTo(0.12);
    expect(parseDuration("30")).toBe(30);
    expect(parseDuration("soon")).toBeNull();
  });

  it("reads retry-after as an HTTP date", async () => {
    const { cooldownSecondsFrom429 } = await load([entry("a")]);
    const h = new Headers({ "retry-after": new Date(NOW + 90_000).toUTCString() });
    expect(cooldownSecondsFrom429(h, NOW)).toBe(90);
  });

  it("falls back to 60s with no headers", async () => {
    const { cooldownSecondsFrom429 } = await load([entry("a")]);
    expect(cooldownSecondsFrom429(new Headers(), NOW)).toBe(60);
  });
});

describe("poolStatus", () => {
  it("reports each entry's status and today's usage, never the key", async () => {
    const { poolStatus } = await load([entry("a"), entry("b"), entry("c")], 500_000);
    store.set(`kp:tok:day:a:${DATE}`, 1200);
    store.set(`kp:req:day:a:${DATE}`, 3);
    store.set("kp:cool:b", 1);
    store.set("kp:off:c", 401);
    store.set(`kp:global:day:${DATE}`, 1200);

    const s = await poolStatus();

    expect(s.entries.map((e) => [e.id, e.status, e.tokensToday, e.requestsToday])).toEqual([
      ["a", "ok", 1200, 3],
      ["b", "cooling", 0, 0],
      ["c", "disabled", 0, 0],
    ]);
    expect(s.globalUsed).toBe(1200);
    expect(s.budget).toBe(500_000);
    expect(JSON.stringify(s)).not.toContain("secret-");
  });
});
