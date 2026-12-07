import { h } from "../../lib/dom";
import { findArabicVoice, speak } from "../../lib/speech";

/** 🔊 button; stays hidden unless an Arabic voice is installed. */
export function audioButton(vocalized: string): HTMLButtonElement {
  const btn = h("button", { class: "icon", title: "Listen", "aria-label": "Listen", hidden: true }, "🔊");
  void findArabicVoice().then((voice) => {
    if (!voice) return;
    btn.hidden = false;
    btn.onclick = () => speak(vocalized, voice);
  });
  return btn;
}
