import { requestLookup } from "../lib/messages";
import { showsIcon } from "../lib/text";
import { hideIcon, isIconEvent, showIcon } from "./icon";
import { readSelection } from "./selection";

export type WatcherOptions = { enabled: () => boolean; doubleClick: () => boolean };

/**
 * Shows the ق icon for Arabic selections (≤ 200 chars) and hides it on scroll,
 * a click elsewhere, Esc, or a new selection. Used by the content script and the
 * welcome page (content scripts don't run on extension pages).
 */
export function watchSelections(opts: WatcherOptions): void {
  let lookedUpAt = 0; // a double-click lookup shouldn't also pop up the icon

  const check = () => {
    const picked = opts.enabled() && Date.now() - lookedUpAt > 500 ? readSelection() : null;
    if (!picked || !showsIcon(picked.info.selection)) return hideIcon();
    showIcon(picked.range, () => void requestLookup(picked.info));
  };

  document.addEventListener("mouseup", (e) => {
    if (isIconEvent(e) || e.button !== 0) return;
    setTimeout(check, 0); // the selection settles after mouseup
  });
  document.addEventListener("dblclick", (e) => {
    if (isIconEvent(e) || !opts.enabled() || !opts.doubleClick()) return;
    const picked = readSelection();
    if (picked && showsIcon(picked.info.selection)) {
      lookedUpAt = Date.now();
      hideIcon();
      void requestLookup(picked.info);
    }
  });
  document.addEventListener("pointerdown", (e) => !isIconEvent(e) && hideIcon(), true);
  document.addEventListener("keydown", (e) => e.key === "Escape" && hideIcon(), true);
  document.addEventListener("selectionchange", () => window.getSelection()?.isCollapsed && hideIcon());
  window.addEventListener("scroll", hideIcon, { capture: true, passive: true });
  window.addEventListener("resize", hideIcon, { passive: true });
}
