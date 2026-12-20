import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the guide build is a plain .mjs module
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(GUIDE_LANGUAGES) as Array<keyof typeof GUIDE_LANGUAGES>;

function readShotAlt(language: string, chapterPrefix: string, shotName: string): string {
  const dir = join(root, "docs", "guide", language);
  const file = readdirSync(dir).find((entry) => entry.startsWith(`${chapterPrefix}-`) && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter ${chapterPrefix} in ${language}`);
  const text = readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n");
  const escaped = shotName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`^!\\[([^\\]]*)\\]\\((?:shot|still):${escaped}\\)\\s*$`, "m").exec(text);
  if (!match) throw new Error(`Missing shot:${shotName} in ${language}/${file}`);
  return match[1];
}

function readMessageValue(language: string, key: string): string {
  const file = join(root, "apps", "web", "src", "lib", `messages.${language}.ts`);
  const source = readFileSync(file, "utf8");
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escaped}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(source);
  if (!match) throw new Error(`Missing key ${key} in messages.${language}.ts`);
  return match[1];
}

describe("audit gp23-10: shot:tool-insert and shot:scale-percent captions across all 27 languages", () => {
  it("uses the localized toolInsert.title UI label in shot:tool-insert captions", () => {
    const enAlt = readShotAlt("en", "09", "tool-insert");
    for (const language of LANGUAGES) {
      const alt = readShotAlt(language, "09", "tool-insert");
      const title = readMessageValue(language, "toolInsert.title");
      expect(alt, `${language}/09 (shot:tool-insert) must use UI label "${title}"`).toContain(title);
      if (language !== "en") {
        expect(alt.trim(), `${language}/09 (shot:tool-insert) translated`).not.toBe(enAlt.trim());
        expect(alt, `${language}/09 (shot:tool-insert) no English "Tool insert"`).not.toMatch(/\bTool insert\b/i);
      }
    }
  });

  it("uses the localized scalePercent UI labels in shot:scale-percent captions", () => {
    const enAlt = readShotAlt("en", "04", "scale-percent");
    const uiKeys = [
      "scalePercent.title",
      "scalePercent.by.percent",
      "scalePercent.by.scale",
      "scalePercent.mode.together",
      "scalePercent.mode.each",
    ] as const;

    for (const language of LANGUAGES) {
      const alt = readShotAlt(language, "04", "scale-percent");
      for (const key of uiKeys) {
        const label = readMessageValue(language, key);
        expect(alt, `${language}/04 (shot:scale-percent) must use ${key} "${label}"`).toContain(label);
      }
      if (language !== "en") {
        expect(alt.trim(), `${language}/04 (shot:scale-percent) translated`).not.toBe(enAlt.trim());
        expect(alt, `${language}/04 (shot:scale-percent) no English UI labels`).not.toMatch(/\b(?:Scale by percent|Model scale|Each in place)\b/i);
      }
    }
    // Guard against stale compound wording where a shorter UI label was a substring (e.g. ru "масштаб модели" vs "Масштаб").
    expect(readShotAlt("ru", "04", "scale-percent")).not.toContain("масштаб модели");
    expect(readShotAlt("de", "04", "scale-percent")).not.toContain("Modellmaßstab");
    expect(readShotAlt("zh-cn", "09", "tool-insert")).not.toContain("刀具嵌件");
  });
});
