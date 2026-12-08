import "../shared.css";
import "./styles.css";
import { watchSelections } from "../content/watcher";
import { DEFAULT_SETTINGS, getSettings, updateSettings } from "../lib/settings";
import { bindSettingSelects } from "../lib/settingsFields";
import { fireAndForget } from "../lib/safe";

// Content scripts don't run on extension pages, so the try-it step runs the same watcher here.
watchSelections({ enabled: () => true, doubleClick: () => false });

const steps = [1, 2, 3].map((n) => document.getElementById(`step-${n}`) as HTMLElement);
const go = (index: number) => steps.forEach((s, i) => (s.hidden = i !== index));

document.querySelectorAll<HTMLButtonElement>(".next").forEach((btn, i) => (btn.onclick = () => go(i + 1)));

(document.getElementById("skip") as HTMLButtonElement).onclick = async () => {
  const { level, lang, arabicType } = DEFAULT_SETTINGS;
  await updateSettings({ level, lang, arabicType });
  go(2);
};

fireAndForget(getSettings().then((s) => {
  bindSettingSelects(s);
  for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="type"]')) {
    radio.checked = radio.value === s.arabicType;
    radio.onchange = () => fireAndForget(updateSettings({ arabicType: radio.value as typeof s.arabicType }));
  }
}));
