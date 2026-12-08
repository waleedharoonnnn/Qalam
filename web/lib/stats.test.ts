import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeRedis } from "@/test/fakeRedis";

const redis = createFakeRedis();
vi.mock("./redis", () => ({ getRedis: () => redis }));

const { readStats, recordRequest, STATS_DAYS } = await import("./stats");
const { recordModelCall, withUsage } = await import("./usage");

const NOW = new Date("2026-12-08T12:00:00Z").getTime();
const YESTERDAY = NOW - 86_400_000;

beforeEach(() => redis.clear());

describe("stats", () => {
  it("counts lookups per day, languages, and today's cache hit rate", async () => {
    await recordRequest("explain", "en", true, NOW);
    await recordRequest("explain", "ur", false, NOW);
    await recordRequest("details", "ur", true, NOW); // not a lookup
    await recordRequest("explain", "ur", false, YESTERDAY);

    const s = await readStats(NOW);
    expect(s.lookups).toHaveLength(STATS_DAYS);
    expect(s.lookups.at(-1)).toEqual({ date: "2026-12-08", count: 2 });
    expect(s.lookups.at(-2)).toEqual({ date: "2026-12-07", count: 1 });
    expect(s.cacheToday).toEqual({ hit: 2, miss: 1 });
    expect(s.languages).toEqual([
      { lang: "ur", count: 2 },
      { lang: "en", count: 1 },
    ]);
  });

  it("stores no install IDs or text, and every key expires", async () => {
    await recordRequest("explain", "en", true, NOW);
    const keys = [...redis.store.keys(), ...redis.hashes.keys()];
    expect(keys.every((k) => /^st:(lookups|cache|lang):\d{4}-\d{2}-\d{2}$/.test(k))).toBe(true);
    expect(keys.every((k) => redis.ttls.has(k))).toBe(true);
  });

  it("returns zeros when nothing was recorded", async () => {
    const s = await readStats(NOW);
    expect(s.lookups.every((d) => d.count === 0)).toBe(true);
    expect(s.cacheToday).toEqual({ hit: 0, miss: 0 });
    expect(s.languages).toEqual([]);
  });
});

describe("withUsage", () => {
  it("counts model calls and tokens inside the unit of work only", async () => {
    recordModelCall(999); // outside: ignored
    const { value, usage } = await withUsage(async () => {
      recordModelCall(120);
      await Promise.resolve();
      recordModelCall(30);
      return "done";
    });
    expect(value).toBe("done");
    expect(usage).toEqual({ calls: 2, tokens: 150 });
  });
});
