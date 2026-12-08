import { fillSelect } from "./dom";
import { LEVEL_OPTIONS, TYPE_OPTIONS, languageOptions } from "@shared/options";
import { updateSettings, type Settings } from "./settings";
import { fireAndForget } from "./safe";

/** Binds the level / language / Arabic type selects found by id on popup, options and welcome pages. */
export function bindSettingSelects(s: Settings): void {
  const select = (id: string) => document.getElementById(id) as HTMLSelectElement | null;
  const level = select("level");
  const lang = select("lang");
  const type = select("arabicType");
  if (level) fillSelect(level, LEVEL_OPTIONS, s.level, (v) => fireAndForget(updateSettings({ level: v })));
  if (lang) fillSelect(lang, languageOptions(), s.lang, (v) => fireAndForget(updateSettings({ lang: v })));
  if (type) fillSelect(type, TYPE_OPTIONS, s.arabicType, (v) => fireAndForget(updateSettings({ arabicType: v })));
}
