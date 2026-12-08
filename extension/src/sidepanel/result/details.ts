import type { Details, ResolvedType } from "@shared/schemas";
import { ar, h } from "../../lib/dom";
import { ask, requestLookup, type Reply } from "../../lib/messages";
import { rootLetters, rootWord } from "./headword";
import { fireAndForget } from "../../lib/safe";

/**
 * "How it's built" and "Word family": both come from one /details call, made only
 * when either section is first opened (then cached by the service worker).
 */
export function detailsSections(word: string, type: ResolvedType): HTMLElement[] {
  let pending: Promise<Reply<Details>> | null = null;
  const load = () => (pending ??= ask({ type: "details", word, arabicType: type }));

  const section = (title: string, render: (d: Details) => Node[]) => {
    const body = h("div");
    const el = h("details", { class: "layer" }, h("summary", {}, title), body);
    const fill = async () => {
      body.replaceChildren(skeleton());
      const reply = await load();
      if (reply.ok) return body.replaceChildren(...render(reply.data));
      pending = null; // allow a retry
      const retry = h("button", { class: "link", onclick: () => fireAndForget(fill()) }, "Try again");
      body.replaceChildren(h("p", {}, reply.error.message), retry);
    };
    el.addEventListener("toggle", () => el.open && !body.hasChildNodes() && fireAndForget(fill()));
    return el;
  };

  return [section("How it's built", built), section("Word family", family)];
}

const skeleton = () => h("div", { class: "skeleton" }, h("div", { class: "bone" }), h("div", { class: "bone short" }));

function built(d: Details): Node[] {
  const nodes: Node[] = [];
  if (d.clitics.length > 1) {
    nodes.push(
      h("h3", {}, "Parts"),
      h("div", { class: "chips", dir: "rtl" }, ...d.clitics.map((c) => h("span", { class: "chip" }, ar(c.segment), h("small", { dir: "auto" }, c.gloss)))),
    );
  }
  const facts: [string, Node | string | undefined][] = [
    ["Root", d.root.length ? rootLetters(d.root) : undefined],
    ["Pattern", d.pattern ? ar(d.pattern) : undefined],
    ["Part of speech", d.pos],
    ["Gender", d.gender],
    ["Number", d.number],
    ["Plural", d.plural ? ar(d.plural) : undefined],
  ];
  nodes.push(h("dl", { class: "facts" }, ...facts.filter(([, v]) => v).flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])));
  if (d.patternMeaning) nodes.push(h("p", { class: "quiet" }, `Pattern meaning: ${d.patternMeaning}`));
  if (d.verb) nodes.push(...verb(d.verb, d.root));
  return nodes;
}

function verb(v: NonNullable<Details["verb"]>, root: string[]): Node[] {
  const row = (label: string, form: string) => h("tr", {}, h("td", {}, label), h("td", { class: "arabic" }, rootWord(form, root)));
  return [
    h("h3", {}, `Verb · Form ${v.form}`),
    h("table", { class: "verb" }, row("Past", v.past), row("Present", v.present), row("Masdar", v.masdar), row("Active participle", v.activeParticiple)),
    ...(v.table.length
      ? [h("h3", {}, "Past tense"), h("table", { class: "verb" }, ...v.table.map((t) => row(t.person, t.form)))]
      : []),
  ];
}

function family(d: Details): Node[] {
  if (!d.family.length) return [h("p", { class: "quiet" }, "No related words for this one.")];
  return d.family.map((f) =>
    h(
      "button",
      {
        class: "family-item",
        title: "Look up this word",
        onclick: () => void requestLookup({ selection: f.vocalized, context: { before: "", after: "" }, mode: "word" }),
      },
      rootWord(f.vocalized, d.root),
      h("span", {}, h("span", { class: "translit" }, f.transliteration), " · ", f.meaning),
    ),
  );
}
