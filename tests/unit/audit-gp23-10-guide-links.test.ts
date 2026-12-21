import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDE_CHAPTERS, GUIDE_SECTIONS, guideChapterForShape, guideHref, guideSectionForShape, type GuideSection } from "@/lib/guideLinks";
import { LANGUAGE_INFO, type Language } from "@/lib/languages";
// @ts-expect-error the guide build is a plain .mjs module
import { slugify } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");

function chapterHeadingIds(language: string, chapterNumber: string): string[] {
  const dir = join(root, "docs", "guide", language);
  const file = readdirSync(dir).find((entry) => entry.startsWith(chapterNumber) && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter ${chapterNumber} in ${language}`);
  const lines = readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n").split("\n");
  const ids: string[] = [];
  let inCode = false;
  for (const line of lines) {
    if (line.startsWith("```")) { inCode = !inCode; continue; }
    if (inCode) continue;
    const match = /^#{1,3} (.+)$/.exec(line);
    if (match) ids.push(slugify(match[1].trim()));
  }
  return ids;
}

describe("audit gp23-10: guideLinks shape mapping and anchor heading parity", () => {
  it("routes bearing shapes to chapter 9 Gears section where Bearing is documented", () => {
    expect(guideSectionForShape({ kind: "bearing" })).toBe("gears");
    expect(guideChapterForShape({ kind: "bearing" })).toBe("threads");
    expect(guideHref("en", guideChapterForShape({ kind: "bearing" }), guideSectionForShape({ kind: "bearing" }))).toBe(
      "/guide/threads-and-mechanics.html#gears",
    );
    expect(guideHref("de", guideChapterForShape({ kind: "bearing" }), guideSectionForShape({ kind: "bearing" }))).toBe(
      "/anleitung/gewinde-und-mechanik.html#zahnraeder",
    );
  });

  it("points every explicit localized anchor in GUIDE_SECTIONS to the same heading position as English across all 27 languages", () => {
    const enDir = join(root, "docs", "guide", "en");
    const enFiles = readdirSync(enDir).filter((entry) => entry.endsWith(".md"));
    const headingCache = new Map<string, string[]>();
    const getHeadings = (language: string, chapterNumber: string) => {
      const key = `${language}:${chapterNumber}`;
      let ids = headingCache.get(key);
      if (!ids) {
        ids = chapterHeadingIds(language, chapterNumber);
        headingCache.set(key, ids);
      }
      return ids;
    };

    const mismatches: string[] = [];
    for (const [sectionName, section] of Object.entries(GUIDE_SECTIONS) as Array<[GuideSection, (typeof GUIDE_SECTIONS)[GuideSection]]>) {
      const enSlug = GUIDE_CHAPTERS[section.chapter].en;
      const enFile = enFiles.find((entry) => entry.endsWith(`-${enSlug}.md`))!;
      const chapterNumber = enFile.slice(0, 3);
      const enHeadings = getHeadings("en", chapterNumber);
      const enIndex = enHeadings.indexOf(section.en);
      expect(enIndex, `en ${sectionName}: #${section.en}`).toBeGreaterThan(-1);

      for (const language of Object.keys(LANGUAGE_INFO) as Language[]) {
        if (language === "en") continue;
        const explicit = (section as Record<string, string>)[language];
        if (!explicit || explicit === section.en) continue;
        const localHeadings = getHeadings(language, chapterNumber);
        expect(localHeadings.length, `${language}/${chapterNumber} heading count`).toBe(enHeadings.length);
        if (localHeadings[enIndex] !== explicit) {
          mismatches.push(`${sectionName} [${language}]: anchor #${explicit} != heading[${enIndex}] #${localHeadings[enIndex]}`);
        }
      }
    }
    expect(mismatches).toEqual([]);
  });
});
