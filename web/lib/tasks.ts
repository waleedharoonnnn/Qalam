import type { z } from "zod";
import {
  detailsPrompt,
  reversePrompt,
  sentencePrompt,
  translateDetailsPrompt,
  translateWordPrompt,
  wordPrompt,
  type PromptOptions,
} from "./prompts";
import {
  DetailsFromAI,
  DetailsTextFromAI,
  ExplanationFromAI,
  Layer1FromAI,
  SentenceFromAI,
  type Context,
  type DetailsFacts,
  type WordFacts,
} from "./schemas";

// One model request = system prompt + user message + output schema + token cap.
// Pure, so the server (key pool) and the extension (own Groq key) send identical requests.

/** max_tokens per request type (CLAUDE.md token budgets). */
export const MAX_TOKENS = { word: 250, details: 450, sentence: 800, reverse: 250, translate: 150 } as const;

export type AiTask<S extends z.ZodType> = { schema: S; system: string; user: string; maxTokens: number };

export function wordTask(selection: string, context: Context, o: PromptOptions) {
  const ctx = context.before || context.after ? `${context.before} [[${selection}]] ${context.after}`.trim() : "none";
  return task(Layer1FromAI, wordPrompt(o), `Word: ${selection}\nContext: ${ctx}`, MAX_TOKENS.word);
}

export function translateWordTask(facts: WordFacts, o: PromptOptions) {
  const input = JSON.stringify({
    v: facts.vocalized,
    t: facts.transliteration,
    r: facts.root,
    p: facts.pattern,
    a: facts.alternatives.map((a) => ({ v: a.vocalized, t: a.transliteration })),
  });
  const schema = ExplanationFromAI.refine((e) => e.alternatives.length === facts.alternatives.length);
  return task(schema, translateWordPrompt(o), input, MAX_TOKENS.translate);
}

export function reverseTask(query: string, o: PromptOptions) {
  return task(Layer1FromAI, reversePrompt(o), query, MAX_TOKENS.reverse);
}

export function sentenceTask(sentence: string, o: PromptOptions) {
  return task(SentenceFromAI, sentencePrompt(o), sentence, MAX_TOKENS.sentence);
}

export function detailsTask(word: string, o: PromptOptions) {
  return task(DetailsFromAI, detailsPrompt(o), word, MAX_TOKENS.details);
}

export function translateDetailsTask(facts: DetailsFacts, o: PromptOptions) {
  const input = JSON.stringify({
    c: facts.clitics,
    p: facts.pattern,
    pos: facts.pos,
    fam: facts.family.map((f) => f.vocalized),
  });
  const schema = DetailsTextFromAI.refine(
    (t) => t.clitics.length === facts.clitics.length && t.family.length === facts.family.length,
  );
  return task(schema, translateDetailsPrompt(o), input, MAX_TOKENS.translate);
}

/** Parses model output as JSON and validates it; undefined when either step fails. */
export function parseTaskOutput<S extends z.ZodType>(t: AiTask<S>, content: string): z.output<S> | undefined {
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    return undefined;
  }
  const parsed = t.schema.safeParse(json);
  return parsed.success ? (parsed.data as z.output<S>) : undefined;
}

function task<S extends z.ZodType>(schema: S, system: string, user: string, maxTokens: number): AiTask<S> {
  return { schema, system, user, maxTokens };
}
