import type { z } from "zod";

// Local cache of the last 200 results (explanations and details), oldest evicted first.

const KEY = "results";
const MAX_ENTRIES = 200;

type Entry = { at: number; value: unknown };
type Store = Record<string, Entry>;

let queue: Promise<unknown> = Promise.resolve();

/** Serializes read-modify-write cycles so concurrent puts don't drop entries. */
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

const load = async (): Promise<Store> => ((await chrome.storage.local.get(KEY))[KEY] as Store | undefined) ?? {};

/** Cached value, revalidated: entries that no longer match the schema count as a miss. */
export async function getCached<S extends z.ZodType>(key: string, schema: S): Promise<z.output<S> | null> {
  const entry = (await load())[key];
  if (!entry) return null;
  const parsed = schema.safeParse(entry.value);
  return parsed.success ? (parsed.data as z.output<S>) : null;
}

/** Stores an already-validated value. */
export function putCached(key: string, value: unknown): Promise<void> {
  return locked(async () => {
    const store = await load();
    store[key] = { at: Date.now(), value };
    const keys = Object.keys(store);
    if (keys.length > MAX_ENTRIES) {
      keys
        .sort((a, b) => (store[a]?.at ?? 0) - (store[b]?.at ?? 0))
        .slice(0, keys.length - MAX_ENTRIES)
        .forEach((k) => delete store[k]);
    }
    await chrome.storage.local.set({ [KEY]: store });
  });
}
