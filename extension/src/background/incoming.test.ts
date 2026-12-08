import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseIncoming } from "./incoming";

const SELF = { id: "qalam-id" } as chrome.runtime.MessageSender;

beforeEach(() => vi.stubGlobal("chrome", { runtime: { id: "qalam-id" } }));

describe("parseIncoming", () => {
  it("accepts well-formed messages from this extension", () => {
    const lookup = { type: "lookup", request: { selection: "كتاب", context: { before: "", after: "" }, host: "quran.com" } };
    expect(parseIncoming(lookup, SELF)).toEqual(lookup);
    expect(parseIncoming({ type: "details", word: "كتاب", arabicType: "msa" }, SELF)).not.toBeNull();
    expect(parseIncoming({ type: "report", report: { word: "a", answer: "b", note: "" } }, SELF)).not.toBeNull();
  });

  it("drops messages from other extensions", () => {
    const msg = { type: "details", word: "كتاب", arabicType: "msa" };
    expect(parseIncoming(msg, { id: "someone-else" } as chrome.runtime.MessageSender)).toBeNull();
  });

  it("drops malformed, unknown and oversized messages", () => {
    expect(parseIncoming(null, SELF)).toBeNull();
    expect(parseIncoming({ type: "explode" }, SELF)).toBeNull();
    expect(parseIncoming({ type: "details", word: "كتاب", arabicType: "auto" }, SELF)).toBeNull();
    expect(parseIncoming({ type: "lookup", request: { selection: 42, context: { before: "", after: "" } } }, SELF)).toBeNull();
    expect(parseIncoming({ type: "lookup", request: { selection: "x".repeat(20_000), context: { before: "", after: "" } } }, SELF)).toBeNull();
  });
});
