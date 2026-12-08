import { describe, expect, it } from "vitest";
import { conjugate, type VerbForm } from "./conjugate";

const nfc = (s: string) => s.normalize("NFC");
const parts = (root: string, form: VerbForm, past: string, present: string) => conjugate(root.split(""), form, past, present);

/** [root, form, past, present, expected parts] — expected values in standard vocalized spelling. */
const CASES: [string, VerbForm, string, string, Record<string, string>][] = [
  ["كتب", "I", "كَتَبَ", "يَكْتُبُ", { imp: "اُكْتُبْ", ap: "كَاتِب", ppast: "كُتِبَ", ppres: "يُكْتَبُ", pp: "مَكْتُوب", p3fs: "كَتَبَتْ", p1s: "كَتَبْتُ", p3mp: "كَتَبُوا" }],
  ["علم", "I", "عَلِمَ", "يَعْلَمُ", { imp: "اِعْلَمْ", p1s: "عَلِمْتُ" }],
  ["قتل", "II", "قَتَّلَ", "يُقَتِّلُ", { imp: "قَتِّلْ", ap: "مُقَتِّل", masdar: "تَقْتِيل", ppast: "قُتِّلَ", ppres: "يُقَتَّلُ", pp: "مُقَتَّل" }],
  ["قتل", "III", "قَاتَلَ", "يُقَاتِلُ", { masdar: "مُقَاتَلَة", ppast: "قُوتِلَ" }],
  ["سلم", "IV", "أَسْلَمَ", "يُسْلِمُ", { masdar: "إِسْلَام", ap: "مُسْلِم", ppast: "أُسْلِمَ" }],
  ["علم", "V", "تَعَلَّمَ", "يَتَعَلَّمُ", { masdar: "تَعَلُّم", ap: "مُتَعَلِّم" }],
  ["عون", "VI", "تَعَاوَنَ", "يَتَعَاوَنُ", { masdar: "تَعَاوُن" }],
  ["كسر", "VII", "اِنْكَسَرَ", "يَنْكَسِرُ", { masdar: "اِنْكِسَار", ap: "مُنْكَسِر" }],
  ["جمع", "VIII", "اِجْتَمَعَ", "يَجْتَمِعُ", { masdar: "اِجْتِمَاع", ap: "مُجْتَمِع" }],
  ["صبر", "VIII", "اِصْطَبَرَ", "يَصْطَبِرُ", {}],
  ["وصل", "VIII", "اِتَّصَلَ", "يَتَّصِلُ", { masdar: "اِتِّصَال" }],
  ["حمر", "IX", "اِحْمَرَّ", "يَحْمَرُّ", { masdar: "اِحْمِرَار", p1s: "اِحْمَرَرْتُ" }],
  ["خدم", "X", "اِسْتَخْدَمَ", "يَسْتَخْدِمُ", { masdar: "اِسْتِخْدَام", ppast: "اُسْتُخْدِمَ" }],
  // hollow
  ["قول", "I", "قَالَ", "يَقُولُ", { imp: "قُلْ", p1s: "قُلْتُ", ap: "قَائِل", ppast: "قِيلَ", ppres: "يُقَالُ", pp: "مَقُول" }],
  ["بيع", "I", "بَاعَ", "يَبِيعُ", { imp: "بِعْ", p1s: "بِعْتُ", pp: "مَبِيع" }],
  ["خوف", "I", "خَافَ", "يَخَافُ", { imp: "خَفْ", p1s: "خِفْتُ" }],
  ["قوم", "IV", "أَقَامَ", "يُقِيمُ", { imp: "أَقِمْ", masdar: "إِقَامَة", ap: "مُقِيم", p1s: "أَقَمْتُ" }],
  ["حوج", "VIII", "اِحْتَاجَ", "يَحْتَاجُ", { masdar: "اِحْتِيَاج", ap: "مُحْتَاج" }],
  ["قوم", "X", "اِسْتَقَامَ", "يَسْتَقِيمُ", { masdar: "اِسْتِقَامَة", ap: "مُسْتَقِيم" }],
  // defective
  ["دعو", "I", "دَعَا", "يَدْعُو", { imp: "اُدْعُ", p1s: "دَعَوْتُ", p3mp: "دَعَوْا", ap: "دَاعٍ", ppast: "دُعِيَ", ppres: "يُدْعَى", pp: "مَدْعُوّ" }],
  ["رمي", "I", "رَمَى", "يَرْمِي", { imp: "اِرْمِ", p1s: "رَمَيْتُ", pp: "مَرْمِيّ" }],
  ["نسي", "I", "نَسِيَ", "يَنْسَى", { imp: "اِنْسَ", p1s: "نَسِيتُ", p3mp: "نَسُوا" }],
  ["سمي", "II", "سَمَّى", "يُسَمِّي", { masdar: "تَسْمِيَة", imp: "سَمِّ" }],
  ["عطو", "IV", "أَعْطَى", "يُعْطِي", { masdar: "إِعْطَاء", ap: "مُعْطٍ" }],
  ["شري", "VIII", "اِشْتَرَى", "يَشْتَرِي", { masdar: "اِشْتِرَاء" }],
  // doubled
  ["مدد", "I", "مَدَّ", "يَمُدُّ", { imp: "مُدَّ", ap: "مَادّ", pp: "مَمْدُود" }],
  ["حبب", "IV", "أَحَبَّ", "يُحِبُّ", { ap: "مُحِبّ", p1s: "أَحْبَبْتُ" }],
  ["مرر", "X", "اِسْتَمَرَّ", "يَسْتَمِرُّ", { masdar: "اِسْتِمْرَار", ap: "مُسْتَمِرّ" }],
  // assimilated
  ["وجد", "I", "وَجَدَ", "يَجِدُ", { imp: "جِدْ", ppres: "يُوجَدُ", pp: "مَوْجُود" }],
  ["وجد", "IV", "أَوْجَدَ", "يُوجِدُ", { masdar: "إِيجَاد", ap: "مُوجِد" }],
  // hamzated
  ["سأل", "I", "سَأَلَ", "يَسْأَلُ", { ppast: "سُئِلَ", pp: "مَسْؤُول", ap: "سَائِل" }],
  ["قرأ", "I", "قَرَأَ", "يَقْرَأُ", { p3mp: "قَرَؤُوا", ap: "قَارِئ", pp: "مَقْرُوء" }],
  ["أمن", "IV", "آمَنَ", "يُؤْمِنُ", { masdar: "إِيمَان", ap: "مُؤْمِن" }],
];

describe("conjugate", () => {
  it.each(CASES)("%s form %s (%s)", (root, form, past, present, expected) => {
    const out = parts(root, form, past, present);
    expect(out).not.toBeNull();
    for (const [part, value] of Object.entries(expected)) {
      expect(out?.[part as keyof typeof out], part).toBe(nfc(value));
    }
  });

  it("refuses when the model's past doesn't match the rules (irregular verb)", () => {
    expect(parts("رأي", "I", "رَأَى", "يَرَى")).toBeNull();
    expect(parts("أخذ", "VIII", "اِتَّخَذَ", "يَتَّخِذُ")).toBeNull();
  });

  it("refuses roots it doesn't cover", () => {
    expect(conjugate(["ت", "ر", "ج", "م"], "I", "تَرْجَمَ", "يُتَرْجِمُ")).toBeNull();
    expect(parts("وقي", "I", "وَقَى", "يَقِي")).toBeNull();
  });

  it("has no passive for forms VII and IX", () => {
    expect(parts("كسر", "VII", "اِنْكَسَرَ", "يَنْكَسِرُ")?.ppast).toBeUndefined();
  });

  it("accepts the model's spelling without vowels or with ٱ", () => {
    expect(parts("خدم", "X", "ٱستخدم", "يستخدم")).not.toBeNull();
  });
});
