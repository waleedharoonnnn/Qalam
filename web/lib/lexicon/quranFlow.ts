import { nullIfInvalid, translateDetails, translateWord } from "../ai";
import { getExplain, saveExplain } from "../cache";
import { mergeDetails, mergeLayer1 } from "../facts";
import type { PromptOptions } from "../prompts";
import { DetailsFacts, WordFacts, type Context, type Details, type Layer1 } from "../schemas";
import { findBySurface, findInQuran, quranDetailsFacts, quranWordFacts, type QuranHit } from "./quran";

// Quranic lookups answered from the corpus: the facts come from data, and the model only
// writes meanings (a small translation call, cached per language and level).
// Null means "not in the corpus" or "translation failed": the caller falls back to full AI.

/** Cache key for the meanings of one corpus reading. */
const keyOf = (hit: QuranHit, variant: string) => `q:${hit.analysis.v}:${variant}`;

export async function quranWord(selection: string, context: Context, o: PromptOptions): Promise<Layer1 | null> {
  const hit = findInQuran(selection, context.before, context.after);
  const parsed = hit && WordFacts.safeParse(quranWordFacts(hit));
  if (!hit || !parsed?.success) return null;
  const facts = parsed.data;
  const key = keyOf(hit, `w${facts.alternatives.length}`);

  const cached = (await getExplain(o.lang, o.level, o.type, key))?.word;
  if (cached) return mergeLayer1(facts, cached);
  const translated = await translateWord(facts, o).catch(nullIfInvalid);
  if (!translated) return null;
  await saveExplain(o.lang, o.level, o.type, key, { word: translated });
  return mergeLayer1(facts, translated);
}

export async function quranDetails(word: string, o: PromptOptions): Promise<Details | null> {
  const hit = findBySurface(word);
  const parsed = hit && DetailsFacts.safeParse(quranDetailsFacts(hit));
  if (!hit || !parsed?.success) return null;
  const facts = parsed.data;
  const key = keyOf(hit, "d");

  const cached = (await getExplain(o.lang, o.level, o.type, key))?.details;
  if (cached) return mergeDetails(facts, cached);
  const translated = await translateDetails(facts, o).catch(nullIfInvalid);
  if (!translated) return null;
  await saveExplain(o.lang, o.level, o.type, key, { details: translated });
  return mergeDetails(facts, translated);
}
