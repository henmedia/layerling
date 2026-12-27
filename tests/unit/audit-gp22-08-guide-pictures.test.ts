import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(GUIDE_LANGUAGES) as Array<keyof typeof GUIDE_LANGUAGES>;

type ShotEntry = {
  h2Index: number;
  h3Index: number;
  kind: "shot" | "still";
  name: string;
  alt: string;
};

function parseChapterShots(markdown: string): ShotEntry[] {
  const entries: ShotEntry[] = [];
  let h2Index = -1;
  let h3Index = -1;
  let inCode = false;
  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (line.startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (line.startsWith("## ")) {
      h2Index += 1;
      h3Index = -1;
      continue;
    }
    if (line.startsWith("### ")) {
      h3Index += 1;
      continue;
    }
    const match = /^!\[([^\]]*)\]\((shot|still):([\w-]+)\)\s*$/.exec(line);
    if (match) {
      entries.push({
        h2Index,
        h3Index,
        kind: match[2] as "shot" | "still",
        name: match[3],
        alt: match[1],
      });
    }
  }
  return entries;
}

function readMessageValue(language: string, key: string): string {
  const file = join(root, "apps", "web", "src", "lib", `messages.${language}.ts`);
  const source = readFileSync(file, "utf8");
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escaped}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(source);
  if (!match) throw new Error(`Missing key ${key} in messages.${language}.ts`);
  return match[1];
}

function readGuideFile(language: string, chapterPrefix: string): string {
  const dir = join(root, "docs", "guide", language);
  const file = readdirSync(dir).find((entry) => entry.startsWith(`${chapterPrefix}-`) && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter ${chapterPrefix} in ${language}`);
  return readFileSync(join(dir, file), "utf8");
}

describe("audit gp22-08: guide pictures across all 27 languages", () => {
  it("translates UI labels in picture alt texts instead of leaving English terms", () => {
    const cases: Array<{
      language: string;
      chapter: string;
      shot: string;
      messageKey: string;
      forbiddenEnglish: RegExp;
    }> = [
      { language: "fr", chapter: "03", shot: "group-multicolor", messageKey: "inspector.multicolor", forbiddenEnglish: /\bMulticolor\b/ },
      { language: "fr", chapter: "04", shot: "align", messageKey: "editor.tool.align", forbiddenEnglish: /\bAlign\b/ },
      { language: "he", chapter: "03", shot: "group-multicolor", messageKey: "inspector.multicolor", forbiddenEnglish: /\bMulticolor\b/ },
      { language: "pt-pt", chapter: "03", shot: "group-multicolor", messageKey: "inspector.multicolor", forbiddenEnglish: /\bMulticolor\b/ },
      { language: "th", chapter: "03", shot: "paint", messageKey: "paint.title", forbiddenEnglish: /\bPaint\b/ },
      { language: "th", chapter: "08", shot: "name-tag-back", messageKey: "tagBack.back", forbiddenEnglish: /\bBack\b/ },
    ];

    for (const c of cases) {
      const entries = parseChapterShots(readGuideFile(c.language, c.chapter));
      const shot = entries.find((e) => e.name === c.shot);
      expect(shot, `${c.language}/${c.chapter}: shot ${c.shot}`).toBeDefined();
      const uiLabel = readMessageValue(c.language, c.messageKey);
      expect(shot!.alt, `${c.language}/${c.chapter} (${c.shot}) still contains English`).not.toMatch(c.forbiddenEnglish);
      expect(shot!.alt, `${c.language}/${c.chapter} (${c.shot}) should use UI label "${uiLabel}"`).toContain(uiLabel);
    }
  });

  it("places every picture under the same chapter and (h2, h3) heading as English in all 27 languages", () => {
    const enDir = join(root, "docs", "guide", "en");
    const enFiles = readdirSync(enDir).filter((f) => /^\d+-.*\.md$/.test(f)).sort();
    const enByNumber = new Map<string, ShotEntry[]>();
    for (const file of enFiles) {
      const num = file.slice(0, 2);
      enByNumber.set(num, parseChapterShots(readFileSync(join(enDir, file), "utf8")));
    }

    for (const language of LANGUAGES.filter((code) => code !== "en")) {
      const dir = join(root, "docs", "guide", language);
      expect(existsSync(dir), `guide directory for ${language}`).toBe(true);
      const files = readdirSync(dir).filter((f) => /^\d+-.*\.md$/.test(f)).sort();
      const byNumber = new Map<string, string>();
      for (const file of files) byNumber.set(file.slice(0, 2), file);

      for (const [num, enShots] of enByNumber) {
        const myFile = byNumber.get(num);
        expect(myFile, `${language}: chapter ${num}`).toBeDefined();
        const myShots = parseChapterShots(readFileSync(join(dir, myFile!), "utf8"));
        expect(
          myShots.map((s) => `${s.kind}:${s.name}@${s.h2Index}.${s.h3Index}`),
          `${language}/${myFile} picture order and heading placement`,
        ).toEqual(enShots.map((s) => `${s.kind}:${s.name}@${s.h2Index}.${s.h3Index}`));

        for (let i = 0; i < myShots.length; i += 1) {
          expect(myShots[i].alt.trim().length, `${language}/${myFile} (${myShots[i].name}) non-empty alt`).toBeGreaterThan(0);
          // A caption that is a tool's name alone is translated by the interface.
          if (/^\{\{ui:[\w.-]+\}\}$/.test(myShots[i].alt.trim())) continue;
          expect(myShots[i].alt.trim(), `${language}/${myFile} (${myShots[i].name}) translated alt`).not.toBe(enShots[i].alt.trim());
        }
      }
    }
  });
});
