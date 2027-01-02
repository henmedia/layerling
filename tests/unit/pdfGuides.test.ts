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
  it("provides a valid UI file with all 7 hub cards for every supported language", () => {
    for (const language of LANGUAGES) {
      const file = path.join(uiDir, `ui.${language}.json`);
      expect(existsSync(file), `missing docs/pdf-guides/ui.${language}.json`).toBe(true);
      const ui = readGuideUi(language);
      expect(ui.hub.h1.trim().length, `${language}.hub.h1`).toBeGreaterThan(0);
      expect(ui.hub.download.trim().length, `${language}.hub.download`).toBeGreaterThan(0);
      for (const id of ALL_IDS) {
        expect(ui.hub.cards[id]?.title?.trim().length, `${language}.hub.cards.${id}.title`).toBeGreaterThan(0);
        expect(ui.hub.cards[id]?.desc?.trim().length, `${language}.hub.cards.${id}.desc`).toBeGreaterThan(0);
      }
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

      // Spot-check live hardware & German localization.
      const hwDe = await collectGuide("hardware", "de");
      const hwJson = JSON.stringify(hwDe);
      expect(hwJson).toContain("42,3 × 42,3 × 40 mm");
      expect(hwJson).toContain("USB-C");

      const p3dDe = await collectGuide("3dprint", "de");
      expect(JSON.stringify(p3dDe)).toContain("0,4 mm");
    }, { requireGuide: false });
  }, 60_000);
});
