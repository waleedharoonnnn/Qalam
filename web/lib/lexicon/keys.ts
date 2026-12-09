import { normalizeArabic } from "../normalize";

// Lookup keys that match Uthmani Quran spelling (ٱلْكِتَٰبُ) against ordinary print (الكتاب).

/** Letters only, without alif and hamza, which the two spellings write differently. */
export function looseKey(word: string): string {
  return normalizeArabic(word)
    .replace(/[^\u0621-\u064A]/g, "")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u0627\u0621]/g, "");
}

/** Consonant skeleton (also without و/ي): matches صلوة to صلاة. Only safe together with context. */
export const coarseKey = (word: string) => looseKey(word).replace(/[\u0648\u064A]/g, "");

const words = (s: string) => s.split(/\s+/).map(looseKey).filter(Boolean);

/** Context signature: loose keys of the nearest word before and after. */
export function contextSignature(before: string, after: string): { prev: string; next: string } {
  return { prev: words(before).at(-1) ?? "", next: words(after)[0] ?? "" };
}
