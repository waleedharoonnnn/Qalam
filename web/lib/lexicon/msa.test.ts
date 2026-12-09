import { describe, expect, it } from "vitest";
import { DetailsFacts, WordFacts } from "../schemas";
import { msaDetailsFacts, msaWordFacts } from "./msa";

describe("msaWordFacts", () => {
  it("answers a word with exactly one dictionary reading", () => {
    const f = msaWordFacts("مكتبة");
    expect(f).toMatchObject({ vocalized: "مَكْتَبَة", transliteration: "maktaba", root: ["ك", "ت", "ب"], pattern: "مَفْعَلَة" });
    expect(WordFacts.safeParse(f).success).toBe(true);
  });

  it("leaves ambiguous spellings to the model", () => {
    expect(msaWordFacts("كتاب")).toBeNull(); // كِتَاب or كُتَّاب
    expect(msaWordFacts("قال")).toBeNull(); // root قول or قيل
  });

  it("only takes single words", () => {
    expect(msaWordFacts("مكتبة كبيرة")).toBeNull();
  });
});

describe("msaDetailsFacts", () => {
  it("uses the headword's vowels to pick one reading", () => {
    expect(msaDetailsFacts("كِتَاب")).toMatchObject({ pos: "noun", plural: "كُتُب", root: ["ك", "ت", "ب"] });
    expect(msaDetailsFacts("كتاب")).toBeNull();
  });

  it("splits prefixes, the article and pronoun suffixes", () => {
    expect(msaDetailsFacts("بِالْمَدْرَسَةِ")?.clitics).toEqual(["بِ", "الْ", "مَدْرَسَةِ"]);
    expect(msaDetailsFacts("كِتَابُهُ")?.clitics).toEqual(["كِتَابُ", "هُ"]);
  });

  it("gives a verb its form, present and masdar", () => {
    const f = msaDetailsFacts("وَكَتَبَ");
    expect(f).toMatchObject({ clitics: ["وَ", "كَتَبَ"], verb: { form: "I", past: "كَتَبَ", present: "يَكْتُبُ", masdar: "كِتَابَة" } });
    expect(DetailsFacts.safeParse(f).success).toBe(true);
  });

  it("prefers a broken plural and lists the word family", () => {
    const f = msaDetailsFacts("مَدْرَسَة");
    expect(f?.plural).toBe("مَدَارِس");
    expect(f?.family.length).toBe(4);
  });
});
