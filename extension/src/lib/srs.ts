// SM-2 spaced repetition. Pure: callers pass the current time.

export type Srs = { ef: number; interval: number; reps: number; due: number };
export type Grade = "again" | "hard" | "good" | "easy";

export const GRADES: Grade[] = ["again", "hard", "good", "easy"];

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const AGAIN_DELAY = 10 * MINUTE;
const QUALITY: Record<Grade, number> = { again: 1, hard: 3, good: 4, easy: 5 };

/** New cards are due immediately. */
export const newSrs = (now: number): Srs => ({ ef: 2.5, interval: 0, reps: 0, due: now });

export const isDue = (s: Srs, now: number) => s.due <= now;

export function review(s: Srs, grade: Grade, now: number): Srs {
  const q = QUALITY[grade];
  const ef = Math.max(1.3, s.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  if (q < 3) return { ef, interval: 0, reps: 0, due: now + AGAIN_DELAY };
  const interval = s.reps === 0 ? 1 : s.reps === 1 ? 6 : Math.round(s.interval * ef);
  return { ef, interval, reps: s.reps + 1, due: now + interval * DAY };
}
