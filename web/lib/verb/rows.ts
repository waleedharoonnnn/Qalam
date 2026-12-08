import type { VerbTable } from "./index";

/** Principal-parts rows in display order; parts a verb doesn't have are left out. Shared by both UIs. */
export function principalParts(v: VerbTable): { label: string; form: string }[] {
  const rows: [string, string | undefined][] = [
    ["Past", v.past],
    ["Present", v.present],
    ["Imperative", v.imperative],
    ["Active participle", v.activeParticiple],
    ["Verbal noun", v.masdar],
    ["Verbal noun", v.masdarAlt],
    ["Passive past", v.passivePast],
    ["Passive present", v.passivePresent],
    ["Passive participle", v.passiveParticiple],
  ];
  return rows.flatMap(([label, form]) => (form ? [{ label, form }] : []));
}
