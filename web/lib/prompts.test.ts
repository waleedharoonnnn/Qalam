import { describe, expect, it } from "vitest";
import * as prompts from "./prompts";
import type { PromptOptions } from "./prompts";

/** Conservative token estimate: Latin ~4 chars/token, Arabic and other scripts ~1.5 chars/token. */
function roughTokens(text: string): number {
  const latin = text.replace(/[^\x00-\x7F]/g, "").length;
  return Math.ceil(latin / 4 + (text.length - latin) / 1.5);
}

const builders = {
  word: prompts.wordPrompt,
  translateWord: prompts.translateWordPrompt,
  sentence: prompts.sentencePrompt,
  reverse: prompts.reversePrompt,
  details: prompts.detailsPrompt,
  translateDetails: prompts.translateDetailsPrompt,
};

const variants: PromptOptions[] = [
  { lang: "en", level: "beginner", type: "msa" },
  { lang: "ur", level: "advanced", type: "quranic" },
];

describe("system prompts", () => {
  for (const [name, build] of Object.entries(builders)) {
    for (const o of variants) {
      it(`${name} (${o.lang}/${o.type}) stays under 300 tokens and asks for JSON`, () => {
        const p = build(o);
        expect(roughTokens(p)).toBeLessThan(300);
        expect(p).toContain("JSON");
        expect(p.match(/Example/g)).toHaveLength(1);
      });
    }
  }

  it("names the explanation language and asks for classical meaning on Quranic text", () => {
    const p = prompts.wordPrompt({ lang: "ur", level: "beginner", type: "quranic" });
    expect(p).toContain("Urdu");
    expect(p).toMatch(/classical Quranic sense/);
    expect(p).toMatch(/differs from modern usage/);
  });
});

describe("prompt examples", () => {
  const o: PromptOptions = { lang: "en", level: "beginner", type: "msa" };

  it("spell out the keys of every nested word entry", () => {
    for (const build of [prompts.wordPrompt, prompts.reversePrompt, prompts.detailsPrompt]) {
      expect(build(o)).toContain('{"v":Arabic with tashkeel,"t":transliteration,"m":meaning}');
    }
  });

  it("details example shows a filled word family entry and clitic chips", () => {
    const example = JSON.parse(prompts.detailsPrompt(o).split("→\n")[1]!) as { c: unknown[]; fam: { v: string; t: string; m: string }[] };
    expect(example.c.length).toBeGreaterThan(1);
    expect(example.fam[0]).toEqual({ v: "كَاتِب", t: "kātib", m: "writer" });
  });
});
