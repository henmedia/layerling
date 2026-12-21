import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the guide build is a plain .mjs module
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(GUIDE_LANGUAGES) as Array<keyof typeof GUIDE_LANGUAGES>;

function readChapter12(language: string): { file: string; text: string } {
  const dir = join(root, "docs", "guide", language);
  const file = readdirSync(dir).find((entry) => entry.startsWith("12-") && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter 12 in ${language}`);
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

describe("audit gp24-15: chapter 12 names dashboard.sortLabel across all 27 languages", () => {
  it("mentions dashboard.sortLabel in the card-order bullet under Folders for your designs at the exact EN heading", () => {
    const en12 = readChapter12("en").text;
    const enLines = en12.split("\n");
    const enLevels = headingLevels(en12);
    const enSortIdx = enLines.findIndex((line) => line.includes("{{ui:dashboard.sortRecent}}"));
    expect(enSortIdx).toBeGreaterThan(-1);
    const enHeadingIdx = headingIndexBeforeLine(enLines, enSortIdx);

    for (const language of LANGUAGES) {
      const { file, text } = readChapter12(language);
      const lines = text.split("\n");
      expect(headingLevels(text), `${language}/${file}: heading levels`).toEqual(enLevels);

      const sortIdx = lines.findIndex((line) => line.includes("{{ui:dashboard.sortRecent}}"));
      expect(sortIdx, `${language}/${file}: sort bullet`).toBeGreaterThan(-1);
      expect(headingIndexBeforeLine(lines, sortIdx), `${language}/${file}: same heading as EN`).toBe(enHeadingIdx);

      const line = lines[sortIdx];
      expect(line, `${language}/${file}: names dashboard.sortLabel`).toContain("{{ui:dashboard.sortLabel}}");
      expect(line, `${language}/${file}: names dashboard.sortRecent`).toContain("{{ui:dashboard.sortRecent}}");
      expect(line, `${language}/${file}: names dashboard.sortCreated`).toContain("{{ui:dashboard.sortCreated}}");
      expect(line, `${language}/${file}: names dashboard.sortName`).toContain("{{ui:dashboard.sortName}}");
    }
  });
});
