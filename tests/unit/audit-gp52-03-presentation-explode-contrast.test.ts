import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function extractBlock(css: string, selector: string): string {
  const idx = css.indexOf(selector);
  expect(idx, `selector not found: ${selector}`).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", idx);
  const close = css.indexOf("}", open);
  return css.slice(open + 1, close);
}

function prop(block: string, name: string): string {
  const match = block.match(new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*(#[0-9a-fA-F]{6})`));
  expect(match, `missing ${name} hex color in block: ${block}`).not.toBeNull();
  return match![1];
}

describe("audit gp52-03: presentation bar active button (Explode, Turntable, Background, Text) contrast", () => {
  const css = readFileSync(path.resolve("apps/web/src/app/focusMode.css"), "utf8");

  it("gives active buttons in light theme a filled accent surface with >= 4.5:1 text contrast", () => {
    const active = extractBlock(css, ".view-mode-exit > button.active,\n.view-mode-background > button.active {");
    const fg = prop(active, "color");
    const bg = prop(active, "background");
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);

    const hover = extractBlock(css, ".view-mode-exit > button.active:is(:hover, :focus-visible),\n.view-mode-background > button.active:is(:hover, :focus-visible) {");
    expect(contrastRatio(prop(hover, "color"), prop(hover, "background"))).toBeGreaterThanOrEqual(4.5);
  });

  it("gives active buttons in dark theme a filled accent surface with >= 4.5:1 text contrast", () => {
    const active = extractBlock(css, 'html[data-theme="dark"] :is(.view-mode-exit, .view-mode-background) > button.active {');
    const fg = prop(active, "color");
    const bg = prop(active, "background");
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);

    const hover = extractBlock(css, 'html[data-theme="dark"] :is(.view-mode-exit, .view-mode-background) > button.active:is(:hover, :focus-visible) {');
    expect(contrastRatio(prop(hover, "color"), prop(hover, "background"))).toBeGreaterThanOrEqual(4.5);
  });
});
