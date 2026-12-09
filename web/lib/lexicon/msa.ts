/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeArabic } from "../normalize";
import type { DetailsFacts, WordFacts } from "../schemas";
import { KINDS, MsaData, type Kind, type MsaEntry } from "./msaData";
import { patternOf } from "./pattern";
import { transliterate } from "./translit";

// Word facts for Modern Standard Arabic from the Wiktionary dictionary. Used only when the
// word resolves to exactly one dictionary reading; anything uncertain goes to the model.

let data: MsaData | undefined;
const load = () => (data ??= MsaData.parse(JSON.parse(readFileSync(join(process.cwd(), "data", "msa.json"), "utf8"))));

const SUN = "تثدذرزسشصضطظلن";
const POS = { n: "noun", v: "verb", adj: "adjective", adv: "adverb", name: "proper noun" } as const;
const SHADDA = "\u0651";
const MARKS = /[\u064B-\u065F\u0670]/;

/** Prefix clitics with their vocalized spelling. */
const CONJ: Record<string, string> = { و: "وَ", ف: "فَ" };
const PARTICLE: Record<string, string> = { ب: "بِ", ك: "كَ", ل: "لِ", س: "سَ" };
const SUFFIXES = ["هما", "هم", "هن", "ها", "كم", "كن", "نا", "ني", "ه", "ك", "ي"];

type Reading = { entry: MsaEntry; index: number; kind: Kind; core: string; conj: string; particle: string; article: boolean; suffix: string };

/** The spelling of an entry that an index hit points to. */
function surfaceOf(e: MsaEntry, kind: Kind): string {
  if (kind === "plural") return e.pl;
  if (kind === "feminine") return e.f;
  if (kind === "present") return e.vb?.present ?? "";
  return e.v;
}

const nominal = (r: Reading) => r.entry.p !== "v";

/** Every split of a bare word into clitics + a dictionary word that grammar allows. */
function readings(bare: string, allowSuffix: boolean): Reading[] {
  const d = load();
  const out: Reading[] = [];
  for (const conj of ["", ...Object.keys(CONJ)]) {
    if (!bare.startsWith(conj)) continue;
    const a = bare.slice(conj.length);
    for (const particle of ["", ...Object.keys(PARTICLE)]) {
      if (!a.startsWith(particle)) continue;
      const b = a.slice(particle.length);
      for (const article of [false, true]) {
        // لِ + ال is written لل (the alif drops).
        const art = article ? (particle === "ل" ? "ل" : "ال") : "";
        if (!b.startsWith(art)) continue;
        const c = b.slice(art.length);
        for (const suffix of ["", ...(allowSuffix && !article ? SUFFIXES : [])]) {
          if (!c.endsWith(suffix)) continue;
          let core = c.slice(0, c.length - suffix.length);
          if (suffix && core.endsWith("ت")) core = `${core.slice(0, -1)}ة`; // مدرستي → مدرسة
          if (core.length < 2) continue;
          for (const [index, k] of d.index[core] ?? []) {
            const r: Reading = { entry: d.entries[index]!, index, kind: KINDS[k]!, core, conj, particle, article, suffix };
            if (allowed(r)) out.push(r);
          }
        }
      }
    }
  }
  return out;
}

function allowed(r: Reading): boolean {
  if (r.article && (!nominal(r) || r.entry.p === "name")) return false;
  if (r.particle === "س") return r.kind === "present";
  if (r.particle === "ك" || r.particle === "ب") return nominal(r);
  if (r.particle === "ل" && !nominal(r)) return r.kind === "present";
  return true;
}

/** Vocalized word built from a reading (no case ending), plus a variant for transliteration. */
function vocalize(r: Reading): { display: string; translit: string } {
  let core = surfaceOf(r.entry, r.kind);
  const pre = (CONJ[r.conj] ?? "") + (PARTICLE[r.particle] ?? "");
  if (!r.article) return { display: pre + core, translit: pre + core };
  if (SUN.includes(core[0] ?? "") && !core.slice(1).startsWith(SHADDA)) core = core[0] + SHADDA + core.slice(1);
  const art = SUN.includes(core[0] ?? "") ? "ل" : "لْ";
  const display = r.particle === "ل" ? `${pre}${art}${core}` : `${pre}ا${art}${core}`;
  const translit = pre ? `${pre}${r.particle === "ل" ? "" : "ٱ"}${art}${core}` : `ا${art}${core}`;
  return { display, translit };
}

const distinctBy = (rs: Reading[], key: (r: Reading) => string) => [...new Map(rs.map((r) => [key(r), r])).values()];

/** Layer 1 facts when the selection is exactly one dictionary word (no pronoun suffix). */
export function msaWordFacts(selection: string): WordFacts | null {
  const bare = normalizeArabic(selection);
  if (!bare || /\s/.test(bare)) return null;
  const rs = distinctBy(readings(bare, false), (r) => `${r.index}|${r.kind}|${r.article}|${r.particle}|${r.conj}`);
  const meaningful = distinctBy(rs, (r) => `${r.index}|${r.kind}`);
  if (meaningful.length !== 1 || rs.length !== 1) return null;
  const r = rs[0]!;
  if (!r.entry.r) return null; // the model gives a root; don't show less
  const { display, translit } = vocalize(r);
  return {
    vocalized: display,
    transliteration: transliterate(translit),
    root: [...r.entry.r],
    pattern: patternOf(surfaceOf(r.entry, r.kind), [...r.entry.r]),
    alternatives: [],
  };
}

/** Letters, vowels and shadda without the final case vowel, for matching a vocalized headword. */
const vowelKey = (s: string) =>
  s
    .normalize("NFC")
    .replace(/\u0640/g, "")
    .replace(/[\u064B-\u0650]+$/, "")
    .replace(/[\u0652\u0670\u06D6-\u06ED]/g, "")
    .replace(/[\u0623\u0625\u0622\u0671]/g, "ا");

const HAS_VOWELS = /[\u064B-\u0652]/;

/** Splits a vocalized word at bare-letter positions [from, to). */
function sliceLetters(word: string, from: number, to: number): string {
  let i = 0;
  let out = "";
  for (const ch of word.normalize("NFC").replace(/\u0640/g, "")) {
    if (MARKS.test(ch)) {
      if (i > from && i <= to) out += ch;
      continue;
    }
    if (i >= from && i < to) out += ch;
    i++;
  }
  return out;
}

/** Layers 2 + 3 facts for a headword the model vocalized (or a bare word with one reading). */
export function msaDetailsFacts(word: string): DetailsFacts | null {
  const bare = normalizeArabic(word);
  if (!bare || /\s/.test(bare)) return null;
  const vocalized = HAS_VOWELS.test(word);
  let rs = readings(bare, true);
  const preLen = (r: Reading) => r.conj.length + r.particle.length + (r.article ? (r.particle === "ل" ? 1 : 2) : 0);
  if (vocalized) {
    // Keep readings whose dictionary spelling has the headword's vowels.
    rs = rs.filter((r) => {
      const start = preLen(r);
      const core = sliceLetters(word, start, bare.length - r.suffix.length);
      return vowelKey(core) === vowelKey(surfaceOf(r.entry, r.kind)) || vowelKey(core) === vowelKey(surfaceOf(r.entry, r.kind).replace(/ة$/, "ت"));
    });
  }
  const unique = distinctBy(rs, (r) => `${r.index}|${r.kind}|${preLen(r)}|${r.suffix}`);
  if (unique.length !== 1) return null;
  const r = unique[0]!;
  if (!r.entry.r) return null;

  const start = preLen(r);
  const end = bare.length - r.suffix.length;
  const source = vocalized ? word : vocalize(r).display + r.suffix;
  const clitics = [
    ...(r.conj ? [sliceLetters(source, 0, r.conj.length)] : []),
    ...(r.particle ? [sliceLetters(source, r.conj.length, r.conj.length + r.particle.length)] : []),
    ...(r.article ? [sliceLetters(source, r.conj.length + r.particle.length, start)] : []),
    sliceLetters(source, start, end),
    ...(r.suffix ? [sliceLetters(source, end, bare.length)] : []),
  ].filter(Boolean);

  const d = load();
  const e = r.entry;
  const seen = new Set([normalizeArabic(e.v)]);
  const family = (d.roots[e.r] ?? [])
    .map((i) => d.entries[i]!)
    .filter((x) => x.p !== "name" && !seen.has(normalizeArabic(x.v)) && seen.add(normalizeArabic(x.v)))
    .slice(0, 4)
    .map((x) => ({ vocalized: x.v, transliteration: transliterate(x.v) }));

  const isNoun = e.p === "n" || e.p === "adj";
  return {
    root: [...e.r],
    pattern: patternOf(surfaceOf(e, r.kind), [...e.r]),
    pos: POS[e.p],
    gender: e.g === "m" ? "masculine" : e.g === "f" ? "feminine" : r.kind === "feminine" ? "feminine" : undefined,
    number: isNoun ? (r.kind === "plural" ? "plural" : "singular") : undefined,
    plural: isNoun && r.kind !== "plural" && e.pl ? e.pl : undefined,
    verb: e.vb && { form: e.vb.form, past: e.v, present: e.vb.present, masdar: e.vb.masdar || undefined },
    clitics,
    family,
  };
}
