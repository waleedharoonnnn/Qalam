import type { SavedWord } from "./saved";

// Anki import: two columns. Front: vocalized Arabic. Back: meaning, transliteration, root.
// Anki renders HTML in fields, so lines are joined with <br> and text is escaped.

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const csvField = (s: string) => `"${s.replace(/"/g, '""')}"`;

export function toAnkiCsv(words: SavedWord[]): string {
  return words
    .map((w) => {
      const back = [w.meaning, w.transliteration, w.root.length ? `Root: ${w.root.join(" ")}` : ""]
        .filter(Boolean)
        .map(escapeHtml)
        .join("<br>");
      return `${csvField(w.vocalized)},${csvField(back)}`;
    })
    .join("\n");
}
