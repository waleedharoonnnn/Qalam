"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Details, Lang, Level } from "@/lib/schemas";
import { detailsApi, messageOf } from "./api";
import { Ar, RootLetters, RootWord } from "./RootWord";

type Props = { word: string; lang: Lang; level: Level; onLookup: (word: string) => void };
type Load = { status: "idle" | "loading" } | { status: "done"; data: Details } | { status: "error"; message: string };

/**
 * "How it's built" and "Word family": both come from one /details call, made only
 * when either section is first opened.
 */
export function DetailsSections({ word, lang, level, onLookup }: Props) {
  const [load, setLoad] = useState<Load>({ status: "idle" });
  const started = useRef(false);

  const fetchOnce = () => {
    if (started.current) return;
    started.current = true;
    setLoad({ status: "loading" });
    detailsApi({ word, lang, level, arabicType: "auto" })
      .then((data) => setLoad({ status: "done", data }))
      .catch((e: unknown) => {
        started.current = false; // allow a retry
        setLoad({ status: "error", message: messageOf(e) });
      });
  };

  const body = (render: (d: Details) => ReactNode) => {
    switch (load.status) {
      case "idle":
        return null;
      case "loading":
        return <Skeleton />;
      case "error":
        return (
          <p className="text-sm">
            {load.message}{" "}
            <button type="button" onClick={fetchOnce} className="text-accent hover:underline">
              Try again
            </button>
          </p>
        );
      case "done":
        return render(load.data);
    }
  };

  return (
    <>
      <Section title="How it's built" onOpen={fetchOnce}>
        {body((d) => <Built d={d} />)}
      </Section>
      <Section title="Word family" onOpen={fetchOnce}>
        {body((d) => <Family d={d} onLookup={onLookup} />)}
      </Section>
    </>
  );
}

function Section({ title, onOpen, children }: { title: string; onOpen: () => void; children: ReactNode }) {
  return (
    <details
      className="group rounded-xl border border-gray-200 px-4"
      onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && onOpen()}
    >
      <summary className="cursor-pointer py-3 font-semibold text-accent group-open:mb-3 group-open:border-b group-open:border-gray-200">
        {title}
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-2" aria-label="Loading">
      <div className="h-3.5 animate-pulse rounded bg-gray-100" />
      <div className="h-3.5 w-2/5 animate-pulse rounded bg-gray-100" />
    </div>
  );
}

const Heading = ({ children }: { children: string }) => (
  <h4 className="mt-3 mb-1.5 text-xs font-semibold tracking-wide text-gray-500 uppercase">{children}</h4>
);

function Built({ d }: { d: Details }) {
  const facts: [string, ReactNode][] = [
    ["Root", d.root.length ? <RootLetters root={d.root} /> : null],
    ["Pattern", d.pattern ? <Ar>{d.pattern}</Ar> : null],
    ["Part of speech", d.pos],
    ["Gender", d.gender],
    ["Number", d.number],
    ["Plural", d.plural ? <Ar>{d.plural}</Ar> : null],
  ];
  return (
    <>
      {d.clitics.length > 1 && (
        <>
          <Heading>Parts</Heading>
          <div dir="rtl" className="flex flex-wrap gap-1.5">
            {d.clitics.map((c, i) => (
              <span key={i} className="rounded-lg bg-accent-light px-3 py-0.5 text-center">
                <Ar className="block leading-relaxed">{c.segment}</Ar>
                <small dir="auto" className="text-gray-500">
                  {c.gloss}
                </small>
              </span>
            ))}
          </div>
        </>
      )}
      <dl className="my-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1">
        {facts
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-gray-500">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {d.patternMeaning && <p className="text-sm text-gray-500">Pattern meaning: {d.patternMeaning}</p>}
      {d.verb && <Verb verb={d.verb} root={d.root} />}
    </>
  );
}

function Verb({ verb, root }: { verb: NonNullable<Details["verb"]>; root: string[] }) {
  const Row = ({ label, form }: { label: string; form: string }) => (
    <tr className="border-t border-gray-200">
      <td className="px-1.5 py-1">{label}</td>
      <td className="px-1.5 py-1 text-right">
        <RootWord vocalized={form} root={root} className="text-[22px]" />
      </td>
    </tr>
  );
  return (
    <>
      <Heading>{`Verb · Form ${verb.form}`}</Heading>
      <table className="w-full">
        <tbody>
          <Row label="Past" form={verb.past} />
          <Row label="Present" form={verb.present} />
          <Row label="Masdar" form={verb.masdar} />
          <Row label="Active participle" form={verb.activeParticiple} />
        </tbody>
      </table>
      {verb.table.length > 0 && (
        <>
          <Heading>Past tense</Heading>
          <table className="w-full">
            <tbody>
              {verb.table.map((t) => (
                <Row key={t.person} label={t.person} form={t.form} />
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

function Family({ d, onLookup }: { d: Details; onLookup: (word: string) => void }) {
  if (!d.family.length) return <p className="text-sm text-gray-500">No related words for this one.</p>;
  return (
    <div>
      {d.family.map((f) => (
        <button
          key={f.vocalized}
          type="button"
          title="Look up this word"
          onClick={() => onLookup(f.vocalized)}
          className="flex w-full items-baseline gap-3 border-t border-dashed border-gray-200 py-1.5 text-left hover:bg-gray-50"
        >
          <span>
            <span className="text-gray-500 italic">{f.transliteration}</span> · <span dir="auto">{f.meaning}</span>
          </span>
          <RootWord vocalized={f.vocalized} root={d.root} className="ml-auto text-[22px]" />
        </button>
      ))}
    </div>
  );
}
