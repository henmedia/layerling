import { existsSync, readdirSync, readFileSync } from "node:fs";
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

function uiKeys(line: string): string[] {
  return [...line.matchAll(/\{\{ui:([^}]+)\}\}/g)].map((m) => m[1]);
}

function shotNames(markdown: string): string[] {
  const names: string[] = [];
  let inCode = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) { inCode = !inCode; continue; }
    if (inCode) continue;
    const match = /^!\[[^\]]*\]\((?:shot|still):([\w-]+)\)\s*$/.exec(line);
    if (match) names.push(match[1]);
  }
  return names;
}

describe("audit gp23-10: chapters 3 and 9 bearing and Wall-System open patterns in all 27 languages", () => {
  it("lists bearing under Mechanics in chapter 3 and keeps headings and shots aligned in all 27 languages", () => {
    const en3 = readChapter("en", "03").text;
    const enLevels = headingLevels(en3);
    const enShots = shotNames(en3);
    const expectedMechanicsKeys = [
      "library.section.mechanics",
      "shape.bearing",
      "shape.gear",
      "shape.hirth",
      "shape.knurl",
      "shape.pulley",
      "shape.ropePulley",
      "shape.spring",
      "shape.wormGearSet",
    ];

    for (const language of LANGUAGES) {
      const { file, text } = readChapter(language, "03");
      expect(headingLevels(text), `${language}/${file}: heading levels`).toEqual(enLevels);
      const shots = shotNames(text);
      expect(shots, `${language}/${file}: shot list`).toEqual(enShots);
      for (const shot of shots) {
        const own = join(root, "docs", "guide", "images", language, `${shot}.webp`);
        const fallback = join(root, "docs", "guide", "images", "en", `${shot}.webp`);
        expect(existsSync(own) || existsSync(fallback), `${language}/${file}: shot:${shot} exists`).toBe(true);
      }

      const mechanicsLine = text.split("\n").find((line) => line.includes("{{ui:library.section.mechanics}}"));
      expect(mechanicsLine, `${language}/${file}: mechanics bullet`).toBeDefined();
      expect([...uiKeys(mechanicsLine!)].sort(), `${language}/${file}: mechanics shapes incl. bearing`).toEqual(expectedMechanicsKeys);

      const machinePartsLine = text.split("\n").find((line) => line.includes("{{ui:library.section.machineParts}}"));
      expect(machinePartsLine, `${language}/${file}: machine parts bullet`).toBeDefined();
      expect([...uiKeys(machinePartsLine!)].sort(), `${language}/${file}: machine parts`).toEqual([
        "library.section.machineParts",
        "shape.linearRail",
        "shape.stepperMotor",
      ]);
    }
  });

  it("keeps chapter 9 bearing and Wall-System open-pattern paragraphs aligned with English headings, keys, numbers and shots", () => {
    const en9 = readChapter("en", "09").text;
    const enLines = en9.split("\n");
    const enLevels = headingLevels(en9);
    const enShots = shotNames(en9);

    const enBearingIdx = enLines.findIndex((line) => line.includes("{{ui:shape.bearing}}"));
    const enPatternIdx = enLines.findIndex((line) => line.includes("{{ui:prop.skadisBoardPattern}}"));
    const enBearingHeadingIdx = headingIndexBeforeLine(enLines, enBearingIdx);
    const enPatternHeadingIdx = headingIndexBeforeLine(enLines, enPatternIdx);
    const expectedBearingKeys = [...uiKeys(enLines[enBearingIdx])].sort();
    const expectedPatternKeys = [...uiKeys(enLines[enPatternIdx])].sort();

    for (const language of LANGUAGES) {
      const { file, text } = readChapter(language, "09");
      const lines = text.split("\n");
      expect(headingLevels(text), `${language}/${file}: heading levels`).toEqual(enLevels);
      const shots = shotNames(text);
      expect(shots, `${language}/${file}: shot list`).toEqual(enShots);
      for (const shot of shots) {
        const own = join(root, "docs", "guide", "images", language, `${shot}.webp`);
        const fallback = join(root, "docs", "guide", "images", "en", `${shot}.webp`);
        expect(existsSync(own) || existsSync(fallback), `${language}/${file}: shot:${shot} exists`).toBe(true);
      }

      const bearingIdx = lines.findIndex((line) => line.includes("{{ui:shape.bearing}}"));
      expect(bearingIdx, `${language}/${file}: bearing paragraph`).toBeGreaterThan(-1);
      expect(headingIndexBeforeLine(lines, bearingIdx), `${language}/${file}: bearing under Gears heading`).toBe(enBearingHeadingIdx);
      expect([...uiKeys(lines[bearingIdx])].sort(), `${language}/${file}: bearing UI keys`).toEqual(expectedBearingKeys);
      const normBearing = lines[bearingIdx].replace(/(\d),(\d)/g, "$1.$2");
      for (const num of ["608", "8", "22", "7", "45", "0.4"]) {
        expect(normBearing, `${language}/${file}: bearing number ${num}`).toMatch(new RegExp(`(?<!\\d)${num.replace(".", "\\.")}(?!\\d)`));
      }

      const patternIdx = lines.findIndex((line) => line.includes("{{ui:prop.skadisBoardPattern}}"));
      expect(patternIdx, `${language}/${file}: skadisBoardPattern paragraph`).toBeGreaterThan(-1);
      expect(headingIndexBeforeLine(lines, patternIdx), `${language}/${file}: pattern under Bin, cup and pegboard heading`).toBe(enPatternHeadingIdx);
      expect([...uiKeys(lines[patternIdx])].sort(), `${language}/${file}: pattern UI keys`).toEqual(expectedPatternKeys);
      expect(lines[patternIdx], `${language}/${file}: default rib 3 mm`).toMatch(/(?<!\d)3(?!\d)/);
    }
  });
});
