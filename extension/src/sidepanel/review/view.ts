import { h } from "../../lib/dom";
import { dueWords, listSaved, rateSaved, type SavedWord } from "../../lib/saved";
import { GRADES, type Grade } from "../../lib/srs";
import { rootLetters, rootWord } from "../result/headword";
import { fireAndForget } from "../../lib/safe";

const LABELS: Record<Grade, string> = { again: "Again", hard: "Hard", good: "Good", easy: "Easy" };

/** Review tab: SM-2 over saved words. Space reveals, 1–4 rate. */
export function reviewView(root: HTMLElement, isActive: () => boolean) {
  let queue: SavedWord[] = [];
  let revealed = false;

  const current = () => queue[0];

  const render = () => {
    const w = current();
    if (!w) {
      return root.replaceChildren(
        h("div", { class: "empty" }, h("div", { class: "big" }, "✓"), h("p", {}, "Nothing to review right now."), h("p", { class: "quiet" }, "Saved words come back here when they're due.")),
      );
    }
    const back = revealed
      ? h(
          "div",
          { class: "back" },
          h("div", { class: "translit" }, w.transliteration),
          h("div", { dir: "auto" }, w.meaning),
          w.root.length ? h("div", {}, rootLetters(w.root)) : null,
        )
      : null;
    const actions = revealed
      ? h("div", { class: "grades" }, ...GRADES.map((g, i) => h("button", { onclick: () => fireAndForget(rate(g)) }, LABELS[g], h("kbd", {}, String(i + 1)))))
      : h("button", { class: "primary", onclick: reveal }, "Show answer", h("kbd", {}, "Space"));
    root.replaceChildren(
      h("p", { class: "quiet" }, `${queue.length} to review`),
      h("div", { class: "card review-card" }, rootWord(w.vocalized, revealed ? w.root : [], "front"), back, actions),
    );
  };

  function reveal() {
    revealed = true;
    render();
  }

  async function rate(grade: Grade) {
    const w = queue.shift();
    if (!w) return;
    if (grade === "again") queue.push(w); // see it again this session
    revealed = false;
    render();
    await rateSaved(w.key, grade);
  }

  document.addEventListener("keydown", (e) => {
    if (!isActive() || !current() || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === " " && !revealed) {
      e.preventDefault();
      reveal();
    } else if (revealed && /^[1-4]$/.test(e.key)) {
      fireAndForget(rate(GRADES[Number(e.key) - 1] as Grade));
    }
  });

  /** Starts a new session from the words due now (keeps a session in progress). */
  const refresh = async () => {
    if (queue.length) return;
    queue = dueWords(await listSaved(), Date.now()).sort((a, b) => a.srs.due - b.srs.due);
    revealed = false;
    render();
  };
  return { refresh };
}
