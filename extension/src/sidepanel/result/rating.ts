import { h } from "../../lib/dom";

// TODO: the real store listing URL (its item ID appears after the first draft upload, see docs/Deploy.md).
const RATING_URL = "https://chromewebstore.google.com/";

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
