import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";

const ROOT = join(process.cwd());
const GUIDE = join(ROOT, "docs", "guide");

describe("audit gp48-07: guide 07-sketches shortcuts, DE panelScale cutout wording, and lowercase layerling", () => {
  it("lists Backspace and Redo (Ctrl+Shift+Z / Ctrl+Y) in 07-sketches.md across all 28 languages", () => {
    for (const lang of LANGUAGES) {
      const text = readFileSync(join(GUIDE, lang, "07-sketches.md"), "utf8").replace(/\r\n/g, "\n");
      const lines = text.split("\n");
      const sepIdx = lines.findLastIndex((line) => line.startsWith("| --- | --- |"));
      expect(sepIdx, `${lang}/07-sketches.md shortcut table`).toBeGreaterThan(0);
      const tableRows: string[] = [];
      for (let i = sepIdx + 1; i < lines.length && lines[i].startsWith("|"); i += 1) {
        tableRows.push(lines[i]);
      }
      expect(tableRows.length, `${lang}/07-sketches.md row count`).toBe(21);
      expect(tableRows[1], `${lang}/07-sketches.md delete row has Backspace`).toMatch(/[,،]\s*\[\[(?:Backspace|Rücktaste|Retroceso|Retour arrière|Backsteg)\]\]/);
      expect(tableRows[7], `${lang}/07-sketches.md redo row has Ctrl+Shift+Z and Ctrl+Y`).toMatch(/\[\[(?:Ctrl|Strg)\]\]\+\[\[(?:Shift|Umschalt|Mayús|Maj|Maiusc|Skift)\]\]\+\[\[Z\]\][,،]\s*\[\[(?:Ctrl|Strg)\]\]\+\[\[Y\]\]/);
    }
  });

  it("does not say linear panelScale slider slot is centered on the scale in DE 03-shapes.md", () => {
    const de = readFileSync(join(GUIDE, "de", "03-shapes.md"), "utf8");
    const line = de.split(/\r?\n/).find((l) => l.includes("{{ui:panelScale.addSliderSlot}}") && l.startsWith("-")) ?? "";
    expect(line).not.toContain("mittig zur Skala");
    expect(line).toContain("ausgerichtet");
  });

  it("writes layerling in lower case in guide and README prose across all 28 languages", () => {
    for (const lang of LANGUAGES) {
      const ch04 = readFileSync(join(GUIDE, lang, "04-select-and-arrange.md"), "utf8");
      expect(ch04, `${lang}/04-select-and-arrange.md`).not.toMatch(/\bLayerling\w*/);
    }
    for (const rel of [
      "docs/guide/en/03-shapes.md",
      "docs/guide/en/06-edges-and-hollowing.md",
      "docs/guide/en/07-sketches.md",
      "docs/guide/en/11-printing.md",
      "docs/guide/cs/01-getting-started.md",
      "docs/guide/cs/05-solids-and-holes.md",
      "docs/guide/sl/02-view-and-workplane.md",
    ]) {
      const text = readFileSync(join(ROOT, rel), "utf8");
      const without3dx = text.split(/\r?\n/).filter((line) => !line.includes("3DxWare")).join("\n");
      expect(without3dx, rel).not.toMatch(/\bLayerling\w*/);
    }
    const readme = readFileSync(join(ROOT, "README.md"), "utf8");
    expect(readme).not.toContain("before Layerling's scripts");
  });

  it("uses informal tu consistently in new European Portuguese (pt-pt) hover hints", () => {
    const pt = readFileSync(join(ROOT, "apps/web/src/lib/messages.pt-pt.ts"), "utf8");
    for (const key of [
      "workspace.shadowStrengthHint",
      "workspace.shadowSoftnessHint",
      "workspace.lightAzimuthHint",
      "workspace.zoomSpeedHint",
      "lid.gapHint",
      "scalePercent.scalePresetsHint",
      "supportRib.layerHeightHint",
      "export.png.plateHint",
      "favorites.floatHint",
      "workspace.startInPerspectiveHint",
      "workspace.showShadowsHint",
      "bellEnd.endBendLockedHint",
    ]) {
      const line = pt.split(/\r?\n/).find((l) => l.includes(`"${key}":`)) ?? "";
      expect(line, `pt-pt ${key} must not use formal você`).not.toMatch(/\b(?:Faça|Aumente|suas|Escolha|seu|desative|Desative|Pode)\b/);
    }
  });
});
