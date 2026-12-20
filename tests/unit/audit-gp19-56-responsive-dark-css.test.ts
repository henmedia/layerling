import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const globalsCss = readFileSync(
  fileURLToPath(new URL("../../apps/web/src/app/globals.css", import.meta.url)),
  "utf8",
);
const shortcutsCss = readFileSync(
  fileURLToPath(new URL("../../apps/web/src/app/shortcuts.css", import.meta.url)),
  "utf8",
);

function parseHexColor(hex: string): [number, number, number] {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? [...digits].map((c) => c + c).join("") : digits;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rn, gn, bn] = [r, g, b].map((v) => {
    const n = v / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rn + 0.7152 * gn + 0.0722 * bn;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(parseHexColor(fgHex));
  const l2 = relativeLuminance(parseHexColor(bgHex));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function extractBlock(css: string, selectorSnippet: string): string {
  const start = css.indexOf(selectorSnippet);
  expect(start, `selector ${selectorSnippet} exists`).toBeGreaterThan(-1);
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

describe("Audit gp19-56: responsive layout, zoomed viewports, and dark-mode contrast", () => {
  it("wraps collapsed ribbon labels onto two lines inside the 64px slot", () => {
    const body = extractBlock(globalsCss, ".toolbar-section[data-collapsed] > .toolbar-section-label {");
    expect(body).toMatch(/white-space:\s*normal;/);
    expect(body).toMatch(/-webkit-line-clamp:\s*2;/);
    expect(body).toMatch(/font-size:\s*9px;/);
  });

  it("compacts the narrow title bar and keeps the footer Donate pill and version non-shrinking", () => {
    const mq720 = extractBlock(globalsCss, "@media (max-width: 720px) {");
    expect(mq720).toContain(".toolbar-title-row .toolbar-project-name");
    expect(mq720).toContain(".toolbar-title-row .toolbar-title-settings");

    const footerMq = extractBlock(globalsCss, "@media (max-width: 900px) {\n  .dashboard-legal.editor-legal");
    expect(footerMq).toContain(".dashboard-legal.editor-legal a.dashboard-legal-sponsor");
    expect(footerMq).toContain("flex: 0 0 auto;");
    expect(footerMq).toContain(".dashboard-legal.editor-legal .dashboard-legal-group:last-child");
  });

  it("scales and reflows the two-column view bar inside short workplane containers", () => {
    const c625 = extractBlock(globalsCss, "@container workplane (max-height: 625px) {");
    expect(c625).toContain(".camera-controls[data-two-columns=\"true\"]");
    expect(c625).toMatch(/transform:\s*scale\(0\.84\);/);

    const c520 = extractBlock(globalsCss, "@container workplane (max-height: 520px) {");
    expect(c520).toContain("grid-template-columns: repeat(3, auto);");

    const c310 = extractBlock(globalsCss, "@container workplane (max-height: 310px) {");
    expect(c310).toContain("grid-template-columns: repeat(4, auto);");
  });

  it("makes Workspace Settings scroll as one column on short/zoomed viewports", () => {
    const mq640 = extractBlock(globalsCss, "@media (max-height: 640px) {");
    expect(mq640).toContain(".workspace-modal-layout .workspace-modal-content");
    expect(mq640).toMatch(/overflow-y:\s*auto;/);
    expect(mq640).toContain(".workspace-modal-layout .workspace-modal-body");
    expect(mq640).toMatch(/overflow:\s*visible;/);
  });

  it("gives Workspace Settings toggle labels >= 4.5:1 contrast in dark mode", () => {
    const darkToggle = extractBlock(globalsCss, 'html[data-theme="dark"] .workspace-row,');
    const colorMatch = /color:\s*(#[0-9a-fA-F]{3,6});/.exec(darkToggle);
    expect(colorMatch, "dark mode .workspace-toggle has explicit hex color").not.toBeNull();
    // Dark modal card surface is #2a2015
    const ratio = contrastRatio(colorMatch![1], "#2a2015");
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it("prevents horizontal overflow in the Shortcuts modal body", () => {
    const body = extractBlock(shortcutsCss, ".shortcuts-modal-body {");
    expect(body).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\);/);
    expect(body).toMatch(/overflow-x:\s*hidden;/);
  });
});
