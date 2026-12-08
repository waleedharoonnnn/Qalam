import type { SelectionInfo } from "../lib/messages";
import { contextAround } from "../lib/text";

const BLOCK = "p,li,td,th,dd,dt,blockquote,h1,h2,h3,h4,h5,h6,figcaption,article,section,div,body";

/** The current selection in this frame with up to 15 words of context each side. */
export function readSelection(): { info: SelectionInfo; range: Range } | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const selection = sel.toString().trim();
  if (!selection) return null;
  const range = sel.getRangeAt(0);
  const info = { selection, context: contextOf(range), host: location.hostname, url: location.href };
  return { info, range };
}

/** Text before and after the selection within its nearest block element. */
function contextOf(range: Range) {
  const node = range.commonAncestorContainer;
  const el = node instanceof Element ? node : node.parentElement;
  const block = el?.closest(BLOCK) ?? document.body;
  const before = document.createRange();
  before.selectNodeContents(block);
  before.setEnd(range.startContainer, range.startOffset);
  const after = document.createRange();
  after.selectNodeContents(block);
  after.setStart(range.endContainer, range.endOffset);
  return contextAround(before.toString(), after.toString());
}
