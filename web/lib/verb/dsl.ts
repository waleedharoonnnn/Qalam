import { DAMMA, FATHA, FATHATAN, KASRA, KASRATAN, SHADDA, SUKUN } from "./letters";

// Templates are written in a compact Latin notation so they stay readable in code:
//   1 2 3   root letters            X  form VIII cluster (first root letter + infixed t)
//   a i u   fatha, kasra, damma     o  sukun     ~ shadda     N kasratan    M fathatan
//   ā alif  w و  y ي  Y ى  ' ء (seat fixed later)  t ت  m م  n ن  s س  h ة

const SYMBOLS: Record<string, string> = {
  a: FATHA,
  i: KASRA,
  u: DAMMA,
  o: SUKUN,
  "~": SHADDA,
  N: KASRATAN,
  M: FATHATAN,
  ā: "ا",
  w: "و",
  y: "ي",
  Y: "ى",
  "'": "ء",
  t: "ت",
  m: "م",
  n: "ن",
  s: "س",
  h: "ة",
};

export type Slots = { "1": string; "2": string; "3": string; X: string | null };

/** Expands a template; null when it needs a form VIII cluster this root can't take. */
export function expand(template: string, slots: Slots): string | null {
  let out = "";
  for (const ch of template) {
    if (ch === "1" || ch === "2" || ch === "3") out += slots[ch];
    else if (ch === "X") {
      if (slots.X === null) return null;
      out += slots.X;
    } else {
      const s = SYMBOLS[ch];
      if (s === undefined) throw new Error(`Unknown template symbol: ${ch}`);
      out += s;
    }
  }
  return out;
}

/** First root letter + the infixed t of form VIII, with its assimilations (اصطبر، ازدهر، اتّصل). */
export function formEightCluster(first: string): string | null {
  switch (first) {
    case "ص":
    case "ض":
    case "ظ":
      return first + SUKUN + "ط";
    case "ط":
      return "ط" + SHADDA;
    case "ز":
      return "ز" + SUKUN + "د";
    case "د":
      return "د" + SHADDA;
    case "ت":
    case "و":
    case "ي":
      return "ت" + SHADDA;
    case "ث":
    case "ذ":
      return null; // spellings vary (اثّأر / اتّأر); leave to the model
    default:
      return first + SUKUN + "ت";
  }
}
