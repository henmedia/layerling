import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";

// The catalogue is printed once per language of the program: a missing text or a lost placeholder would only be
// noticed in that release's log.
const read = (name: string) => JSON.parse(readFileSync(`docs/shape-catalogue/${name}.json`, "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{[^}]*\}/g)].map((match) => match[0]).sort();
const sentences = (ui: Record<string, unknown>) => Object.fromEntries(Object.entries(ui).flatMap(([key, value]) =>
  Array.isArray(value) ? value.flatMap((pair: string[], card) => pair.map((text, part) => [`${key}.${card}.${part}`, text])) : [[key, value as string]]));

const englishTexts: Record<string, unknown> = read("texts.en");
const englishUi = sentences(read("ui.en"));

describe("shape catalogue in every language", () => {
  it.each(LANGUAGES.filter((language) => language !== "en"))("%s has every text with the placeholders of the English one", (language) => {
    const texts: Record<string, { about: string; example: string }> = read(`texts.${language}`);
    expect(Object.keys(texts)).toEqual(Object.keys(englishTexts));
    expect(Object.entries(texts).filter(([, text]) => !text.about?.trim() || !text.example?.trim()).map(([id]) => id)).toEqual([]);
    const ui = sentences(read(`ui.${language}`));
    expect(Object.keys(ui)).toEqual(Object.keys(englishUi));
    expect(Object.entries(ui).filter(([key, text]) => !text.trim() || placeholders(text).join() !== placeholders(englishUi[key]).join()).map(([key]) => key)).toEqual([]);
  });
});
