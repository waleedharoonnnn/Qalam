import type { ResolvedType, Sentence } from "@shared/schemas";
import { h } from "../../lib/dom";
import { requestLookup, type LookupRequest } from "../../lib/messages";
import { rootWord } from "./headword";
import { QURANIC_LINE } from "./layer1";
import { reportFooter } from "./report";

/** Natural translation, then every word; clicking a word opens its own result. */
export function sentenceView(result: Sentence, request: LookupRequest, selection: string, type: ResolvedType): HTMLElement[] {
  const surfaces = result.words.map((w) => w.surface);
  const open = (i: number) =>
    void requestLookup({
      selection: surfaces[i] ?? "",
      context: { before: surfaces.slice(0, i).join(" "), after: surfaces.slice(i + 1).join(" ") },
      host: request.host,
      url: request.url,
      mode: "word",
    });

  return [
    h(
      "article",
      { class: "card" },
      h("p", { class: "translation", dir: "auto" }, result.translation),
      type === "quranic" ? h("p", { class: "quiet" }, QURANIC_LINE) : null,
    ),
    h(
      "section",
      { class: "card" },
      h("p", { class: "quiet" }, "Tap a word to see how it's built."),
      ...result.words.map((w, i) =>
        h(
          "button",
          { class: "word-row", onclick: () => open(i) },
          rootWord(w.vocalized, w.root),
          h("span", { dir: "auto" }, w.meaning),
          h("span", { class: "role" }, w.role),
        ),
      ),
    ),
    reportFooter(selection, result.translation),
  ];
}
