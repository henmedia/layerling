import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { graphiteThemeCss, readGraphiteSources } from "../../scripts/generate-graphite-theme.mjs";

const root = resolve(__dirname, "../..");
const globalsCss = readFileSync(resolve(root, "apps/web/src/app/globals.css"), "utf8");
const graphiteCss = graphiteThemeCss(readGraphiteSources(root));

function parseHex(hex: string): [number, number, number] {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]) {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: string, bg: string) {
  const l1 = luminance(parseHex(fg));
  const l2 = luminance(parseHex(bg));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function propFor(css: string, selector: string, prop: string): string | null {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = [...css.matchAll(new RegExp(`(?:^|[,}\\n])\\s*${escaped}(?:\\s*,[^{]*)?\\s*\\{([^}]+)\\}`, "g"))];
  for (let i = matches.length - 1; i >= 0; i--) {
    const found = matches[i][1].match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`));
    if (found) return found[1].trim();
  }
  return null;
}

describe("Audit gp57-36: SectionView popover contrast, pill wrapping, and stacking above PlateBar", () => {
  it("prevents .section-toggle-btn text from wrapping out of a fixed 24px pill", () => {
    const block = globalsCss.match(/\.camera-controls \.section-tool-popover \.section-toggle-btn\s*\{([^}]+)\}/)?.[1] ?? "";
    expect(block).toContain("white-space: nowrap;");
    expect(block).toContain("flex-shrink: 0;");
    expect(block).not.toMatch(/(?:^|;)\s*height:\s*24px;/);
  });

  it("gives active section toggle button >= 4.5:1 contrast with white text", () => {
    const bg = propFor(globalsCss, ".camera-controls .section-tool-popover .section-toggle-btn.active", "background");
    const fg = propFor(globalsCss, ".camera-controls .section-tool-popover .section-toggle-btn.active", "color");
    expect(bg).toMatch(/^#[0-9a-fA-F]{3,6}$/);
    expect(fg).toMatch(/^#[0-9a-fA-F]{3,6}$/);
    expect(contrast(fg!, bg!)).toBeGreaterThanOrEqual(4.5);
  });

  it("gives section labels, checkbox labels, slider scales, and unit suffix >= 4.5:1 contrast in dark and graphite", () => {
    const darkUnit = propFor(globalsCss, 'html[data-theme="dark"] .section-unit', "color");
    const darkScale = propFor(globalsCss, 'html[data-theme="dark"] .section-slider-scale', "color");
    const darkLabel = propFor(globalsCss, 'html[data-theme="dark"] .section-label', "color");
    const darkCheck = propFor(globalsCss, 'html[data-theme="dark"] .section-checkbox-label', "color");

    expect(darkUnit).not.toBeNull();
    expect(darkScale).not.toBeNull();
    expect(darkLabel).not.toBeNull();
    expect(darkCheck).not.toBeNull();

    // Dark popover bg is #281e14, number-wrap bg is #33271b.
    expect(contrast(darkUnit!, "#33271b")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkScale!, "#281e14")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkLabel!, "#281e14")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkCheck!, "#281e14")).toBeGreaterThanOrEqual(4.5);

    const gPrefix = 'html[data-theme="dark"]:where([data-palette="graphite"]) ';
    const graphUnit = propFor(graphiteCss, gPrefix + ".section-unit", "color");
    const graphScale = propFor(graphiteCss, gPrefix + ".section-slider-scale", "color");
    const graphLabel = propFor(graphiteCss, gPrefix + ".section-label", "color");
    const graphCheck = propFor(graphiteCss, gPrefix + ".section-checkbox-label", "color");

    // Graphite popover bg is #242424, number-wrap bg is #2c2c2c.
    expect(contrast(graphUnit!, "#2c2c2c")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphScale!, "#242424")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphLabel!, "#242424")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphCheck!, "#242424")).toBeGreaterThanOrEqual(4.5);
  });

  it("raises .camera-controls z-index above .plate-bar (11) while a section or tape popover is open", () => {
    const z = propFor(globalsCss, ".camera-controls:has(.section-tool-popover, .tape-tool-popover)", "z-index");
    expect(Number(z)).toBeGreaterThan(11);
  });
});
