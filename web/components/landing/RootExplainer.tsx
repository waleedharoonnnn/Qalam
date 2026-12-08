import { RootWord } from "../tryit/RootWord";

const ROOT = ["ك", "ت", "ب"];

const WORDS = [
  { word: "كِتَاب", translit: "kitāb", meaning: "book", pattern: "فِعَال", patternMeaning: "a thing (here: the written thing)" },
  { word: "كَاتِب", translit: "kātib", meaning: "writer", pattern: "فَاعِل", patternMeaning: "the one who does it" },
  { word: "مَكْتَبَة", translit: "maktaba", meaning: "library", pattern: "مَفْعَلَة", patternMeaning: "the place where it happens" },
];

/** ك ت ب + three patterns → three words, root letters in the accent color. */
export function RootExplainer() {
  return (
    <div className="grid gap-8">
      <div className="text-center">
        <p dir="rtl" lang="ar" className="font-arabic text-5xl font-bold tracking-[.4em] text-accent">
          {ROOT.join(" ")}
        </p>
        <p className="mt-2 text-gray-600">The root: the idea of writing</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {WORDS.map((w) => (
          <div key={w.word} className="rounded-xl border border-gray-200 p-5 text-center">
            <RootWord vocalized={w.word} root={ROOT} className="text-4xl leading-relaxed" />
            <p className="mt-1 text-gray-500 italic">{w.translit}</p>
            <p className="font-semibold">{w.meaning}</p>
            <p className="mt-3 border-t border-gray-100 pt-3 text-sm text-gray-600">
              Pattern{" "}
              <span dir="rtl" lang="ar" className="font-arabic text-[22px]">
                {w.pattern}
              </span>
              <br />
              {w.patternMeaning}
            </p>
          </div>
        ))}
      </div>
      <p className="mx-auto max-w-xl text-center text-gray-600">
        Most Arabic words are a three-letter <strong>root</strong> poured into a <strong>pattern</strong>. Learn the root
        once and you can guess dozens of words. Qalam shows you both for every word you highlight.
      </p>
    </div>
  );
}
