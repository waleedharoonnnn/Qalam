import { describe, expect, it } from "vitest";
import type { PoolStatus } from "./keypool";
import { paceDelayMs, parseWordList, stopReason } from "./prefill";

const limits = { rpm: 30, rpd: 1000, tpm: 6000, tpd: 100_000 };
const pool = (over: Partial<PoolStatus> = {}, tokensToday = 0): PoolStatus => ({
  entries: [
    { id: "a", model: "m", status: "ok", tokensToday, requestsToday: 0, limits },
    { id: "b", model: "m", status: "ok", tokensToday, requestsToday: 0, limits },
  ],
  globalUsed: 0,
  budget: 200_000,
  ...over,
});

describe("parseWordList", () => {
  it("skips blanks, comments, non-Arabic, phrases and normalized duplicates", () => {
    const text = "# top words\nكتاب\r\n\nكِتَاب\nhello\nفي البيت\n  مدرسة  \nأكل\nاكل\n";
    expect(parseWordList(text)).toEqual(["كتاب", "مدرسة", "أكل"]);
  });
});

describe("paceDelayMs", () => {
  it("keeps token use at half the pool's per-minute limit", () => {
    // Pool: 12,000 tpm → 6,000 allowed per minute. 1,500 tokens → 15s.
    expect(paceDelayMs({ calls: 2, tokens: 1500 }, pool())).toBe(15_000);
  });

  it("also respects half the requests-per-minute limit", () => {
    // Pool: 60 rpm → 30 allowed per minute. 3 calls with few tokens → 6s.
    expect(paceDelayMs({ calls: 3, tokens: 10 }, pool())).toBe(6_000);
  });

  it("ignores disabled entries and waits a minute when nothing is usable", () => {
    const p = pool();
    p.entries[1]!.status = "disabled";
    expect(paceDelayMs({ calls: 1, tokens: 1500 }, p)).toBe(30_000);
    p.entries[0]!.status = "disabled";
    expect(paceDelayMs({ calls: 1, tokens: 1500 }, p)).toBe(60_000);
  });

  it("does not wait after a word that was fully cached", () => {
    expect(paceDelayMs({ calls: 0, tokens: 0 }, pool())).toBe(0);
  });
});

describe("stopReason", () => {
  it("keeps going with plenty of budget", () => {
    expect(stopReason(pool())).toBeNull();
  });

  it("stops when the global budget reaches the 20% reserve", () => {
    expect(stopReason(pool({ globalUsed: 160_000 }))).toMatch(/global budget/);
  });

  it("stops when the pool's remaining daily tokens reach the reserve", () => {
    expect(stopReason(pool({}, 80_000))).toMatch(/key pool/);
  });
});
