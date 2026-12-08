import { h } from "../../lib/dom";
import { MESSAGES } from "../../lib/errors";
import type { LookupState } from "../../lib/messages";
import { takeRatingPrompt } from "../../lib/stats";
import { MAX_SENTENCE_WORDS } from "../../lib/text";
import { layer1View } from "./layer1";
import { ratingCard } from "./rating";
import { sentenceView } from "./sentence";
import { fireAndForget } from "../../lib/safe";

/** Renders the Result tab for the current lookup state. */
export function renderResult(root: HTMLElement, state: LookupState | undefined): void {
  if (!state) return root.replaceChildren(emptyState());
  switch (state.status) {
    case "loading":
      return root.replaceChildren(skeleton());
    case "error":
      return root.replaceChildren(errorCard(state.error.code, state.error.message));
    case "done": {
      const { response, selection, type, trimmed } = state.result;
      const nodes: HTMLElement[] = [];
      if (trimmed || (response.mode === "sentence" && response.truncated)) {
        nodes.push(h("p", { class: "notice" }, `Long selection: Qalam explained the first part (up to ${MAX_SENTENCE_WORDS} words).`));
      }
      if (response.mode === "sentence") nodes.push(...sentenceView(response.result, state.request, selection, type));
      else {
        const reverse = response.mode === "reverse";
        nodes.push(...layer1View({ result: response.result, request: state.request, selection, type, reverse }));
      }
      root.replaceChildren(...nodes);
      fireAndForget(takeRatingPrompt().then((show) => show && root.prepend(ratingCard())));
    }
  }
}

function emptyState(): HTMLElement {
  return h(
    "div",
    { class: "empty" },
    h("div", { class: "big", lang: "ar" }, "ق"),
    h("p", {}, "Highlight Arabic on any page and click the ق icon."),
    h("p", { class: "quiet" }, "For any other language, select it and press Alt+Q, or right-click → Look up with Qalam."),
  );
}

function skeleton(): HTMLElement {
  return h(
    "div",
    { class: "card skeleton", "aria-busy": "true", "aria-label": "Loading" },
    h("div", { class: "bone head" }),
    h("div", { class: "bone short" }),
    h("div", { class: "bone" }),
    h("div", { class: "bone" }),
  );
}

function errorCard(code: string, message: string): HTMLElement {
  const settings =
    code === "limit" || message === MESSAGES.ownKeyInvalid
      ? h("button", { class: "link", onclick: () => fireAndForget(chrome.runtime.openOptionsPage()) }, "Open settings")
      : null;
  return h("div", { class: "card error", role: "alert" }, h("p", {}, message), settings);
}
