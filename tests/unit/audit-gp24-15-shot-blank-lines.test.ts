import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the guide build is a plain .mjs module
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(GUIDE_LANGUAGES) as Array<keyof typeof GUIDE_LANGUAGES>;

describe("audit gp24-15: every shot:/still: picture line keeps a blank line before and after it in all 27 languages", () => {
  it("has a blank line before and after every picture line across all 513 guide files", () => {
    const violations: string[] = [];
    let pictureCount = 0;

    for (const language of LANGUAGES) {
      const dir = join(root, "docs", "guide", language);
      const files = readdirSync(dir).filter((entry) => /^\d+-.*\.md$/.test(entry)).sort();
      expect(files.length, `${language} chapter count`).toBe(19);

      for (const file of files) {
        const lines = readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n").split("\n");
        let inCode = false;
        for (let idx = 0; idx < lines.length; idx += 1) {
          const line = lines[idx];
          if (line.startsWith("```")) {
            inCode = !inCode;
            continue;
          }
          if (inCode) continue;
          if (!/^!\[[^\]]*\]\((?:shot|still):[\w-]+\)\s*$/.test(line)) continue;
          pictureCount += 1;
          if (idx > 0 && lines[idx - 1].trim() !== "") {
            violations.push(`${language}/${file}:${idx + 1} missing blank line before picture`);
          }
          if (idx + 1 < lines.length && lines[idx + 1].trim() !== "") {
            violations.push(`${language}/${file}:${idx + 1} missing blank line after picture`);
          }
        }
      }
    }

    expect(pictureCount).toBeGreaterThan(500);
    expect(violations).toEqual([]);
  });
});
