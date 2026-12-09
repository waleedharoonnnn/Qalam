import { describe, expect, it } from "vitest";
import { transliterate } from "./translit";

const CASES: [string, string][] = [
  ["كَتَبَ", "kataba"],
  ["يَكْتُبُ", "yaktubu"],
  ["كِتَاب", "kitāb"],
  ["كِتَابًا", "kitāban"],
  ["مَكْتَبَة", "maktaba"],
  ["مَكْتَبَةُ", "maktabatu"],
  ["قَالُوا", "qālū"],
  ["يَقُولُ", "yaqūlu"],
  ["إِحْسَان", "iḥsān"],
  ["يُؤْمِنُ", "yuʾminu"],
  ["آمَنَ", "āmana"],
  ["سَأَلَ", "saʾala"],
  ["مُتَّقِينَ", "muttaqīna"],
  ["إِيَّاكَ", "iyyāka"],
  ["هُدًى", "hudan"],
  ["رَحْمٰن", "raḥmān"],
  ["يَوْم", "yawm"],
  // Uthmani spelling
  ["ٱلرَّحْمَٰنِ", "ar-raḥmāni"],
  ["ٱلْكِتَٰبُ", "al-kitābu"],
  ["بِٱلْغَيْبِ", "bil-ghaybi"],
  ["قَالُوٓا۟", "qālū"],
  ["فِى", "fī"],
  ["عَلَىٰ", "ʿalā"],
  ["ٱلصَّلَوٰةَ", "aṣ-ṣalāta"],
  ["ٱهْدِنَا", "ihdinā"],
  ["عَٰلَمِينَ", "ʿālamīna"],
  ["ذَٰلِكَ", "dhālika"],
  ["بِهِۦ", "bihī"],
  ["شَىْءٍ", "shayʾin"],
];

describe("transliterate", () => {
  it.each(CASES)("%s → %s", (ar, latin) => expect(transliterate(ar)).toBe(latin));
});
