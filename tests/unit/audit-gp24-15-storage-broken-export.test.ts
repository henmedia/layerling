import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const LIB_ROOT = resolve(__dirname, "../../apps/web/src/lib");

function allMessageLanguages(): string[] {
  return readdirSync(LIB_ROOT)
    .map((f) => /^messages\.([a-z]{2}(?:-[a-z]{2})?)\.ts$/.exec(f)?.[1])
    .filter((lang): lang is string => Boolean(lang))
    .sort();
}

function readMessageValue(language: string, key: string): string {
  const source = readFileSync(join(LIB_ROOT, `messages.${language}.ts`), "utf8");
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escaped}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(source);
  if (!match) throw new Error(`Missing key ${key} in messages.${language}.ts`);
  return match[1];
}

describe("audit gp24-15: notice.storageBroken localizes Export -> LYL across all 28 languages", () => {
  it("never leaves untranslated English 'Export → LYL' where editor.export is localized, and keeps required cues", () => {
    const languages = allMessageLanguages();
    expect(languages).toHaveLength(28);

    const failures: string[] = [];
    for (const language of languages) {
      const exportLabel = readMessageValue(language, "editor.export");
      const storageBroken = readMessageValue(language, "notice.storageBroken");
      const hintCopy = readMessageValue(language, "notice.designNotSavedHintCopy");

      expect(storageBroken, `${language}: keeps {backupAll}`).toContain("{backupAll}");
      expect(storageBroken, `${language}: keeps chrome://settings/content/siteData`).toContain("chrome://settings/content/siteData");
      expect(storageBroken, `${language}: keeps layerling.com`).toContain("layerling.com");

      // Polish uses the noun "Eksport → LYL" consistently in all notice/guide keys (button is imperative "Eksportuj").
      const expectedLabel = language === "pl" ? "Eksport" : exportLabel;
      const escapedLabel = expectedLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const localizedArrow = new RegExp(`${escapedLabel}[»」]?\\s*[→←]\\s*LYL`, "i");

      expect(hintCopy, `${language}: notice.designNotSavedHintCopy uses localized export label`).toMatch(localizedArrow);

      if (exportLabel !== "Export" && storageBroken.includes("Export → LYL")) {
        failures.push(`${language}: untranslated "Export → LYL" (expected "${expectedLabel}")`);
      } else if (!localizedArrow.test(storageBroken)) {
        failures.push(`${language}: missing localized "${expectedLabel} → LYL" in notice.storageBroken`);
      }
    }
    expect(failures).toEqual([]);
  });
});
