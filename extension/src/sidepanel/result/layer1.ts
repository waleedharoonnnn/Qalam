import type { Layer1, ResolvedType } from "@shared/schemas";
import { ar, h } from "../../lib/dom";
import type { LookupRequest } from "../../lib/messages";
import { audioButton } from "./audio";
import { detailsSections } from "./details";
import { rootWord } from "./headword";
import { reportFooter } from "./report";
import { saveButton } from "./save";

export const QURANIC_LINE = "Word meaning only; for tafsir consult scholars.";

type Props = { result: Layer1; request: LookupRequest; selection: string; type: ResolvedType; reverse: boolean };

/** Layer 1 (headword, transliteration, meaning, audio, save, also possible) + layers 2 and 3. */
export function layer1View({ result, request, selection, type, reverse }: Props): HTMLElement[] {
  const { before, after } = request.context;
  const query = reverse ? selection : undefined;
  const save = saveButton({
    word: selection,
    vocalized: result.vocalized,
    transliteration: result.transliteration,
    meaning: result.meaning,
    root: result.root,
    pattern: result.pattern,
    sentence: reverse ? "" : [before, selection, after].filter(Boolean).join(" "),
    url: request.url ?? "",
  });

  const card = h(
    "article",
    { class: "card" },
    query ? h("p", { class: "query" }, `“${query}” in Arabic`) : null,
    h("div", { class: "headword-row" }, save, audioButton(result.vocalized), rootWord(result.vocalized, result.root, "headword")),
    h("div", { class: "translit" }, result.transliteration),
    h("p", { class: "meaning", dir: "auto" }, result.meaning),
    result.note ? h("p", { class: "notice", dir: "auto" }, result.note) : null,
    type === "quranic" ? h("p", { class: "quiet" }, QURANIC_LINE) : null,
  );

  const nodes: HTMLElement[] = [card];
  if (result.alternatives.length) {
    nodes.push(
      h(
        "section",
        { class: "card alternatives" },
        h("h3", {}, query ? "Other options" : "Also possible"),
        ...result.alternatives.map((a) =>
          h("div", { class: "alt" }, h("span", {}, h("span", { class: "translit" }, a.transliteration), " · ", h("span", { dir: "auto" }, a.meaning)), ar(a.vocalized)),
        ),
      ),
    );
  }
  // Details are about the Arabic word: the selection itself, or the answer of a reverse lookup.
  nodes.push(...detailsSections(reverse ? result.vocalized : selection, type));
  nodes.push(reportFooter(selection, `${result.vocalized} (${result.transliteration}): ${result.meaning}`));
  return nodes;
}
