import { normalizeArabic } from "@shared/normalize";
import { toAnkiCsv } from "../../lib/anki";
import { h } from "../../lib/dom";
import { requestLookup } from "../../lib/messages";
import { listSaved, removeSaved, type SavedWord } from "../../lib/saved";
import { rootLetters, rootWord } from "../result/headword";
import { fireAndForget } from "../../lib/safe";

/** Saved tab: newest first, search, group by root, delete, Anki export. */
export function savedView(root: HTMLElement, onOpen: () => void): { refresh: () => Promise<void> } {
  const search = h("input", { type: "search", placeholder: "Search saved words", "aria-label": "Search saved words" });
  const group = h("input", { type: "checkbox" });
  const exportBtn = h("button", {}, "Export for Anki");
  const list = h("div");
  root.replaceChildren(
    h("div", { class: "saved-tools" }, search, h("div", { class: "row" }, h("label", {}, group, "Group by root"), exportBtn)),
    list,
  );

  let words: SavedWord[] = [];

  const matches = (w: SavedWord, q: string) =>
    !q ||
    w.key.includes(normalizeArabic(q)) ||
    `${w.meaning} ${w.transliteration} ${w.word}`.toLocaleLowerCase().includes(q.toLocaleLowerCase());

  const item = (w: SavedWord) =>
    h(
      "div",
      { class: "saved-item" },
      h(
        "button",
        {
          class: "open",
          title: "Open",
          onclick: () => {
            onOpen();
            void requestLookup({ selection: w.vocalized, context: { before: "", after: "" }, mode: "word", url: w.url });
          },
        },
        rootWord(w.vocalized, w.root),
        h("span", { class: "meta" }, h("span", { dir: "auto" }, w.meaning), h("span", { class: "translit" }, w.transliteration)),
      ),
      h("button", { class: "icon", title: "Delete", "aria-label": `Delete ${w.vocalized}`, onclick: () => fireAndForget(removeSaved(w.key)) }, "✕"),
    );

  const render = () => {
    const q = search.value.trim();
    const shown = words.filter((w) => matches(w, q));
    if (!words.length) {
      return list.replaceChildren(h("div", { class: "empty" }, h("p", {}, "No saved words yet."), h("p", { class: "quiet" }, "Tap ☆ on a result to save it.")));
    }
    if (!shown.length) return list.replaceChildren(h("p", { class: "quiet" }, "No matches."));
    if (!group.checked) return list.replaceChildren(...shown.map(item));

    const groups = new Map<string, SavedWord[]>();
    for (const w of shown) groups.set(w.root.join(""), [...(groups.get(w.root.join("")) ?? []), w]);
    list.replaceChildren(
      ...[...groups].map(([key, ws]) =>
        h("section", { class: "root-group" }, h("h3", {}, key ? rootLetters(ws[0]?.root ?? []) : h("span", { class: "muted" }, "No root")), ...ws.map(item)),
      ),
    );
  };

  search.oninput = render;
  group.onchange = render;
  exportBtn.onclick = () => download(toAnkiCsv(words), "qalam-saved-words.csv");

  const refresh = async () => {
    words = await listSaved();
    exportBtn.disabled = words.length === 0;
    render();
  };
  return { refresh };
}

function download(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  h("a", { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
