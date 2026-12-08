import { h } from "../../lib/dom";

// In the store build the extension's runtime ID is its Web Store item ID.
const RATING_URL = `https://chromewebstore.google.com/detail/${chrome.runtime.id}/reviews`;

/** One-time, dismissible request for a store rating. */
export function ratingCard(): HTMLElement {
  const card = h("aside", { class: "card rating" });
  const close = () => card.remove();
  card.append(
    h("p", {}, "Enjoying Qalam? A quick rating helps other learners find it."),
    h(
      "div",
      { class: "actions" },
      h("button", { onclick: close }, "No thanks"),
      h("a", { class: "button primary", href: RATING_URL, target: "_blank", rel: "noopener", onclick: close }, "Rate Qalam"),
    ),
  );
  return card;
}
