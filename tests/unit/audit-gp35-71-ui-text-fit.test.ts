import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const readSrc = (rel: string) =>
  readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), "utf8");

const globalsCss = readSrc("apps/web/src/app/globals.css");
const objectListTsx = readSrc("apps/web/src/components/workplane/ObjectListPanel.tsx");
const appFooterTsx = readSrc("apps/web/src/components/AppFooter.tsx");
const secondaryToolbarTsx = readSrc("apps/web/src/components/workplane/SecondaryToolbar.tsx");
const shapeInspectorTsx = readSrc("apps/web/src/components/workplane/ShapeInspector.tsx");

function extractBlock(css: string, anchor: string, from = 0): string {
  const start = css.indexOf(anchor, from);
  expect(start, `selector ${anchor} exists`).toBeGreaterThan(-1);
  const openBrace = css.indexOf("{", start);
  let depth = 1;
  let i = openBrace + 1;
  while (i < css.length && depth > 0) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}") depth--;
    i++;
  }
  return css.slice(openBrace + 1, i - 1);
}

describe("Audit gp35-71: text fit, wrapping, tooltips, and RTL bidi across 28 languages", () => {
  it("wraps .visibility-dropdown-help so the guide link stays inside the dropdown", () => {
    const body = extractBlock(globalsCss, ".visibility-dropdown-help {");
    expect(body).toMatch(/flex-wrap:\s*wrap;/);
  });

  it("lets .export-file-section grow past 72px for longer single-word filename labels", () => {
    const body = extractBlock(globalsCss, ".export-file-section {");
    expect(body).toMatch(/grid-template-columns:\s*minmax\(72px,\s*max-content\)\s*minmax\(0,\s*1fr\);/);
  });

  it("aligns .workspace-settings-search negative inline margin with 8px nav padding at <=1100px", () => {
    const mqStart = globalsCss.indexOf(".workspace-modal-layout {\n    grid-template-columns: 165px");
    expect(mqStart).toBeGreaterThan(-1);
    const searchBlock = extractBlock(globalsCss, ".workspace-settings-search {", mqStart);
    expect(searchBlock).toMatch(/margin-inline:\s*-8px;/);
    expect(searchBlock).toMatch(/padding-inline:\s*8px;/);
  });

  it("wraps and hyphenates long single-word labels in .shell-opening-options buttons", () => {
    const body = extractBlock(globalsCss, ".shell-opening-options button {");
    expect(body).toMatch(/min-width:\s*0;/);
    expect(body).toMatch(/overflow-wrap:\s*anywhere;/);
    expect(body).toMatch(/hyphens:\s*auto;/);
  });

  it("keeps .outliner-header close button inside the panel on desktop and gives titles to truncated subtitles", () => {
    const titleWrap = extractBlock(globalsCss, ".outliner-title-wrap {");
    expect(titleWrap).toMatch(/min-width:\s*0;/);
    expect(titleWrap).toMatch(/overflow:\s*hidden;/);

    const strongBlock = extractBlock(globalsCss, ".outliner-title-wrap > strong {");
    expect(strongBlock).toMatch(/text-overflow:\s*ellipsis;/);
    expect(strongBlock).toMatch(/white-space:\s*nowrap;/);

    expect(objectListTsx).toContain('<strong title={t("outliner.title")}>{t("outliner.title")}</strong>');
    expect(objectListTsx).toContain('<span className="outliner-shape-kind" title={subtitle}>{subtitle}</span>');
    expect(objectListTsx).toContain('<span className="outliner-shape-kind" title={`${t("folders.kind")} · ${all.length}`}>');
  });

  it("provides title tooltips for ellipsized editor footer links and collapsed ribbon labels", () => {
    expect(appFooterTsx).toContain('key="guide" title={t("dashboard.userGuide")}');
    expect(appFooterTsx).toContain('key="faq" title={t("dashboard.faq")}');
    expect(appFooterTsx).toContain('key="community" title={t("dashboard.forum")}');

    const labelDivs = secondaryToolbarTsx.match(/<div className="toolbar-section-label"[^>]*>/g) ?? [];
    expect(labelDivs.length).toBeGreaterThanOrEqual(14);
    for (const tag of labelDivs) {
      expect(tag, `missing title on ${tag}`).toContain("title=");
    }
  });

  it("gives SelectProperty a title tooltip and automatically widens rows when localized text is long", () => {
    const fnStart = shapeInspectorTsx.indexOf("function SelectProperty(");
    expect(fnStart).toBeGreaterThan(-1);
    const fnEnd = shapeInspectorTsx.indexOf("</select>", fnStart);
    expect(fnEnd).toBeGreaterThan(fnStart);
    const body = shapeInspectorTsx.slice(fnStart, fnEnd);
    expect(body).toContain("selectVisualLength(");
    expect(body).toContain("needsWideRow");
    expect(body).toContain("title={selectedLabel || undefined}");
  });

  it("sets plaintext bidi for Arabic and Hebrew text without flipping layout direction", () => {
    const alignBlock = extractBlock(globalsCss, 'html[lang="ar"],\nhtml[lang="he"] {');
    expect(alignBlock).toMatch(/text-align:\s*left;/);
    expect(alignBlock).not.toMatch(/direction:\s*rtl/);

    const bidiStart = globalsCss.indexOf(':where(html[lang="ar"], html[lang="he"])');
    expect(bidiStart).toBeGreaterThan(-1);
    const bidiBlock = extractBlock(globalsCss, ':where(html[lang="ar"], html[lang="he"])', bidiStart);
    expect(bidiBlock).toMatch(/unicode-bidi:\s*plaintext;/);
    expect(bidiBlock).not.toMatch(/direction:\s*rtl/);
  });
});
