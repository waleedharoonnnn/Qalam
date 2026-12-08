import type { z } from "zod";
import { callModel } from "./keypool";
import { recordModelCall } from "./usage";
import type { PromptOptions } from "./prompts";
import type {
  Context,
  Details,
  DetailsFacts,
  DetailsText,
  Explanation,
  Layer1,
  Sentence,
  WordFacts,
} from "./schemas";
import {
  detailsTask,
  parseTaskOutput,
  reverseTask,
  sentenceTask,
  translateDetailsTask,
  translateWordTask,
  wordTask,
  type AiTask,
} from "./tasks";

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

async function run<S extends z.ZodType>(t: AiTask<S>): Promise<z.output<S>> {
  const messages = [
    { role: "system" as const, content: t.system },
    { role: "user" as const, content: t.user },
  ];
  const estimateTokens = estimate(t.system + t.user, t.maxTokens);
  for (let i = 0; i < ATTEMPTS; i++) {
    const { content, usage } = await callModel({ messages, maxTokens: t.maxTokens, estimateTokens });
    recordModelCall(usage.totalTokens);
    const parsed = parseTaskOutput(t, content);
    if (parsed !== undefined) return parsed;
  }
  throw new AIOutputError();
}

export const analyzeWord = (selection: string, context: Context, o: PromptOptions): Promise<Layer1> =>
  run(wordTask(selection, context, o));

export const translateWord = (facts: WordFacts, o: PromptOptions): Promise<Explanation> =>
  run(translateWordTask(facts, o));

export const reverseLookup = (query: string, o: PromptOptions): Promise<Layer1> => run(reverseTask(query, o));

export const analyzeSentence = (sentence: string, o: PromptOptions): Promise<Sentence> =>
  run(sentenceTask(sentence, o));

export const analyzeDetails = (word: string, o: PromptOptions): Promise<Details> => run(detailsTask(word, o));

export const translateDetails = (facts: DetailsFacts, o: PromptOptions): Promise<DetailsText> =>
  run(translateDetailsTask(facts, o));

/** For optional cheap paths (translations): invalid output means "fall back", other errors propagate. */
export function nullIfInvalid(error: unknown): null {
  if (error instanceof AIOutputError) return null;
  throw error;
}
