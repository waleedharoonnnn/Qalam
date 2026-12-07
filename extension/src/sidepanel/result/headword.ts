import { h } from "../../lib/dom";
import { rootRuns } from "../../lib/rootMarkup";

/** Vocalized Arabic with the root letters drawn in the accent color. */
export function rootWord(vocalized: string, root: string[], className = ""): HTMLSpanElement {
  const runs = rootRuns(vocalized, root).map((r) => (r.root ? h("span", { class: "root-letter" }, r.text) : r.text));
  return h("span", { dir: "rtl", lang: "ar", class: `arabic ${className}`.trim() }, ...runs);
}

/** Root letters spaced out in the accent color: ك ت ب */
export function rootLetters(root: string[]): HTMLSpanElement {
  return h("span", { dir: "rtl", lang: "ar", class: "arabic root" }, root.join(" "));
}
