// Shared with /extension. Splits a vocalized word into runs so root letters can be drawn in the accent color.

export type Run = { text: string; root: boolean };

const DIACRITIC = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;
const HAMZA = "ءأإآؤئٱا";
const WEAK = "اويىؤئ";

/** Root letters may surface as a different hamza seat or long vowel (قول → قال). */
function matches(rootLetter: string, letter: string): boolean {
  if (rootLetter === letter) return true;
  if (HAMZA.includes(rootLetter) && HAMZA.includes(letter)) return true;
  return WEAK.includes(rootLetter) && WEAK.includes(letter);
}

/** Letters with their following diacritics, e.g. "كَ" "تَ" "بَ". */
function clusters(word: string): string[] {
  const out: string[] = [];
  for (const ch of word) {
    if (DIACRITIC.test(ch) && out.length) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

const base = (cluster: string) => cluster[0] ?? "";

/**
 * Marks the first in-order match of each root letter. The article ال is skipped so
 * a hamza/alif root letter isn't matched against it. Unmatched root letters are ignored.
 */
export function rootRuns(vocalized: string, root: string[]): Run[] {
  const cs = clusters(vocalized);
  const marked = new Array<boolean>(cs.length).fill(false);
  const bases = cs.map(base);
  let start = bases[0] === "ا" && bases[1] === "ل" && cs.length > 4 ? 2 : 0;
  for (const letter of root) {
    for (let i = start; i < cs.length; i++) {
      if (matches(letter, bases[i] ?? "")) {
        marked[i] = true;
        start = i + 1;
        break;
      }
    }
  }
  const runs: Run[] = [];
  cs.forEach((text, i) => {
    const root = Boolean(marked[i]);
    const last = runs[runs.length - 1];
    if (last && last.root === root) last.text += text;
    else runs.push({ text, root });
  });
  return runs;
}
