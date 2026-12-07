// In-memory stand-in for the subset of @upstash/redis used by the cache and reports.
export function createFakeRedis() {
  const store = new Map<string, unknown>();
  const ttls = new Map<string, number>();
  const hashes = new Map<string, Map<string, string>>();
  return {
    store,
    ttls,
    hashes,
    async get<T>(key: string) {
      return (store.has(key) ? structuredClone(store.get(key)) : null) as T | null;
    },
    async set(key: string, value: unknown, opts?: { ex?: number }) {
      store.set(key, structuredClone(value));
      if (opts?.ex) ttls.set(key, opts.ex);
      return "OK";
    },
    async hset(key: string, fields: Record<string, string>) {
      const h = hashes.get(key) ?? new Map<string, string>();
      Object.entries(fields).forEach(([f, v]) => h.set(f, v));
      hashes.set(key, h);
      return Object.keys(fields).length;
    },
    clear() {
      store.clear();
      ttls.clear();
      hashes.clear();
    },
  };
}
