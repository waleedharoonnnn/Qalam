import { h } from "../../lib/dom";
import { listSaved, savedKey, toggleSaved, type NewSavedWord } from "../../lib/saved";
import { fireAndForget } from "../../lib/safe";

/** ☆ / ★ toggle, deduplicated by normalized word. */
export function saveButton(entry: NewSavedWord): HTMLButtonElement {
  const btn = h("button", { class: "icon save", title: "Save word", "aria-label": "Save word" }, "☆");
  const show = (saved: boolean) => {
    btn.textContent = saved ? "★" : "☆";
    btn.setAttribute("aria-pressed", String(saved));
    btn.title = saved ? "Saved. Click to remove" : "Save word";
  };
  const key = savedKey(entry.vocalized);
  fireAndForget(listSaved().then((list) => show(list.some((w) => w.key === key))));
  btn.onclick = async () => show(await toggleSaved(entry));
  return btn;
}
