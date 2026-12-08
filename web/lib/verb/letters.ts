// Low-level Arabic letter helpers for the conjugation engine.

export const FATHA = "َ";
export const DAMMA = "ُ";
export const KASRA = "ِ";
export const SUKUN = "ْ";
export const SHADDA = "ّ";
export const FATHATAN = "ً";
export const KASRATAN = "ٍ";

const VOWEL_OF: Record<string, Vowel> = {
  [FATHA]: "a",
  [FATHATAN]: "a",
  [DAMMA]: "u",
  [KASRA]: "i",
  [KASRATAN]: "i",
  [SUKUN]: "o",
};
const DIACRITIC = /[ً-ٰٟ]/;

export type Vowel = "a" | "i" | "u" | "o";

/** A base letter with its following diacritics, e.g. "دَّ". */
export type Cluster = { base: string; marks: string };

export function clusters(word: string): Cluster[] {
  const out: Cluster[] = [];
  for (const ch of word.normalize("NFC")) {
    const last = out[out.length - 1];
    if (DIACRITIC.test(ch) && last) last.marks += ch;
    else out.push({ base: ch, marks: "" });
  }
  return out;
}

export const join = (cs: Cluster[]) => cs.map((c) => c.base + c.marks).join("").normalize("NFC");

/** The short vowel (or sukun) written on a cluster, ignoring shadda. */
export function vowelOf(c: Cluster | undefined): Vowel | undefined {
  for (const ch of c?.marks ?? "") {
    const v = VOWEL_OF[ch];
    if (v) return v;
  }
  return undefined;
}

const HAMZAS = /[أإآؤئء]/g;

/** Root letter in canonical shape: any hamza seat → ء, ى → ي. */
export const canonicalRadical = (letter: string) => letter.replace(HAMZAS, "ء").replace("ى", "ي");

/**
 * Comparison form for checking generated forms against the model's: letters and shadda only.
 * Short vowels, sukun and tanween are dropped (models write them inconsistently, and the
 * final vowel is a case or mood ending); hamzat wasl spellings are unified.
 */
export function skeleton(word: string): string {
  return word
    .normalize("NFC")
    .replace(/[ً-ِْ-ٰٟـ]/g, "")
    .replace(/^[إٱ]/, "ا")
    .replace(/ٱ/g, "ا");
}
