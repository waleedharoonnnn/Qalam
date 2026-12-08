import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { installFakeChrome } from "../test/fakeChrome";
import { getCached, putCached } from "./resultCache";

beforeEach(() => installFakeChrome());

describe("result cache", () => {
  it("returns stored values that still validate", async () => {
    await putCached("a", { n: 1 });
    expect(await getCached("a", z.object({ n: z.number() }))).toEqual({ n: 1 });
    expect(await getCached("a", z.object({ n: z.string() }))).toBeNull();
    expect(await getCached("missing", z.unknown())).toBeNull();
  });

  it("keeps only the newest 200 entries, even with concurrent writes", async () => {
    await Promise.all(Array.from({ length: 205 }, (_, i) => putCached(`k${i}`, i)));
    const store = (await chrome.storage.local.get("results")).results as Record<string, unknown>;
    expect(Object.keys(store)).toHaveLength(200);
  });
});
