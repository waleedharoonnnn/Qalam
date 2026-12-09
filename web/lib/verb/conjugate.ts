import { expand, formEightCluster } from "./dsl";
import { formOneTemplates } from "./formOne";
import { canonicalRadical, skeleton } from "./letters";
import { spell } from "./orthography";
import { derivedTemplates, type DerivedForm, type Part, type Parts, type RootClass } from "./templates";
import { formOneVowels } from "./vowels";

export type VerbForm = "I" | DerivedForm;
export type Conjugated = Record<Part, string | undefined>;

const WEAK = ["و", "ي"];

function classify([r1, r2, r3]: [string, string, string]): RootClass | null {
  if (r2 === r3) return WEAK.includes(r2) ? null : "doubled"; // حَيِيَ: leave to the model
  if (WEAK.includes(r3)) return "defective";
  if (WEAK.includes(r2) || r2 === "ا") return r1 === "و" ? null : "hollow";
  return "sound";
}

/** Forms where the middle root letter is written, so an unknown و/ي (root given as ق ا ل) can't be spelled. */
const SHOWS_MIDDLE: VerbForm[] = ["II", "III", "V", "VI", "IX"];

/**
 * All principal parts of a verb from its root and form, or null when this verb is
 * outside the rules here. As a safety check the generated past and present must match
 * the given ones; if they don't, nothing generated is shown. One of the two is enough
 * for a derived form (II–X); form I reads its vowels from both.
 */
export function conjugate(root: string[], form: VerbForm, past?: string, present?: string): Conjugated | null {
  if (root.length !== 3 || (past === undefined && present === undefined)) return null; // quadriliteral roots: not covered
  const r = root.map(canonicalRadical) as [string, string, string];
  if (r[0] === "ا") r[0] = "ء"; // a root never starts with a long vowel: it's a hamza
  if (r[2] === "ا") return null; // final ا could be و، ي or ء
  const cls = classify(r);
  if (!cls) return null;

  let templates: Parts | null;
  if (form === "I") templates = present ? formOneTemplates(r, cls, formOneVowels(r, cls, past ?? "", present)) : null;
  else if (r[1] === "ا" && SHOWS_MIDDLE.includes(form)) templates = null;
  else templates = derivedTemplates(form, cls);
  if (!templates) return null;

  const slots = { "1": r[0], "2": r[1], "3": r[2], X: formEightCluster(r[0]) };
  const out = {} as Conjugated;
  for (const [part, t] of Object.entries(templates) as [Part, string | null][]) {
    const raw = t === null ? null : expand(t, slots);
    out[part] = raw === null ? undefined : spell(raw);
  }

  const verified =
    out.past !== undefined &&
    out.pres !== undefined &&
    (past === undefined || skeleton(out.past) === skeleton(past)) &&
    (present === undefined || skeleton(out.pres) === skeleton(present));
  return verified ? out : null;
}
