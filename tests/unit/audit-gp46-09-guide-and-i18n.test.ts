import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ensureLanguageLoaded, LANGUAGE_INFO, LANGUAGES, shownNumber, translate, translatePlural, type Language, type MessageKey } from "@/lib/i18n";

const ROOT = resolve(__dirname, "../..");
const GUIDE_DIR = resolve(ROOT, "docs/guide");

function readGuide(language: Language, chapter: string): string {
  return readFileSync(resolve(GUIDE_DIR, language, chapter), "utf8");
}

function prefixBeforeParen(text: string): string {
  return text.replace(/\s*[（(][^）)]*[）)]\s*$/, "").trim();
}

describe("audit gp46-09: guide UI names, localized key labels, decimal commas, and plurals", () => {
  beforeAll(async () => {
    await Promise.all(LANGUAGES.map((language) => ensureLanguageLoaded(language)));
  });

  it("uses localized key names in every guide chapter and in the German quick guide", () => {
    const violations: string[] = [];
    for (const language of LANGUAGES) {
      const keyNames = LANGUAGE_INFO[language].keyNames;
      if (!keyNames) continue;
      const dir = resolve(GUIDE_DIR, language);
      for (const file of readdirSync(dir).filter((name) => name.endsWith(".md"))) {
        const text = readFileSync(resolve(dir, file), "utf8");
        for (const match of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
          const key = match[1];
          const localized = keyNames[key as keyof typeof keyNames];
          if (localized && localized !== key) {
            violations.push(`${language}/${file}: [[${key}]] -> [[${localized}]]`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
    expect(translate("de", "guide.workplane.reset")).toContain("Umschalt+W");
    expect(translate("de", "guide.workplane.reset")).not.toContain("Shift+W");
  });

  it("matches hand-typed bold UI names in chapters 02, 10, 11, and 12 to each language's dictionary", () => {
    const mismatches: string[] = [];
    for (const language of LANGUAGES) {
      const ch02 = readGuide(language, "02-view-and-workplane.md");
      for (const key of ["contextMenu.selectAll", "contextMenu.selectMultiple"] as const) {
        const label = translate(language, key);
        if (!ch02.includes(`**${label}**`)) mismatches.push(`${language}/02: missing **${label}** (${key})`);
      }

      const ch10 = readGuide(language, "10-measuring-and-notes.md");
      const deleteAll = prefixBeforeParen(translate(language, "point.deleteAll"));
      if (!ch10.includes(`**${deleteAll}**`)) mismatches.push(`${language}/10: missing **${deleteAll}** (point.deleteAll)`);
      if (language !== "cs") {
        const removeAll = prefixBeforeParen(translate(language, "contextMenu.removeAllPoints"));
        if (!ch10.includes(`**${removeAll}**`)) mismatches.push(`${language}/10: missing **${removeAll}** (contextMenu.removeAllPoints)`);
      }

      const overhangLabel = prefixBeforeParen(translate(language, "visibility.overhangs"));
      const ch11 = readGuide(language, "11-printing.md");
      if (!ch11.includes(overhangLabel)) mismatches.push(`${language}/11: missing "${overhangLabel}" (visibility.overhangs)`);

      const quickOverhangs = translate(language, "guide.select.overhangs");
      if (!quickOverhangs.toLowerCase().includes(overhangLabel.toLowerCase())) {
        mismatches.push(`${language} guide.select.overhangs: missing "${overhangLabel}"`);
      }

      const ch12 = readGuide(language, "12-files-and-saving.md");
      const svgWidth = translate(language, "import.svgWidth");
      if (!ch12.includes(`**${svgWidth}**`)) mismatches.push(`${language}/12: missing **${svgWidth}** (import.svgWidth)`);
    }
    expect(readGuide("ro", "12-files-and-saving.md")).not.toContain("**Save as…**");
    expect(readGuide("ro", "12-files-and-saving.md")).toContain(`**${translate("ro", "export.stlSaveAs")}**`);
    expect(mismatches).toEqual([]);
  });

  it("matches hand-typed UI names in 19-features.md to each language's dictionary", () => {
    const keys: MessageKey[] = [
      "lid.type.slideOver",
      "split.colorsApply",
      "edge.pickFace",
      "cutOut.keepBoth",
      "workspace.rotationArrowsOnPlate",
      "split.modeStretch",
      "workspace.viewCubePosition",
      "camera.sketchFromOutline",
      "prop.gridfinityTrayRim",
    ];
    const mismatches: string[] = [];
    for (const language of LANGUAGES) {
      const ch19 = readGuide(language, "19-features.md");
      const ch19Lower = ch19.toLowerCase();
      for (const key of keys) {
        const label = translate(language, key);
        if (!ch19Lower.includes(label.toLowerCase())) mismatches.push(`${language}/19-features.md: missing "${label}" (${key})`);
      }
      const overhangLabel = prefixBeforeParen(translate(language, "visibility.overhangs"));
      if (!ch19Lower.includes(overhangLabel.toLowerCase())) {
        mismatches.push(`${language}/19-features.md: missing "${overhangLabel}" (visibility.overhangs)`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("uses decimal commas in comma-decimal guide calculation and scale examples", () => {
    const violations: string[] = [];
    for (const language of LANGUAGES) {
      if (!shownNumber(1.5, language).includes(",")) continue;
      for (const [chapter, forbidden] of [
        ["07-sketches.md", ["60+12.5", "40+12.5", "90-14.5"]],
        ["19-features.md", ["60+12.5"]],
      ] as const) {
        const text = readGuide(language, chapter);
        for (const pattern of forbidden) {
          if (text.includes(pattern)) violations.push(`${language}/${chapter}: ${pattern}`);
        }
      }
    }
    expect(readGuide("tr", "04-select-and-arrange.md")).toContain("1:19,05");
    expect(readGuide("tr", "04-select-and-arrange.md")).not.toContain("1:19.05");
    expect(readGuide("tr", "14-ai-with-mcp.md")).not.toContain("0.2 ile 5 mm");
    expect(readGuide("uk", "03-shapes.md")).toContain("«10*1,1»");
    expect(readGuide("uk", "03-shapes.md")).not.toContain("«10*1.1»");
    expect(violations).toEqual([]);
  });

  it("uses Arabic neutral base wording for cut-out counts at 0 and 100 while keeping dual, few, and many", () => {
    expect(translatePlural("ar", 100, "cutOut.partCount", "cutOut.partCount")).toBe("الأجزاء: 100");
    expect(translatePlural("ar", 0, "cutOut.partCount", "cutOut.partCount")).toBe("الأجزاء: 0");
    expect(translatePlural("ar", 2, "cutOut.partCount", "cutOut.partCount")).toBe("جزءان (2)");
    expect(translatePlural("ar", 5, "cutOut.partCount", "cutOut.partCount")).toBe("5 أجزاء");
    expect(translatePlural("ar", 11, "cutOut.partCount", "cutOut.partCount")).toBe("11 جزءًا");

    expect(translatePlural("ar", 100, "status.cutOutDoneMany", "status.cutOutDoneMany", { host: "Box" })).toBe("تم قطع الأجزاء (100) من Box");
    expect(translatePlural("ar", 100, "status.cutOutDoneManyClearance", "status.cutOutDoneManyClearance", { host: "Box", size: "0.2 mm" })).toBe(
      "تم قطع الأجزاء (100) من Box بخلوص 0.2 mm",
    );
    expect(translatePlural("ar", 100, "status.cutOutMcpMany", "status.cutOutMcpMany", { host: "Box" })).toBe("قام MCP بقطع الأجزاء (100) من Box");
  });

  it("uses singular forms for count 1 in Czech, Polish, and French (and 0 in French) on single-key tPlural messages", () => {
    expect(translatePlural("cs", 1, "cutOut.moreParts", "cutOut.moreParts")).toBe("a další 1");
    expect(translatePlural("cs", 5, "cutOut.moreParts", "cutOut.moreParts")).toBe("a dalších 5");
    expect(translatePlural("cs", 1, "notice.backupRestored", "notice.backupRestored", { name: "a.zip" })).toBe("Obnoven 1 projekt z a.zip");
    expect(translatePlural("cs", 1, "notice.backupRestoredPartly", "notice.backupRestoredPartly", { name: "a.zip", failed: "x" })).toBe(
      "Obnoven 1 projekt z a.zip; nelze přečíst: x",
    );
    expect(translatePlural("cs", 1, "status.holePatternCreated", "status.holePatternCreated")).toBe("Vytvořen rastr s 1 otvorem, sloučeným s tělesem");
    expect(translatePlural("cs", 1, "status.holePatternCreatedPieces", "status.holePatternCreatedPieces")).toBe("Vzor vytvořen: 1 kus, sloučen s tělesem");
    expect(translatePlural("cs", 1, "status.insertedDesign", "status.insertedDesign", { name: "a.lyl" })).toBe("Vloženo 1 těleso z a.lyl");

    expect(translatePlural("pl", 1, "status.holePatternCreatedPieces", "status.holePatternCreatedPieces")).toBe(
      "Wzór utworzony: 1 element, zgrupowany z bryłą",
    );
    expect(translatePlural("pl", 5, "status.holePatternCreatedPieces", "status.holePatternCreatedPieces")).toBe(
      "Wzór utworzony: 5 elementów, zgrupowanych z bryłą",
    );

    expect(translatePlural("fr", 0, "dashboard.shapeCount", "dashboard.shapeCount")).toBe("0 forme");
    expect(translatePlural("fr", 1, "dashboard.shapeCount", "dashboard.shapeCount")).toBe("1 forme");
    expect(translatePlural("fr", 2, "dashboard.shapeCount", "dashboard.shapeCount")).toBe("2 formes");
    expect(translatePlural("fr", 1, "notice.backupRestored", "notice.backupRestored", { name: "a.zip" })).toBe("1 design restauré depuis a.zip");
    expect(translatePlural("fr", 1, "status.holePatternCreated", "status.holePatternCreated")).toBe(
      "Motif de trous créé : 1 trou, groupé avec le corps",
    );
    expect(translatePlural("fr", 1, "status.insertedDesign", "status.insertedDesign", { name: "a.lyl" })).toBe("1 corps inséré depuis a.lyl");
    expect(translatePlural("fr", 1, "status.arrayCreated", "status.arrayCreated")).toBe("Motif créé : 1 copie");
    expect(translatePlural("fr", 1, "status.pointsAdded", "status.pointsAdded")).toBe("1 point de référence placé");
  });
});
