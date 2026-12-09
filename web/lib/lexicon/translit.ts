// Academic transliteration (ā ī ū, ʿ for ع, ʾ for ء) of fully vocalized Arabic,
// including Uthmani Quran spelling (dagger alif, small waw/ya, silent-letter mark).

const CONSONANTS: Record<string, string> = {
  ب: "b", ت: "t", ث: "th", ج: "j", ح: "ḥ", خ: "kh", د: "d", ذ: "dh", ر: "r", ز: "z",
  س: "s", ش: "sh", ص: "ṣ", ض: "ḍ", ط: "ṭ", ظ: "ẓ", ع: "ʿ", غ: "gh", ف: "f", ق: "q",
  ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w", ي: "y", ى: "y",
  ء: "ʾ", أ: "ʾ", إ: "ʾ", ؤ: "ʾ", ئ: "ʾ",
};
const SUN = "تثدذرزسشصضطظلن";

const M = {
  fatha: "\u064E", damma: "\u064F", kasra: "\u0650", sukun: "\u0652", shadda: "\u0651",
  fathatan: "\u064B", dammatan: "\u064C", kasratan: "\u064D",
  hamzaAbove: "\u0654", hamzaBelow: "\u0655", dagger: "\u0670",
  silent: "\u06DF", uthmaniSukun: "\u06E1", smallWaw: "\u06E5", smallYa: "\u06E6",
};
const SHORT: Record<string, string> = { [M.fatha]: "a", [M.damma]: "u", [M.kasra]: "i" };
const TANWIN: Record<string, string> = { [M.fathatan]: "an", [M.dammatan]: "un", [M.kasratan]: "in" };

type Unit = { base: string; marks: string };

function units(word: string): Unit[] {
  const out: Unit[] = [];
  for (const ch of word.normalize("NFC").replace(/\u0640/g, "")) {
    const last = out[out.length - 1];
    if (/[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(ch)) {
      if (last) last.marks += ch;
    } else out.push({ base: ch, marks: "" });
  }
  return out;
}

const has = (u: Unit | undefined, mark: string) => Boolean(u?.marks.includes(mark));
const shortVowel = (u: Unit | undefined) => [...(u?.marks ?? "")].map((m) => SHORT[m]).find(Boolean);
const tanwin = (u: Unit | undefined) => [...(u?.marks ?? "")].map((m) => TANWIN[m]).find(Boolean);
const silenced = (u: Unit | undefined) => has(u, M.sukun) || has(u, M.uthmaniSukun);
/** True for ل of the article: no vowel of its own. */
const articleLam = (u: Unit | undefined) => u?.base === "ل" && !shortVowel(u) && !has(u, M.shadda);

/** Replaces a trailing short vowel with its long form, or appends it. */
function lengthen(out: string, vowel: "a" | "i" | "u"): string {
  const long = { a: "ā", i: "ī", u: "ū" }[vowel];
  return out.endsWith(vowel) ? out.slice(0, -1) + long : out + long;
}

/** Transliterates one vocalized word. */
export function transliterate(word: string): string {
  const us = units(word);
  let out = "";
  let single = -1; // index of a sun letter already written by the article

  for (let i = 0; i < us.length; i++) {
    const u = us[i]!;
    const v = shortVowel(u);
    if (has(u, M.silent)) continue; // Uthmani: written, not pronounced (قَالُوا۟)

    // Hamzat wasl and the article.
    if ((u.base === "ا" && i === 0) || u.base === "ٱ") {
      if (articleLam(us[i + 1])) {
        const after = us[i + 2];
        const sun = after && SUN.includes(after.base) && has(after, M.shadda);
        out += i === 0 ? "a" : "";
        out += sun ? `${CONSONANTS[after.base]}-` : "l-";
        if (sun) single = i + 2;
        i++; // ل written
      } else if (i === 0) out += v ?? "i"; // ٱهْدِنَا → ihdinā
      continue;
    }

    if (u.base === "آ") {
      out += i === 0 ? "ā" : "ʾā";
      continue;
    }

    // Alif inside a word: lengthens a fatha, carries tanwin, or is the silent plural alif.
    if (u.base === "ا") {
      if (has(u, M.hamzaAbove) || has(u, M.hamzaBelow)) out += `ʾ${v ?? ""}`;
      else if (has(us[i - 1], M.fathatan) || out.endsWith("an")) continue;
      else if (us[i - 1]?.base === "و" && i === us.length - 1) continue; // كَتَبُوا
      else out = lengthen(out, "a");
      continue;
    }

    // و / ي / ى without a vowel of their own are long vowels.
    if ("ويى".includes(u.base) && !v && !has(u, M.shadda) && !silenced(u) && !tanwin(u)) {
      if (u.base === "ى" && has(us[i - 1], M.fathatan)) continue; // هُدًى: ى carries the tanwin
      if (has(u, M.dagger)) out = lengthen(out, "a"); // صَلَوٰة، عَلَىٰ
      else if (u.base === "و" && out.endsWith("u")) out = lengthen(out, "u");
      else if (u.base !== "و" && out.endsWith("i")) out = lengthen(out, "i");
      else if (u.base === "ى" && out.endsWith("a")) out = lengthen(out, "a");
      else out += CONSONANTS[u.base];
      continue;
    }
    if (u.base === "ى" && tanwin(u)) {
      out += "an"; // هُدًى
      continue;
    }

    // Ta marbuta: -a in pause, -t- before a vowel or tanwin.
    if (u.base === "ة") {
      const t = tanwin(u);
      if (v) out += `t${v}`;
      else if (t) out += `t${t}`;
      else if (!out.endsWith("a")) out += "a";
      continue;
    }

    const c = CONSONANTS[u.base] ?? (has(u, M.hamzaAbove) || has(u, M.hamzaBelow) ? "ʾ" : "");
    if (!c) continue;
    if (!(i === 0 && c === "ʾ")) out += has(u, M.shadda) && i !== single ? c + c : c; // initial hamza unwritten
    if ((has(u, M.hamzaAbove) || has(u, M.hamzaBelow)) && c !== "ʾ") out += "ʾ"; // Uthmani hamza on a letter

    if (has(u, M.dagger)) out += "ā";
    else if (v) out += v;
    const t = tanwin(u);
    if (t) out += t;
    if (has(u, M.smallWaw)) out = lengthen(out, "u"); // بِهِۦ، لَهُۥ
    if (has(u, M.smallYa)) out = lengthen(out, "i");
  }
  return out;
}
