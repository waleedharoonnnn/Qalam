import { describe, expect, it } from "vitest";
import { rootRuns } from "./rootMarkup";

const marked = (vocalized: string, root: string[]) =>
  rootRuns(vocalized, root)
    .filter((r) => r.root)
    .map((r) => r.text);

describe("rootRuns", () => {
  it("marks root letters with their diacritics", () => {
    expect(marked("كَتَبَ", ["ك", "ت", "ب"])).toEqual(["كَتَبَ"]);
    expect(marked("مَكْتَبَة", ["ك", "ت", "ب"])).toEqual(["كْتَبَ"]);
  });

  it("skips prefixes that repeat a root letter", () => {
    expect(marked("اِسْتَكْتَبَ", ["ك", "ت", "ب"])).toEqual(["كْتَبَ"]);
  });

  it("skips the article for hamza roots", () => {
    expect(marked("الأَمْرُ", ["ء", "م", "ر"])).toEqual(["أَمْرُ"]);
  });

  it("matches weak letters that surface as alif", () => {
    expect(marked("قَالَ", ["ق", "و", "ل"])).toEqual(["قَالَ"]);
  });

  it("returns the whole word unmarked without a root", () => {
    expect(rootRuns("فِي", [])).toEqual([{ text: "فِي", root: false }]);
  });

  it("keeps every character, in order", () => {
    const word = "وَالْمَكْتَبَاتُ";
    expect(rootRuns(word, ["ك", "ت", "ب"]).map((r) => r.text).join("")).toBe(word);
  });
});
