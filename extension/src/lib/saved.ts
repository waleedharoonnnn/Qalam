import { z } from "zod";
import { normalizeArabic } from "@shared/normalize";
import { isDue, newSrs, review, type Grade } from "./srs";

// Saved words live only in this browser (chrome.storage.local), newest first.

const KEY = "saved";

const SavedWord = z.object({
  key: z.string(), // normalized vocalized form: the dedupe key
  word: z.string(), // what was selected or searched
  vocalized: z.string(),
  transliteration: z.string(),
  meaning: z.string(),
  root: z.array(z.string()),
  pattern: z.string(),
  sentence: z.string(),
  url: z.string(),
  savedAt: z.number(),
  srs: z.object({ ef: z.number(), interval: z.number(), reps: z.number(), due: z.number() }),
});
export type SavedWord = z.infer<typeof SavedWord>;
export type NewSavedWord = Omit<SavedWord, "key" | "savedAt" | "srs">;

export const savedKey = (vocalized: string) => normalizeArabic(vocalized);

export async function listSaved(): Promise<SavedWord[]> {
  const raw = (await chrome.storage.local.get(KEY))[KEY];
  const parsed = z.array(SavedWord).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

const write = (list: SavedWord[]) => chrome.storage.local.set({ [KEY]: list });

/** Saves the word, or removes it if already saved. Returns whether it is now saved. */
export async function toggleSaved(entry: NewSavedWord): Promise<boolean> {
  const key = savedKey(entry.vocalized);
  const list = await listSaved();
  if (list.some((w) => w.key === key)) {
    await write(list.filter((w) => w.key !== key));
    return false;
  }
  const now = Date.now();
  await write([{ ...entry, key, savedAt: now, srs: newSrs(now) }, ...list]);
  return true;
}

export async function removeSaved(key: string): Promise<void> {
  await write((await listSaved()).filter((w) => w.key !== key));
}

export async function rateSaved(key: string, grade: Grade): Promise<void> {
  const now = Date.now();
  await write((await listSaved()).map((w) => (w.key === key ? { ...w, srs: review(w.srs, grade, now) } : w)));
}

export const dueWords = (list: SavedWord[], now: number) => list.filter((w) => isDue(w.srs, now));

export function onSavedChanged(listener: () => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && KEY in changes) listener();
  });
}
