// Local counters for the one-time rating prompt. Never sent anywhere.

const COUNT_KEY = "successfulLookups";
const RATING_KEY = "ratingPromptShown";
const RATING_AFTER = 6;

export async function recordSuccess(): Promise<void> {
  const count = Number((await chrome.storage.local.get(COUNT_KEY))[COUNT_KEY] ?? 0);
  await chrome.storage.local.set({ [COUNT_KEY]: count + 1 });
}

/** True exactly once: the first time it's asked after the 6th successful lookup. */
export async function takeRatingPrompt(): Promise<boolean> {
  const s = await chrome.storage.local.get([COUNT_KEY, RATING_KEY]);
  if (s[RATING_KEY] || Number(s[COUNT_KEY] ?? 0) < RATING_AFTER) return false;
  await chrome.storage.local.set({ [RATING_KEY]: true });
  return true;
}
