// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { LISTED_SHORTCUTS } from "@/components/workplane/ShortcutsModal";
import { setLanguage, t } from "@/lib/i18n";
import { keyLabel } from "@/lib/keyNames";
import { LANGUAGE_INFO, type Language } from "@/lib/languages";

/*
 * The shortcut list: the line for J (three combos, up to 416 px in Japanese, 365 px in German) ran into the next column,
 * which is 300 px wide at the least. The keys may shrink to the column and wrap between two combos; a single combo
 * stays on one line, so it has to fit in every language.
 */
const COLUMN_PX = 300;
const css = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/shortcuts.css"), "utf8");
const rule = (selector: string) => {
  const start = css.indexOf(`\n${selector} {`);
  expect(start).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("}", start));
};

/** Wider than any font draws the keys: 7.2 px a letter at 11 px, a full square for the scripts that need one. */
const textWidth = (text: string) => [...text].reduce((sum, char) => sum + (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー]/u.test(char) ? 11.5 : 7.2), 0);
const comboWidth = (keys: string[]) => keys.reduce((sum, key) => sum + textWidth(key) + 14, 0) + (keys.length - 1) * 13;

afterAll(() => setLanguage("en"));

describe("Audit gp33-57: a shortcut's keys stay in their column", () => {
  it("lets the keys shrink to the column and wrap there", () => {
    expect(rule(".shortcuts-groups")).toMatch(/columns: 300px;/);
    const keys = rule(".shortcuts-row dd");
    // `0 0 auto` kept them at their full width, so they never wrapped.
    expect(keys).toMatch(/flex: 0 1 auto;/);
    expect(keys).toMatch(/min-width: 0;/);
    expect(keys).toMatch(/flex-wrap: wrap;/);
  });

  it.each(Object.keys(LANGUAGE_INFO) as Language[])("has no single combo wider than a column in %s", async (language) => {
    await setLanguage(language);
    for (const apple of [false, true]) {
      for (const { combos, label } of LISTED_SHORTCUTS) {
        for (const combo of combos) {
          const keys = combo.split("+").map((key) => key.trim()).filter(Boolean).map((key) => keyLabel(key, apple));
          expect(comboWidth(keys), `${t(label)}: ${keys.join("+")}`).toBeLessThanOrEqual(COLUMN_PX);
        }
      }
    }
  });
});
