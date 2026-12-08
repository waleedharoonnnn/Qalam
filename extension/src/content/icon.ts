// The small round ق button, in a closed Shadow DOM so page CSS can't touch it.

const SIZE = 28;
const GAP = 6;

const STYLE = `
:host { all: initial; }
button {
  position: fixed; width: ${SIZE}px; height: ${SIZE}px; padding: 0 0 4px; margin: 0;
  border: 2px solid #fff; border-radius: 50%; background: #0f5e5c; color: #fff;
  font: 700 17px/1 "Noto Naskh Arabic", "Geeza Pro", "Arabic Typesetting", serif;
  box-shadow: 0 2px 8px rgba(0,0,0,.25); cursor: pointer; z-index: 2147483647;
  display: flex; align-items: center; justify-content: center;
}
button:hover { background: #0b4a48; }
button:focus-visible { outline: 2px solid #0f5e5c; outline-offset: 2px; }
`;

let host: HTMLElement | null = null;
let button: HTMLButtonElement | null = null;

function create(): HTMLButtonElement {
  host = document.createElement("qalam-icon");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE;
  button = document.createElement("button");
  button.type = "button";
  button.textContent = "ق";
  button.title = "Explain with Qalam";
  button.setAttribute("aria-label", "Explain with Qalam");
  // Keep the page selection alive when the button is pressed.
  button.addEventListener("mousedown", (e) => e.preventDefault());
  root.append(style, button);
  return button;
}

/** Shows the icon just below the end of the selection (left edge for right-to-left text). */
export function showIcon(range: Range, onClick: () => void): void {
  const rects = range.getClientRects();
  const last = rects[rects.length - 1] ?? range.getBoundingClientRect();
  const el = range.endContainer instanceof Element ? range.endContainer : range.endContainer.parentElement;
  const rtl = el ? getComputedStyle(el).direction === "rtl" : false;

  const btn = button ?? create();
  const x = rtl ? last.left - SIZE / 2 : last.right - SIZE / 2;
  btn.style.left = `${Math.min(Math.max(4, x), window.innerWidth - SIZE - 4)}px`;
  btn.style.top = `${Math.min(last.bottom + GAP, window.innerHeight - SIZE - 4)}px`;
  btn.onclick = (e) => {
    e.stopPropagation();
    hideIcon();
    onClick();
  };
  if (host && !host.isConnected) document.documentElement.append(host);
}

export function hideIcon(): void {
  host?.remove();
}

/** True if the event happened on the icon (closed shadow: check the composed path). */
export const isIconEvent = (e: Event) => host !== null && e.composedPath().includes(host);
