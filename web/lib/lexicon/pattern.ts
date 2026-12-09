// Wazn by rule: the word with its root letters replaced by ف ع ل (ل again for a 4th letter).

const DIACRITIC = /[\u064B-\u065F\u0670]/;
const HAMZA = "ءأإآؤئ";
const PATTERN_LETTERS = ["ف", "ع", "ل", "ل"];

const same = (root: string, letter: string) => root === letter || (HAMZA.includes(root) && HAMZA.includes(letter));

/**
 * Only for roots without weak letters: when و/ي is a root letter it often surfaces as a
 * long vowel (قال، مبيع) and a letter-for-letter mapping would give a wrong pattern.
 * Returns "" when it can't map every root letter.
 */
export function patternOf(word: string, root: string[]): string {
  if (root.length < 3 || root.some((r) => r === "و" || r === "ي" || r === "ا")) return "";
  const clusters: { base: string; marks: string }[] = [];
  for (const ch of word.normalize("NFC").replace(/\u0670/g, "ا")) {
    const last = clusters[clusters.length - 1];
    if (DIACRITIC.test(ch) && last) last.marks += ch;
    else clusters.push({ base: ch, marks: "" });
  }
  let from = 0;
  for (const [i, letter] of root.entries()) {
    const at = clusters.findIndex((c, j) => j >= from && same(letter, c.base));
    if (at < 0) return "";
    clusters[at]!.base = PATTERN_LETTERS[i]!;
    from = at + 1;
  }
  return clusters.map((c) => c.base + c.marks).join("").normalize("NFC");
}

/** Drops a final case vowel or tanwin (كِتَابُ → كِتَاب). */
export const withoutCaseEnding = (word: string) => word.normalize("NFC").replace(/[\u064B-\u0650]+$/, "");
