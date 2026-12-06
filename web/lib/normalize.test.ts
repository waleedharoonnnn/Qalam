import { describe, expect, it } from "vitest";
import { hasQuranicMarks, normalizeArabic } from "./normalize";

describe("normalizeArabic — MSA", () => {
  it.each([
    ["كِتَابٌ", "كتاب"],
    ["مَكْتَبَةٌ", "مكتبة"],
    ["يَكْتُبُونَ", "يكتبون"],
    ["مُدَرِّسَةٌ", "مدرسة"], // shadda + fatha
    ["أَحْمَد", "احمد"], // hamza above
    ["إِسْلَام", "اسلام"], // hamza below
    ["آمَنَ", "امن"], // madda
    ["جمـــيل", "جميل"], // tatweel
    ["  الْعِلْمُ   نُورٌ ", "العلم نور"], // whitespace
  ])("%s → %s", (input, expected) => {
    expect(normalizeArabic(input)).toBe(expected);
  });

  it("leaves bare text unchanged", () => {
    expect(normalizeArabic("كتاب")).toBe("كتاب");
  });

  it("keeps hamza on waw/yaa and taa marbuta (not in the unify list)", () => {
    expect(normalizeArabic("مَسْؤُولٌ")).toBe("مسؤول");
    expect(normalizeArabic("سُئِلَ")).toBe("سئل");
    expect(normalizeArabic("مَدْرَسَة")).toBe("مدرسة");
  });

  it("maps vocalized and bare spellings to the same key", () => {
    expect(normalizeArabic("الكِتَابُ")).toBe(normalizeArabic("الكتاب"));
  });
});

describe("normalizeArabic — Quranic Uthmani", () => {
  it.each([
    ["بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ", "بسم الله الرحمن الرحيم"], // wasla, dagger alif, tatweel
    ["ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ", "الحمد لله رب العلمين"],
    ["مَـٰلِكِ يَوْمِ ٱلدِّينِ", "ملك يوم الدين"],
    ["ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ", "ذلك الكتب لا ريب فيه"], // U+06DB small three dots
    ["قُلْ هُوَ ٱللَّهُ أَحَدٌ ۝", "قل هو الله احد"], // U+06DD end of ayah
    ["ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ ۖ", "الصرط المستقيم"], // U+06D6 small sala
    ["وَٱلضُّحَىٰ", "والضحى"],
    ["إِبْرَٰهِـۧمَ", "ابرهم"], // U+06E7 small high yeh is in the stripped range
  ])("%s → %s", (input, expected) => {
    expect(normalizeArabic(input)).toBe(expected);
  });
});

describe("hasQuranicMarks", () => {
  it("detects annotation marks", () => {
    expect(hasQuranicMarks("لَا رَيْبَ ۛ فِيهِ")).toBe(true);
    expect(hasQuranicMarks("ٱلْمُسْتَقِيمَ ۖ")).toBe(true);
    expect(hasQuranicMarks("أَحَدٌ ۝")).toBe(true);
  });

  it("ignores plain MSA with tashkeel", () => {
    expect(hasQuranicMarks("كِتَابٌ")).toBe(false);
    expect(hasQuranicMarks("يَكْتُبُونَ الدَّرْسَ")).toBe(false);
    expect(hasQuranicMarks("hello")).toBe(false);
  });

  it("is stable across repeated calls (no regex lastIndex state)", () => {
    expect(hasQuranicMarks("فِيهِ ۛ")).toBe(true);
    expect(hasQuranicMarks("فِيهِ ۛ")).toBe(true);
  });
});
