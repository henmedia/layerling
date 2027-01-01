import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";

/** What release 2.0.0 added to tools the list already had: the chapters told it, the list did not. */
const entriesOf = (language: string) =>
  readFileSync(join(process.cwd(), `docs/guide/${language}/19-features.md`), "utf8")
    .split("\n")
    .filter((line) => line.startsWith("- **"));

// By entry, in words: [English title, English, German, Danish].
const ADDED: [string, string, string, string][] = [
  ["Your own ribbon", "right-click on a group's name", "Rechtsklick auf den Namen einer Gruppe", "højreklik på en gruppes navn"],
  ["Paint", "exact height", "genau auf der Höhe", "præcis højde"],
  ["Adapter", "comes off again", "wieder abnehmen", "tages af igen"],
  ["Lids", "lock inside the opening", "innen in der Öffnung", "låse inde i åbningen"],
  ["Vases, pots and lampshades", "ready-made shapes", "fertigen Formen", "færdige former"],
  ["Bricks, hangers, codes and Braille", "half a stud over", "halbe Noppe versetzt", "forskudt en halv knop"],
  ["Tool insert", "test print", "Probedruck", "prøveprint"],
  ["Wall-System", "screw holes of its own", "eigene Schraublöcher", "sine egne skruehuller"],
  ["Lattice tower", "narrower towards the top", "nach oben schmaler", "smallere opad"],
  ["Threads that fit", "adds the matching part", "passende Gegenstück", "tilføjer den passende del"],
  ["Shape library", "labels of a Gridfinity bin", "Etiketten eines Gridfinity-Behälters", "etiketterne i en Gridfinity-bakke"],
];

describe("Audit gp55-06: the guide's feature list tells what 2.0.0 added", () => {
  const english = entriesOf("en");
  const at = (title: string) => english.findIndex((line) => line.startsWith(`- **${title}**`));

  it.each(ADDED)("%s, in English, German and Danish", (title, en, de, da) => {
    expect(at(title)).toBeGreaterThanOrEqual(0);
    expect(english[at(title)]).toContain(en);
    expect(entriesOf("de")[at(title)]).toContain(de);
    expect(entriesOf("da")[at(title)]).toContain(da);
  });

  // The other languages have no word to look for that is the same everywhere, except this one.
  it.each([...LANGUAGES])("%s has every entry, and a PDF for the tool insert", (language) => {
    const entries = entriesOf(language);
    expect(entries).toHaveLength(english.length);
    expect(entries[at("Tool insert")]).toContain("PDF");
  });
});
