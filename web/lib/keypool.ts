import { z } from "zod";
import { getRedis } from "./redis";

// ─── Config (parsed once) ────────────────────────────────────────────────────

const Entry = z.object({
  id: z.string().regex(/^[\w-]{1,32}$/),
  baseURL: z.url(),
  apiKey: z.string().min(1),
  model: z.string().min(1),
  limits: z.object({
    rpm: z.number().int().positive(),
    rpd: z.number().int().positive(),
    tpm: z.number().int().positive(),
    tpd: z.number().int().positive(),
  }),
});
type Entry = z.infer<typeof Entry>;

const Config = z.object({
  KEY_POOL: z
    .string()
    .transform((s, ctx) => {
      try {
        return JSON.parse(s) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "KEY_POOL is not valid JSON" });
        return z.NEVER;
      }
    })
    .pipe(
      z
        .array(Entry)
        .min(1)
        .refine((a) => new Set(a.map((e) => e.id)).size === a.length, "KEY_POOL ids must be unique"),
    ),
  DAILY_GLOBAL_TOKEN_BUDGET: z.coerce.number().int().positive(),
});

let config: z.infer<typeof Config> | undefined;

function getConfig() {
  if (!config) {
    const parsed = Config.safeParse(process.env);
    // Report only paths and messages: never echo values, they contain keys.
    if (!parsed.success) {
      const where = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new Error(`Invalid key pool config (${where})`);
    }
    config = parsed.data;
  }
  return config;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const MAX_ENTRIES_PER_REQUEST = 3;
const TIMEOUT_MS = 15_000;
const TEMPERATURE = 0.2;
const SERVER_ERROR_COOLDOWN_S = 30;
const DEFAULT_429_COOLDOWN_S = 60;
const DISABLE_S = 24 * 60 * 60;
const MINUTE_TTL_S = 120;
const DAY_TTL_S = 2 * 24 * 60 * 60;

// ─── Redis keys ──────────────────────────────────────────────────────────────

const minuteStamp = (now: number) => Math.floor(now / 60_000);
const dateStamp = (now: number) => new Date(now).toISOString().slice(0, 10);

const keys = {
  tokMin: (id: string, now: number) => `kp:tok:min:${id}:${minuteStamp(now)}`,
  tokDay: (id: string, now: number) => `kp:tok:day:${id}:${dateStamp(now)}`,
  reqDay: (id: string, now: number) => `kp:req:day:${id}:${dateStamp(now)}`,
  cool: (id: string) => `kp:cool:${id}`,
  off: (id: string) => `kp:off:${id}`,
  globalDay: (now: number) => `kp:global:day:${dateStamp(now)}`,
};

// ─── Public API ──────────────────────────────────────────────────────────────

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type CallModelInput = {
  messages: ChatMessage[];
  maxTokens: number;
  /** Expected prompt + completion tokens, used to pre-check budgets. */
  estimateTokens: number;
};

export type CallModelResult = {
  content: string;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
  entryId: string;
};

/** No entry could serve the request. Maps to a friendly "busy" 503. */
export class PoolBusyError extends Error {
  constructor(readonly reason: "budget" | "exhausted") {
    super(reason === "budget" ? "Daily global token budget reached" : "No key pool entry available");
    this.name = "PoolBusyError";
  }
}

export async function callModel(input: CallModelInput): Promise<CallModelResult> {
  const { entries, globalUsed, budget } = await readState(Date.now());
  if (globalUsed + input.estimateTokens > budget) throw new PoolBusyError("budget");

  const candidates = entries
    .filter(
      (c) =>
        c.status === "ok" &&
        c.tokMin + input.estimateTokens <= c.entry.limits.tpm &&
        c.tokDay + input.estimateTokens <= c.entry.limits.tpd &&
        c.reqDay + 1 <= c.entry.limits.rpd,
    )
    .sort((a, b) => b.entry.limits.tpd - b.tokDay - (a.entry.limits.tpd - a.tokDay));

  for (const { entry } of candidates.slice(0, MAX_ENTRIES_PER_REQUEST)) {
    const result = await attempt(entry, input);
    if (result) return result;
  }
  throw new PoolBusyError("exhausted");
}

export type EntryStatus = "ok" | "cooling" | "disabled";

export type PoolStatus = {
  entries: {
    id: string;
    model: string;
    status: EntryStatus;
    tokensToday: number;
    requestsToday: number;
    limits: Entry["limits"];
  }[];
  globalUsed: number;
  budget: number;
};

/** Today's usage and health of every entry, for /admin and the prefill script. Never includes keys. */
export async function poolStatus(now = Date.now()): Promise<PoolStatus> {
  const { entries, globalUsed, budget } = await readState(now);
  return {
    entries: entries.map((c) => ({
      id: c.entry.id,
      model: c.entry.model,
      status: c.status,
      tokensToday: c.tokDay,
      requestsToday: c.reqDay,
      limits: c.entry.limits,
    })),
    globalUsed,
    budget,
  };
}

/** One MGET for the global counter and every entry's counters and flags. */
async function readState(now: number) {
  const { KEY_POOL, DAILY_GLOBAL_TOKEN_BUDGET } = getConfig();
  const stateKeys = KEY_POOL.flatMap((e) => [
    keys.tokMin(e.id, now),
    keys.tokDay(e.id, now),
    keys.reqDay(e.id, now),
    keys.cool(e.id),
    keys.off(e.id),
  ]);
  const values = await getRedis().mget<(number | string | null)[]>(keys.globalDay(now), ...stateKeys);
  const num = (i: number) => Number(values[i] ?? 0) || 0;

  const entries = KEY_POOL.map((entry, i) => {
    const base = 1 + i * 5;
    const status: EntryStatus = values[base + 4] != null ? "disabled" : values[base + 3] != null ? "cooling" : "ok";
    return { entry, tokMin: num(base), tokDay: num(base + 1), reqDay: num(base + 2), status };
  });
  return { entries, globalUsed: num(0), budget: DAILY_GLOBAL_TOKEN_BUDGET };
}

// ─── One attempt against one entry ───────────────────────────────────────────

const Completion = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative().default(0),
      completion_tokens: z.number().int().nonnegative().default(0),
      total_tokens: z.number().int().nonnegative(),
    })
    .optional(),
});

/** Returns a result on success, or null after recording why this entry failed. */
async function attempt(entry: Entry, input: CallModelInput): Promise<CallModelResult | null> {
  let res: Response;
  try {
    res = await fetch(`${entry.baseURL.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${entry.apiKey}` },
      body: JSON.stringify({
        model: entry.model,
        messages: input.messages,
        max_tokens: input.maxTokens,
        temperature: TEMPERATURE,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // Timeout or network failure.
    warn(entry, "timeout/network");
    await cooldown(entry, SERVER_ERROR_COOLDOWN_S);
    return null;
  }

  if (res.status === 429) {
    warn(entry, "429");
    await cooldown(entry, cooldownSecondsFrom429(res.headers));
    return null;
  }
  if (res.status === 401 || res.status === 403) {
    warn(entry, `${res.status}, disabled for 24h`);
    await getRedis().set(keys.off(entry.id), res.status, { ex: DISABLE_S });
    return null;
  }
  if (res.status >= 500) {
    warn(entry, String(res.status));
    await cooldown(entry, SERVER_ERROR_COOLDOWN_S);
    return null;
  }
  if (!res.ok) {
    // Other 4xx: likely request-specific; don't punish the entry, try the next.
    warn(entry, String(res.status));
    return null;
  }

  const parsed = Completion.safeParse(await res.json().catch(() => null));
  if (!parsed.success) {
    warn(entry, "malformed response");
    await cooldown(entry, SERVER_ERROR_COOLDOWN_S);
    return null;
  }

  const usage = parsed.data.usage;
  const totalTokens = usage?.total_tokens ?? input.estimateTokens;
  await recordUsage(entry, totalTokens, res.headers);

  return {
    content: parsed.data.choices[0]!.message.content,
    usage: {
      promptTokens: usage?.prompt_tokens ?? 0,
      completionTokens: usage?.completion_tokens ?? 0,
      totalTokens,
    },
    entryId: entry.id,
  };
}

// ─── Bookkeeping ─────────────────────────────────────────────────────────────

async function recordUsage(entry: Entry, tokens: number, headers: Headers) {
  const now = Date.now();
  const redis = getRedis();
  const p = redis.pipeline();
  const add = (key: string, by: number, ttl: number) => p.incrby(key, by).expire(key, ttl);

  add(keys.tokMin(entry.id, now), tokens, MINUTE_TTL_S);
  add(keys.reqDay(entry.id, now), 1, DAY_TTL_S);
  add(keys.tokDay(entry.id, now), tokens, DAY_TTL_S);
  add(keys.globalDay(now), tokens, DAY_TTL_S);
  const [tokMin, , reqDay] = (await p.exec<unknown[]>()).map(Number);

  // Provider headers (Groq: tokens = per-minute window, requests = per-day window) can
  // only raise our own counts, never lower them. They describe the provider account,
  // which may be shared by several entries with smaller per-entry limits, so a large
  // "remaining" must not erase the requests this entry has already made.
  const fromHeader = (name: string, limit: number) => {
    const remaining = intHeader(headers, name);
    return remaining == null ? 0 : limit - remaining;
  };
  const usedTokMin = fromHeader("x-ratelimit-remaining-tokens", entry.limits.tpm);
  const usedReqDay = fromHeader("x-ratelimit-remaining-requests", entry.limits.rpd);
  if (usedTokMin > (tokMin ?? 0) || usedReqDay > (reqDay ?? 0)) {
    const q = redis.pipeline();
    if (usedTokMin > (tokMin ?? 0)) q.set(keys.tokMin(entry.id, now), usedTokMin, { ex: MINUTE_TTL_S });
    if (usedReqDay > (reqDay ?? 0)) q.set(keys.reqDay(entry.id, now), usedReqDay, { ex: DAY_TTL_S });
    await q.exec();
  }
}

async function cooldown(entry: Entry, seconds: number) {
  await getRedis().set(keys.cool(entry.id), 1, { ex: Math.max(1, Math.ceil(seconds)) });
}

function warn(entry: Entry, what: string) {
  // Only the entry id: never the key, URL params or request body.
  console.warn(`[keypool] entry ${entry.id}: ${what}`);
}

// ─── Header parsing ──────────────────────────────────────────────────────────

function intHeader(headers: Headers, name: string): number | null {
  const v = headers.get(name);
  if (v == null || !/^\d+$/.test(v.trim())) return null;
  return Number(v);
}

/** retry-after (seconds or HTTP date), else the longest x-ratelimit-reset-*, else a default. */
export function cooldownSecondsFrom429(headers: Headers, now = Date.now()): number {
  const retryAfter = headers.get("retry-after");
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (Number.isFinite(secs) && secs >= 0) return secs;
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.max(1, (date - now) / 1000);
  }
  const resets = ["x-ratelimit-reset-requests", "x-ratelimit-reset-tokens"]
    .map((h) => headers.get(h))
    .filter((v): v is string => v != null)
    .map(parseDuration)
    .filter((s): s is number => s != null);
  return resets.length ? Math.max(...resets) : DEFAULT_429_COOLDOWN_S;
}

/** Parses "7.66s", "2m59.56s", "1h2m", "120ms" or a bare number of seconds. */
export function parseDuration(value: string): number | null {
  const v = value.trim();
  if (/^\d+(\.\d+)?$/.test(v)) return Number(v);
  const parts = [...v.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)];
  if (!parts.length || parts.map((m) => m[0]).join("") !== v) return null;
  const unit = { h: 3600, m: 60, s: 1, ms: 0.001 } as const;
  return parts.reduce((sum, m) => sum + Number(m[1]) * unit[m[2] as keyof typeof unit], 0);
}
