import { hasArabic } from "@shared/normalize";

// Pure text helpers shared by the content script, service worker and pages.
// Kept free of zod so the content script injected into every page stays small.

/** Same caps as the server (web/lib/schemas.ts). */
export const MAX_SELECTION_CHARS = 200;
export const MAX_CONTEXT_WORDS = 15;
export const MAX_SENTENCE_WORDS = 30;
const MAX_CONTEXT_CHARS = 600;

export type Context = { before: string; after: string };
export type Mode = "word" | "sentence" | "reverse";

const words = (s: string) => s.split(/\s+/).filter(Boolean);

/** The ق icon shows only for short selections that contain Arabic letters. */
export function showsIcon(text: string): boolean {
  const t = text.trim();
  return t.length > 0 && t.length <= MAX_SELECTION_CHARS && hasArabic(t);
}

/** Up to 15 words of context on each side, nearest the selection. */
export function contextAround(before: string, after: string): Context {
  return {
    before: words(before).slice(-MAX_CONTEXT_WORDS).join(" ").slice(-MAX_CONTEXT_CHARS),
    after: words(after).slice(0, MAX_CONTEXT_WORDS).join(" ").slice(0, MAX_CONTEXT_CHARS),
  };
}

/**
 * Collapses whitespace and keeps the first 30 words that fit in 200 characters.
 * `trimmed` is true when anything was cut.
 */
export function prepareSelection(text: string): { text: string; trimmed: boolean } {
  const all = words(text);
  const kept: string[] = [];
  let length = 0;
  for (const w of all) {
    const next = length + (kept.length ? 1 : 0) + w.length;
    if (kept.length >= MAX_SENTENCE_WORDS || next > MAX_SELECTION_CHARS) break;
    kept.push(w);
    length = next;
  }
  // A single "word" longer than the cap (e.g. a URL) is cut rather than dropped.
  if (kept.length === 0 && all[0]) kept.push(all[0].slice(0, MAX_SELECTION_CHARS));
  return { text: kept.join(" "), trimmed: kept.length < all.length || kept.join(" ") !== all.join(" ") };
}

/** Non-Arabic → reverse lookup; one Arabic word → word; several → sentence. */
export function pickMode(text: string): Mode {
  if (!hasArabic(text)) return "reverse";
  return words(text).length === 1 ? "word" : "sentence";
}

/** Strips punctuation and symbols around a single word ("الكتابُ،" → "الكتابُ"). */
export function stripPunctuation(word: string): string {
  return word.replace(/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu, "") || word.trim();
}
