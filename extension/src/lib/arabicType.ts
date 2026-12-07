import { resolveArabicType } from "@shared/normalize";
import type { ArabicType, ResolvedType } from "@shared/schemas";

/** Sites where "auto" means Quranic even without Quranic marks in the selection. */
const QURAN_SITES = [
  "quran.com",
  "tanzil.net",
  "quranwbw.com",
  "alquran.cloud",
  "quran.ksu.edu.sa",
  "qurancomplex.gov.sa",
  "islamawakened.com",
  "searchtruth.com",
  "quranflash.com",
  "surahquran.com",
];

export function isQuranSite(host: string): boolean {
  const h = host.toLowerCase();
  return QURAN_SITES.some((site) => h === site || h.endsWith(`.${site}`));
}

/** "auto" → quranic on a known Quran site or when Quranic marks are present, else msa. */
export function resolveType(setting: ArabicType, text: string, host?: string): ResolvedType {
  if (setting === "auto" && host && isQuranSite(host)) return "quranic";
  return resolveArabicType(setting, text);
}
