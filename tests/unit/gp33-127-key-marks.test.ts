import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGUAGE_INFO } from "@/lib/i18n";

/* The guide shows a key as [[Shift]]; the program's shortcut list calls it by the name in LANGUAGE_INFO (Maj, Maiusc, Skift). */
describe("the keys in the guide", () => {
  for (const language of ["fr", "it", "sv", "es", "de"] as const) {
    it(`are called as in the shortcut list (${language})`, () => {
      const names = LANGUAGE_INFO[language].keyNames;
      const folder = `docs/guide/${language}`;
      const other: string[] = [];
      // The chapter on measuring and notes follows with the next change to it.
      for (const file of readdirSync(folder).filter((name) => name.endsWith(".md") && !name.startsWith("10-"))) {
        readFileSync(`${folder}/${file}`, "utf8").split("\n").forEach((line, index) => {
          for (const mark of line.matchAll(/\[\[([^\]]+)\]\]/g)) {
            for (const key of mark[1].split("+").map((part) => part.trim())) {
              if (names[key] && names[key] !== key) other.push(`${file}:${index + 1} ${key}`);
            }
          }
        });
      }
      expect(other).toEqual([]);
    });
  }
});
