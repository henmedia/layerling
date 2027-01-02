import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { shapeCatalogueUrl, toolsCatalogueUrl } from "@/lib/catalogueUrls";
import { LANGUAGES } from "@/lib/languages";
import { withToolsCatalogue } from "../../scripts/tools-catalogue/load.mjs";
import { renderPage, RIGHT_TO_LEFT } from "../../scripts/tools-catalogue/page.mjs";

const root = path.resolve(__dirname, "../..");
const uiDir = path.join(root, "docs/tools-catalogue");

describe("tools catalogue URLs", () => {
  it("builds English and localized PDF download URLs", () => {
    expect(shapeCatalogueUrl("en")).toBe("https://layerling.com/downloads/layerling-shapes.pdf");
    expect(shapeCatalogueUrl("de")).toBe("https://layerling.com/downloads/layerling-shapes-de.pdf");
    expect(toolsCatalogueUrl("en")).toBe("https://layerling.com/downloads/layerling-tools.pdf");
    expect(toolsCatalogueUrl("de")).toBe("https://layerling.com/downloads/layerling-tools-de.pdf");
    expect(toolsCatalogueUrl("zh-cn")).toBe("https://layerling.com/downloads/layerling-tools-zh-cn.pdf");
  });
});

describe("tools catalogue UI translations", () => {
  const en = JSON.parse(readFileSync(path.join(uiDir, "ui.en.json"), "utf8")) as Record<string, unknown>;
  const keys = Object.keys(en);

  it("provides a complete, valid UI file for every supported language", () => {
    for (const language of LANGUAGES) {
      const file = path.join(uiDir, `ui.${language}.json`);
      expect(existsSync(file), `missing ui.${language}.json`).toBe(true);
      const data = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
      for (const key of keys) {
        expect(data[key], `${language}: missing key ${key}`).toBeDefined();
        if (typeof en[key] === "string") {
          expect(typeof data[key], `${language}.${key} should be string`).toBe("string");
          expect((data[key] as string).trim().length, `${language}.${key} should not be empty`).toBeGreaterThan(0);
          for (const placeholder of (en[key] as string).match(/\{\w+\}/g) ?? []) {
            expect(data[key] as string, `${language}.${key} missing ${placeholder}`).toContain(placeholder);
          }
        }
      }
      expect(Array.isArray(data.howTo), `${language}.howTo should be array`).toBe(true);
      expect((data.howTo as unknown[]).length).toBe((en.howTo as unknown[]).length);
    }
  });
});

describe("tools catalogue content & rendering", () => {
  it("collects all 4 chapters in English and German without broken values or duplicates", async () => {
    await withToolsCatalogue(async (collectLanguage) => {
      const en = await collectLanguage("en");
      const de = await collectLanguage("de");

      expect(en.chapters.map((c: { id: string }) => c.id)).toEqual(["workspace", "properties", "tools", "shortcuts"]);
      expect(en.counts.settings).toBeGreaterThanOrEqual(90);
      expect(en.counts.tools).toBeGreaterThanOrEqual(80);
      expect(en.counts.shortcuts).toBeGreaterThanOrEqual(150);

      // All 9 workspace sections including backups & ribbon must be present.
      const wsIds = en.chapters[0].groups.map((g: { id: string }) => g.id);
      expect(wsIds).toContain("ws-appearance");
      expect(wsIds).toContain("ws-backups");
      expect(wsIds).toContain("ws-ribbon");

      // No unstringified objects anywhere in the collected data.
      expect(JSON.stringify(en)).not.toContain("[object Object]");
      expect(JSON.stringify(de)).not.toContain("[object Object]");

      // German catalogue must actually load German UI strings, not English fallback.
      expect(de.chapters[0].groups[0].title).toBe("Darstellung");
      expect(de.chapters[0].groups[0].rows[0].label).toBe("Schnellmodus");

      // Shape library entries belong in layerling-shapes.pdf, not in chapter 3 here.
      const toolIds = en.chapters[2].groups.flatMap((g: { rows: { id: string }[] }) => g.rows.map((r) => r.id));
      expect(toolIds.some((id: string) => id.startsWith("shape-"))).toBe(false);

      // Sketch mode heading must not duplicate itself as "Sketch mode · Sketch mode".
      const shortcutTitles = en.chapters[3].groups.map((g: { title: string }) => g.title);
      expect(shortcutTitles.some((title: string) => title.includes("Sketch mode · Sketch mode"))).toBe(false);

      // Render HTML for LTR and RTL and verify direction & <bdi> isolation.
      const enHtml = renderPage({ ...en, wordmark: "data:image/svg+xml;base64," });
      expect(enHtml).toContain('dir="ltr"');
      expect(enHtml).toContain('<bdi dir="ltr">');

      const ar = await collectLanguage("ar");
      expect(RIGHT_TO_LEFT.has("ar")).toBe(true);
      const arHtml = renderPage({ ...ar, wordmark: "data:image/svg+xml;base64," });
      expect(arHtml).toContain('dir="rtl"');
    });
  }, 60_000);
});
