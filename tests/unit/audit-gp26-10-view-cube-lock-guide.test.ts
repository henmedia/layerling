import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the guide build is a plain .mjs module
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(GUIDE_LANGUAGES) as Array<keyof typeof GUIDE_LANGUAGES>;

function readChapter(language: string, prefix: string): { file: string; text: string } {
  const dir = join(root, "docs", "guide", language);
  const file = readdirSync(dir).find((entry) => entry.startsWith(`${prefix}-`) && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter ${prefix} in ${language}`);
  return { file, text: readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n") };
}

function headingLevels(markdown: string): number[] {
  const levels: number[] = [];
  let inCode = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) { inCode = !inCode; continue; }
    if (inCode) continue;
    const match = /^(#{1,3}) /.exec(line);
    if (match) levels.push(match[1].length);
  }
  return levels;
}

function headingIndexBeforeLine(lines: string[], lineIndex: number): number {
  let headingIndex = -1;
  let inCode = false;
  for (let i = 0; i < lineIndex; i += 1) {
    if (lines[i].startsWith("```")) { inCode = !inCode; continue; }
    if (!inCode && /^#{1,3} /.test(lines[i])) headingIndex += 1;
  }
  return headingIndex;
}

describe("audit gp26-10: workspace.viewCubeLocksSideView documented in chapter 2 and FAQ in all 27 languages", () => {
  it("documents workspace.viewCubeLocksSideView in chapter 2 under The view cube and Appearance: the view at the same headings as English", () => {
    const enText = readChapter("en", "02").text;
    const enLines = enText.split("\n");
    const enLevels = headingLevels(enText);
    const enHitLines = enLines.map((l, i) => (l.includes("{{ui:workspace.viewCubeLocksSideView}}") ? i : -1)).filter((i) => i >= 0);
    expect(enHitLines.length, "en/02: two mentions of viewCubeLocksSideView").toBe(2);
    const enHeadingIndices = enHitLines.map((i) => headingIndexBeforeLine(enLines, i));

    for (const language of LANGUAGES) {
      const { file, text } = readChapter(language, "02");
      const lines = text.split("\n");
      expect(headingLevels(text), `${language}/${file}: heading levels`).toEqual(enLevels);
      const hits = lines.map((l, i) => (l.includes("{{ui:workspace.viewCubeLocksSideView}}") ? i : -1)).filter((i) => i >= 0);
      expect(hits.length, `${language}/${file}: two mentions of viewCubeLocksSideView`).toBe(2);
      expect(hits.map((i) => headingIndexBeforeLine(lines, i)), `${language}/${file}: same headings as EN`).toEqual(enHeadingIndices);
      for (let i = 0; i < lines.length; i += 1) {
        if (/\((?:shot|still):[\w-]+\)/.test(lines[i]) && i + 1 < lines.length) {
          expect(lines[i + 1].trim(), `${language}/${file}:${i + 1} blank line after shot`).toBe("");
        }
      }
    }
  });

  it("answers how to stop the view cube from locking side views in chapter 18 (FAQ) at the same heading as English", () => {
    const enText = readChapter("en", "18").text;
    const enLines = enText.split("\n");
    const enLevels = headingLevels(enText);
    const enIdx = enLines.findIndex((l) => l.includes("{{ui:workspace.viewCubeLocksSideView}}"));
    expect(enIdx, "en/18: FAQ mentions viewCubeLocksSideView").toBeGreaterThan(-1);
    const enHeadingIdx = headingIndexBeforeLine(enLines, enIdx);
    const enKeepsIdx = enLines.findIndex((l) => l.includes("{{ui:workspace.viewCubeKeepsTurn}}"));
    expect(enHeadingIdx, "en/18: right after viewCubeKeepsTurn FAQ").toBe(headingIndexBeforeLine(enLines, enKeepsIdx) + 1);

    for (const language of LANGUAGES) {
      const { file, text } = readChapter(language, "18");
      const lines = text.split("\n");
      expect(headingLevels(text), `${language}/${file}: heading levels`).toEqual(enLevels);
      const idx = lines.findIndex((l) => l.includes("{{ui:workspace.viewCubeLocksSideView}}"));
      expect(idx, `${language}/${file}: FAQ mentions viewCubeLocksSideView`).toBeGreaterThan(-1);
      expect(headingIndexBeforeLine(lines, idx), `${language}/${file}: same heading as EN`).toBe(enHeadingIdx);
      expect(lines[idx], `${language}/${file}: names workspace.appearance`).toContain("{{ui:workspace.appearance}}");
    }
  });
});
