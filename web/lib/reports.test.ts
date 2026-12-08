import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeRedis } from "@/test/fakeRedis";

const redis = createFakeRedis();
vi.mock("./redis", () => ({ getRedis: () => redis }));

const { deleteReport, listReports, REPORTS_KEY, saveReport } = await import("./reports");

beforeEach(() => redis.clear());

describe("reports", () => {
  it("lists saved reports and deletes one when marked fixed", async () => {
    await saveReport({ word: "ذهب", answer: "gold", note: "should be went" });
    await saveReport({ word: "كتب", answer: "books", note: "" });

    const list = await listReports();
    expect(list.map((r) => r.word).sort()).toEqual(["ذهب", "كتب"]);

    await deleteReport(list[0]!.id);
    expect(await listReports()).toHaveLength(1);
  });

  it("accepts values already parsed by the Redis client and skips invalid ones", async () => {
    redis.hashes.set(
      REPORTS_KEY,
      new Map<string, string>([
        ["3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e", JSON.stringify({ word: "ماء", answer: "water", note: "" })],
        ["bad", "not json"],
        ["4f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e", JSON.stringify({ word: "" })],
      ]),
    );
    expect((await listReports()).map((r) => r.word)).toEqual(["ماء"]);
  });

  it("ignores delete requests with a malformed id", async () => {
    await saveReport({ word: "ذهب", answer: "gold", note: "" });
    await deleteReport("*");
    expect(await listReports()).toHaveLength(1);
  });
});
