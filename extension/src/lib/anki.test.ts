import { describe, expect, it } from "vitest";
import { toAnkiCsv } from "./anki";
import type { SavedWord } from "./saved";

const word = (over: Partial<SavedWord>): SavedWord => ({
  key: "كتاب",
  word: "كتاب",
  vocalized: "كِتَاب",
  transliteration: "kitāb",
  meaning: "book",
  root: ["ك", "ت", "ب"],
  pattern: "فِعَال",
  sentence: "",
  url: "",
  savedAt: 0,
  srs: { ef: 2.5, interval: 0, reps: 0, due: 0 },
  ...over,
});

describe("toAnkiCsv", () => {
  it("puts vocalized Arabic on the front and meaning, transliteration, root on the back", () => {
    expect(toAnkiCsv([word({})])).toBe('"كِتَاب","book<br>kitāb<br>Root: ك ت ب"');
  });

  it("escapes quotes and HTML, and skips an empty root", () => {
    expect(toAnkiCsv([word({ meaning: 'the "<b>" tag', root: [] })])).toBe('"كِتَاب","the ""&lt;b&gt;"" tag<br>kitāb"');
  });

  it("writes one line per word", () => {
    expect(toAnkiCsv([word({}), word({ vocalized: "قَلَم" })]).split("\n")).toHaveLength(2);
  });
});
