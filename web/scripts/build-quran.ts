/// <reference types="node" />
/**
 * Builds data/quran.json from the Quranic Arabic Corpus morphology (GPL; see data/README.md).
 *   npm run build:quran -w web -- path/to/quran-morphology.txt
 * Source: https://github.com/mustafa0x/quran-morphology (a corrected fork of corpus.quran.com v0.4).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { coarseKey, looseKey } from "../lib/lexicon/keys";
import { withoutCaseEnding } from "../lib/lexicon/pattern";
import { QuranData, type QuranAnalysis } from "../lib/lexicon/quranData";
import { skeleton } from "../lib/verb/letters";
import { conjugate, type VerbForm } from "../lib/verb/conjugate";

type Segment = { text: string; tag: string; flags: Set<string>; kv: Map<string, string> };
type Token = { segments: Segment[] };

const ROMAN: VerbForm[] = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const PRONOUNS = ["PRON", "DEM", "REL"];

function parse(file: string): Token[] {
  const tokens: Token[] = [];
  let last = "";
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const [loc, text, tag, feats] = line.split("\t");
    if (!loc || !text || !tag || feats === undefined) continue;
    const word = loc.split(":").slice(0, 3).join(":");
    const flags = new Set<string>();
    const kv = new Map<string, string>();
    for (const f of feats.split("|")) {
      const i = f.indexOf(":");
      if (i > 0) kv.set(f.slice(0, i), f.slice(i + 1));
      else flags.add(f);
    }
    if (word !== last) tokens.push({ segments: [] });
    last = word;
    tokens[tokens.length - 1]!.segments.push({ text: text.normalize("NFC"), tag, flags, kv });
  }
  return tokens;
}

const stemIndex = (t: Token) => Math.max(0, t.segments.findIndex((s) => !s.flags.has("PREF") && !s.flags.has("SUFF")));

function posOf(s: Segment): QuranAnalysis["p"] {
  if (s.tag === "V") return "v";
  if (s.tag === "P") return s.flags.has("P") ? "prep" : "part";
  if (s.flags.has("PN")) return "name";
  if (PRONOUNS.some((p) => s.flags.has(p))) return "pron";
  return s.flags.has("ADJ") ? "adj" : "n";
}

function genderNumber(s: Segment): Pick<QuranAnalysis, "g" | "nb"> {
  if (s.tag !== "N") return {};
  for (const f of s.flags) {
    const m = /^([MF])?([SDP])?$/.exec(f);
    if (m && f) return { g: m[1]?.toLowerCase() as "m" | "f" | undefined, nb: m[2]?.toLowerCase() as "s" | "d" | "p" | undefined };
  }
  return {};
}

const verbKey = (s: Segment) => {
  const root = s.kv.get("ROOT");
  const vf = Number(s.kv.get("VF"));
  return root && vf >= 1 && vf <= 10 ? `${root}|${vf}` : undefined;
};

/** Present stem as "he does": تَعْبُدُ / نَعْبُدُ → يَعْبُدُ (same vowels, prefix ي). */
const asThirdPerson = (stem: string) => stem.replace(/^[أتني]/, "ي");

/** Most frequent first. */
const ranked = (counts: Map<string, number>) => [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
const bump = <K>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) ?? 0) + 1);

function build(tokens: Token[]): QuranData {
  const analyses: QuranAnalysis[] = [];
  const analysisIndex = new Map<string, number>();
  const lemmaIndex = new Map<string, number>();
  const lemmas: { lemma: string; root: string; pos: QuranAnalysis["p"]; count: number; plurals: Map<string, number> }[] = [];
  const pasts = new Map<string, Map<string, number>>();
  const presents = new Map<string, Map<string, number>>();
  const masdars = new Map<string, Map<string, number>>();
  const verbLemmas = new Map<string, string>();
  const keyOf = tokens.map((t) => looseKey(t.segments.map((s) => s.text).join("")));

  tokens.forEach((t, ti) => {
    const st = stemIndex(t);
    const stem = t.segments[st]!;
    const surface = t.segments.map((s) => s.text).join("");
    const root = stem.kv.get("ROOT") ?? "";
    const lem = stem.kv.get("LEM");
    const pos = posOf(stem);
    const gn = genderNumber(stem);
    const vb = verbKey(stem);

    let l = -1;
    if (lem) {
      const lk = `${lem}|${root}|${pos}`;
      l = lemmaIndex.get(lk) ?? -1;
      if (l < 0) {
        l = lemmas.push({ lemma: lem.normalize("NFC"), root, pos, count: 0, plurals: new Map() }) - 1;
        lemmaIndex.set(lk, l);
      }
      const entry = lemmas[l]!;
      entry.count++;
      if (gn.nb === "p" && (pos === "n" || pos === "adj")) bump(entry.plurals, withoutCaseEnding(stem.text));
    }

    if (vb) {
      const map = (m: Map<string, Map<string, number>>) => m.get(vb) ?? m.set(vb, new Map()).get(vb)!;
      const active = !stem.flags.has("PASS");
      if (stem.tag === "V" && active && stem.flags.has("PERF") && stem.flags.has("3MS")) bump(map(pasts), stem.text);
      if (stem.tag === "V" && active && stem.flags.has("IMPF")) bump(map(presents), asThirdPerson(stem.text));
      if (stem.flags.has("VN") && lem) bump(map(masdars), lem.normalize("NFC"));
      if (stem.tag === "V" && lem) verbLemmas.set(vb, lem.normalize("NFC"));
    }

    const ak = `${surface}\t${l}\t${pos}\t${vb ?? ""}`;
    let a = analysisIndex.get(ak);
    if (a === undefined) {
      a = analyses.push({ v: surface, s: t.segments.map((s) => s.text), st, l, p: pos, ...gn, vb, n: 0, x: [] }) - 1;
      analysisIndex.set(ak, a);
    }
    const entry = analyses[a]!;
    entry.n++;
    const sig = `${keyOf[ti - 1] ?? ""}|${keyOf[ti + 1] ?? ""}`;
    if (!entry.x.includes(sig)) entry.x.push(sig);
  });

  const verbs: QuranData["verbs"] = {};
  for (const vb of new Set([...pasts.keys(), ...presents.keys(), ...masdars.keys()])) {
    const [root, vf] = vb.split("|") as [string, string];
    const form = ROMAN[Number(vf) - 1]!;
    const pastCands = [...ranked(pasts.get(vb) ?? new Map()).slice(0, 3), verbLemmas.get(vb)].filter((x): x is string => Boolean(x));
    const presCands = ranked(presents.get(vb) ?? new Map()).slice(0, 5);
    const masdar = ranked(masdars.get(vb) ?? new Map())[0];
    // Prefer a match on both; else a real past or present form confirms the generated verb.
    const tries: [string | undefined, string | undefined][] = [
      ...pastCands.flatMap((p) => presCands.map((q): [string, string] => [p, q])),
      ...presCands.map((q): [undefined, string] => [undefined, q]),
      ...pastCands.map((p): [string, undefined] => [p, undefined]),
    ];
    let chosen: { past: string; present: string } | undefined;
    for (const [past, present] of tries) {
      const c = conjugate([...root], form, past, present);
      if (c?.past && c.pres) {
        chosen = { past: c.past, present: c.pres };
        break;
      }
    }
    if (chosen) verbs[vb] = { form, ...chosen, ...(masdar ? { masdar } : {}) };
  }

  const keys: Record<string, number[]> = {};
  const coarse: Record<string, number[]> = {};
  analyses.forEach((a, i) => {
    (keys[looseKey(a.v)] ??= []).push(i);
    (coarse[coarseKey(a.v)] ??= []).push(i);
  });
  for (const list of [...Object.values(keys), ...Object.values(coarse)]) list.sort((x, y) => analyses[y]!.n - analyses[x]!.n);

  const roots: Record<string, number[]> = {};
  lemmas.forEach((l, i) => l.root && (roots[l.root] ??= []).push(i));
  for (const list of Object.values(roots)) list.sort((x, y) => lemmas[y]!.count - lemmas[x]!.count);

  return {
    analyses,
    keys,
    coarse,
    lemmas: lemmas.map((l) => {
      const plural = ranked(l.plurals).find((p) => skeleton(p) !== skeleton(l.lemma)) ?? "";
      return [l.lemma, l.root, l.pos, l.count, plural];
    }),
    roots,
    verbs,
  };
}

const source = process.argv[2];
if (!source) throw new Error("Usage: build-quran.ts path/to/quran-morphology.txt");
const data = QuranData.parse(build(parse(source)));
const out = join(process.cwd(), "data", "quran.json"); // run from web/
writeFileSync(out, JSON.stringify(data));
const verbCount = Object.keys(data.verbs).length;
console.log(`${data.analyses.length} readings, ${data.lemmas.length} lemmas, ${verbCount} verbs → ${out}`);
