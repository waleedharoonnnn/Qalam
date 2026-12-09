import { z } from "zod";

// web/data/msa.json, built from Wiktionary (via kaikki.org) by scripts/build-msa.ts.

const Form = z.enum(["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]);

/** One dictionary headword. Vocalized strings; "" when unknown. */
export const MsaEntry = z.object({
  v: z.string(), // headword (past "he did" for verbs)
  p: z.enum(["n", "v", "adj", "adv", "name"]),
  r: z.string(), // root letters, no spaces
  g: z.enum(["m", "f", ""]),
  pl: z.string(), // plural
  f: z.string(), // feminine (adjectives)
  vb: z.object({ form: Form, present: z.string(), masdar: z.string() }).optional(),
});
export type MsaEntry = z.infer<typeof MsaEntry>;

/** How an indexed spelling relates to its entry. */
export const KINDS = ["lemma", "plural", "feminine", "present"] as const;
export type Kind = (typeof KINDS)[number];

export const MsaData = z.object({
  entries: z.array(MsaEntry),
  index: z.record(z.string(), z.array(z.tuple([z.number().int(), z.number().int().min(0).max(3)]))), // bare spelling → [entry, kind]
  roots: z.record(z.string(), z.array(z.number().int())), // root → entries, most common first
});
export type MsaData = z.infer<typeof MsaData>;
