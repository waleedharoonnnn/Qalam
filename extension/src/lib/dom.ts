type Attrs = Record<string, string | boolean | number | EventListener | undefined>;
type Child = Node | string | null | undefined | false;

/**
 * Tiny element builder. Text is always set as text nodes, never HTML, so model
 * output can't inject markup. Keys starting with "on" become event listeners.
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2), value);
    else if (key === "class") el.className = String(value);
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child);
  }
  return el;
}

/** Arabic text: rtl, lang="ar", Noto Naskh Arabic. */
export function ar(text: string, className = ""): HTMLSpanElement {
  return h("span", { dir: "rtl", lang: "ar", class: `arabic ${className}`.trim() }, text);
}

/** Fills a <select> and keeps it bound to a value. */
export function fillSelect<T extends string>(
  select: HTMLSelectElement,
  options: { value: T; label: string }[],
  value: T,
  onChange: (v: T) => void,
): void {
  select.replaceChildren(...options.map((o) => h("option", { value: o.value, selected: o.value === value }, o.label)));
  select.onchange = () => onChange(select.value as T);
}
