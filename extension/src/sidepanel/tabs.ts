export type Tab = "result" | "saved" | "review";

/** Simple tab bar: shows one panel, notifies on change. */
export function setupTabs(onChange: (tab: Tab) => void): (tab: Tab) => void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-tab]")];
  const select = (tab: Tab) => {
    for (const b of buttons) {
      const active = b.dataset.tab === tab;
      b.setAttribute("aria-selected", String(active));
      const panel = document.getElementById(`tab-${b.dataset.tab}`);
      if (panel) panel.hidden = !active;
    }
    onChange(tab);
  };
  for (const b of buttons) b.onclick = () => select(b.dataset.tab as Tab);
  return select;
}
