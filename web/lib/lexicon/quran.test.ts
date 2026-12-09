import { describe, expect, it } from "vitest";
import { DetailsFacts, WordFacts } from "../schemas";
import { findBySurface, findInQuran, quranDetailsFacts, quranWordFacts } from "./quran";

const nfc = (s: string) => s.normalize("NFC");

describe("findInQuran", () => {
  it("matches ordinary print against Uthmani spelling", () => {
    const hit = findInQuran("الكتاب")!;
    expect(hit.analysis.v.startsWith(nfc("ٱلْكِتَٰب"))).toBe(true);
    expect(quranWordFacts(hit).vocalized).toBe(nfc("ٱلْكِتَٰب")); // no guessed case ending
  });

  it("uses the neighbouring words to pick the occurrence", () => {
    // مَٰلِكِ يَوْمِ ٱلدِّينِ (1:4) vs مَلِكِ ٱلنَّاسِ (114:2)
    expect(findInQuran("ملك", "", "يوم")?.analysis.v).toBe(nfc("مَٰلِكِ"));
    expect(findInQuran("ملك", "برب الناس", "الناس")?.analysis.v).toBe(nfc("مَلِكِ"));
    expect(findInQuran("ملك", "", "الناس")?.exact).toBe(true);
  });

  it("accepts a different spelling only when both neighbours match", () => {
    // ٱلصَّلَوٰةَ is printed الصلاة in ordinary text (2:3: وَيُقِيمُونَ ٱلصَّلَوٰةَ وَمِمَّا)
    expect(findInQuran("الصلاة", "ويقيمون", "ومما")?.analysis.v).toBe(nfc("ٱلصَّلَوٰةَ"));
    expect(findInQuran("الصلاة")).toBeNull();
  });

  it("ignores pause marks and refuses phrases and non-Quranic words", () => {
    expect(findInQuran("ٱلْكِتَـٰبُ ۛ")).not.toBeNull();
    expect(findInQuran("الكتاب المبين")).toBeNull();
    expect(findInQuran("تلفزيون")).toBeNull();
  });
});

describe("corpus facts", () => {
  it("builds valid layer 1 facts with transliteration and root", () => {
    const facts = WordFacts.parse(quranWordFacts(findInQuran("الكتاب", "ذلك", "لا")!));
    expect(facts).toMatchObject({ transliteration: "al-kitābu", root: ["ك", "ت", "ب"], alternatives: [] });
  });

  it("builds valid details: parts, grammar, a verb with its table, and family", () => {
    const hit = findInQuran("يؤمنون", "الذين", "بالغيب")!;
    const d = DetailsFacts.parse(quranDetailsFacts(hit));
    expect(d.clitics).toEqual([nfc("يُؤْمِنُ"), nfc("ونَ")]);
    expect(d.pos).toBe("verb");
    expect(d.verb).toMatchObject({ form: "IV" });
    expect(d.family.length).toBeGreaterThan(0);
  });

  it("finds a headword exactly as the corpus spells it", () => {
    expect(findBySurface("ٱلرَّحْمَٰنِ")?.exact).toBe(true);
  });
});
