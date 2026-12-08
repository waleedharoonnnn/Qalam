import type { PoolStatus } from "./keypool";
import { hasArabic, normalizeArabic } from "./normalize";
import type { Usage } from "./usage";

// Pure helpers for scripts/prefill.ts: parse word lists, pace requests, decide when to stop.

/** Share of the pool's per-minute limits the prefill may use. */
export const PACE_SHARE = 0.5;
/** Share of today's global budget left untouched for real users. */
export const BUDGET_RESERVE = 0.2;

/** One word per line; blank lines, "#" comments and non-Arabic lines are skipped; duplicates removed. */
export function parseWordList(text: string): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const word = line.trim();
    if (!word || word.startsWith("#") || !hasArabic(word) || /\s/.test(word)) continue;
    const norm = normalizeArabic(word);
    if (seen.has(norm)) continue;
    seen.add(norm);
    words.push(word);
  }
  return words;
}

/**
 * Milliseconds to wait after a word so that, on average, the prefill uses at most
 * PACE_SHARE of the pool's combined tokens-per-minute and requests-per-minute.
 */
export function paceDelayMs(usage: Usage, pool: PoolStatus): number {
  const live = pool.entries.filter((e) => e.status !== "disabled");
  const tpm = live.reduce((sum, e) => sum + e.limits.tpm, 0) * PACE_SHARE;
  const rpm = live.reduce((sum, e) => sum + e.limits.rpm, 0) * PACE_SHARE;
  if (!tpm || !rpm) return 60_000;
  return Math.ceil(Math.max((usage.tokens / tpm) * 60_000, (usage.calls / rpm) * 60_000));
}

/** Why the prefill should stop now, or null to keep going. */
export function stopReason(pool: PoolStatus): string | null {
  const reserve = pool.budget * BUDGET_RESERVE;
  if (pool.budget - pool.globalUsed <= reserve) return "the daily global budget is nearly used";
  const left = pool.entries
    .filter((e) => e.status !== "disabled")
    .reduce((sum, e) => sum + Math.max(0, e.limits.tpd - e.tokensToday), 0);
  if (left <= reserve) return "the key pool's daily tokens are nearly used";
  return null;
}
