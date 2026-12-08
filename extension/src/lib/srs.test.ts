import { describe, expect, it } from "vitest";
import { isDue, newSrs, review } from "./srs";

const DAY = 86_400_000;
const now = 1_700_000_000_000;

describe("SM-2", () => {
  it("new cards are due now", () => {
    expect(isDue(newSrs(now), now)).toBe(true);
  });

  it("good answers grow the interval 1 → 6 → interval × ease", () => {
    let s = review(newSrs(now), "good", now);
    expect(s).toMatchObject({ interval: 1, reps: 1, due: now + DAY });
    s = review(s, "good", now);
    expect(s.interval).toBe(6);
    s = review(s, "good", now);
    expect(s.interval).toBe(Math.round(6 * s.ef));
  });

  it("again resets progress and brings the card back in 10 minutes", () => {
    const learned = review(review(newSrs(now), "good", now), "good", now);
    const s = review(learned, "again", now);
    expect(s).toMatchObject({ interval: 0, reps: 0, due: now + 10 * 60_000 });
    expect(s.ef).toBeLessThan(learned.ef);
  });

  it("ease changes with the grade and never drops below 1.3", () => {
    expect(review(newSrs(now), "easy", now).ef).toBeGreaterThan(2.5);
    expect(review(newSrs(now), "hard", now).ef).toBeLessThan(2.5);
    let s = newSrs(now);
    for (let i = 0; i < 20; i++) s = review(s, "again", now);
    expect(s.ef).toBe(1.3);
  });
});
