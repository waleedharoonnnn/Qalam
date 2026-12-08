// Principal-part templates for forms II–X, by root class (notation: see dsl.ts).
// Form I depends on its vowels and is built in formOne.ts. A missing class entry
// falls back to "sound"; null means the part doesn't exist or isn't generated.

export type Part = "past" | "p3fs" | "p1s" | "p3mp" | "pres" | "imp" | "ap" | "ppast" | "ppres" | "pp" | "masdar";
export type Parts = Record<Part, string | null>;
export type RootClass = "sound" | "hollow" | "defective" | "doubled";
export type DerivedForm = "II" | "III" | "IV" | "V" | "VI" | "VII" | "VIII" | "IX" | "X";

const NO_PASSIVE = { ppast: null, ppres: null, pp: null };

const SOUND: Record<DerivedForm, Parts> = {
  II: { past: "1a2~a3a", p3fs: "1a2~a3ato", p1s: "1a2~a3otu", p3mp: "1a2~a3uwā", pres: "yu1a2~i3u", imp: "1a2~i3o", ap: "mu1a2~i3", ppast: "1u2~i3a", ppres: "yu1a2~a3u", pp: "mu1a2~a3", masdar: "ta1o2iy3" },
  III: { past: "1aā2a3a", p3fs: "1aā2a3ato", p1s: "1aā2a3otu", p3mp: "1aā2a3uwā", pres: "yu1aā2i3u", imp: "1aā2i3o", ap: "mu1aā2i3", ppast: "1uw2i3a", ppres: "yu1aā2a3u", pp: "mu1aā2a3", masdar: "mu1aā2a3ah" },
  IV: { past: "'a1o2a3a", p3fs: "'a1o2a3ato", p1s: "'a1o2a3otu", p3mp: "'a1o2a3uwā", pres: "yu1o2i3u", imp: "'a1o2i3o", ap: "mu1o2i3", ppast: "'u1o2i3a", ppres: "yu1o2a3u", pp: "mu1o2a3", masdar: "'i1o2aā3" },
  V: { past: "ta1a2~a3a", p3fs: "ta1a2~a3ato", p1s: "ta1a2~a3otu", p3mp: "ta1a2~a3uwā", pres: "yata1a2~a3u", imp: "ta1a2~a3o", ap: "muta1a2~i3", ppast: "tu1u2~i3a", ppres: "yuta1a2~a3u", pp: "muta1a2~a3", masdar: "ta1a2~u3" },
  VI: { past: "ta1aā2a3a", p3fs: "ta1aā2a3ato", p1s: "ta1aā2a3otu", p3mp: "ta1aā2a3uwā", pres: "yata1aā2a3u", imp: "ta1aā2a3o", ap: "muta1aā2i3", ppast: "tu1uw2i3a", ppres: "yuta1aā2a3u", pp: "muta1aā2a3", masdar: "ta1aā2u3" },
  VII: { past: "āino1a2a3a", p3fs: "āino1a2a3ato", p1s: "āino1a2a3otu", p3mp: "āino1a2a3uwā", pres: "yano1a2i3u", imp: "āino1a2i3o", ap: "muno1a2i3", ...NO_PASSIVE, masdar: "āino1i2aā3" },
  VIII: { past: "āiXa2a3a", p3fs: "āiXa2a3ato", p1s: "āiXa2a3otu", p3mp: "āiXa2a3uwā", pres: "yaXa2i3u", imp: "āiXa2i3o", ap: "muXa2i3", ppast: "āuXu2i3a", ppres: "yuXa2a3u", pp: "muXa2a3", masdar: "āiXi2aā3" },
  IX: { past: "āi1o2a3~a", p3fs: "āi1o2a3~ato", p1s: "āi1o2a3a3otu", p3mp: "āi1o2a3~uwā", pres: "ya1o2a3~u", imp: "āi1o2a3~a", ap: "mu1o2a3~", ...NO_PASSIVE, masdar: "āi1o2i3aā3" },
  X: { past: "āisota1o2a3a", p3fs: "āisota1o2a3ato", p1s: "āisota1o2a3otu", p3mp: "āisota1o2a3uwā", pres: "yasota1o2i3u", imp: "āisota1o2i3o", ap: "musota1o2i3", ppast: "āusotu1o2i3a", ppres: "yusota1o2a3u", pp: "musota1o2a3", masdar: "āisoti1o2aā3" },
};

/** Middle root letter و/ي (قام، باع). Forms II, III, V, VI, IX behave as sound. */
const HOLLOW: Partial<Record<DerivedForm, Parts>> = {
  IV: { past: "'a1aā3a", p3fs: "'a1aā3ato", p1s: "'a1a3otu", p3mp: "'a1aā3uwā", pres: "yu1iy3u", imp: "'a1i3o", ap: "mu1iy3", ppast: "'u1iy3a", ppres: "yu1aā3u", pp: "mu1aā3", masdar: "'i1aā3ah" },
  VII: { past: "āino1aā3a", p3fs: "āino1aā3ato", p1s: "āino1a3otu", p3mp: "āino1aā3uwā", pres: "yano1aā3u", imp: "āino1a3o", ap: "muno1aā3", ...NO_PASSIVE, masdar: "āino1iyaā3" },
  VIII: { past: "āiXaā3a", p3fs: "āiXaā3ato", p1s: "āiXa3otu", p3mp: "āiXaā3uwā", pres: "yaXaā3u", imp: "āiXa3o", ap: "muXaā3", ppast: "āuXiy3a", ppres: "yuXaā3u", pp: "muXaā3", masdar: "āiXiyaā3" },
  X: { past: "āisota1aā3a", p3fs: "āisota1aā3ato", p1s: "āisota1a3otu", p3mp: "āisota1aā3uwā", pres: "yasota1iy3u", imp: "āisota1i3o", ap: "musota1iy3", ppast: "āusotu1iy3a", ppres: "yusota1aā3u", pp: "musota1aā3", masdar: "āisoti1aā3ah" },
};

/** Last root letter و/ي (أعطى، اشترى). */
const DEFECTIVE: Partial<Record<DerivedForm, Parts>> = {
  II: { past: "1a2~aY", p3fs: "1a2~ato", p1s: "1a2~ayotu", p3mp: "1a2~awoā", pres: "yu1a2~iy", imp: "1a2~i", ap: "mu1a2~N", ppast: "1u2~iya", ppres: "yu1a2~aY", pp: "mu1a2~MY", masdar: "ta1o2iyah" },
  III: { past: "1aā2aY", p3fs: "1aā2ato", p1s: "1aā2ayotu", p3mp: "1aā2awoā", pres: "yu1aā2iy", imp: "1aā2i", ap: "mu1aā2N", ppast: "1uw2iya", ppres: "yu1aā2aY", pp: "mu1aā2MY", masdar: "mu1aā2aāh" },
  IV: { past: "'a1o2aY", p3fs: "'a1o2ato", p1s: "'a1o2ayotu", p3mp: "'a1o2awoā", pres: "yu1o2iy", imp: "'a1o2i", ap: "mu1o2N", ppast: "'u1o2iya", ppres: "yu1o2aY", pp: "mu1o2MY", masdar: "'i1o2aā'" },
  V: { past: "ta1a2~aY", p3fs: "ta1a2~ato", p1s: "ta1a2~ayotu", p3mp: "ta1a2~awoā", pres: "yata1a2~aY", imp: "ta1a2~a", ap: "muta1a2~N", ppast: "tu1u2~iya", ppres: "yuta1a2~aY", pp: "muta1a2~MY", masdar: "ta1a2~N" },
  VI: { past: "ta1aā2aY", p3fs: "ta1aā2ato", p1s: "ta1aā2ayotu", p3mp: "ta1aā2awoā", pres: "yata1aā2aY", imp: "ta1aā2a", ap: "muta1aā2N", ppast: "tu1uw2iya", ppres: "yuta1aā2aY", pp: "muta1aā2MY", masdar: "ta1aā2N" },
  VII: { past: "āino1a2aY", p3fs: "āino1a2ato", p1s: "āino1a2ayotu", p3mp: "āino1a2awoā", pres: "yano1a2iy", imp: "āino1a2i", ap: "muno1a2N", ...NO_PASSIVE, masdar: "āino1i2aā'" },
  VIII: { past: "āiXa2aY", p3fs: "āiXa2ato", p1s: "āiXa2ayotu", p3mp: "āiXa2awoā", pres: "yaXa2iy", imp: "āiXa2i", ap: "muXa2N", ppast: "āuXu2iya", ppres: "yuXa2aY", pp: "muXa2MY", masdar: "āiXi2aā'" },
  X: { past: "āisota1o2aY", p3fs: "āisota1o2ato", p1s: "āisota1o2ayotu", p3mp: "āisota1o2awoā", pres: "yasota1o2iy", imp: "āisota1o2i", ap: "musota1o2N", ppast: "āusotu1o2iya", ppres: "yusota1o2aY", pp: "musota1o2MY", masdar: "āisoti1o2aā'" },
};

/** Second and third root letters the same (أحبّ، استمرّ). Forms II and V behave as sound. */
const DOUBLED: Partial<Record<DerivedForm, Parts>> = {
  III: { past: "1aā2~a", p3fs: "1aā2~ato", p1s: "1aā2a3otu", p3mp: "1aā2~uwā", pres: "yu1aā2~u", imp: "1aā2~a", ap: "mu1aā2~", ...NO_PASSIVE, masdar: "mu1aā2~ah" },
  IV: { past: "'a1a2~a", p3fs: "'a1a2~ato", p1s: "'a1o2a3otu", p3mp: "'a1a2~uwā", pres: "yu1i2~u", imp: "'a1i2~a", ap: "mu1i2~", ppast: "'u1i2~a", ppres: "yu1a2~u", pp: "mu1a2~", masdar: "'i1o2aā3" },
  VI: { past: "ta1aā2~a", p3fs: "ta1aā2~ato", p1s: "ta1aā2a3otu", p3mp: "ta1aā2~uwā", pres: "yata1aā2~u", imp: "ta1aā2~a", ap: "muta1aā2~", ...NO_PASSIVE, masdar: "ta1aā2u3" },
  VII: { past: "āino1a2~a", p3fs: "āino1a2~ato", p1s: "āino1a2a3otu", p3mp: "āino1a2~uwā", pres: "yano1a2~u", imp: "āino1a2~a", ap: "muno1a2~", ...NO_PASSIVE, masdar: "āino1i2aā3" },
  VIII: { past: "āiXa2~a", p3fs: "āiXa2~ato", p1s: "āiXa2a3otu", p3mp: "āiXa2~uwā", pres: "yaXa2~u", imp: "āiXa2~a", ap: "muXa2~", ppast: "āuXu2~a", ppres: "yuXa2~u", pp: "muXa2~", masdar: "āiXi2aā3" },
  X: { past: "āisota1a2~a", p3fs: "āisota1a2~ato", p1s: "āisota1o2a3otu", p3mp: "āisota1a2~uwā", pres: "yasota1i2~u", imp: "āisota1i2~a", ap: "musota1i2~", ppast: "āusotu1i2~a", ppres: "yusota1a2~u", pp: "musota1a2~", masdar: "āisoti1o2aā3" },
};

const BY_CLASS: Record<Exclude<RootClass, "sound">, Partial<Record<DerivedForm, Parts>>> = {
  hollow: HOLLOW,
  defective: DEFECTIVE,
  doubled: DOUBLED,
};

/** Templates for a derived form; null where the combination isn't supported (e.g. IX of a weak root). */
export function derivedTemplates(form: DerivedForm, cls: RootClass): Parts | null {
  if (cls === "sound") return SOUND[form];
  if (form === "IX" && cls !== "hollow") return null; // اسودّ keeps its و, so hollow IX is sound
  return BY_CLASS[cls][form] ?? SOUND[form];
}
