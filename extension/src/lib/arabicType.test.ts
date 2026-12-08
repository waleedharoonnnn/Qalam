import { describe, expect, it } from "vitest";
import { isQuranSite, resolveType } from "./arabicType";

describe("resolveType", () => {
  it("keeps an explicit choice", () => {
    expect(resolveType("msa", "كتاب", "quran.com")).toBe("msa");
    expect(resolveType("quranic", "كتاب")).toBe("quranic");
  });

  it("auto: Quranic on Quran sites (and subdomains) or with Quranic marks", () => {
    expect(resolveType("auto", "كتاب", "quran.com")).toBe("quranic");
    expect(resolveType("auto", "كتاب", "legacy.quran.com")).toBe("quranic");
    expect(resolveType("auto", "ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ")).toBe("quranic");
    expect(resolveType("auto", "كتاب", "bbc.com")).toBe("msa");
    expect(resolveType("auto", "كتاب")).toBe("msa");
  });

  it("does not match look-alike hosts", () => {
    expect(isQuranSite("notquran.com")).toBe(false);
    expect(isQuranSite("quran.com.evil.io")).toBe(false);
  });
});
