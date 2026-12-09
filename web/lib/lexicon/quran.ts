/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { DetailsFacts, WordFacts } from "../schemas";
import { coarseKey, contextSignature, looseKey } from "./keys";
import { patternOf, withoutCaseEnding } from "./pattern";
import { QuranData, type QuranAnalysis } from "./quranData";
import { transliterate } from "./translit";

// Word facts for Quranic text straight from the Quranic Arabic Corpus: no AI needed for
// the reading, root, pattern, grammar or word family. Only meanings are written by the model.

let data: QuranData | undefined;
let bySurface: Map<string, number> | undefined;

function load(): QuranData {
  data ??= QuranData.parse(JSON.parse(readFileSync(join(process.cwd(), "data", "quran.json"), "utf8")));
  return data;
}

const POS = {
  n: "noun", v: "verb", adj: "adjective", adv: "adverb", prep: "preposition", pron: "pronoun", part: "particle", name: "proper noun",
} as const;
const GENDER = { m: "masculine", f: "feminine" } as const;
const NUMBER = { s: "singular", d: "dual", p: "plural" } as const;

/** A matched reading; exact when the neighbouring words pinned down the occurrence. */
export type QuranHit = { analysis: QuranAnalysis; exact: boolean; others: QuranAnalysis[] };

/** Arabic letters and marks only, without stand-alone pause marks (\u06DB \u06DA) copied from a mushaf. */
const arabicOnly = (s: string) =>
  s
    .replace(/[\u06D6-\u06DC\u06DE\u06E9]/g, "")
    .replace(/[^\u0600-\u06FF\s]/g, "")
    .trim();

/** Finds the selected word in the Quran, using the words around it to pick the occurrence. */
export function findInQuran(selection: string, before = "", after = ""): QuranHit | null {
  const word = arabicOnly(selection);
  if (!word || /\s/.test(word)) return null; // single words only
  const d = load();
  const { prev, next } = contextSignature(before, after);
  const sig = `${prev}|${next}`;
  const hasContext = Boolean(prev || next);
  const pick = (ids: number[]) => ids.map((i) => d.analyses[i]!);

  const loose = pick(d.keys[looseKey(word)] ?? []);
  const exact =
    (hasContext && loose.find((a) => a.x.includes(sig))) ||
    (prev && loose.find((a) => a.x.some((x) => x.startsWith(`${prev}|`)))) ||
    (next && loose.find((a) => a.x.some((x) => x.endsWith(`|${next}`))));
  if (exact) return { analysis: exact, exact: true, others: [] };
  if (loose[0]) return { analysis: loose[0], exact: loose.length === 1, others: loose.slice(1) };

  // Different spelling (صلوة / صلاة): only trusted when both neighbours match.
  const coarse = hasContext ? pick(d.coarse[coarseKey(word)] ?? []).find((a) => a.x.includes(sig)) : undefined;
  return coarse ? { analysis: coarse, exact: true, others: [] } : null;
}

/** Looks up a vocalized word exactly as the corpus spells it (the headword of an earlier result). */
export function findBySurface(vocalized: string): QuranHit | null {
  const d = load();
  bySurface ??= new Map(d.analyses.map((a, i) => [a.v, i] as const).reverse()); // keep the most frequent
  const i = bySurface.get(vocalized.normalize("NFC"));
  if (i !== undefined) return { analysis: d.analyses[i]!, exact: true, others: [] };
  return findInQuran(vocalized);
}

const rootLetters = (root: string) => [...root];
const lemmaOf = (a: QuranAnalysis) => (a.l >= 0 ? load().lemmas[a.l] : undefined);

function patternFor(a: QuranAnalysis): string {
  const lemma = lemmaOf(a);
  if (!lemma?.[1] || a.p === "name") return "";
  return patternOf(withoutCaseEnding(a.s[a.st] ?? a.v), rootLetters(lemma[1]));
}

/** Layer 1 facts (reading, transliteration, root, pattern, other readings). */
export function quranWordFacts(hit: QuranHit): WordFacts {
  const a = hit.analysis;
  const seen = new Set([a.v]);
  const alternatives = hit.others
    .filter((o) => !seen.has(o.v) && seen.add(o.v))
    .slice(0, 3)
    .map((o) => ({ vocalized: o.v, transliteration: transliterate(o.v) }));
  // Without context the case ending is a guess (most frequent occurrence), so leave it off.
  const vocalized = hit.exact || a.st !== a.s.length - 1 ? a.v : withoutCaseEnding(a.v);
  return {
    vocalized,
    transliteration: transliterate(vocalized),
    root: rootLetters(lemmaOf(a)?.[1] ?? ""),
    pattern: patternFor(a),
    alternatives,
  };
}

/** Layers 2 + 3 facts: parts, grammar, verb and word family. */
export function quranDetailsFacts(hit: QuranHit): DetailsFacts {
  const a = hit.analysis;
  const d = load();
  const lemma = lemmaOf(a);
  const root = lemma?.[1] ?? "";
  const family = (d.roots[root] ?? [])
    .filter((i) => i !== a.l && d.lemmas[i]![2] !== "name")
    .slice(0, 4)
    .map((i) => d.lemmas[i]![0])
    .map((v) => ({ vocalized: v, transliteration: transliterate(v) }));
  const verb = a.vb ? d.verbs[a.vb] : undefined;
  const plural = lemma && a.nb !== "p" && lemma[4] ? lemma[4] : undefined;
  return {
    root: rootLetters(root),
    pattern: patternFor(a),
    pos: POS[a.p],
    gender: a.g && GENDER[a.g],
    number: a.nb && NUMBER[a.nb],
    plural,
    verb,
    clitics: a.s,
    family,
  };
}
