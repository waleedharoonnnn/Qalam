/**
 * Pre-fills the cache with facts + English (beginner) explanations for frequent words,
 * so most real lookups are answered without the AI.
 *
 *   npm run prefill -w web          (needs KEY_POOL and Upstash vars in web/.env.local)
 *
 * Word lists (one word per line, "#" for comments):
 *   web/wordlists/msa-top-1000.txt   → cached as MSA
 *   web/wordlists/quran-frequent.txt → cached as Quranic
 *
 * Resumable: words already cached are skipped, so just run it again.
 * Pacing: at most half of the pool's per-minute limits. Stops cleanly when 20% of the
 * day's budget is left (kept for real users), or on Ctrl+C after the current word.
 */
import { existsSync, readFileSync } from "node:fs";
import { AIOutputError } from "../lib/ai";
import { getExplain, getFacts } from "../lib/cache";
import { details } from "../lib/details";
import { explain } from "../lib/explain";
import { PoolBusyError, poolStatus } from "../lib/keypool";
import { normalizeArabic } from "../lib/normalize";
import { paceDelayMs, parseWordList, stopReason } from "../lib/prefill";
import type { ResolvedType } from "../lib/schemas";
import { withUsage } from "../lib/usage";

const LISTS: { file: string; type: ResolvedType }[] = [
  { file: "msa-top-1000.txt", type: "msa" },
  { file: "quran-frequent.txt", type: "quranic" },
];
const LANG = "en";
const LEVEL = "beginner";
const BUSY_WAIT_MS = 60_000;
const MAX_BUSY_RETRIES = 3;
const MAX_FAILURES_IN_A_ROW = 5;

let stopping = false;
process.on("SIGINT", () => {
  if (stopping) process.exit(130);
  stopping = true;
  console.log("\nStopping after the current word (Ctrl+C again to quit now)…");
});

/** A sleep that ends early on Ctrl+C. */
async function sleep(ms: number) {
  const end = Date.now() + ms;
  while (!stopping && Date.now() < end) await new Promise((r) => setTimeout(r, Math.min(500, end - Date.now())));
}

async function isCached(word: string, type: ResolvedType): Promise<boolean> {
  const norm = normalizeArabic(word);
  const [facts, text] = await Promise.all([getFacts(type, norm), getExplain(LANG, LEVEL, type, norm)]);
  return Boolean(facts?.word && facts.details && text?.word && text.details);
}

/** Layer 1 and details, through the same code paths (and caching) as the API. */
const fill = (word: string, type: ResolvedType) =>
  withUsage(async () => {
    await explain({ selection: word, context: { before: "", after: "" }, mode: "word", level: LEVEL, lang: LANG, arabicType: type });
    await details({ word, lang: LANG, level: LEVEL, arabicType: type });
  });

function loadItems() {
  return LISTS.flatMap(({ file, type }) => {
    const path = new URL(`../wordlists/${file}`, import.meta.url);
    if (!existsSync(path)) {
      console.log(`- wordlists/${file} not found, skipping`);
      return [];
    }
    const words = parseWordList(readFileSync(path, "utf8"));
    console.log(`- wordlists/${file}: ${words.length} words (${type})`);
    return words.map((word) => ({ word, type }));
  });
}

async function main() {
  const items = loadItems();
  if (!items.length) return console.log("Nothing to do: add word lists to web/wordlists/.");

  const counts = { filled: 0, skipped: 0, failed: 0 };
  let failuresInARow = 0;

  for (const [i, { word, type }] of items.entries()) {
    if (stopping) break;
    const tag = `[${i + 1}/${items.length}] ${type} ${word}`;

    const pool = await poolStatus();
    const reason = stopReason(pool);
    if (reason) {
      console.log(`Stopping: ${reason}. Run again tomorrow to continue.`);
      break;
    }
    if (await isCached(word, type)) {
      counts.skipped++;
      continue;
    }

    let busyRetries = 0;
    while (!stopping) {
      try {
        const { usage } = await fill(word, type);
        counts.filled++;
        failuresInARow = 0;
        console.log(`${tag} ✓ ${usage.tokens} tokens`);
        await sleep(paceDelayMs(usage, pool));
        break;
      } catch (e) {
        if (e instanceof PoolBusyError && e.reason === "budget") {
          console.log("Stopping: the daily global budget is used up.");
          stopping = true;
        } else if (e instanceof PoolBusyError && busyRetries < MAX_BUSY_RETRIES) {
          busyRetries++;
          console.log(`${tag} … pool busy, waiting a minute (${busyRetries}/${MAX_BUSY_RETRIES})`);
          await sleep(BUSY_WAIT_MS);
          continue;
        } else {
          counts.failed++;
          failuresInARow++;
          console.log(`${tag} ✗ ${e instanceof AIOutputError ? "invalid AI output" : e instanceof Error ? e.name : "error"}`);
          if (failuresInARow >= MAX_FAILURES_IN_A_ROW) {
            console.log(`Stopping: ${MAX_FAILURES_IN_A_ROW} failures in a row.`);
            stopping = true;
          }
        }
        break;
      }
    }
  }

  console.log(`\nDone. Filled ${counts.filled}, already cached ${counts.skipped}, failed ${counts.failed}.`);
}

main().catch((e: unknown) => {
  // Name and message only: config errors list paths, never key values.
  console.error(e instanceof Error ? `${e.name}: ${e.message}` : e);
  process.exit(1);
});
