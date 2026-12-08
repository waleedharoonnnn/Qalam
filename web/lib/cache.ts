import { createHash } from "node:crypto";
import type { z } from "zod";
import { getRedis } from "./redis";
import {
  ExplainEntry,
  FactsEntry,
  type Lang,
  type Level,
  type ResolvedType,
} from "./schemas";

/** Bump whenever a prompt changes, so answers from the old prompt are never served. */
const VERSION = "v2";
const DAY = 24 * 60 * 60;
const TTL = { facts: 90 * DAY, explain: 30 * DAY, ctx: 7 * DAY } as const;

// The explain key includes the Arabic type: a Quranic (classical) explanation must
// never be served for an MSA lookup of the same letters.
const key = {
  facts: (type: ResolvedType, norm: string) => `${VERSION}:facts:${type}:${norm}`,
  explain: (lang: Lang, level: Level, type: ResolvedType, norm: string) =>
    `${VERSION}:explain:${lang}:${level}:${type}:${norm}`,
  ctx: (lang: Lang, hash: string) => `${VERSION}:ctx:${lang}:${hash}`,
};

/** Stable short hash of the parts that decide a context-specific result. */
export function ctxHash(...parts: string[]): string {
  return createHash("sha256").update(parts.join("\n")).digest("hex").slice(0, 32);
}

/** Reads and validates; anything that fails validation counts as a miss. */
async function read<S extends z.ZodType>(k: string, schema: S): Promise<z.output<S> | null> {
  const raw = await getRedis().get<unknown>(k);
  if (raw == null) return null;
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export const getFacts = (type: ResolvedType, norm: string) => read(key.facts(type, norm), FactsEntry);

export const getExplain = (lang: Lang, level: Level, type: ResolvedType, norm: string) =>
  read(key.explain(lang, level, type, norm), ExplainEntry);

/** Validates the patch, then merges it into the stored entry. */
export async function saveFacts(type: ResolvedType, norm: string, patch: FactsEntry) {
  const k = key.facts(type, norm);
  const next = FactsEntry.parse({ ...(await read(k, FactsEntry)), ...patch });
  await getRedis().set(k, next, { ex: TTL.facts });
}

export async function saveExplain(lang: Lang, level: Level, type: ResolvedType, norm: string, patch: ExplainEntry) {
  const k = key.explain(lang, level, type, norm);
  const next = ExplainEntry.parse({ ...(await read(k, ExplainEntry)), ...patch });
  await getRedis().set(k, next, { ex: TTL.explain });
}

export const getCtx = <S extends z.ZodType>(lang: Lang, hash: string, schema: S) => read(key.ctx(lang, hash), schema);

export async function saveCtx<S extends z.ZodType>(lang: Lang, hash: string, schema: S, value: z.input<S>) {
  await getRedis().set(key.ctx(lang, hash), schema.parse(value), { ex: TTL.ctx });
}
