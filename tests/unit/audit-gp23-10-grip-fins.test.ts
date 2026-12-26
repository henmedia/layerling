import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the guide build is a plain .mjs module
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");
const LANGUAGES = Object.keys(GUIDE_LANGUAGES) as Array<keyof typeof GUIDE_LANGUAGES>;

function readChapter05(language: string): string {
  const dir = join(root, "docs", "guide", language);
  const file = readdirSync(dir).find((entry) => entry.startsWith("05-") && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter 05 in ${language}`);
  return readFileSync(join(dir, file), "utf8");
}

function readMessageValue(language: string, key: string): string {
  const file = join(root, "apps", "web", "src", "lib", `messages.${language}.ts`);
  const source = readFileSync(file, "utf8");
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escaped}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(source);
  if (!match) throw new Error(`Missing key ${key} in messages.${language}.ts`);
  return match[1];
}

function uiKeys(line: string): string[] {
  return [...line.matchAll(/\{\{ui:([^}]+)\}\}/g)].map((m) => m[1]);
}

describe("audit gp23-10: grip fins paragraph in chapter 5 across all 27 languages", () => {
  it("has a translated grip fins paragraph between magnets and spotsPlace with English UI marks and numbers", () => {
    const enLines = readChapter05("en").replace(/\r\n/g, "\n").split("\n");
    const enSnapLine = enLines.find((line) => line.startsWith("{{ui:split.connectors.snaps}}"));
    expect(enSnapLine).toBeDefined();
    const expectedUiKeys = [...uiKeys(enSnapLine!)].sort();
    expect(expectedUiKeys).toEqual([
      "split.connectorClearance",
      "split.connectorCount",
      "split.connectors.snaps",
      "split.snapDepth",
      "split.snapHold",
      "split.snapThickness",
    ]);

    for (const language of LANGUAGES) {
      const lines = readChapter05(language).replace(/\r\n/g, "\n").split("\n");
      const magnetsIndex = lines.findIndex((line) => line.includes("{{ui:split.connectors.magnets}}"));
      // The paragraph of its own; a sentence before it may name the fins too.
      const snapsIndex = lines.findIndex((line, index) => index > magnetsIndex && line.includes("{{ui:split.connectors.snaps}}"));
      const spotsIndex = lines.findIndex((line) => line.includes("{{ui:split.spotsPlace}}"));

      expect(magnetsIndex, `${language}: magnets paragraph`).toBeGreaterThan(-1);
      expect(snapsIndex, `${language}: snaps paragraph`).toBeGreaterThan(magnetsIndex);
      expect(spotsIndex, `${language}: spotsPlace paragraph`).toBeGreaterThan(snapsIndex);
      expect(snapsIndex - magnetsIndex, `${language}: snaps right after magnets`).toBe(2);
      expect(spotsIndex - snapsIndex, `${language}: spotsPlace right after snaps`).toBe(2);

      const snapLine = lines[snapsIndex];
      expect([...uiKeys(snapLine)].sort(), `${language}: {{ui:...}} keys match English`).toEqual(expectedUiKeys);

      const spotsLabel = readMessageValue(language, "split.spotsPlace");
      expect(snapLine, `${language}: uses localized split.spotsPlace label "${spotsLabel}"`).toContain(spotsLabel);

      if (language !== "en") {
        expect(snapLine.trim(), `${language}: translated`).not.toBe(enSnapLine!.trim());
        expect(snapLine, `${language}: no untranslated "Place by hand"`).not.toContain("Place by hand");
      }

      // Verify key technical numbers (comma or dot decimal).
      const normalized = snapLine.replace(/(\d),(\d)/g, "$1.$2");
      for (const expected of ["7", "14", "0.8", "1.6", "0.2", "0.5", "0.1", "21", "8"]) {
        expect(normalized, `${language}: mentions ${expected}`).toMatch(new RegExp(`(?<!\\d)${expected.replace(".", "\\.")}(?!\\d)`));
      }
    }
  });
});
