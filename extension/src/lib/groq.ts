import { z } from "zod";
import { parseTaskOutput, type AiTask } from "@shared/tasks";
import { MESSAGES, QalamError } from "./errors";

// Own-key mode: requests go straight from the extension to Groq with the same prompts
// and schemas as the server.

const GROQ_URL = "https://api.groq.com/openai/v1";
export const GROQ_MODEL = "llama-3.3-70b-versatile";
const TIMEOUT_MS = 15_000;
const ATTEMPTS = 2; // one retry when the model returns invalid JSON

const Completion = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
});

export async function runGroq<S extends z.ZodType>(task: AiTask<S>, apiKey: string): Promise<z.output<S>> {
  for (let i = 0; i < ATTEMPTS; i++) {
    const parsed = parseTaskOutput(task, await chat(task, apiKey));
    if (parsed !== undefined) return parsed;
  }
  throw new QalamError("busy", MESSAGES.ownKeyBusy);
}

async function chat(task: AiTask<z.ZodType>, apiKey: string): Promise<string> {
  const res = await groqFetch("/chat/completions", apiKey, {
    method: "POST",
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: task.system },
        { role: "user", content: task.user },
      ],
      max_tokens: task.maxTokens,
      temperature: 0.2,
      response_format: { type: "json_object" },
    }),
  });
  if (res.status === 401 || res.status === 403) throw new QalamError("invalid", MESSAGES.ownKeyInvalid);
  if (!res.ok) throw new QalamError("busy", MESSAGES.ownKeyBusy);
  const completion = Completion.safeParse(await res.json().catch(() => undefined));
  if (!completion.success) throw new QalamError("busy", MESSAGES.ownKeyBusy);
  return completion.data.choices[0]?.message.content ?? "";
}

export type KeyTest = "ok" | "invalid" | "offline";

/** Checks a key by listing models (free, no tokens used). */
export async function testGroqKey(apiKey: string): Promise<KeyTest> {
  try {
    const res = await groqFetch("/models", apiKey, { method: "GET" });
    if (res.ok) return "ok";
    return res.status === 401 || res.status === 403 ? "invalid" : "offline";
  } catch {
    return "offline";
  }
}

async function groqFetch(path: string, apiKey: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${GROQ_URL}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new QalamError("offline", MESSAGES.offline);
  }
}
