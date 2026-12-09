import { clusters, DAMMA, join, KASRA, SUKUN, vowelOf, type Cluster, type Vowel } from "./letters";

/** Spelling rules applied after a template is filled: hamza seats, then long-vowel cleanups. */
export function spell(word: string): string {
  const cs = clusters(word);
  cs.forEach((c, i) => {
    if (c.base === "ء") c.base = hamzaSeat(cs, i);
  });
  return cleanup(join(cs));
}

/** Previous sound for seating a hamza: a short vowel, sukun, or a long vowel (ā ī ū). */
function before(cs: Cluster[], i: number): Vowel | "ā" | "ī" | "ū" | undefined {
  const p = cs[i - 1];
  if (!p) return undefined;
  const v = vowelOf(p);
  if (v) return v;
  const pp = vowelOf(cs[i - 2]);
  if (p.base === "ا") return "ā";
  if (p.base === "ي" && pp === "i") return "ī";
  if (p.base === "و" && pp === "u") return "ū";
  return "o";
}

function hamzaSeat(cs: Cluster[], i: number): string {
  const own = vowelOf(cs[i]);
  if (i === 0) return own === "i" ? "إ" : "أ";
  const prev = before(cs, i);

  if (i === cs.length - 1) {
    if (prev === "i") return "ئ";
    if (prev === "u") return "ؤ";
    if (prev === "a") return "أ";
    return "ء"; // after sukun or a long vowel
  }
  if (prev === "ā" || prev === "ū") return own === "i" ? "ئ" : own === "u" ? "ؤ" : "ء";
  if (prev === "ī" || own === "i" || prev === "i") return "ئ";
  if (own === "u" || prev === "u") return "ؤ";
  if (own === "a" || prev === "a") return "أ";
  return "ء";
}

function cleanup(word: string): string {
  return word
    .replace(/أَأْ/g, "آ") // آمَنَ
    .replace(/إِ[أئ]\u0652/g, "إِي") // إِيمَان
    .replace(/أُ[أؤ]\u0652/g, "أُو") // أُومِنَ
    .replace(new RegExp(`${KASRA}و${SUKUN}`, "g"), `${KASRA}ي`) // إِيجَاد (from إِوْجَاد)
    .replace(new RegExp(`${DAMMA}و${SUKUN}`, "g"), `${DAMMA}و`) // يُوجِدُ: long ū needs no sukun
    .replace(new RegExp(`${KASRA}ي${SUKUN}`, "g"), `${KASRA}ي`)
    .replace(/يَى$/, "يَا") // أَحْيَا
    .normalize("NFC");
}
