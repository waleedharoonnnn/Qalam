import { nullIfInvalid, translateDetails } from "../ai";
import { getExplain, saveExplain } from "../cache";
import { mergeDetails } from "../facts";
import type { PromptOptions } from "../prompts";
import { DetailsFacts, type Details } from "../schemas";
import { msaDetailsFacts } from "./msa";

// MSA details answered from the dictionary: the facts come from data, and the model only
// writes meanings (a small translation call, cached per language and level).
// Null means "no single dictionary reading" or "translation failed": the caller falls back to full AI.

export async function msaDetails(word: string, o: PromptOptions): Promise<Details | null> {
  const parsed = DetailsFacts.safeParse(msaDetailsFacts(word));
  if (!parsed.success) return null;
  const facts = parsed.data;
  // One cache entry per reading: the vowels of the headword can pick one of several readings.
  const key = `m:${facts.clitics.join("+")}:d`;

  const cached = (await getExplain(o.lang, o.level, o.type, key))?.details;
  if (cached) return mergeDetails(facts, cached);
  const translated = await translateDetails(facts, o).catch(nullIfInvalid);
  if (!translated) return null;
  await saveExplain(o.lang, o.level, o.type, key, { details: translated });
  return mergeDetails(facts, translated);
}
