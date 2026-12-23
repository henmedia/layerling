import { expect } from "vitest";
import { LANGUAGE_INFO, LANGUAGES, type Language } from "@/lib/languages";

/*
 * Tests that hold a table with one entry per language. A language that is missing from the table
 * used to pass unseen: toMatch(undefined) is content with every text, and a loop over the table
 * itself never asks for it. The languages come from languages.ts, never from a copy.
 */

/** Red when the table lacks a language, or has one languages.ts does not know. A table that leaves languages out on purpose names them. */
export function expectEveryLanguage(name: string, table: Partial<Record<string, unknown>>, leftOut: readonly Language[] = []) {
  const wanted = LANGUAGES.filter((language) => !leftOut.includes(language));
  const present = Object.keys(table).filter((language) => table[language] !== undefined);
  expect(present.sort(), `${name}: one entry for every language`).toEqual([...wanted].sort());
}

/** Every language but English, which the others are compared with. */
export const TRANSLATED_LANGUAGES = LANGUAGES.filter((language) => language !== "en");

/** Languages with more plural forms than one and many: Arabic, Hebrew, Romanian and the Slavic ones. */
export const SEVERAL_PLURALS_LANGUAGES = LANGUAGES.filter((language) =>
  new Intl.PluralRules(LANGUAGE_INFO[language].htmlLang).resolvedOptions().pluralCategories.some((form) => form === "two" || form === "few"),
);

/** Languages that write 1,5 and not 1.5. */
export const DECIMAL_COMMA_LANGUAGES = LANGUAGES.filter((language) => new Intl.NumberFormat(LANGUAGE_INFO[language].numberLocale).format(1.5) === "1,5");

const CATALOGUES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<string, Record<string, Record<string, string>>>;

/** The messages of a language; an error where it has no file. */
export function catalogueOf(language: Language): Record<string, string> {
  const messages = CATALOGUES[`../../apps/web/src/lib/messages.${language}.ts`]?.[`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`];
  if (!messages) throw new Error(`No messages file for ${language}`);
  return messages;
}
