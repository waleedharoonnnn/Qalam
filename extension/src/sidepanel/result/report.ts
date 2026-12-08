import { h } from "../../lib/dom";
import { ask } from "../../lib/messages";

/** "👎 Wrong?" → a small note field that posts word, answer and note to /report. */
export function reportFooter(word: string, answer: string): HTMLElement {
  const footer = h("footer", { class: "result-footer" });
  const open = h("button", { class: "link" }, "👎 Wrong?");
  open.onclick = () => footer.replaceChildren(form());
  footer.append(open);

  function form(): HTMLElement {
    const note = h("textarea", { maxlength: 500, placeholder: "What's wrong? (optional)", "aria-label": "Note" });
    const send = h("button", { class: "primary" }, "Send");
    const cancel = h("button", {}, "Cancel");
    const status = h("p", { class: "quiet", role: "status" });
    const box = h("div", { class: "report card" }, h("strong", {}, "Report a wrong answer"), note, status, h("div", { class: "actions" }, cancel, send));
    cancel.onclick = () => footer.replaceChildren(open);
    send.onclick = async () => {
      send.disabled = true;
      const reply = await ask({ type: "report", report: { word, answer: answer.slice(0, 2000), note: note.value.trim() } });
      if (reply.ok) footer.replaceChildren(h("p", { class: "quiet" }, "Thanks! We'll take a look."));
      else {
        status.textContent = reply.error.message;
        send.disabled = false;
      }
    };
    queueMicrotask(() => note.focus());
    return box;
  }
  return footer;
}
