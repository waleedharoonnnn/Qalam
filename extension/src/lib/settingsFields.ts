import { fillSelect } from "./dom";
import { LEVEL_OPTIONS, TYPE_OPTIONS, languageOptions, updateSettings, type Settings } from "./settings";

/** Binds the level / language / Arabic type selects found by id on popup, options and welcome pages. */
export function bindSettingSelects(s: Settings): void {
  const select = (id: string) => document.getElementById(id) as HTMLSelectElement | null;
  const level = select("level");
  const lang = select("lang");
  const type = select("arabicType");
  if (level) fillSelect(level, LEVEL_OPTIONS, s.level, (v) => void updateSettings({ level: v }));
  if (lang) fillSelect(lang, languageOptions(), s.lang, (v) => void updateSettings({ lang: v }));
  if (type) fillSelect(type, TYPE_OPTIONS, s.arabicType, (v) => void updateSettings({ arabicType: v }));
}
