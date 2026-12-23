import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const guideRoot = join(__dirname, "..", "..", "docs", "guide");
const LANGUAGES = ["cs", "da", "es", "fr", "hu", "it", "nl", "ru", "sl", "uk", "zh-cn", "zh-tw"] as const;

function readChapter07(language: string): string {
  const dir = join(guideRoot, language);
  const file = readdirSync(dir).find((name) => name.startsWith("07-") && name.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter 07 in ${language}`);
  return readFileSync(join(dir, file), "utf8");
}

function headingLevels(markdown: string): number[] {
  return markdown
    .split(/\r?\n/)
    .filter((line) => /^#{2,3} /.test(line))
    .map((line) => (line.startsWith("### ") ? 3 : 2));
}

function cardMarkers(markdown: string): number {
  return markdown.split(/\r?\n/).filter((line) => line.trim().startsWith(":::")).length;
}

function cardIcons(markdown: string): string[] {
  return [...markdown.matchAll(/^::: icon=([a-z-]+)/gm)].map((match) => match[1]);
}

function uiKeys(markdown: string): string[] {
  return [...new Set([...markdown.matchAll(/\{\{ui:([^}]+)\}\}/g)].map((match) => match[1]))].sort();
}

function shots(markdown: string): string[] {
  return [...markdown.matchAll(/shot:([^)]+)/g)].map((match) => match[1]);
}

describe("audit gp-05b: chapter 07 sketches guide parity", () => {
  const english = readChapter07("en");
  const expectedHeadings = headingLevels(english);
  const expectedCards = cardMarkers(english);
  const expectedIcons = cardIcons(english);
  const expectedUiKeys = uiKeys(english);
  const expectedShots = shots(english);

  it("matches English headings count, card count, icons, UI keys and shots in all 11 languages", () => {
    expect(expectedHeadings.length).toBe(22);
    expect(expectedCards).toBe(44);

    for (const language of LANGUAGES) {
      const content = readChapter07(language);
      expect(headingLevels(content), `${language} headings`).toEqual(expectedHeadings);
      expect(cardMarkers(content), `${language} ::: card markers`).toBe(expectedCards);
      expect(cardIcons(content), `${language} card icons`).toEqual(expectedIcons);
      expect(uiKeys(content), `${language} {{ui:...}} keys`).toEqual(expectedUiKeys);
      expect(shots(content), `${language} shots`).toEqual(expectedShots);
    }
  });
});
