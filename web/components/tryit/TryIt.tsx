"use client";

import { useState, type FormEvent } from "react";
import { hasArabic, hasQuranicMarks } from "@/lib/normalize";
import { LEVEL_OPTIONS, languageOptions } from "@/lib/options";
import { MAX_SELECTION_CHARS, type Context, type ExplainResponse, type Lang, type Level } from "@/lib/schemas";
import { explainApi, messageOf } from "./api";
import { SentenceResult } from "./SentenceResult";
import { WordResult } from "./WordResult";

const EXAMPLES = ["مَكْتَبَة", "يستخدمون", "العلم نور", "freedom"];
const NO_CONTEXT: Context = { before: "", after: "" };
const LANGS = languageOptions();

type View =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; selection: string; response: ExplainResponse };

/** Arabic: one word → word mode, more → sentence. Anything else → reverse lookup. */
function modeFor(text: string): "word" | "sentence" | "reverse" {
  if (!hasArabic(text)) return "reverse";
  return text.split(/\s+/).filter(Boolean).length > 1 ? "sentence" : "word";
}

/** The landing page's try-it box: the same three-layer result as the side panel. */
export function TryIt() {
  const [text, setText] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [level, setLevel] = useState<Level>("beginner");
  const [view, setView] = useState<View>({ status: "idle" });

  const lookup = async (selection: string, context: Context = NO_CONTEXT) => {
    const clean = selection.trim();
    if (!clean) return;
    setText(clean);
    setView({ status: "loading" });
    try {
      const response = await explainApi({ selection: clean, context, mode: modeFor(clean), level, lang, arabicType: "auto" });
      setView({ status: "done", selection: clean, response });
    } catch (e) {
      setView({ status: "error", message: messageOf(e) });
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(text);
  };
  const lookupWord = (word: string, context: Context = NO_CONTEXT) => void lookup(word, context);

  return (
    <div className="mx-auto w-full max-w-xl text-left">
      <form onSubmit={submit} className="grid gap-3">
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_SELECTION_CHARS}
            dir="auto"
            placeholder="Arabic text, or a word in any language"
            aria-label="Word or sentence to look up"
            className="min-w-0 flex-1 rounded-xl border border-gray-300 px-4 py-3 text-lg focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={view.status === "loading" || !text.trim()}
            className="rounded-xl bg-accent px-5 font-semibold text-white disabled:opacity-60"
          >
            Explain
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-gray-500">Try:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => lookupWord(ex)}
              dir="auto"
              className="rounded-full bg-accent-light px-3 py-0.5 text-accent hover:bg-accent hover:text-white"
            >
              {ex}
            </button>
          ))}
          <span className="ml-auto flex gap-2">
            <select value={level} onChange={(e) => setLevel(e.target.value as Level)} aria-label="Level" className="rounded-md border border-gray-300 px-1 py-0.5">
              {LEVEL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label="Explanation language" className="max-w-40 rounded-md border border-gray-300 px-1 py-0.5">
              {LANGS.map((o) => (
                <option key={o.value} value={o.value} suppressHydrationWarning>
                  {o.label}
                </option>
              ))}
            </select>
          </span>
        </div>
      </form>

      <div className="mt-5" aria-live="polite">
        <Result view={view} lang={lang} level={level} onLookup={lookupWord} />
      </div>
    </div>
  );
}

type ResultProps = { view: View; lang: Lang; level: Level; onLookup: (word: string, context?: Context) => void };

function Result({ view, lang, level, onLookup }: ResultProps) {
  switch (view.status) {
    case "idle":
      return null;
    case "loading":
      return (
        <div className="grid gap-2.5 rounded-xl border border-gray-200 p-4" aria-label="Loading">
          <div className="ml-auto h-10 w-1/2 animate-pulse rounded-md bg-gray-100" />
          <div className="h-3.5 animate-pulse rounded bg-gray-100" />
          <div className="h-3.5 w-2/5 animate-pulse rounded bg-gray-100" />
        </div>
      );
    case "error":
      return <p className="rounded-xl border border-red-200 bg-red-50 p-4">{view.message}</p>;
    case "done": {
      const { selection, response } = view;
      // Keyed by selection so lazy sections and the report form reset for each lookup.
      const quranic = hasQuranicMarks(selection);
      if (response.mode === "sentence") {
        return <SentenceResult key={selection} result={response.result} selection={selection} truncated={response.truncated} quranic={quranic} onLookup={onLookup} />;
      }
      return (
        <WordResult
          key={selection}
          result={response.result}
          selection={selection}
          query={response.mode === "reverse" ? response.query : undefined}
          quranic={quranic}
          lang={lang}
          level={level}
          onLookup={onLookup}
        />
      );
    }
  }
}
