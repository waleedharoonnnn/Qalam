import { z } from "zod";
import { ArabicType, BETA_LANGS, Lang, Level, STABLE_LANGS } from "@shared/schemas";

/** Synced settings. Every field falls back to its default when missing or invalid. */
const Settings = z.object({
  level: Level.catch("beginner"),
  lang: Lang.catch("en"),
  arabicType: ArabicType.catch("auto"),
  doubleClick: z.boolean().catch(false),
  disabledSites: z.array(z.string()).catch([]),
});
export type Settings = z.infer<typeof Settings>;

export const DEFAULT_SETTINGS: Settings = Settings.parse({});

export async function getSettings(): Promise<Settings> {
  return Settings.parse(await chrome.storage.sync.get(null));
}

export function updateSettings(patch: Partial<Settings>): Promise<void> {
  return chrome.storage.sync.set(patch);
}

export function onSettingsChanged(listener: (s: Settings) => void): void {
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === "sync") void getSettings().then(listener);
  });
}

export async function setSiteDisabled(host: string, disabled: boolean): Promise<void> {
  const sites = new Set((await getSettings()).disabledSites);
  if (disabled) sites.add(host);
  else sites.delete(host);
  await updateSettings({ disabledSites: [...sites] });
}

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
