import { h } from "../../lib/dom";

// TODO(step 14): replace with the real Chrome Web Store listing URL once published.
const RATING_URL = "https://chromewebstore.google.com/";

/** One-time, dismissible request for a store rating. */
export function ratingCard(): HTMLElement {
  const card = h("aside", { class: "card rating" });
  const close = () => card.remove();
  card.append(
    h("p", {}, "Enjoying Qalm? A quick rating helps other learners find it."),
    h(
      "div",
      { class: "actions" },
      h("button", { onclick: close }, "No thanks"),
      h("a", { class: "button primary", href: RATING_URL, target: "_blank", rel: "noopener", onclick: close }, "Rate Qalm"),
    ),
  );
  return card;
}
