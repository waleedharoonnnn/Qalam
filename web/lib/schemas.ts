import { z } from "zod";
import { hasArabic } from "./normalize";
import { withConjugation } from "./verb";

// ─── Shared enums ────────────────────────────────────────────────────────────

export const STABLE_LANGS = ["en", "ur", "tr", "id", "ms", "fr", "es", "de"] as const;
export const BETA_LANGS = ["bn", "hi", "fa", "ru", "pt", "it", "nl", "sw", "so", "ha", "uz", "az", "bs", "sq"] as const;

export const Lang = z.enum([...STABLE_LANGS, ...BETA_LANGS]);
export const Level = z.enum(["beginner", "intermediate", "advanced"]);
export const ArabicType = z.enum(["msa", "quranic", "auto"]);
export const Mode = z.enum(["word", "sentence", "reverse"]);

export type Lang = z.infer<typeof Lang>;
export type Level = z.infer<typeof Level>;
export type ArabicType = z.infer<typeof ArabicType>;
/** ArabicType after "auto" is resolved. */
export type ResolvedType = Exclude<ArabicType, "auto">;
export type Mode = z.infer<typeof Mode>;

export const MAX_SELECTION_CHARS = 200;
export const MAX_CONTEXT_WORDS = 15;
export const MAX_SENTENCE_WORDS = 30;

// ─── API requests ────────────────────────────────────────────────────────────

export const InstallId = z.uuid();

const words = (s: string) => s.split(/\s+/).filter(Boolean);

/** Context is trimmed (not rejected) to 15 words each side, nearest the selection. */
const ContextSide = z.string().max(600);
export const Context = z
  .object({ before: ContextSide.default(""), after: ContextSide.default("") })
  .transform(({ before, after }) => ({
    before: words(before).slice(-MAX_CONTEXT_WORDS).join(" "),
    after: words(after).slice(0, MAX_CONTEXT_WORDS).join(" "),
  }));
export type Context = z.output<typeof Context>;

const Selection = z.string().trim().min(1).max(MAX_SELECTION_CHARS);
const Word = z.string().trim().min(1).max(60);
const ArabicWord = Word.refine(hasArabic, "Must contain Arabic letters");

export const ExplainRequest = z.object({
  selection: Selection,
  context: Context.default({ before: "", after: "" }),
  mode: Mode,
  level: Level,
  lang: Lang,
  arabicType: ArabicType,
});

export const DetailsRequest = z.object({
  word: ArabicWord,
  lang: Lang,
  level: Level,
  arabicType: ArabicType,
});

export const ReportRequest = z.object({
  word: Selection, // a word, a sentence, or a reverse-lookup query in any language
  answer: z.string().trim().min(1).max(2000),
  note: z.string().trim().max(500).default(""),
});

export type ExplainRequest = z.output<typeof ExplainRequest>;
export type DetailsRequest = z.output<typeof DetailsRequest>;
export type ReportRequest = z.output<typeof ReportRequest>;

// ─── Building blocks ─────────────────────────────────────────────────────────

const Short = z.string().trim().min(1).max(80);
const Text = z.string().trim().min(1).max(400);
const OptionalText = z.string().trim().max(400).optional();
/** AI transliterations: Latin script only, which catches swapped or untransliterated fields. */
const Translit = Short.refine((s) => !hasArabic(s), "Transliteration must not contain Arabic script");

/** Arabic base letters ء–غ and ف–ي (excludes tatweel U+0640 and tashkeel). */
const NOT_ROOT_LETTER = /[^\u0621-\u063A\u0641-\u064A]/g;

/** Root as letters. Accepts ["ك","ت","ب"] or "ك ت ب" / "ك-ت-ب"; empty for particles. */
const Root = z
  .union([z.array(z.string()), z.string()])
  .transform((r) => (Array.isArray(r) ? r.join("") : r).replace(NOT_ROOT_LETTER, "").split(""))
  .pipe(z.array(z.string()).max(5));

const RootLetters = z.array(z.string().length(1)).max(5);
const Pattern = z.string().trim().max(40);

// ─── Layer 1 (word and reverse modes) ────────────────────────────────────────

export const Layer1Compact = z.object({
  v: Short, // vocalized headword
  t: Translit, // academic transliteration
  r: Root,
  p: Pattern, // wazn
  m: Text, // meaning in context
  a: z.array(z.object({ v: Short, t: Translit, m: Text })).max(3).default([]), // "also possible"
  n: OptionalText, // note (e.g. classical vs modern meaning)
});

export const Layer1 = z.object({
  vocalized: Short,
  transliteration: Short,
  root: RootLetters,
  pattern: Pattern,
  meaning: Text,
  alternatives: z.array(z.object({ vocalized: Short, transliteration: Short, meaning: Text })).max(3),
  note: OptionalText,
});
export type Layer1 = z.infer<typeof Layer1>;

export const Layer1FromAI = Layer1Compact.transform(
  (c): Layer1 => ({
    vocalized: c.v,
    transliteration: c.t,
    root: c.r,
    pattern: c.p,
    meaning: c.m,
    alternatives: c.a.map((a) => ({ vocalized: a.v, transliteration: a.t, meaning: a.m })),
    note: c.n || undefined,
  }),
);

/** Language-neutral half of Layer 1 (cached once per word). */
export const WordFacts = z.object({
  vocalized: Short,
  transliteration: Short,
  root: RootLetters,
  pattern: Pattern,
  alternatives: z.array(z.object({ vocalized: Short, transliteration: Short })).max(3),
});
export type WordFacts = z.infer<typeof WordFacts>;

/** Per-language half of Layer 1 (cached per language and level). */
export const Explanation = z.object({
  meaning: Text,
  alternatives: z.array(Text).max(3), // same order as WordFacts.alternatives
  note: OptionalText,
});
export type Explanation = z.infer<typeof Explanation>;

/** AI translation of cached WordFacts into an Explanation. */
export const ExplanationCompact = z.object({ m: Text, a: z.array(Text).max(3).default([]), n: OptionalText });

export const ExplanationFromAI = ExplanationCompact.transform(
  (c): Explanation => ({ meaning: c.m, alternatives: c.a, note: c.n || undefined }),
);

// ─── Sentence mode ───────────────────────────────────────────────────────────

export const SentenceCompact = z.object({
  tr: Text, // natural translation
  w: z
    .array(z.object({ s: Short, v: Short, m: Text, r: Root, ro: Short }))
    .min(1)
    .max(MAX_SENTENCE_WORDS),
});

export const Sentence = z.object({
  translation: Text,
  words: z
    .array(z.object({ surface: Short, vocalized: Short, meaning: Text, root: RootLetters, role: Short }))
    .min(1)
    .max(MAX_SENTENCE_WORDS),
});
export type Sentence = z.infer<typeof Sentence>;

export const SentenceFromAI = SentenceCompact.transform(
  (c): Sentence => ({
    translation: c.tr,
    words: c.w.map((w) => ({ surface: w.s, vocalized: w.v, meaning: w.m, root: w.r, role: w.ro })),
  }),
);

// ─── Details (layers 2 + 3) ──────────────────────────────────────────────────

const POS_NAMES = {
  n: "noun",
  v: "verb",
  adj: "adjective",
  adv: "adverb",
  prep: "preposition",
  pron: "pronoun",
  part: "particle",
  name: "proper noun",
} as const;
const GENDER_NAMES = { m: "masculine", f: "feminine" } as const;
const NUMBER_NAMES = { s: "singular", d: "dual", p: "plural" } as const;
const VERB_FORMS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"] as const;

const keys = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const values = <T extends Record<string, string>>(o: T) => Object.values(o) as [T[keyof T], ...T[keyof T][]];

export const DetailsCompact = z.object({
  c: z.array(z.object({ s: Short, g: Short })).max(6), // clitic breakdown chips
  r: Root,
  p: Pattern,
  pm: OptionalText, // pattern meaning
  pos: z.enum(keys(POS_NAMES)),
  g: z.enum(keys(GENDER_NAMES)).optional(),
  nb: z.enum(keys(NUMBER_NAMES)).optional(),
  pl: Short.optional(), // plural
  // Only what rules can't derive; the other principal parts are generated (lib/verb).
  vb: z.object({ f: z.enum(VERB_FORMS), pa: Short, pr: Short, ms: Short }).optional(), // past, present, masdar
  fam: z.array(z.object({ v: Short, t: Translit, m: Text })).max(4), // word family
});

const VerbCore = z.object({ form: z.enum(VERB_FORMS), past: Short, present: Short, masdar: Short.optional() });

const Verb = VerbCore.extend({
  masdarAlt: Short.optional(),
  imperative: Short.optional(),
  activeParticiple: Short.optional(),
  passivePast: Short.optional(),
  passivePresent: Short.optional(),
  passiveParticiple: Short.optional(),
  table: z.array(z.object({ person: z.enum(["he", "she", "I", "they"]), form: Short })).max(4),
});

const DetailsGrammar = {
  root: RootLetters,
  pattern: Pattern,
  pos: z.enum(values(POS_NAMES)),
  gender: z.enum(values(GENDER_NAMES)).optional(),
  number: z.enum(values(NUMBER_NAMES)).optional(),
  plural: Short.optional(),
};

export const Details = z.object({
  ...DetailsGrammar,
  verb: Verb.optional(),
  clitics: z.array(z.object({ segment: Short, gloss: Short })).max(6),
  patternMeaning: OptionalText,
  family: z.array(z.object({ vocalized: Short, transliteration: Short, meaning: Text })).max(4),
});
export type Details = z.infer<typeof Details>;

export const DetailsFromAI = DetailsCompact.transform(
  (c): Details => ({
    clitics: c.c.map((x) => ({ segment: x.s, gloss: x.g })),
    root: c.r,
    pattern: c.p,
    patternMeaning: c.pm || undefined,
    pos: POS_NAMES[c.pos],
    gender: c.g && GENDER_NAMES[c.g],
    number: c.nb && NUMBER_NAMES[c.nb],
    plural: c.pl,
    verb: c.vb && withConjugation({ form: c.vb.f, past: c.vb.pa, present: c.vb.pr, masdar: c.vb.ms }, c.r),
    family: c.fam.map((f) => ({ vocalized: f.v, transliteration: f.t, meaning: f.m })),
  }),
);

/** Language-neutral half of Details (cached once per word). */
export const DetailsFacts = z.object({
  ...DetailsGrammar,
  verb: VerbCore.optional(), // generated parts are rebuilt on read
  clitics: z.array(Short).max(6),
  family: z.array(z.object({ vocalized: Short, transliteration: Short })).max(4),
});
export type DetailsFacts = z.infer<typeof DetailsFacts>;

/** Per-language half of Details (cached per language and level). */
export const DetailsText = z.object({
  clitics: z.array(Short).max(6), // glosses, same order as DetailsFacts.clitics
  patternMeaning: OptionalText,
  family: z.array(Text).max(4), // meanings, same order as DetailsFacts.family
});
export type DetailsText = z.infer<typeof DetailsText>;

/** AI translation of cached DetailsFacts into DetailsText. */
export const DetailsTextCompact = z.object({
  c: z.array(Short).max(6),
  pm: OptionalText,
  fam: z.array(Text).max(4),
});

export const DetailsTextFromAI = DetailsTextCompact.transform(
  (c): DetailsText => ({ clitics: c.c, patternMeaning: c.pm || undefined, family: c.fam }),
);

// ─── Cache entries ───────────────────────────────────────────────────────────

/** v3:facts:{type}:{normWord} */
export const FactsEntry = z.object({ word: WordFacts.optional(), details: DetailsFacts.optional() });
export type FactsEntry = z.infer<typeof FactsEntry>;

/** v3:explain:{lang}:{level}:{type}:{normWord} */
export const ExplainEntry = z.object({ word: Explanation.optional(), details: DetailsText.optional() });
export type ExplainEntry = z.infer<typeof ExplainEntry>;

// ─── API responses ───────────────────────────────────────────────────────────

export const ExplainResponse = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("word"), result: Layer1 }),
  z.object({ mode: z.literal("sentence"), result: Sentence, truncated: z.boolean() }),
  z.object({ mode: z.literal("reverse"), query: z.string(), result: Layer1 }),
]);
export type ExplainResponse = z.infer<typeof ExplainResponse>;

export const ErrorCode = z.enum(["limit", "busy", "invalid", "offline"]);
export const ErrorResponse = z.object({ code: ErrorCode, message: z.string() });
export type ErrorCode = z.infer<typeof ErrorCode>;
export type ErrorResponse = z.infer<typeof ErrorResponse>;
