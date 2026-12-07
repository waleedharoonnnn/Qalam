/**
 * Runs a fixed set of lookups through the real pipeline (key pool + cache) and saves
 * the results to eval-results.json for manual review.
 *
 *   npm run eval -w web          (needs KEY_POOL and Upstash vars in web/.env.local)
 *   EVAL_DELAY_MS=8000 npm run eval -w web
 *
 * Calls lib/explain directly, so it is not subject to the per-install HTTP limit.
 * Results may come from cache if the word was looked up before.
 */
import { writeFileSync } from "node:fs";
import { explain } from "../lib/explain";
import { ExplainRequest, type Lang } from "../lib/schemas";

type Item = { selection: string; mode: "word" | "sentence" | "reverse"; arabicType: "msa" | "quranic"; context?: { before?: string; after?: string } };

const MSA_WORDS = [
  "كتاب", "مدرسة", "يكتب", "علم", "جميل", "استخدم", "مستشفى", "قال", "بيت", "سيارة",
  "طالب", "معلم", "مكتبة", "تعلم", "اجتماع", "حكومة", "اقتصاد", "سياسة", "جامعة", "انتظر",
  "استقبال", "مفتاح", "كبير", "صغير", "شمس", "قمر", "ماء", "والكتاب", "بمدرستها",
];
// Ambiguous words with context, to check the reading is picked from context.
const MSA_IN_CONTEXT: Item[] = [
  { selection: "ذهب", mode: "word", arabicType: "msa", context: { before: "اشترت المرأة خاتما من", after: "في السوق" } },
];

const QURANIC_WORDS = [
  "ٱلرَّحْمَـٰنِ", "ٱلصِّرَٰطَ", "يُؤْمِنُونَ", "ٱلْكِتَـٰبُ", "ٱلْمُتَّقِينَ",
  "ٱلصَّلَوٰةَ", "ٱلزَّكَوٰةَ", "ٱلدِّينِ", "رَيْبَ", "ٱلضَّآلِّينَ",
];

const SENTENCES: Item[] = [
  { selection: "العلم نور والجهل ظلام", mode: "sentence", arabicType: "msa" },
  { selection: "ذهب الطالب إلى المكتبة ليقرأ كتابا جديدا", mode: "sentence", arabicType: "msa" },
  { selection: "تعقد الحكومة اجتماعا مهما غدا لمناقشة الاقتصاد", mode: "sentence", arabicType: "msa" },
  { selection: "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ", mode: "sentence", arabicType: "quranic" },
  { selection: "ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ", mode: "sentence", arabicType: "quranic" },
];

const REVERSE: Item[] = ["book", "freedom", "to understand", "mercy", "دوست"].map((selection) => ({
  selection,
  mode: "reverse",
  arabicType: "msa",
}));

const ITEMS: Item[] = [
  ...MSA_WORDS.map((selection): Item => ({ selection, mode: "word", arabicType: "msa" })),
  ...MSA_IN_CONTEXT,
  ...QURANIC_WORDS.map((selection): Item => ({ selection, mode: "word", arabicType: "quranic" })),
  ...SENTENCES,
  ...REVERSE,
];

const LANGS: Lang[] = ["en", "ur"];
const DELAY_MS = Number(process.env.EVAL_DELAY_MS ?? 4000);
const OUT = new URL("../eval-results.json", import.meta.url);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const results: unknown[] = [];
  const total = ITEMS.length * LANGS.length;
  let n = 0;

  for (const lang of LANGS) {
    for (const item of ITEMS) {
      n++;
      const req = ExplainRequest.parse({ ...item, lang, level: "beginner" });
      const started = Date.now();
      try {
        const response = await explain(req);
        results.push({ lang, ...item, ok: true, ms: Date.now() - started, response });
        console.log(`[${n}/${total}] ${lang} ${item.mode} ${item.selection} ✓`);
      } catch (e) {
        const error = e instanceof Error ? e.name : String(e);
        results.push({ lang, ...item, ok: false, error });
        console.log(`[${n}/${total}] ${lang} ${item.mode} ${item.selection} ✗ ${error}`);
      }
      // Save as we go so an interrupted run still leaves something to review.
      writeFileSync(OUT, JSON.stringify(results, null, 2));
      if (n < total) await sleep(DELAY_MS);
    }
  }

  const failed = results.filter((r) => !(r as { ok: boolean }).ok).length;
  console.log(`\nDone: ${total - failed}/${total} ok. Saved to web/eval-results.json`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
