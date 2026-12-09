/// <reference types="node" />
/**
 * Builds data/msa.json from Wiktionary's Arabic entries (CC BY-SA 4.0; see data/README.md).
 *   npm run build:msa -w web -- path/to/kaikki.org-dictionary-Arabic.jsonl.gz
 * Source: https://kaikki.org/dictionary/Arabic/ (Wiktextract). Run build:quran first:
 * Quran word counts are used to rank word families.
 */
import { createReadStream, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import { MsaData, type MsaEntry } from "../lib/lexicon/msaData";
import { normalizeArabic } from "../lib/normalize";
import { conjugate, type VerbForm } from "../lib/verb/conjugate";

type Form = { form: string; tags?: string[]; source?: string };
type Raw = {
  pos: string;
  word: string;
  head_templates?: { name: string; args?: Record<string, string> }[];
  forms?: Form[];
  senses?: { form_of?: unknown; categories?: { name: string }[] }[];
  categories?: { name: string }[];
  etymology_templates?: { name: string; args?: Record<string, string> }[];
};

const POS: Record<string, MsaEntry["p"]> = { noun: "n", verb: "v", adj: "adj", adv: "adv", name: "name" };
const FORMS: VerbForm[] = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const ARABIC = /[\u0621-\u064A]/;
const SHADDA = "\u0651";

const nfc = (s: string) => s.normalize("NFC").trim();
const headForms = (e: Raw) => (e.forms ?? []).filter((f) => !f.source && ARABIC.test(f.form));
const tagged = (e: Raw, tag: string) => headForms(e).find((f) => f.tags?.includes(tag))?.form;

/** First plural, preferring a broken plural (مَدَارِس) over a sound one (مَدْرَسَات) when both are listed. */
function pluralOf(e: Raw): string {
  const all = headForms(e).filter((f) => f.tags?.includes("plural")).map((f) => f.form);
  const sound = (w: string) => /(ات|ون|ين)$/.test(w.replace(/[\u064B-\u0652]/g, ""));
  return all.find((w) => !sound(w)) ?? all[0] ?? "";
}

/**
 * Root from the entry's own etymology section, else from the root categories. Categories
 * are page-wide (قال "say" and قال "nap" share a page), so they only count when unambiguous.
 */
function rootOf(e: Raw): string {
  const clean = (r: string) => r.replace(/[^\u0621-\u064A]/g, "");
  const tpl = e.etymology_templates?.find((t) => t.name === "ar-rootbox" || t.name === "ar-root")?.args?.["1"];
  if (tpl) return clean(tpl);
  const cats = [...(e.categories ?? []), ...(e.senses ?? []).flatMap((s) => s.categories ?? [])];
  const roots = new Set(cats.map((c) => /belonging to the root (.+)$/.exec(c.name)?.[1]).filter((r): r is string => Boolean(r)).map(clean));
  return roots.size === 1 ? [...roots][0]! : "";
}

/** Letters of a vocalized word with shadda written out as a doubled letter. */
function letters(word: string): string[] {
  const out: string[] = [];
  for (const ch of normalizeArabic(word.replace(new RegExp(`(.)${SHADDA}`, "g"), "$1$1")).replace(/[^\u0621-\u064A]/g, "")) out.push(ch);
  return out;
}

/** Root letters left after removing a verb form's added letters. */
function radicals(form: VerbForm, l: string[]): string[] {
  const drop = (...idx: number[]) => l.filter((_, i) => !idx.includes(i));
  switch (form) {
    case "I": return l;
    case "II": return drop(2);
    case "III": return drop(1);
    case "IV": return l[0] === "ا" || l[0] === "أ" ? l.slice(1) : l;
    case "V": return drop(0, 3);
    case "VI": return drop(0, 2);
    case "VII": return l.slice(2);
    case "VIII": return drop(0, 2);
    case "IX": return drop(0, l.length - 1);
    case "X": return l.slice(3);
  }
}

/**
 * Candidate roots, likeliest first: a long vowel may stand for و or ي (the present tense
 * tells which: يَبِيعُ → ي، يَقُولُ → و), and a 2-letter remainder for a doubled or hollow root.
 */
function candidates(r: string[], present: string[]): string[][] {
  const middle = present[2] === "ي" ? ["ي", "و"] : ["و", "ي"];
  const weak = (c: string, i: number) => (c === "ا" ? (i === 1 ? middle : ["و", "ي"]) : c === "ى" ? ["ي", "و"] : [c]);
  if (r.length === 3) return weak(r[0]!, 0).flatMap((a) => weak(r[1]!, 1).flatMap((b) => weak(r[2]!, 2).map((c) => [a, b, c])));
  if (r.length === 2) {
    const [a, b] = r as [string, string];
    return [[a, b, b], [a, middle[0]!, b], [a, middle[1]!, b], [a, b, "و"], [a, b, "ي"], ["و", a, b]];
  }
  return [];
}

/** Root of a verb found by trying candidates against the conjugation engine. */
function deriveRoot(form: VerbForm, past: string, present: string): string {
  const base = radicals(form, letters(past));
  const extra = form === "VIII" && base[0] === "ت" ? [["و", ...base.slice(1)], ["ي", ...base.slice(1)]] : []; // اتّصل
  for (const c of [...candidates(base, letters(present)), ...extra]) {
    if (conjugate(c, form, past, present)) return c.join("");
  }
  return "";
}

async function* entries(file: string): AsyncGenerator<Raw> {
  const rl = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of rl) yield JSON.parse(line) as Raw;
}

type Built = MsaEntry & { senses: number };

async function build(file: string): Promise<MsaData> {
  const byKey = new Map<string, Built>();
  const derivedRoot = new Map<string, string>(); // vocalized masdar/participle → its verb's root

  for await (const e of entries(file)) {
    const p = POS[e.pos];
    const head = e.head_templates?.[0]?.name ?? "";
    if (!p || !head.startsWith("ar-") || head.includes("form")) continue;
    if ((e.senses ?? []).length > 0 && (e.senses ?? []).every((s) => s.form_of)) continue;

    const canonical = headForms(e).find((f) => f.tags?.includes("canonical"));
    const v = nfc(canonical?.form ?? (ARABIC.test(e.head_templates?.[0]?.args?.["1"] ?? "") ? e.head_templates![0]!.args!["1"]! : e.word));
    if (!ARABIC.test(v) || /\s/.test(v)) continue;
    const tags = canonical?.tags ?? [];
    let r = rootOf(e);
    let vb: MsaEntry["vb"];

    if (p === "v") {
      const form = FORMS[["form-i", "form-ii", "form-iii", "form-iv", "form-v", "form-vi", "form-vii", "form-viii", "form-ix", "form-x"].findIndex((t) => tags.includes(t))];
      const present = tagged(e, "non-past");
      if (!form || !present) continue; // quadriliteral or incomplete
      vb = { form, present: nfc(present), masdar: nfc(tagged(e, "noun-from-verb") ?? "") };
      if (!r || !conjugate([...r], form, v, present)) r = deriveRoot(form, v, present) || r;
      if (r) {
        for (const f of e.forms ?? []) {
          if (f.tags?.includes("noun-from-verb") || f.tags?.includes("participle")) derivedRoot.set(nfc(f.form), r);
        }
      }
    }

    const entry: Built = {
      v,
      p,
      r,
      g: tags.includes("feminine") ? "f" : tags.includes("masculine") ? "m" : "",
      pl: nfc(pluralOf(e)),
      f: p === "adj" ? nfc(headForms(e).find((x) => x.tags?.includes("feminine") && !x.tags.includes("canonical"))?.form ?? "") : "",
      ...(vb ? { vb } : {}),
      senses: (e.senses ?? []).length,
    };
    const key = `${v}|${p}|${vb?.present ?? ""}`; // قَالَ يَقُولُ ≠ قَالَ يَقِيلُ
    const prev = byKey.get(key);
    if (!prev) byKey.set(key, entry);
    else {
      // Same word from another etymology section: keep the first, fill gaps.
      prev.r ||= entry.r;
      prev.pl ||= entry.pl;
      prev.senses += entry.senses;
    }
  }

  const list = [...byKey.values()];
  for (const e of list) e.r ||= derivedRoot.get(e.v) ?? "";

  // Rank by Quran frequency (a decent proxy for common classical vocabulary), then by senses.
  const quranCounts = new Map<string, number>();
  const quranFile = join(process.cwd(), "data", "quran.json");
  if (existsSync(quranFile)) {
    const q = JSON.parse(readFileSync(quranFile, "utf8")) as { lemmas: [string, string, string, number][] };
    for (const [lemma, , , count] of q.lemmas) quranCounts.set(normalizeArabic(lemma), (quranCounts.get(normalizeArabic(lemma)) ?? 0) + count);
  }
  const score = (e: Built) => (quranCounts.get(normalizeArabic(e.v)) ?? 0) * 10 + e.senses;
  list.sort((a, b) => score(b) - score(a));

  const entriesOut: MsaEntry[] = list.map(({ senses: _senses, ...e }) => e);
  const index: MsaData["index"] = {};
  const roots: MsaData["roots"] = {};
  entriesOut.forEach((e, i) => {
    const add = (surface: string, kind: number) => {
      if (!surface) return;
      const k = normalizeArabic(surface);
      const list = (index[k] ??= []);
      if (!list.some(([j, kd]) => j === i && kd === kind)) list.push([i, kind]);
    };
    add(e.v, 0);
    add(e.pl, 1);
    add(e.f, 2);
    add(e.vb?.present ?? "", 3);
    if (e.r) (roots[e.r] ??= []).push(i);
  });
  return { entries: entriesOut, index, roots };
}

async function main(source: string | undefined) {
  if (!source) throw new Error("Usage: build-msa.ts path/to/kaikki.org-dictionary-Arabic.jsonl.gz");
  const data = MsaData.parse(await build(source));
  const out = join(process.cwd(), "data", "msa.json"); // run from web/
  writeFileSync(out, JSON.stringify(data));
  const withRoot = data.entries.filter((e) => e.r).length;
  console.log(`${data.entries.length} entries (${withRoot} with a root), ${Object.keys(data.index).length} spellings → ${out}`);
}

void main(process.argv[2]);
