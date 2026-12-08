import type { Vowel } from "./letters";
import type { Parts, RootClass } from "./templates";

type Short = Exclude<Vowel, "o">;
export type FormOneVowels = { past?: Short; present?: Short };
type Radicals = [string, string, string];

/**
 * Form I templates. Its vowels (kataba/yaktubu, ʿalima/yaʿlamu) can't be predicted,
 * so they are read from the model's past and present. Masdar is always the model's.
 */
export function formOneTemplates(r: Radicals, cls: RootClass, v: FormOneVowels): Parts | null {
  const { past: P, present: R } = v;
  if (!R) return null;
  const Q = R === "u" ? "u" : "i"; // vowel of the imperative's helping alif
  const [r1, r2, r3] = r;

  switch (cls) {
    case "sound": {
      if (!P) return null;
      const dropsWaw = r1 === "و" && (R === "i" || (R === "a" && P === "a")); // وَجَدَ يَجِدُ، وَضَعَ يَضَعُ
      return {
        past: `1a2${P}3a`,
        p3fs: `1a2${P}3ato`,
        p1s: `1a2${P}3otu`,
        p3mp: `1a2${P}3uwā`,
        pres: dropsWaw ? `ya2${R}3u` : `ya1o2${R}3u`,
        imp: dropsWaw ? `2${R}3o` : r1 === "و" || r1 === "ء" ? null : `ā${Q}1o2${R}3o`, // أَخَذَ → خُذْ: irregular
        ap: "1aā2i3",
        ppast: "1u2i3a",
        ppres: "yu1o2a3u",
        pp: "ma1o2uw3",
        masdar: null,
      };
    }
    case "hollow": {
      if (r1 === "ء") return null; // آبَ
      const long = R === "u" ? "uw" : R === "i" ? "iy" : "aā";
      const weak = r2 === "ا" ? (R === "i" ? "ي" : "و") : r2;
      return {
        past: "1aā3a",
        p3fs: "1aā3ato",
        p1s: `1${R === "u" ? "u" : "i"}3otu`, // قُلْتُ، بِعْتُ، خِفْتُ
        p3mp: "1aā3uwā",
        pres: `ya1${long}3u`,
        imp: `1${R}3o`,
        ap: r3 === "ء" ? null : "1aā'i3", // جَاءَ → جَاءٍ: irregular
        ppast: "1iy3a",
        ppres: "yu1aā3u",
        pp: weak === "ي" ? "ma1iy3" : "ma1uw3",
        masdar: null,
      };
    }
    case "defective": {
      if (!P || r1 === "و") return null; // وَقَى يَقِي: doubly weak
      const iType = P === "i"; // نَسِيَ
      const waw = r3 === "و" && !iType;
      return {
        past: iType ? "1a2iya" : waw ? "1a2aā" : "1a2aY",
        p3fs: iType ? "1a2iyato" : "1a2ato",
        p1s: iType ? "1a2iytu" : waw ? "1a2awotu" : "1a2ayotu",
        p3mp: iType ? "1a2uwā" : "1a2awoā",
        pres: R === "u" ? "ya1o2uw" : R === "i" ? "ya1o2iy" : "ya1o2aY",
        imp: r1 === "ء" ? null : `ā${Q}1o2${R}`,
        ap: "1aā2N",
        ppast: "1u2iya",
        ppres: "yu1o2aY",
        pp: waw ? "ma1o2uw~" : "ma1o2iy~",
        masdar: null,
      };
    }
    case "doubled":
      return {
        past: "1a2~a",
        p3fs: "1a2~ato",
        p1s: null, // مَدَدْتُ vs ظَلِلْتُ: the hidden vowel isn't visible in مَدَّ
        p3mp: "1a2~uwā",
        pres: `ya1${R}2~u`,
        imp: `1${R}2~a`,
        ap: "1aā2~",
        ppast: "1u2~a",
        ppres: "yu1a2~u",
        pp: "ma1o2uw3",
        masdar: null,
      };
  }
}
