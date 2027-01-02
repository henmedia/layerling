import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pdfGuideUrl, type PdfGuideId } from "@/lib/catalogueUrls";
import { pdfsHref } from "@/lib/guideLinks";
import { LANGUAGES } from "@/lib/languages";
import { buildHubHtml } from "../../scripts/pdf-guides/build-hub.mjs";
import { GUIDE_IDS, readGuideUi, withPdfGuides } from "../../scripts/pdf-guides/load.mjs";
import { renderGuidePage, RIGHT_TO_LEFT } from "../../scripts/pdf-guides/page.mjs";

const root = path.resolve(__dirname, "../..");
const uiDir = path.join(root, "docs/pdf-guides");
const ALL_IDS: PdfGuideId[] = ["shapes", "tools", "cheatsheet", "3dprint", "sketch", "quickstart", "hardware"];

describe("PDF hub URLs and static page", () => {
  it("builds localized PDFs overview links and download URLs for all 7 guides", () => {
    expect(pdfsHref("en")).toBe("/pdfs.html?lang=en");
    expect(pdfsHref("de")).toBe("/pdfs.html?lang=de");
    for (const id of ALL_IDS) {
      expect(pdfGuideUrl(id, "en")).toBe(`https://layerling.com/downloads/layerling-${id}.pdf`);
      expect(pdfGuideUrl(id, "de")).toBe(`https://layerling.com/downloads/layerling-${id}-de.pdf`);
    }
  });

  it("keeps apps/web/public/pdfs.html in sync with docs/pdf-guides/ui.*.json", () => {
    const file = path.join(root, "apps/web/public/pdfs.html");
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, "utf8")).toBe(buildHubHtml());
  });
});

describe("PDF guides UI translations", () => {
  const enRaw = JSON.parse(readFileSync(path.join(uiDir, "ui.en.json"), "utf8")) as Record<string, unknown>;

  function assertKeysPresent(base: unknown, target: unknown, trace: string) {
    if (Array.isArray(base)) {
      expect(Array.isArray(target), `${trace} should be array`).toBe(true);
      expect((target as unknown[]).length, `${trace} array length`).toBe(base.length);
      return;
    }
    if (base && typeof base === "object") {
      expect(target && typeof target === "object" && !Array.isArray(target), `${trace} should be object`).toBe(true);
      for (const [k, v] of Object.entries(base)) {
        assertKeysPresent(v, (target as Record<string, unknown>)[k], `${trace}.${k}`);
      }
      return;
    }
    expect(typeof target, `${trace} should be string`).toBe("string");
    expect((target as string).trim().length, `${trace} should not be empty`).toBeGreaterThan(0);
  }

  it("provides every single key from ui.en.json natively in all 28 languages (no silent English fallback)", () => {
    for (const language of LANGUAGES) {
      const file = path.join(uiDir, `ui.${language}.json`);
      expect(existsSync(file), `missing docs/pdf-guides/ui.${language}.json`).toBe(true);
      const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
      assertKeysPresent(enRaw, raw, language);
    }
  });
});

describe("PDF guides content & rendering", () => {
  it("collects all 5 compact guides in EN, DE and AR without NaN, raw keys or broken RTL", async () => {
    await withPdfGuides(async (collectGuide) => {
      for (const guideId of GUIDE_IDS) {
        const en = await collectGuide(guideId, "en");
        const de = await collectGuide(guideId, "de");
        const ar = await collectGuide(guideId, "ar");

        for (const data of [en, de, ar]) {
          const serialized = JSON.stringify(data);
          expect(serialized, `${guideId} (${data.htmlLang}) contains NaN`).not.toContain("NaN");
          expect(serialized, `${guideId} (${data.htmlLang}) contains [object Object]`).not.toContain("[object Object]");
          expect(serialized, `${guideId} (${data.htmlLang}) contains raw shortcuts.* key`).not.toMatch(/"shortcuts\.[a-zA-Z.]+"/);
        }

        const enHtml = renderGuidePage({ ...en, wordmark: "data:image/svg+xml;base64," });
        expect(enHtml).toContain('dir="ltr"');
        expect(RIGHT_TO_LEFT.has("ar")).toBe(true);
        const arHtml = renderGuidePage({ ...ar, wordmark: "data:image/svg+xml;base64," });
        expect(arHtml).toContain('dir="rtl"');
      }

      // Spot-check live hardware, thread clearance range & German localization.
      const hwDe = await collectGuide("hardware", "de");
      const hwJson = JSON.stringify(hwDe);
      expect(hwJson).toContain("42,3 × 42,3 × 40 mm");
      expect(hwJson).toContain("Ø 5 mm");
      expect(hwJson).toContain("USB-C");
      expect(hwJson).not.toContain('"rounded"');

      const p3dDe = await collectGuide("3dprint", "de");
      const p3dJson = JSON.stringify(p3dDe);
      expect(p3dJson).toContain("0,4 mm");
      expect(p3dJson).toContain("0 – 1,5 mm");
      expect(p3dJson).not.toContain('"radial"');
    }, { requireGuide: false });
  }, 60_000);
});
