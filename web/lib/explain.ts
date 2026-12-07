import { analyzeSentence, analyzeWord, nullIfInvalid, reverseLookup, translateWord } from "./ai";
import { ctxHash, getCtx, getExplain, getFacts, saveCtx, saveExplain, saveFacts } from "./cache";
import { mergeLayer1, splitLayer1 } from "./facts";
import { hasArabic, normalizeArabic, resolveArabicType } from "./normalize";
import type { PromptOptions } from "./prompts";
import {
  Layer1,
  MAX_SENTENCE_WORDS,
  Sentence,
  type Context,
  type ExplainRequest,
  type ExplainResponse,
} from "./schemas";

export async function explain(req: ExplainRequest): Promise<ExplainResponse> {
  // Text without Arabic letters can only be a reverse lookup. The reverse direction is
  // never switched to word mode: Urdu and Persian also use Arabic script.
  const mode = req.mode !== "reverse" && !hasArabic(req.selection) ? "reverse" : req.mode;
  const o: PromptOptions = {
    lang: req.lang,
    level: req.level,
    type: resolveArabicType(req.arabicType, req.selection),
  };

  switch (mode) {
    case "reverse":
      return { mode, query: req.selection, result: await explainReverse(req.selection, o) };
    case "sentence":
      return { mode, ...(await explainSentence(req.selection, o)) };
    case "word":
      return { mode, result: await explainWord(req.selection, req.context, o) };
  }
}

/**
 * Cheapest path first:
 * 1. Known, unambiguous word (or no context): cached explanation, else translate cached facts.
 * 2. Known ambiguous word with context: cached context-specific result.
 * 3. Full analysis, then cache facts and either the explanation or the context result.
 */
async function explainWord(selection: string, context: Context, o: PromptOptions): Promise<Layer1> {
  const norm = normalizeArabic(selection);
  const hasContext = Boolean(context.before || context.after);
  const facts = (await getFacts(o.type, norm))?.word;
  const ambiguous = Boolean(facts && facts.alternatives.length > 0);

  if (facts && !(ambiguous && hasContext)) {
    const cached = (await getExplain(o.lang, o.level, o.type, norm))?.word;
    if (cached) return mergeLayer1(facts, cached);
    const translated = await translateWord(facts, o).catch(nullIfInvalid);
    if (translated) {
      await saveExplain(o.lang, o.level, o.type, norm, { word: translated });
      return mergeLayer1(facts, translated);
    }
  }

  const hash = hasContext ? ctxHash("word", o.type, o.level, norm, context.before, context.after) : null;
  if (hash && ambiguous) {
    const hit = await getCtx(o.lang, hash, Layer1);
    if (hit) return hit;
  }

  const result = await analyzeWord(selection, context, o);
  const split = splitLayer1(result);
  if (!facts) await saveFacts(o.type, norm, { word: split.facts });

  if (hash && result.alternatives.length > 0) {
    await saveCtx(o.lang, hash, Layer1, result);
  } else if (!facts || sameJson(facts, split.facts)) {
    // Only pair an explanation with the facts it was written for.
    await saveExplain(o.lang, o.level, o.type, norm, { word: split.explanation });
  }
  return result;
}

async function explainSentence(selection: string, o: PromptOptions) {
  const words = selection.split(/\s+/).filter(Boolean);
  const truncated = words.length > MAX_SENTENCE_WORDS;
  const text = words.slice(0, MAX_SENTENCE_WORDS).join(" ");

  const hash = ctxHash("sentence", o.type, o.level, normalizeArabic(text));
  const cached = await getCtx(o.lang, hash, Sentence);
  if (cached) return { result: cached, truncated };

  const result = await analyzeSentence(text, o);
  await saveCtx(o.lang, hash, Sentence, result);
  return { result, truncated };
}

/** Reverse results are cached by query only: their "also possible" list holds synonyms,
 *  not readings, so they must not seed the per-word facts cache. */
async function explainReverse(query: string, o: PromptOptions): Promise<Layer1> {
  const hash = ctxHash("reverse", o.type, o.level, query.trim().toLocaleLowerCase());
  const cached = await getCtx(o.lang, hash, Layer1);
  if (cached) return cached;

  const result = await reverseLookup(query, o);
  await saveCtx(o.lang, hash, Layer1, result);
  return result;
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
