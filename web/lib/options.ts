// Picker options shared by the extension pages and the website.
import { BETA_LANGS, STABLE_LANGS, type ArabicType, type Lang, type Level } from "./schemas";

/** Options for language pickers: "Urdu · اردو", beta languages marked. */
export function languageOptions(): { value: Lang; label: string }[] {
  const english = new Intl.DisplayNames(["en"], { type: "language" });
  const label = (code: string) => {
    const en = english.of(code) ?? code;
    const native = new Intl.DisplayNames([code], { type: "language" }).of(code);
    return native && native !== en ? `${en} · ${native}` : en;
  };
  return [
    ...STABLE_LANGS.map((value) => ({ value, label: label(value) })),
    ...BETA_LANGS.map((value) => ({ value, label: `${label(value)} (beta)` })),
  ];
}

export const LEVEL_OPTIONS: { value: Level; label: string }[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

export const TYPE_OPTIONS: { value: ArabicType; label: string }[] = [
  { value: "auto", label: "Auto-detect" },
  { value: "msa", label: "Modern Standard Arabic" },
  { value: "quranic", label: "Quranic (classical)" },
];
