import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderFooter, renderInline } from "../../scripts/build-guide.mjs";

const root = path.resolve(__dirname, "../..");

describe("every link to the printable PDFs opens in a new tab", () => {
  it("in the text of the guide, and only there where a PDF is meant", () => {
    const pdf = renderInline("[catalogue](https://layerling.com/downloads/layerling-shapes.pdf)", {});
    expect(pdf).toContain('target="_blank"');
    expect(pdf).toContain('rel="noopener"');
    expect(renderInline("[site](https://example.com/page)", {})).not.toContain("target=");
  });

  it("in the footer of the guide", () => {
    const footer: string = renderFooter({ language: "en", messages: {}, environment: {}, version: "2.0.0" });
    const link = footer.match(/<a href="\/pdfs\.html[^>]*>/)?.[0] ?? "";
    expect(link).toContain('target="_blank"');
  });

  it("on the overview page", () => {
    const page = readFileSync(path.join(root, "apps/web/public/pdfs.html"), "utf8");
    expect(page).toContain('a.target = "_blank"');
    for (const link of page.match(/<a [^>]*\.pdf"[^>]*>/g) ?? []) expect(link).toContain('target="_blank"');
  });
});
