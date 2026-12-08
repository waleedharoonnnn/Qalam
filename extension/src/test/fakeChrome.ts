// Minimal in-memory chrome.storage for unit tests.

type Area = Record<string, unknown>;

function area(store: Area) {
  return {
    get: async (keys?: string | string[] | Record<string, unknown> | null) => {
      if (keys === null || keys === undefined) return structuredClone(store);
      if (typeof keys === "string") return keys in store ? { [keys]: structuredClone(store[keys]) } : {};
      if (Array.isArray(keys)) return Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, structuredClone(store[k])]));
      return Object.fromEntries(Object.entries(keys).map(([k, d]) => [k, k in store ? structuredClone(store[k]) : d]));
    },
    set: async (items: Area) => void Object.assign(store, structuredClone(items)),
    remove: async (key: string) => void delete store[key],
  };
}

export function installFakeChrome() {
  const stores = { local: {} as Area, sync: {} as Area, session: {} as Area };
  (globalThis as { chrome?: unknown }).chrome = {
    storage: {
      local: area(stores.local),
      sync: area(stores.sync),
      session: area(stores.session),
      onChanged: { addListener: () => {} },
    },
  };
  return stores;
}
