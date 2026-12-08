"use client";

import type { Lang, Layer1, Level } from "@/lib/schemas";
import { AudioButton } from "./AudioButton";
import { DetailsSections } from "./DetailsSections";
import { Report } from "./Report";
import { Ar, RootWord } from "./RootWord";

export const QURANIC_LINE = "Word meaning only; for tafsir consult scholars.";

type Props = {
  result: Layer1;
  /** The text that was looked up. */
  selection: string;
  /** Set for reverse lookups: the result is the Arabic for this query. */
  query?: string;
  quranic: boolean;
  lang: Lang;
  level: Level;
  onLookup: (word: string) => void;
};

/** Layer 1 (headword, transliteration, meaning, audio, also possible) + layers 2 and 3. */
export function WordResult({ result, selection, query, quranic, lang, level, onLookup }: Props) {
  return (
    <div className="grid gap-3">
      <article className="rounded-xl border border-gray-200 p-4">
        {query && <p className="text-sm text-gray-500">“{query}” in Arabic</p>}
        <div className="flex items-center gap-1">
          <AudioButton vocalized={result.vocalized} />
          <RootWord vocalized={result.vocalized} root={result.root} className="ml-auto text-[34px] leading-relaxed" />
        </div>
        <div className="text-gray-500 italic">{result.transliteration}</div>
        <p dir="auto" className="mt-1 text-base">
          {result.meaning}
        </p>
        {result.note && (
          <p dir="auto" className="mt-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
            {result.note}
          </p>
        )}
        {quranic && <p className="mt-2 text-xs text-gray-500">{QURANIC_LINE}</p>}
      </article>

      {result.alternatives.length > 0 && (
        <section className="rounded-xl border border-gray-200 p-4">
          <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-gray-500 uppercase">
            {query ? "Other options" : "Also possible"}
          </h3>
          {result.alternatives.map((a) => (
            <div key={a.vocalized} className="flex items-baseline gap-3 border-t border-dashed border-gray-200 py-1">
              <span>
                <span className="text-gray-500 italic">{a.transliteration}</span> · <span dir="auto">{a.meaning}</span>
              </span>
              <Ar className="ml-auto">{a.vocalized}</Ar>
            </div>
          ))}
        </section>
      )}

      {/* Details are about the Arabic word: the selection itself, or the answer of a reverse lookup. */}
      <DetailsSections word={query ? result.vocalized : selection} lang={lang} level={level} onLookup={onLookup} />
      <Report word={selection} answer={`${result.vocalized} (${result.transliteration}): ${result.meaning}`} />
    </div>
  );
}
