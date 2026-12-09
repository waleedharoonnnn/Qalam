import { z } from "zod";

// web/data/quran.json, built from the Quranic Arabic Corpus by scripts/build-quran.ts.

const Pos = z.enum(["n", "v", "adj", "adv", "prep", "pron", "part", "name"]);

/** One distinct reading of a word as it appears in the Quran. */
export const QuranAnalysis = z.object({
  v: z.string(), // vocalized word, Uthmani spelling
  s: z.array(z.string()).min(1), // segments: prefixes, stem, suffixes
  st: z.number().int().min(0), // index of the stem in s
  l: z.number().int().min(-1), // lemma index, -1 for none
  p: Pos,
  g: z.enum(["m", "f"]).optional(),
  nb: z.enum(["s", "d", "p"]).optional(),
  vb: z.string().optional(), // key into verbs, for verbs, participles and masdars
  n: z.number().int().min(1), // occurrences
  x: z.array(z.string()), // context signatures "prev|next"
});
export type QuranAnalysis = z.infer<typeof QuranAnalysis>;

export const QuranData = z.object({
  analyses: z.array(QuranAnalysis),
  keys: z.record(z.string(), z.array(z.number().int())), // looseKey → analyses, most frequent first
  coarse: z.record(z.string(), z.array(z.number().int())), // coarseKey → analyses
  lemmas: z.array(z.tuple([z.string(), z.string(), Pos, z.number().int(), z.string()])), // lemma, root, pos, count, plural ("" if none)
  roots: z.record(z.string(), z.array(z.number().int())), // root → lemmas, most frequent first
  verbs: z.record(
    z.string(),
    z.object({
      form: z.enum(["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]),
      past: z.string(),
      present: z.string(),
      masdar: z.string().optional(),
    }),
  ),
});
export type QuranData = z.infer<typeof QuranData>;
