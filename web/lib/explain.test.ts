import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeRedis } from "../test/fakeRedis";

const redis = createFakeRedis();
vi.mock("./redis", () => ({ getRedis: () => redis }));

const callModel = vi.fn();
vi.mock("./keypool", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./keypool")>()),
  callModel: (...args: unknown[]) => callModel(...args),
}));

const { explain } = await import("./explain");
const { details } = await import("./details");
const { AIOutputError } = await import("./ai");
const { PoolBusyError } = await import("./keypool");
const { ExplainRequest, DetailsRequest } = await import("./schemas");

// ─── Helpers ─────────────────────────────────────────────────────────────────

const reply = (obj: unknown) => ({
  content: typeof obj === "string" ? obj : JSON.stringify(obj),
  usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
  entryId: "k1",
});

type Call = { messages: { content: string }[]; maxTokens: number };

/** Which prompt a model call used. */
function kind(call: Call): string {
  const system = call.messages[0]!.content;
  if (system.includes("find Arabic words")) return "reverse";
  if (system.includes("Arabic sentences")) return "sentence";
  if (system.includes("word is built")) return system.includes("gives the analysis") ? "translateDetails" : "details";
  return system.includes("word analysis") ? "translateWord" : "word";
}
const kinds = () => callModel.mock.calls.map((c) => kind(c[0] as Call));

const req = (patch: Record<string, unknown> = {}) =>
  ExplainRequest.parse({ selection: "كتاب", mode: "word", level: "beginner", lang: "en", arabicType: "auto", ...patch });

const KITAB = { v: "كِتَابٌ", t: "kitābun", r: ["ك", "ت", "ب"], p: "فِعَال", m: "book", a: [] };
const DHAHAB = {
  v: "ذَهَبٌ",
  t: "dhahabun",
  r: ["ذ", "ه", "ب"],
  p: "فَعَلٌ",
  m: "gold",
  a: [{ v: "ذَهَبَ", t: "dhahaba", m: "he went" }],
};

beforeEach(() => {
  redis.clear();
  callModel.mockReset();
});

// ─── Word mode ───────────────────────────────────────────────────────────────

describe("explain: word", () => {
  it("analyzes once, then serves facts + explanation from cache", async () => {
    callModel.mockResolvedValueOnce(reply(KITAB));

    const first = await explain(req());
    expect(first).toMatchObject({ mode: "word", result: { vocalized: "كِتَابٌ", meaning: "book" } });
    expect(callModel.mock.calls[0]![0].maxTokens).toBe(250);
    expect(redis.store.has("v3:facts:msa:كتاب")).toBe(true);
    expect(redis.ttls.get("v3:facts:msa:كتاب")).toBe(90 * 86400);
    expect(redis.ttls.get("v3:explain:en:beginner:msa:كتاب")).toBe(30 * 86400);

    // Same word with tashkeel and some context: same normalized key, no new call.
    const second = await explain(req({ selection: "كِتَابٌ", context: { before: "هذا", after: "جميل" } }));
    expect(second).toEqual(first);
    expect(callModel).toHaveBeenCalledTimes(1);
  });

  it("translates cached facts for a new language instead of re-analyzing", async () => {
    callModel.mockResolvedValueOnce(reply(KITAB)).mockResolvedValueOnce(reply({ m: "کتاب", a: [] }));

    await explain(req());
    const ur = await explain(req({ lang: "ur" }));

    expect(kinds()).toEqual(["word", "translateWord"]);
    expect(callModel.mock.calls[1]![0].maxTokens).toBe(150);
    expect(ur).toMatchObject({ result: { vocalized: "كِتَابٌ", meaning: "کتاب", root: ["ك", "ت", "ب"] } });
    expect(redis.store.has("v3:explain:ur:beginner:msa:كتاب")).toBe(true);
  });

  it("falls back to full analysis when the translation stays invalid, and never caches the bad output", async () => {
    callModel
      .mockResolvedValueOnce(reply(DHAHAB))
      .mockResolvedValueOnce(reply({ m: "سونا", a: [] })) // wrong alternative count
      .mockResolvedValueOnce(reply("not json"))
      .mockResolvedValueOnce(reply({ ...DHAHAB, m: "سونا", a: [{ ...DHAHAB.a[0], m: "گیا" }] }));

    await explain(req({ selection: "ذهب" }));
    const ur = await explain(req({ selection: "ذهب", lang: "ur" }));

    expect(kinds()).toEqual(["word", "translateWord", "translateWord", "word"]);
    expect(ur).toMatchObject({ result: { meaning: "سونا" } });
    expect(redis.store.get("v3:explain:ur:beginner:msa:ذهب")).toMatchObject({ word: { meaning: "سونا" } });
  });

  it("uses context for ambiguous words and caches per context", async () => {
    callModel
      .mockResolvedValueOnce(reply(DHAHAB)) // no context → default reading
      .mockResolvedValueOnce(reply({ ...DHAHAB, v: "ذَهَبَ", m: "he went", a: [{ v: "ذَهَبٌ", t: "dhahabun", m: "gold" }] }))
      .mockResolvedValueOnce(reply(DHAHAB));

    await explain(req({ selection: "ذهب" }));
    const ctx = { before: "", after: "الولد إلى المدرسة" };
    const went = await explain(req({ selection: "ذهب", context: ctx }));
    const again = await explain(req({ selection: "ذهب", context: ctx }));
    await explain(req({ selection: "ذهب", context: { before: "خاتم من", after: "" } }));

    expect(went).toMatchObject({ result: { meaning: "he went" } });
    expect(again).toEqual(went);
    expect(kinds()).toEqual(["word", "word", "word"]);
    const userMsg = callModel.mock.calls[1]![0].messages[1].content as string;
    expect(userMsg).toContain("[[ذهب]] الولد إلى المدرسة");
    // The context reading doesn't overwrite the default explanation.
    expect(redis.store.get("v3:explain:en:beginner:msa:ذهب")).toMatchObject({ word: { meaning: "gold" } });
  });

  it("answers Quranic words from the corpus: the model only writes the meaning", async () => {
    callModel.mockResolvedValueOnce(reply({ m: "the Book", a: [] }));
    const res = await explain(req({ selection: "ٱلْكِتَـٰبُ ۛ", context: { before: "ذلك", after: "لا ريب" } }));

    expect(res).toMatchObject({ mode: "word", result: { transliteration: "al-kitābu", root: ["ك", "ت", "ب"], meaning: "the Book" } });
    expect(kinds()).toEqual(["translateWord"]);
    expect(callModel.mock.calls[0]![0].maxTokens).toBe(150);
    expect(callModel.mock.calls[0]![0].messages[0].content).toMatch(/classical Quranic sense/);

    await explain(req({ selection: "ٱلْكِتَـٰبُ ۛ", context: { before: "ذلك", after: "لا ريب" } }));
    expect(callModel).toHaveBeenCalledTimes(1); // meaning cached
  });

  it("falls back to full analysis for Quranic-marked text the corpus doesn't have", async () => {
    callModel.mockResolvedValueOnce(reply({ ...KITAB, n: "Classical: scripture" }));
    await explain(req({ selection: "حاسوبۛ", arabicType: "quranic" }));

    expect(kinds()).toEqual(["word"]);
    expect(redis.store.has("v3:facts:quranic:حاسوب")).toBe(true);
  });

  it("explains Quranic details from the corpus with one translation call", async () => {
    callModel.mockResolvedValueOnce(reply({ c: ["they believe", "they"], pm: "causing", fam: ["faith", "believer", "safe", "trust"] }));
    const d = await details(DetailsRequest.parse({ word: "يُؤْمِنُونَ", lang: "en", level: "beginner", arabicType: "quranic" }));

    expect(kinds()).toEqual(["translateDetails"]);
    expect(d).toMatchObject({ pos: "verb", verb: { form: "IV" }, clitics: [{ gloss: "they believe" }, { gloss: "they" }] });
  });

  it("answers single-reading MSA words from the dictionary: the model only writes the meaning", async () => {
    callModel.mockResolvedValueOnce(reply({ m: "library", a: [] }));
    const res = await explain(req({ selection: "مكتبة", context: {} }));

    expect(res).toMatchObject({ mode: "word", result: { vocalized: "مَكْتَبَة", root: ["ك", "ت", "ب"], meaning: "library" } });
    expect(kinds()).toEqual(["translateWord"]);
    expect(redis.store.has("v3:facts:msa:مكتبة")).toBe(true);
  });

  it("explains MSA details from the dictionary with one translation call", async () => {
    callModel.mockResolvedValueOnce(reply({ c: ["in", "the", "school"], pm: "place of", fam: ["lesson", "study", "school (old)", "student"] }));
    const d = await details(DetailsRequest.parse({ word: "بِالْمَدْرَسَةِ", lang: "en", level: "beginner", arabicType: "msa" }));

    expect(kinds()).toEqual(["translateDetails"]);
    expect(d).toMatchObject({ pos: "noun", plural: "مَدَارِس", clitics: [{ segment: "بِ" }, { segment: "الْ" }, { segment: "مَدْرَسَةِ" }] });
  });

  it("retries invalid output once, then reports it", async () => {
    callModel.mockResolvedValue(reply({ v: "x" }));
    await expect(explain(req())).rejects.toBeInstanceOf(AIOutputError);
    expect(callModel).toHaveBeenCalledTimes(2);
    expect(redis.store.size).toBe(0);
  });

  it("propagates a busy key pool", async () => {
    callModel.mockRejectedValue(new PoolBusyError("exhausted"));
    await expect(explain(req())).rejects.toBeInstanceOf(PoolBusyError);
  });
});

// ─── Reverse and sentence ────────────────────────────────────────────────────

describe("explain: reverse", () => {
  const LIBRARY = { v: "مَكْتَبَة", t: "maktaba", r: ["ك", "ت", "ب"], p: "مَفْعَلَة", m: "library", a: [] };

  it("treats non-Arabic word-mode input as reverse and caches by query only", async () => {
    callModel.mockResolvedValueOnce(reply(LIBRARY));

    const res = await explain(req({ selection: "Library", mode: "word" }));
    expect(res).toMatchObject({ mode: "reverse", query: "Library", result: { vocalized: "مَكْتَبَة" } });
    expect(await explain(req({ selection: "library ", mode: "reverse" }))).toMatchObject({ mode: "reverse" });

    expect(kinds()).toEqual(["reverse"]);
    expect([...redis.store.keys()].every((k) => k.startsWith("v3:ctx:en:"))).toBe(true);
  });

  it("keeps Arabic-script reverse input (e.g. Urdu) in reverse mode", async () => {
    callModel.mockResolvedValueOnce(reply({ ...LIBRARY, v: "صَدِيق", t: "ṣadīq", r: ["ص", "د", "ق"], p: "فَعِيل", m: "friend" }));
    const res = await explain(req({ selection: "دوست", mode: "reverse", lang: "ur" }));
    expect(res.mode).toBe("reverse");
  });
});

describe("explain: sentence", () => {
  const SENT = { tr: "Knowledge is light.", w: [{ s: "العلم", v: "اَلْعِلْمُ", m: "knowledge", r: "علم", ro: "subject" }] };

  it("explains the first 30 words and flags truncation", async () => {
    callModel.mockResolvedValue(reply(SENT));
    const long = Array.from({ length: 35 }, () => "كلمة").join(" ");

    const res = await explain(req({ selection: long, mode: "sentence" }));
    expect(res).toMatchObject({ mode: "sentence", truncated: true, result: { translation: "Knowledge is light." } });
    const sent = callModel.mock.calls[0]![0];
    expect((sent.messages[1].content as string).split(" ")).toHaveLength(30);
    expect(sent.maxTokens).toBe(800);
  });

  it("caches sentences", async () => {
    callModel.mockResolvedValue(reply(SENT));
    expect(await explain(req({ selection: "العلم نور", mode: "sentence" }))).toMatchObject({ truncated: false });
    await explain(req({ selection: "العِلْمُ نورٌ", mode: "sentence" }));
    expect(callModel).toHaveBeenCalledTimes(1);
  });
});

// ─── Details ─────────────────────────────────────────────────────────────────

describe("details", () => {
  const VERB = {
    c: [
      { s: "وَ", g: "and" },
      { s: "كَتَبَ", g: "he wrote" },
    ],
    r: ["ك", "ت", "ب"],
    p: "فَعَلَ",
    pm: "basic action",
    pos: "v",
    vb: { f: "I", pa: "كَتَبَ", pr: "يَكْتُبُ", ms: "كِتَابَة" },
    fam: [{ v: "مَكْتَبَة", t: "maktaba", m: "library" }],
  };
  const dreq = (patch: Record<string, unknown> = {}) =>
    DetailsRequest.parse({ word: "وَزَمْبَرَ", lang: "en", level: "beginner", arabicType: "msa", ...patch }); // not in the dictionary

  it("analyzes, caches, and translates cached facts for another language", async () => {
    callModel
      .mockResolvedValueOnce(reply(VERB))
      .mockResolvedValueOnce(reply({ c: ["اور", "اس نے لکھا"], pm: "بنیادی فعل", fam: ["کتب خانہ"] }));

    const en = await details(dreq());
    expect(en).toMatchObject({ pos: "verb", verb: { form: "I" }, family: [{ meaning: "library" }] });
    expect(callModel.mock.calls[0]![0].maxTokens).toBe(450);

    expect(await details(dreq({ word: "وزمبر" }))).toEqual(en); // cache hit
    const ur = await details(dreq({ lang: "ur" }));

    expect(kinds()).toEqual(["details", "translateDetails"]);
    expect(ur.clitics).toEqual([
      { segment: "وَ", gloss: "اور" },
      { segment: "كَتَبَ", gloss: "اس نے لکھا" },
    ]);
    expect(ur.verb).toEqual(en.verb);
    expect(en.verb?.passivePast).toBe("كُتِبَ".normalize("NFC")); // rebuilt from cached facts too
  });

  it("rejects a details word without Arabic letters", () => {
    expect(DetailsRequest.safeParse({ word: "book", lang: "en", level: "beginner", arabicType: "msa" }).success).toBe(
      false,
    );
  });
});
