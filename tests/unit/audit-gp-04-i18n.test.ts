import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GUIDE_LANGUAGE_TEXTS } from "@/lib/guideLanguageTexts";
import { LANGUAGE_BOOT_SCRIPT, LANGUAGE_INFO, LANGUAGES, languageFromTag } from "@/lib/i18n";

const MESSAGE_FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(MESSAGE_FILES).find(([path]) => path.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

describe("audit gp-04: language tag and boot script prototype safety", () => {
  it("rejects Object.prototype property names in languageFromTag", () => {
    expect(languageFromTag("toString")).toBeNull();
    expect(languageFromTag("constructor")).toBeNull();
    expect(languageFromTag("valueOf")).toBeNull();
    expect(languageFromTag("hasOwnProperty")).toBeNull();
    expect(languageFromTag("__proto__")).toBeNull();
  });

  it("ignores Object.prototype property names in LANGUAGE_BOOT_SCRIPT", () => {
    const painted = (languages: string[], stored: string | null = null) => {
      const documentElement = { lang: "" };
      const run = new Function("document", "navigator", "localStorage", LANGUAGE_BOOT_SCRIPT);
      run({ documentElement }, { languages, language: languages[0] }, { getItem: () => stored });
      return documentElement.lang;
    };

    expect(painted(["en-US"], "toString")).toBe("en");
    expect(painted(["de-DE"], "constructor")).toBe("de");
    expect(painted(["toString", "de-DE"])).toBe("de");
    expect(painted(["constructor", "valueOf"])).toBe("en");
    expect(painted(["zh-Hant-TW"])).toBe("zh-TW");
    expect(painted(["pt-BR"])).toBe("pt-BR");
  });

  it("maps no/no-NO to nb and zh-SG to zh-cn while leaving generic pt unmapped", () => {
    expect(languageFromTag("no")).toBe("nb");
    expect(languageFromTag("no-NO")).toBe("nb");
    expect(languageFromTag("NO-no")).toBe("nb");
    expect(languageFromTag("zh-SG")).toBe("zh-cn");
    expect(languageFromTag("zh-sg")).toBe("zh-cn");
    expect(languageFromTag("pt")).toBeNull();
    expect(languageFromTag("pt-BR")).toBe("pt-br");
    expect(languageFromTag("pt-PT")).toBe("pt-pt");

    const painted = (languages: string[], stored: string | null = null) => {
      const documentElement = { lang: "" };
      const run = new Function("document", "navigator", "localStorage", LANGUAGE_BOOT_SCRIPT);
      run({ documentElement }, { languages, language: languages[0] }, { getItem: () => stored });
      return documentElement.lang;
    };

    expect(painted(["no"])).toBe("nb");
    expect(painted(["no-NO"])).toBe("nb");
    expect(painted(["zh-SG"])).toBe("zh-CN");
    expect(painted(["pt"])).toBe("en");
    expect(painted(["toString-XX"])).toBe("en");
  });
});

describe("audit gp-04: translated 2D sketch plate aria-label", () => {
  it("uses t(\"aria.sketchPlate\") in SketchWorkspace instead of hardcoded English", () => {
    const source = readFileSync(
      fileURLToPath(new URL("../../apps/web/src/components/SketchWorkspace.tsx", import.meta.url)),
      "utf8",
    );
    expect(source).not.toContain('aria-label="2D sketch plate"');
    expect(source).toContain('aria-label={t("aria.sketchPlate")}');
  });

  it("defines aria.sketchPlate in every registered language", () => {
    for (const language of LANGUAGES) {
      const value = catalogueOf(language)?.["aria.sketchPlate"];
      expect(value?.trim(), language).toBeTruthy();
    }
  });
});

describe("audit gp-04: English copy-paste slips fixed", () => {
  it("translates the previously untranslated keys to match their sibling translations", () => {
    expect(catalogueOf("ar")?.["nameTag.defaultText"]).toBe("اسم");
    expect(catalogueOf("cs")?.["vase.qualityStandard"]).toBe("Standardní");
    expect(catalogueOf("da")?.["shape.loft"]).toBe("Overgang");
    expect(catalogueOf("ms")?.["aria.workplane"]).toBe("Platform kerja");
    expect(catalogueOf("ms")?.["guide.group.workplane"]).toBe("Platform kerja");
    expect(catalogueOf("ms")?.["editor.tool.bundle"]).toBe("Himpunan");
    expect(catalogueOf("ms")?.["surfaceTexture.woodPine"]).toBe("Pain");
    expect(catalogueOf("nl")?.["shape.loft"]).toBe("Overgang");
    expect(catalogueOf("ro")?.["loft.name"]).toBe("Tranziție");
  });
});

describe("audit gp-04: build-only guide language texts stay out of client code", () => {
  it("keeps guide chrome strings in GUIDE_LANGUAGE_TEXTS and off LANGUAGE_INFO", () => {
    for (const language of LANGUAGES) {
      expect("guide" in LANGUAGE_INFO[language], language).toBe(false);
      expect(GUIDE_LANGUAGE_TEXTS[language], language).toBeDefined();
      expect(GUIDE_LANGUAGE_TEXTS[language].site.trim(), language).toBeTruthy();
    }
  });

  it("is never imported by any file under apps/web/src", () => {
    const srcRoot = fileURLToPath(new URL("../../apps/web/src", import.meta.url));
    const importers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name) && entry.name !== "guideLanguageTexts.ts") {
          const text = readFileSync(full, "utf8");
          if (/(?:from|import|require)\s*\(?\s*["'][^"']*guideLanguageTexts[^"']*["']/.test(text)) importers.push(full);
        }
      }
    };
    walk(srcRoot);
    expect(importers).toEqual([]);
  });
});
