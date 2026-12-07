import { describe, expect, it } from "vitest";
import { contextAround, pickMode, prepareSelection, showsIcon, stripPunctuation } from "./text";

describe("showsIcon", () => {
  it("shows only for Arabic selections of at most 200 characters", () => {
    expect(showsIcon("كتاب")).toBe(true);
    expect(showsIcon("the كتاب")).toBe(true);
    expect(showsIcon("book")).toBe(false);
    expect(showsIcon("   ")).toBe(false);
    expect(showsIcon("ب".repeat(200))).toBe(true);
    expect(showsIcon("ب".repeat(201))).toBe(false);
  });
});

describe("contextAround", () => {
  it("keeps the 15 words nearest the selection on each side", () => {
    const side = Array.from({ length: 20 }, (_, i) => `w${i}`).join(" ");
    const ctx = contextAround(side, side);
    expect(ctx.before.split(" ")).toEqual(Array.from({ length: 15 }, (_, i) => `w${i + 5}`));
    expect(ctx.after.split(" ")).toEqual(Array.from({ length: 15 }, (_, i) => `w${i}`));
  });

  it("caps each side at 600 characters", () => {
    const ctx = contextAround("x".repeat(1000), "y".repeat(1000));
    expect(ctx.before).toHaveLength(600);
    expect(ctx.after).toHaveLength(600);
  });
});

describe("prepareSelection", () => {
  it("leaves short selections alone apart from whitespace", () => {
    expect(prepareSelection("  العلم \n نور ")).toEqual({ text: "العلم نور", trimmed: false });
  });

  it("keeps the first 30 words", () => {
    const text = Array.from({ length: 35 }, () => "في").join(" ");
    const out = prepareSelection(text);
    expect(out.text.split(" ")).toHaveLength(30);
    expect(out.trimmed).toBe(true);
  });

  it("keeps whole words within 200 characters", () => {
    const out = prepareSelection(Array.from({ length: 29 }, () => "المكتبات").join(" ")); // 260 chars
    expect(out.text.length).toBeLessThanOrEqual(200);
    expect(out.text.split(" ").every((w) => w === "المكتبات")).toBe(true);
    expect(out.trimmed).toBe(true);
  });

  it("cuts a single overlong token instead of dropping it", () => {
    const out = prepareSelection("a".repeat(300));
    expect(out.text).toHaveLength(200);
    expect(out.trimmed).toBe(true);
  });
});

describe("pickMode", () => {
  it("routes by script and word count", () => {
    expect(pickMode("كتاب")).toBe("word");
    expect(pickMode("العلم نور")).toBe("sentence");
    expect(pickMode("library")).toBe("reverse");
    expect(pickMode("a good book")).toBe("reverse");
  });
});

describe("stripPunctuation", () => {
  it("removes punctuation around a word but keeps tashkeel", () => {
    expect(stripPunctuation("«الكتابُ،»")).toBe("الكتابُ");
    expect(stripPunctuation("(قال)")).toBe("قال");
    expect(stripPunctuation("؟")).toBe("؟");
  });
});
