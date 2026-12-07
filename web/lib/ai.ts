import type { z } from "zod";
import { callModel } from "./keypool";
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
  type Details,
  type DetailsFacts,
  type DetailsText,
  type Explanation,
  type Layer1,
  type Sentence,
  type WordFacts,
} from "./schemas";

/** max_tokens per request type (CLAUDE.md token budgets). */
export const MAX_TOKENS = { word: 250, details: 450, sentence: 800, reverse: 250, translate: 150 } as const;

const ATTEMPTS = 2; // one retry when the model returns invalid JSON

/** The model kept returning output that failed validation. Maps to "busy". */
export class AIOutputError extends Error {
  constructor() {
    super("Model output failed validation");
    this.name = "AIOutputError";
  }
}

/** Rough token estimate for budget pre-checks: ~3 chars per token, plus the output cap. */
const estimate = (text: string, maxTokens: number) => Math.ceil(text.length / 3) + maxTokens;

async function run<S extends z.ZodType>(schema: S, system: string, user: string, maxTokens: number) {
  const messages = [
    { role: "system" as const, content: system },
    { role: "user" as const, content: user },
  ];
  const estimateTokens = estimate(system + user, maxTokens);
  for (let i = 0; i < ATTEMPTS; i++) {
    const { content } = await callModel({ messages, maxTokens, estimateTokens });
    const parsed = schema.safeParse(parseJson(content));
    if (parsed.success) return parsed.data as z.output<S>;
  }
  throw new AIOutputError();
}

function parseJson(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    return undefined;
  }
}

// ─── Layer 1 ─────────────────────────────────────────────────────────────────

export function analyzeWord(selection: string, context: Context, o: PromptOptions): Promise<Layer1> {
  const ctx = context.before || context.after ? `${context.before} [[${selection}]] ${context.after}`.trim() : "none";
  return run(Layer1FromAI, wordPrompt(o), `Word: ${selection}\nContext: ${ctx}`, MAX_TOKENS.word);
}

export function translateWord(facts: WordFacts, o: PromptOptions): Promise<Explanation> {
  const input = JSON.stringify({
    v: facts.vocalized,
    t: facts.transliteration,
    r: facts.root,
    p: facts.pattern,
    a: facts.alternatives.map((a) => ({ v: a.vocalized, t: a.transliteration })),
  });
  const schema = ExplanationFromAI.refine((e) => e.alternatives.length === facts.alternatives.length);
  return run(schema, translateWordPrompt(o), input, MAX_TOKENS.translate);
}

export function reverseLookup(query: string, o: PromptOptions): Promise<Layer1> {
  return run(Layer1FromAI, reversePrompt(o), query, MAX_TOKENS.reverse);
}

// ─── Sentence ────────────────────────────────────────────────────────────────

export function analyzeSentence(sentence: string, o: PromptOptions): Promise<Sentence> {
  return run(SentenceFromAI, sentencePrompt(o), sentence, MAX_TOKENS.sentence);
}

// ─── Details ─────────────────────────────────────────────────────────────────

export function analyzeDetails(word: string, o: PromptOptions): Promise<Details> {
  return run(DetailsFromAI, detailsPrompt(o), word, MAX_TOKENS.details);
}

export function translateDetails(facts: DetailsFacts, o: PromptOptions): Promise<DetailsText> {
  const input = JSON.stringify({
    c: facts.clitics,
    p: facts.pattern,
    pos: facts.pos,
    fam: facts.family.map((f) => f.vocalized),
  });
  const schema = DetailsTextFromAI.refine(
    (t) => t.clitics.length === facts.clitics.length && t.family.length === facts.family.length,
  );
  return run(schema, translateDetailsPrompt(o), input, MAX_TOKENS.translate);
}

/** For optional cheap paths (translations): invalid output means "fall back", other errors propagate. */
export function nullIfInvalid(error: unknown): null {
  if (error instanceof AIOutputError) return null;
  throw error;
}
