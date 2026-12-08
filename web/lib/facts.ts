import type { Details, DetailsFacts, DetailsText, Explanation, Layer1, WordFacts } from "./schemas";
import { verbCore, withConjugation } from "./verb";

// Split full results into a language-neutral half (facts) and a per-language half,
// and merge them back. Merges zip parallel arrays to the shorter length so a stale
// pairing can never produce a mismatched entry.

export function splitLayer1(l1: Layer1): { facts: WordFacts; explanation: Explanation } {
  return {
    facts: {
      vocalized: l1.vocalized,
      transliteration: l1.transliteration,
      root: l1.root,
      pattern: l1.pattern,
      alternatives: l1.alternatives.map(({ vocalized, transliteration }) => ({ vocalized, transliteration })),
    },
    explanation: {
      meaning: l1.meaning,
      alternatives: l1.alternatives.map((a) => a.meaning),
      note: l1.note,
    },
  };
}

export function mergeLayer1(facts: WordFacts, explanation: Explanation): Layer1 {
  return {
    vocalized: facts.vocalized,
    transliteration: facts.transliteration,
    root: facts.root,
    pattern: facts.pattern,
    meaning: explanation.meaning,
    alternatives: zip(facts.alternatives, explanation.alternatives, (a, meaning) => ({ ...a, meaning })),
    note: explanation.note,
  };
}

export function splitDetails(d: Details): { facts: DetailsFacts; text: DetailsText } {
  const { clitics, patternMeaning, family, verb, ...grammar } = d;
  return {
    facts: {
      ...grammar,
      verb: verb && verbCore(verb),
      clitics: clitics.map((c) => c.segment),
      family: family.map(({ vocalized, transliteration }) => ({ vocalized, transliteration })),
    },
    text: {
      clitics: clitics.map((c) => c.gloss),
      patternMeaning,
      family: family.map((f) => f.meaning),
    },
  };
}

export function mergeDetails(facts: DetailsFacts, text: DetailsText): Details {
  return {
    ...facts,
    verb: facts.verb && withConjugation(facts.verb, facts.root),
    clitics: zip(facts.clitics, text.clitics, (segment, gloss) => ({ segment, gloss })),
    patternMeaning: text.patternMeaning,
    family: zip(facts.family, text.family, (f, meaning) => ({ ...f, meaning })),
  };
}

function zip<A, B, R>(a: A[], b: B[], f: (a: A, b: B) => R): R[] {
  return a.slice(0, Math.min(a.length, b.length)).map((x, i) => f(x, b[i] as B));
}
