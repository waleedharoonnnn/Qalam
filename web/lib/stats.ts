import { getRedis } from "./redis";
import type { Lang } from "./schemas";

// Anonymous daily counters for /admin. Never stores install IDs, IPs or text.

const TTL_S = 30 * 24 * 60 * 60;
export const STATS_DAYS = 14;

const dateStamp = (t: number) => new Date(t).toISOString().slice(0, 10);

const keys = {
  lookups: (date: string) => `st:lookups:${date}`,
  cache: (date: string) => `st:cache:${date}`, // hash: hit, miss
  lang: (date: string) => `st:lang:${date}`, // hash: lang → count
};

/**
 * Records one successful API request. Lookups (explain) count toward the daily total
 * and the language list; both explain and details count toward the cache hit rate.
 * A failure here never fails the request.
 */
export async function recordRequest(kind: "explain" | "details", lang: Lang, cached: boolean, now = Date.now()) {
  const date = dateStamp(now);
  try {
    const p = getRedis().pipeline();
    p.hincrby(keys.cache(date), cached ? "hit" : "miss", 1).expire(keys.cache(date), TTL_S);
    if (kind === "explain") {
      p.incr(keys.lookups(date)).expire(keys.lookups(date), TTL_S);
      p.hincrby(keys.lang(date), lang, 1).expire(keys.lang(date), TTL_S);
    }
    await p.exec();
  } catch {
    console.warn("[stats] counter update failed");
  }
}

export type Stats = {
  /** Oldest first, ending today. */
  lookups: { date: string; count: number }[];
  cacheToday: { hit: number; miss: number };
  /** Over the last STATS_DAYS days, most used first. */
  languages: { lang: string; count: number }[];
};

export async function readStats(now = Date.now()): Promise<Stats> {
  const dates = Array.from({ length: STATS_DAYS }, (_, i) => dateStamp(now - (STATS_DAYS - 1 - i) * 86_400_000));
  const today = dates[dates.length - 1]!;
  const redis = getRedis();

  const p = redis.pipeline();
  p.hgetall(keys.cache(today));
  dates.forEach((d) => p.hgetall(keys.lang(d)));
  const [counts, [cache, ...langDays]] = await Promise.all([
    redis.mget<(number | string | null)[]>(...dates.map(keys.lookups)),
    p.exec<(Record<string, unknown> | null)[]>(),
  ]);

  const languages = new Map<string, number>();
  for (const day of langDays) {
    for (const [lang, n] of Object.entries(day ?? {})) languages.set(lang, (languages.get(lang) ?? 0) + toInt(n));
  }

  return {
    lookups: dates.map((date, i) => ({ date, count: toInt(counts[i]) })),
    cacheToday: { hit: toInt(cache?.hit), miss: toInt(cache?.miss) },
    languages: [...languages].map(([lang, count]) => ({ lang, count })).sort((a, b) => b.count - a.count),
  };
}

const toInt = (v: unknown) => Number(v ?? 0) || 0;
