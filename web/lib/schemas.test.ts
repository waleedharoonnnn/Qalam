import { describe, expect, it } from "vitest";
import {
  Details,
  DetailsFromAI,
  ExplainRequest,
  Layer1,
  Layer1FromAI,
  ReportRequest,
  SentenceFromAI,
  ExplanationFromAI,
} from "./schemas";

describe("ExplainRequest", () => {
  const base = { selection: "كتاب", mode: "word", level: "beginner", lang: "en", arabicType: "auto" };

  it("accepts a minimal request and defaults context", () => {
    expect(ExplainRequest.parse(base).context).toEqual({ before: "", after: "" });
  });

  it("trims context to the 15 words nearest the selection", () => {
    const many = Array.from({ length: 20 }, (_, i) => `w${i}`).join(" ");
    const { context } = ExplainRequest.parse({ ...base, context: { before: many, after: many } });
    expect(context.before.split(" ")).toHaveLength(15);
    expect(context.before.startsWith("w5 ")).toBe(true);
    expect(context.after.split(" ")).toHaveLength(15);
    expect(context.after.endsWith(" w14")).toBe(true);
  });

  it.each([
    ["empty selection", { selection: "   " }],
    ["selection over 200 chars", { selection: "ك".repeat(201) }],
    ["unknown mode", { mode: "poem" }],
    ["unknown language", { lang: "xx" }],
    ["unknown level", { level: "expert" }],
  ])("rejects %s", (_, patch) => {
    expect(ExplainRequest.safeParse({ ...base, ...patch }).success).toBe(false);
  });
});

describe("ReportRequest", () => {
  it("defaults note to empty", () => {
    expect(ReportRequest.parse({ word: "كتاب", answer: "book" }).note).toBe("");
  });
});

describe("Layer1FromAI", () => {
  it("expands short keys and normalizes the root", () => {
    const out = Layer1FromAI.parse({
      v: "كِتَابٌ",
      t: "kitābun",
      r: "ك-ت-ب",
      p: "فِعَال",
      m: "book",
      a: [{ v: "كُتَّاب", t: "kuttāb", m: "Quran school" }],
    });
    expect(out).toEqual({
      vocalized: "كِتَابٌ",
      transliteration: "kitābun",
      root: ["ك", "ت", "ب"],
      pattern: "فِعَال",
      meaning: "book",
      alternatives: [{ vocalized: "كُتَّاب", transliteration: "kuttāb", meaning: "Quran school" }],
      note: undefined,
    });
    expect(Layer1.parse(out)).toEqual(out);
  });

  it("accepts a root as an array, strips tatweel/tashkeel, allows no root", () => {
    expect(Layer1FromAI.parse({ v: "عِلْم", t: "ʿilm", r: ["عَ", "ـل", "م"], p: "فِعْل", m: "knowledge" }).root).toEqual([
      "ع",
      "ل",
      "م",
    ]);
    expect(Layer1FromAI.parse({ v: "فِي", t: "fī", r: [], p: "", m: "in" }).root).toEqual([]);
  });

  it("rejects missing fields and too many alternatives", () => {
    expect(Layer1FromAI.safeParse({ v: "كتاب", t: "kitāb", r: [], p: "" }).success).toBe(false);
    const alt = { v: "x", t: "x", m: "x" };
    expect(
      Layer1FromAI.safeParse({ v: "a", t: "a", r: [], p: "", m: "a", a: [alt, alt, alt, alt] }).success,
    ).toBe(false);
  });
});

describe("ExplanationFromAI", () => {
  it("expands", () => {
    expect(ExplanationFromAI.parse({ m: "کتاب", a: ["مدرسہ"] })).toEqual({
      meaning: "کتاب",
      alternatives: ["مدرسہ"],
      note: undefined,
    });
  });
});

describe("SentenceFromAI", () => {
  it("expands per-word entries", () => {
    const out = SentenceFromAI.parse({
      tr: "Knowledge is light.",
      w: [
        { s: "العلم", v: "اَلْعِلْمُ", m: "knowledge", r: "علم", ro: "subject" },
        { s: "نور", v: "نُورٌ", m: "light", r: "نور", ro: "predicate" },
      ],
    });
    expect(out.translation).toBe("Knowledge is light.");
    expect(out.words[0]).toEqual({
      surface: "العلم",
      vocalized: "اَلْعِلْمُ",
      meaning: "knowledge",
      root: ["ع", "ل", "م"],
      role: "subject",
    });
  });

  it("rejects more than 30 words", () => {
    const w = Array.from({ length: 31 }, () => ({ s: "x", v: "x", m: "x", r: [], ro: "x" }));
    expect(SentenceFromAI.safeParse({ tr: "x", w }).success).toBe(false);
  });
});

describe("DetailsFromAI", () => {
  it("expands a verb with its table and family", () => {
    const out = DetailsFromAI.parse({
      c: [
        { s: "وَ", g: "and" },
        { s: "كَتَبَ", g: "wrote" },
      ],
      r: ["ك", "ت", "ب"],
      p: "فَعَلَ",
      pm: "basic action",
      pos: "v",
      vb: {
        f: "I",
        pa: "كَتَبَ",
        pr: "يَكْتُبُ",
        ms: "كِتَابَة",
      },
      fam: [{ v: "مَكْتَبَة", t: "maktaba", m: "library" }],
    });
    expect(out.pos).toBe("verb");
    expect(out.verb?.activeParticiple).toBe("كَاتِب"); // generated, not from the model
    expect(out.verb?.imperative).toBe("اُكْتُبْ".normalize("NFC"));
    expect(out.verb?.table.map((r) => r.person)).toEqual(["he", "she", "I", "they"]);
    expect(out.family[0]?.meaning).toBe("library");
    expect(Details.parse(out)).toEqual(out);
  });

  it("keeps only the model's verb parts when the rules don't fit", () => {
    const out = DetailsFromAI.parse({
      c: [],
      r: ["ر", "أ", "ي"],
      p: "فَعَلَ",
      pos: "v",
      vb: { f: "I", pa: "رَأَى", pr: "يَرَى", ms: "رُؤْيَة" },
      fam: [],
    });
    expect(out.verb).toEqual({ form: "I", past: "رَأَى", present: "يَرَى", masdar: "رُؤْيَة", table: [] });
  });

  it("expands noun gender and number", () => {
    const out = DetailsFromAI.parse({ c: [], r: "كتب", p: "فِعَال", pos: "n", g: "m", nb: "s", pl: "كُتُب", fam: [] });
    expect(out).toMatchObject({ pos: "noun", gender: "masculine", number: "singular", plural: "كُتُب" });
  });

  it("rejects more than 4 family words and unknown verb forms", () => {
    const f = { v: "x", t: "x", m: "x" };
    expect(DetailsFromAI.safeParse({ c: [], r: [], p: "", pos: "n", fam: [f, f, f, f, f] }).success).toBe(false);
    expect(
      DetailsFromAI.safeParse({
        c: [],
        r: [],
        p: "",
        pos: "v",
        vb: { f: "XI", pa: "x", pr: "x", ms: "x" },
        fam: [],
      }).success,
    ).toBe(false);
  });
});

describe("AI transliteration guard", () => {
  it("rejects Arabic script in a transliteration field", () => {
    const base = { v: "كِتَاب", t: "kitāb", r: ["ك", "ت", "ب"], p: "فِعَال", m: "book" };
    expect(Layer1FromAI.safeParse(base).success).toBe(true);
    expect(Layer1FromAI.safeParse({ ...base, t: "كتاب" }).success).toBe(false);
    expect(Layer1FromAI.safeParse({ ...base, a: [{ v: "كُتُب", t: "كُتُب", m: "books" }] }).success).toBe(false);
  });
});
