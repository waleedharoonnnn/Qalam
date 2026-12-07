import { describe, expect, it } from "vitest";
import { mergeDetails, mergeLayer1, splitDetails, splitLayer1 } from "./facts";
import type { Details, Layer1 } from "./schemas";

const l1: Layer1 = {
  vocalized: "ذَهَبٌ",
  transliteration: "dhahabun",
  root: ["ذ", "ه", "ب"],
  pattern: "فَعَلٌ",
  meaning: "gold",
  alternatives: [{ vocalized: "ذَهَبَ", transliteration: "dhahaba", meaning: "he went" }],
  note: undefined,
};

const details: Details = {
  clitics: [
    { segment: "وَ", gloss: "and" },
    { segment: "كَتَبَ", gloss: "he wrote" },
  ],
  root: ["ك", "ت", "ب"],
  pattern: "فَعَلَ",
  patternMeaning: "basic action",
  pos: "verb",
  family: [{ vocalized: "مَكْتَبَة", transliteration: "maktaba", meaning: "library" }],
};

describe("facts split/merge", () => {
  it("round-trips Layer 1", () => {
    const { facts, explanation } = splitLayer1(l1);
    expect(facts).not.toHaveProperty("meaning");
    expect(explanation.alternatives).toEqual(["he went"]);
    expect(mergeLayer1(facts, explanation)).toEqual(l1);
  });

  it("round-trips Details", () => {
    const { facts, text } = splitDetails(details);
    expect(facts.clitics).toEqual(["وَ", "كَتَبَ"]);
    expect(text.family).toEqual(["library"]);
    expect(mergeDetails(facts, text)).toEqual(details);
  });

  it("never pairs mismatched arrays", () => {
    const { facts } = splitLayer1(l1);
    expect(mergeLayer1(facts, { meaning: "gold", alternatives: [] }).alternatives).toEqual([]);
  });
});
