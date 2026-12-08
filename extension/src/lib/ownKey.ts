import { GROQ_ORIGIN } from "../manifest";

const KEY = "groqKey";
const USAGE_KEY = "ownKeyUsage";
export const OWN_KEY_DAILY_LIMIT = 300;

// The user's Groq key lives only in chrome.storage.local (never synced).

export async function getOwnKey(): Promise<string | null> {
  const value = (await chrome.storage.local.get(KEY))[KEY];
  return typeof value === "string" && value ? value : null;
}

export const saveOwnKey = (key: string) => chrome.storage.local.set({ [KEY]: key.trim() });
export const removeOwnKey = () => chrome.storage.local.remove(KEY);

/** Asks for access to api.groq.com. Must run from a user gesture. */
export const requestGroqAccess = () => chrome.permissions.request({ origins: [GROQ_ORIGIN] });

const today = () => new Date().toISOString().slice(0, 10);

/** Counts one own-key lookup; false once today's local cap is reached. */
export async function takeOwnKeyLookup(): Promise<boolean> {
  const stored = (await chrome.storage.local.get(USAGE_KEY))[USAGE_KEY] as { day?: string; count?: number } | undefined;
  const count = stored?.day === today() ? (stored.count ?? 0) : 0;
  if (count >= OWN_KEY_DAILY_LIMIT) return false;
  await chrome.storage.local.set({ [USAGE_KEY]: { day: today(), count: count + 1 } });
  return true;
}
