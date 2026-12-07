/** Tashkeel (U+064B–U+065F), dagger alif (U+0670), Quranic marks (U+06D6–U+06ED), tatweel (U+0640). */
const STRIP = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
/** أ إ آ ٱ → ا */
const ALIF_VARIANTS = /[\u0623\u0625\u0622\u0671]/g;
const QURANIC_MARKS = /[\u06D6-\u06ED]/;

/** Cache-key form of an Arabic word or phrase. */
export function normalizeArabic(text: string): string {
  return text
    .normalize("NFC")
    .replace(STRIP, "")
    .replace(ALIF_VARIANTS, "\u0627")
    .replace(/\s+/g, " ")
    .trim();
}

/** True if the text contains Quranic annotation marks (U+06D6–U+06ED). */
export function hasQuranicMarks(text: string): boolean {
  return QURANIC_MARKS.test(text);
}

const ARABIC = /[\u0600-\u06FF]/;

/** True if the text contains any Arabic-block character ([؀-ۿ]). */
export function hasArabic(text: string): boolean {
  return ARABIC.test(text);
}

/** "auto" becomes "quranic" when Quranic marks are present (site detection happens in the extension). */
export function resolveArabicType(type: "msa" | "quranic" | "auto", text: string): "msa" | "quranic" {
  if (type !== "auto") return type;
  return hasQuranicMarks(text) ? "quranic" : "msa";
}
