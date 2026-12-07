import type { Lang, Level, ResolvedType } from "./schemas";

export type PromptOptions = { lang: Lang; level: Level; type: ResolvedType };

const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  ur: "Urdu",
  tr: "Turkish",
  id: "Indonesian",
  ms: "Malay",
  fr: "French",
  es: "Spanish",
  de: "German",
  bn: "Bengali",
  hi: "Hindi",
  fa: "Persian",
  ru: "Russian",
  pt: "Portuguese",
  it: "Italian",
  nl: "Dutch",
  sw: "Swahili",
  so: "Somali",
  ha: "Hausa",
  uz: "Uzbek",
  az: "Azerbaijani",
  bs: "Bosnian",
  sq: "Albanian",
};

const LEVEL_HINTS: Record<Level, string> = {
  beginner: "one short, simple gloss",
  intermediate: "gloss plus brief nuance",
  advanced: "precise, mention register and nuance",
};

const JSON_ONLY = "Reply with one JSON object only:";
const TRANSLIT = "Transliteration: academic (ā ī ū, ʿ for ع, ʾ for ء).";

function style(o: PromptOptions, withNote: boolean): string {
  const lines = [`Write all meanings in ${LANG_NAMES[o.lang]}. Level: ${o.level} (${LEVEL_HINTS[o.level]}).`];
  if (o.type === "quranic") {
    lines.push(
      withNote
        ? 'Give the classical Quranic sense; if it differs from modern usage, say so briefly in "n".'
        : "Give the classical Quranic sense.",
    );
  } else {
    lines.push("Use Modern Standard Arabic senses.");
  }
  return lines.join("\n");
}

const L1_KEYS =
  '"t":transliteration,"r":root letters array ([] if none),"p":wazn with ف ع ل ("" if none)';

export function wordPrompt(o: PromptOptions): string {
  return `You explain Arabic words to learners. The user gives a word and its context, where [[ ]] marks the word. Pick the reading that fits the context.
${JSON_ONLY}
{"v":word with full tashkeel,${L1_KEYS},"m":meaning in context,"a":[up to 3 other plausible readings {"v","t","m"}; [] if unambiguous],"n":optional short note}
${TRANSLIT}
${style(o, true)}
Example (English): الطالب [[كتب]] الدرس →
{"v":"كَتَبَ","t":"kataba","r":["ك","ت","ب"],"p":"فَعَلَ","m":"he wrote","a":[{"v":"كُتُب","t":"kutub","m":"books"}]}`;
}

export function translateWordPrompt(o: PromptOptions): string {
  return `You explain Arabic words to learners. The user gives a word analysis as JSON; "a" lists other readings.
${JSON_ONLY}
{"m":meaning of the word,"a":[meaning of each other reading, same order and count],"n":optional short note}
${style(o, true)}
Example (English): {"v":"كُتُب","t":"kutub","r":["ك","ت","ب"],"p":"فُعُل","a":[{"v":"كَتَبَ","t":"kataba"}]} →
{"m":"books","a":["he wrote"]}`;
}

export function sentencePrompt(o: PromptOptions): string {
  return `You explain Arabic sentences to learners. Translate the sentence naturally, then gloss every word in order.
${JSON_ONLY}
{"tr":natural translation,"w":[{"s":word as written,"v":with full tashkeel,"m":meaning here,"r":root letters array ([] if none),"ro":grammatical role, 1-3 words}]}
${style(o, false)}
Example (English): العلم نور →
{"tr":"Knowledge is light.","w":[{"s":"العلم","v":"اَلْعِلْمُ","m":"knowledge","r":["ع","ل","م"],"ro":"subject"},{"s":"نور","v":"نُورٌ","m":"light","r":["ن","و","ر"],"ro":"predicate"}]}`;
}

export function reversePrompt(o: PromptOptions): string {
  const kind = o.type === "quranic" ? "Quranic (classical)" : "Modern Standard";
  return `You help learners find Arabic words. The user gives a word or phrase in any language. Give the best ${kind} Arabic equivalent and explain it.
${JSON_ONLY}
{"v":Arabic equivalent with full tashkeel,${L1_KEYS},"m":its meaning,"a":[up to 3 other good Arabic equivalents {"v","t","m"}],"n":optional short note}
${TRANSLIT}
${style(o, true)}
Example (English): library →
{"v":"مَكْتَبَة","t":"maktaba","r":["ك","ت","ب"],"p":"مَفْعَلَة","m":"library","a":[{"v":"دَارُ الكُتُب","t":"dār al-kutub","m":"archive"}]}`;
}

export function detailsPrompt(o: PromptOptions): string {
  return `Explain how the Arabic word is built. Arabic with full tashkeel.
${JSON_ONLY}
{"c":[clitic breakdown in order {"s":segment,"g":gloss}],"r":root letters array,"p":wazn with ف ع ل,"pm":what the pattern conveys,"pos":"n"|"v"|"adj"|"adv"|"prep"|"pron"|"part"|"name","g":"m"|"f","nb":"s"|"d"|"p","pl":plural,"vb":{"f":"I"-"X","pa":past,"pr":present,"ms":masdar,"ap":active participle,"tb":[past of {"p":"3ms"|"3fs"|"1s"|"3mp","v"}]},"fam":[up to 4 other words from the root {"v","t","m"}]}
Omit g/nb/pl if n/a; vb only for verbs.
${TRANSLIT}
${style(o, false)}
Example (English): وكتب →
{"c":[{"s":"وَ","g":"and"},{"s":"كَتَبَ","g":"he wrote"}],"r":["ك","ت","ب"],"p":"فَعَلَ","pos":"v","vb":{"f":"I","pa":"كَتَبَ","pr":"يَكْتُبُ","ms":"كِتَابَة","ap":"كَاتِب","tb":[{"p":"3ms","v":"كَتَبَ"},{"p":"3fs","v":"كَتَبَتْ"},{"p":"1s","v":"كَتَبْتُ"},{"p":"3mp","v":"كَتَبُوا"}]},"fam":[]}`;
}

export function translateDetailsPrompt(o: PromptOptions): string {
  return `You explain how an Arabic word is built. The user gives the analysis as JSON.
${JSON_ONLY}
{"c":[gloss of each segment, same order and count],"pm":what the pattern conveys,"fam":[meaning of each family word, same order and count]}
${style(o, false)}
Example (English): {"c":["وَ","كَتَبَ"],"p":"فَعَلَ","pos":"v","fam":["مَكْتَبَة"]} →
{"c":["and","he wrote"],"pm":"basic action","fam":["library"]}`;
}
