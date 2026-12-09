import { analyzeDetails, nullIfInvalid, translateDetails } from "./ai";
import { getExplain, getFacts, saveExplain, saveFacts } from "./cache";
import { mergeDetails, splitDetails } from "./facts";
import { msaDetails } from "./lexicon/msaFlow";
import { quranDetails } from "./lexicon/quranFlow";
import { normalizeArabic, resolveArabicType } from "./normalize";
import type { PromptOptions } from "./prompts";
import type { Details, DetailsRequest } from "./schemas";

/** Layers 2 + 3: Quran corpus or MSA dictionary, else cached text, else translate cached facts, else full analysis. */
export async function details(req: DetailsRequest): Promise<Details> {
  const o: PromptOptions = { lang: req.lang, level: req.level, type: resolveArabicType(req.arabicType, req.word) };
  if (o.type === "quranic") {
    const fromCorpus = await quranDetails(req.word, o);
    if (fromCorpus) return fromCorpus;
  }
  if (o.type === "msa") {
    const fromDictionary = await msaDetails(req.word, o);
    if (fromDictionary) return fromDictionary;
  }
  const norm = normalizeArabic(req.word);
  const facts = (await getFacts(o.type, norm))?.details;

  if (facts) {
    const cached = (await getExplain(o.lang, o.level, o.type, norm))?.details;
    if (cached) return mergeDetails(facts, cached);
    const translated = await translateDetails(facts, o).catch(nullIfInvalid);
    if (translated) {
      await saveExplain(o.lang, o.level, o.type, norm, { details: translated });
      return mergeDetails(facts, translated);
    }
  }

  const result = await analyzeDetails(req.word, o);
  const split = splitDetails(result);
  if (!facts) await saveFacts(o.type, norm, { details: split.facts });
  if (!facts || JSON.stringify(facts) === JSON.stringify(split.facts)) {
    await saveExplain(o.lang, o.level, o.type, norm, { details: split.text });
  }
  return result;
}
