import { normalizeArabic } from "@shared/normalize";
import { Details, DetailsRequest, type ResolvedType } from "@shared/schemas";
import { detailsTask } from "@shared/tasks";
import { detailsApi } from "../lib/api";
import { MESSAGES, QalamError } from "../lib/errors";
import { runGroq } from "../lib/groq";
import { getOwnKey } from "../lib/ownKey";
import { getCached, putCached } from "../lib/resultCache";
import { getSettings } from "../lib/settings";

/** Layers 2 + 3. Not counted as a lookup (same as the server). */
export async function getDetails(word: string, type: ResolvedType): Promise<Details> {
  const { lang, level } = await getSettings();
  const parsed = DetailsRequest.safeParse({ word, lang, level, arabicType: type });
  if (!parsed.success) throw new QalamError("invalid", MESSAGES.noArabic);
  const body = parsed.data;

  const cacheKey = ["details", lang, level, type, normalizeArabic(body.word)].join("|");
  const cached = await getCached(cacheKey, Details);
  if (cached) return cached;

  const ownKey = await getOwnKey();
  const result = ownKey
    ? await runGroq(detailsTask(body.word, { lang, level, type }), ownKey)
    : await detailsApi(body);
  await putCached(cacheKey, result);
  return result;
}
