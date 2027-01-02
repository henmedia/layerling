import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { withPdfGuides } from "../../scripts/pdf-guides/load.mjs";
import { renderGuidePage } from "../../scripts/pdf-guides/page.mjs";
import { withToolsCatalogue } from "../../scripts/tools-catalogue/load.mjs";
import { renderPage as renderToolsPage } from "../../scripts/tools-catalogue/page.mjs";

function runLayout(html: string): string {
  const dom = new JSDOM(html, { runScripts: "dangerously" });
  try {
    dom.window.dispatchEvent(new dom.window.Event("load"));
    return dom.window.document.body.innerHTML;
  } finally {
    dom.window.close();
  }
}

describe("audit gp57-59: RTL PDF prose isolates LTR formulas, extensions, units and multipliers", () => {
  it("wraps LTR tokens inside <bdi dir=\"ltr\"> in Arabic and Hebrew guides while leaving LTR guides untouched", async () => {
    await withPdfGuides(async (collectGuide) => {
      for (const language of ["ar", "he"] as const) {
        const quickstart = await collectGuide("quickstart", language);
        const qsBody = runLayout(renderGuidePage({ ...quickstart, wordmark: "data:image/svg+xml;base64," }));
        expect(qsBody, `${language} quickstart formula`).toContain('<bdi dir="ltr">(40+2)/2</bdi>');
        expect(qsBody, `${language} quickstart extension`).toContain('<bdi dir="ltr">.lyl</bdi>');
        expect(qsBody, `${language} quickstart fraction+unit`).toContain('<bdi dir="ltr">5/8 in</bdi>');
        expect(qsBody, `${language} quickstart Ctrl+Z`).toContain('<bdi dir="ltr">Ctrl+Z</bdi>');

        const cheatsheet = await collectGuide("cheatsheet", language);
        const csBody = runLayout(renderGuidePage({ ...cheatsheet, wordmark: "data:image/svg+xml;base64," }));
        expect(csBody, `${language} cheatsheet formula`).toContain('<bdi dir="ltr">(40+2)/2</bdi>');
        expect(csBody, `${language} cheatsheet degrees`).toContain('<bdi dir="ltr">11.25° / 45°</bdi>');
        expect(csBody, `${language} cheatsheet Ctrl 0.1×`).toContain('<bdi dir="ltr">Ctrl 0.1×</bdi>');
        expect(csBody, `${language} cheatsheet Alt 0.01×`).toContain('<bdi dir="ltr">Alt 0.01×</bdi>');
      }

      // LTR languages must not inject <bdi> tags into normal prose.
      const enQuickstart = await collectGuide("quickstart", "en");
      const enBody = runLayout(renderGuidePage({ ...enQuickstart, wordmark: "data:image/svg+xml;base64," }));
      expect(enBody).not.toContain('<bdi dir="ltr">(40+2)/2</bdi>');
    }, { requireGuide: false });

    await withToolsCatalogue(async (collectLanguage) => {
      for (const language of ["ar", "he"] as const) {
        const tools = await collectLanguage(language);
        const body = runLayout(renderToolsPage({ ...tools, wordmark: "data:image/svg+xml;base64," }));
        expect(body, `${language} tools formula`).toContain('<bdi dir="ltr">(40+2)/2</bdi>');
        expect(body, `${language} tools fraction+unit`).toContain('<bdi dir="ltr">5/8 in</bdi>');
        expect(body, `${language} tools 0.01×`).toMatch(/<bdi dir="ltr">(?:Alt )?0\.01×<\/bdi>/);
      }
    }, { requireGuide: false });
  }, 60_000);
});
