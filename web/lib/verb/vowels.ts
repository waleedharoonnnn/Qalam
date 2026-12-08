import type { FormOneVowels } from "./formOne";
import { canonicalRadical, clusters, vowelOf, type Cluster } from "./letters";
import type { RootClass } from "./templates";

const short = (c: Cluster | undefined) => {
  const v = vowelOf(c);
  return v === "o" ? undefined : v;
};
const LONG: Record<string, "u" | "i" | "a"> = { و: "u", ي: "i", ا: "a" };

/** Reads form I's two vowels from the model's past (kataba) and present (yaktubu). */
export function formOneVowels(r: string[], cls: RootClass, past: string, present: string): FormOneVowels {
  const pa = clusters(past);
  const pr = clusters(present);
  if (pr[0]?.base !== "ي") return {};
  const is = (c: Cluster | undefined, radical: string | undefined) => c && canonicalRadical(c.base) === radical;

  switch (cls) {
    case "hollow":
      return { present: LONG[pr[2]?.base ?? ""] }; // يَقُولُ، يَبِيعُ، يَخَافُ
    case "doubled":
      return { present: short(pr[1]) }; // يَمُدُّ
    default: {
      const pastVowel = is(pa[1], r[1]) ? short(pa[1]) : undefined;
      const from = r[0] === "و" ? 1 : 2; // يَجِدُ drops its و
      const i = pr.findIndex((c, j) => j >= from && is(c, r[1]));
      return { past: pastVowel, present: i > 0 ? short(pr[i]) : undefined };
    }
  }
}
