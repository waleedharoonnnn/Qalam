// In-memory stand-in for the subset of @upstash/redis used by the cache, reports and stats.
export function createFakeRedis() {
  const store = new Map<string, unknown>();
  const ttls = new Map<string, number>();
  const hashes = new Map<string, Map<string, string>>();

  const hash = (key: string) => {
    const h = hashes.get(key) ?? new Map<string, string>();
    hashes.set(key, h);
    return h;
  };
  const incrby = (key: string, by: number) => {
    const next = Number(store.get(key) ?? 0) + by;
    store.set(key, next);
    return next;
  };

  const commands = {
    async get<T>(key: string) {
      return (store.has(key) ? structuredClone(store.get(key)) : null) as T | null;
    },
    async mget<T>(...keys: string[]) {
      return keys.map((k) => (store.has(k) ? structuredClone(store.get(k)) : null)) as T;
    },
    async set(key: string, value: unknown, opts?: { ex?: number }) {
      store.set(key, structuredClone(value));
      if (opts?.ex) ttls.set(key, opts.ex);
      return "OK";
    },
    async incr(key: string) {
      return incrby(key, 1);
    },
    async expire(key: string, ttl: number) {
      ttls.set(key, ttl);
      return 1;
    },
    async hset(key: string, fields: Record<string, string>) {
      Object.entries(fields).forEach(([f, v]) => hash(key).set(f, v));
      return Object.keys(fields).length;
    },
    async hincrby(key: string, field: string, by: number) {
      const next = Number(hash(key).get(field) ?? 0) + by;
      hash(key).set(field, String(next));
      return next;
    },
    async hgetall(key: string) {
      const h = hashes.get(key);
      return h?.size ? Object.fromEntries(h) : null;
    },
    async hdel(key: string, ...fields: string[]) {
      return fields.filter((f) => hashes.get(key)?.delete(f)).length;
    },
  };

  type Commands = typeof commands;
  type Pipeline = { [K in keyof Commands]: (...args: Parameters<Commands[K]>) => Pipeline } & {
    exec<T = unknown[]>(): Promise<T>;
  };

  return {
    store,
    ttls,
    hashes,
    ...commands,
    pipeline(): Pipeline {
      const queued: (() => Promise<unknown>)[] = [];
      const p = { exec: async () => Promise.all(queued.map((run) => run())) } as unknown as Pipeline;
      for (const [name, fn] of Object.entries(commands)) {
        (p as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => {
          queued.push(() => (fn as (...a: unknown[]) => Promise<unknown>)(...args));
          return p;
        };
      }
      return p;
    },
    clear() {
      store.clear();
      ttls.clear();
      hashes.clear();
    },
  };
}
