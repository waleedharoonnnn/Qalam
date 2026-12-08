"use client";

import type { Context, Sentence } from "@/lib/schemas";
import { Report } from "./Report";
import { RootWord } from "./RootWord";
import { QURANIC_LINE } from "./WordResult";

type Props = {
  result: Sentence;
  selection: string;
  truncated: boolean;
  quranic: boolean;
  onLookup: (word: string, context: Context) => void;
};

/** Natural translation, then every word; clicking a word opens its own result. */
export function SentenceResult({ result, selection, truncated, quranic, onLookup }: Props) {
  const surfaces = result.words.map((w) => w.surface);
  const open = (i: number) =>
    onLookup(surfaces[i] ?? "", { before: surfaces.slice(0, i).join(" "), after: surfaces.slice(i + 1).join(" ") });

  return (
    <div className="grid gap-3">
      {truncated && (
        <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">Only the first 30 words are explained.</p>
      )}
      <article className="rounded-xl border border-gray-200 p-4">
        <p dir="auto" className="text-base">
          {result.translation}
        </p>
        {quranic && <p className="mt-2 text-xs text-gray-500">{QURANIC_LINE}</p>}
      </article>
      <section className="rounded-xl border border-gray-200 p-4">
        <p className="mb-1 text-xs text-gray-500">Tap a word to see how it&apos;s built.</p>
        {result.words.map((w, i) => (
          <button
            key={i}
            type="button"
            onClick={() => open(i)}
            className="grid w-full grid-cols-[1fr_auto] gap-x-3 border-t border-gray-200 px-0.5 py-2 text-left hover:bg-gray-50"
          >
            <span dir="auto">{w.meaning}</span>
            <RootWord vocalized={w.vocalized} root={w.root} className="row-span-2 text-[22px]" />
            <span className="text-xs text-gray-500">{w.role}</span>
          </button>
        ))}
      </section>
      <Report word={selection} answer={result.translation} />
    </div>
  );
}
