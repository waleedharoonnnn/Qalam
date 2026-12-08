import { normalizeArabic } from "@shared/normalize";
import type { PromptOptions } from "@shared/prompts";
import { ExplainRequest, ExplainResponse, type ResolvedType } from "@shared/schemas";
import { reverseTask, sentenceTask, wordTask } from "@shared/tasks";
import { explainApi } from "../lib/api";
import { resolveType } from "../lib/arabicType";
import { MESSAGES, QalamError } from "../lib/errors";
import { runGroq } from "../lib/groq";
import type { LookupRequest, LookupResult } from "../lib/messages";
import { getOwnKey, takeOwnKeyLookup } from "../lib/ownKey";
import { getCached, putCached } from "../lib/resultCache";
import { getSettings } from "../lib/settings";
import { MAX_SENTENCE_WORDS, pickMode, prepareSelection, stripPunctuation } from "../lib/text";

/** Local cache → own Groq key or the Qalam server. Throws QalamError. */
export async function explain(req: LookupRequest): Promise<LookupResult> {
  const settings = await getSettings();
  const { text, trimmed } = prepareSelection(req.selection);
  if (!text) throw new QalamError("invalid", MESSAGES.noSelection);

  const mode = req.mode ?? pickMode(text);
  const type = resolveType(settings.arabicType, text, req.host);
  const parsed = ExplainRequest.safeParse({
    selection: mode === "word" ? stripPunctuation(text) : text,
    context: req.context,
    mode,
    level: settings.level,
    lang: settings.lang,
    arabicType: type,
  });
  if (!parsed.success) throw new QalamError("invalid");
  const body = parsed.data;

  const cacheKey = [
    "explain",
    body.mode,
    body.lang,
    body.level,
    type,
    body.mode === "reverse" ? body.selection.toLocaleLowerCase() : normalizeArabic(body.selection),
    body.mode === "word" ? `${body.context.before}|${body.context.after}` : "",
  ].join("|");

  const cached = await getCached(cacheKey, ExplainResponse);
  if (cached) return { response: cached, selection: body.selection, type, trimmed };

  const ownKey = await getOwnKey();
  const response = ownKey ? await explainWithOwnKey(body, type, ownKey) : await explainApi(body);
  await putCached(cacheKey, response);
  return { response, selection: body.selection, type, trimmed };
}

async function explainWithOwnKey(body: ExplainRequest, type: ResolvedType, key: string): Promise<ExplainResponse> {
  if (!(await takeOwnKeyLookup())) throw new QalamError("limit", MESSAGES.ownKeyLimit);
  const o: PromptOptions = { lang: body.lang, level: body.level, type };
  switch (body.mode) {
    case "reverse":
      return { mode: "reverse", query: body.selection, result: await runGroq(reverseTask(body.selection, o), key) };
    case "word":
      return { mode: "word", result: await runGroq(wordTask(body.selection, body.context, o), key) };
    case "sentence": {
      const words = body.selection.split(/\s+/).filter(Boolean);
      const text = words.slice(0, MAX_SENTENCE_WORDS).join(" ");
      const result = await runGroq(sentenceTask(text, o), key);
      return { mode: "sentence", result, truncated: words.length > MAX_SENTENCE_WORDS };
    }
  }
}
