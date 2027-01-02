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

function colorFor(css: string, selector: string): string | null {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = [...css.matchAll(new RegExp(`(?:^|[,}\\n])\\s*${escaped}(?:\\s*,[^{]*)?\\s*\\{([^}]+)\\}`, "g"))];
  for (let i = matches.length - 1; i >= 0; i--) {
    const color = matches[i][1].match(/(?:^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,6})\b/);
    if (color) return color[1];
  }
  return null;
}

describe("Audit gp57-36: SplitPanel dark and graphite text contrast", () => {
  it("gives split-panel section labels and unit suffixes >= 4.5:1 contrast in dark and graphite", () => {
    const darkLabel = colorFor(globalsCss, 'html[data-theme="dark"] .split-axis-control legend');
    const darkStrong = colorFor(globalsCss, 'html[data-theme="dark"] .split-position-control > span > strong');
    const darkUnit = colorFor(globalsCss, 'html[data-theme="dark"] .split-position-value small');

    expect(darkLabel).not.toBeNull();
    expect(darkStrong).not.toBeNull();
    expect(darkUnit).not.toBeNull();

    // Split panel dark surface is #281e14 (rgb(40, 30, 20)); graphite surface is #242424.
    expect(contrast(darkLabel!, "#281e14")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkStrong!, "#281e14")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkUnit!, "#281e14")).toBeGreaterThanOrEqual(4.5);

    const graphLabel = colorFor(graphiteCss, 'html[data-theme="dark"]:where([data-palette="graphite"]) .split-axis-control legend');
    const graphStrong = colorFor(graphiteCss, 'html[data-theme="dark"]:where([data-palette="graphite"]) .split-position-control > span > strong');
    const graphUnit = colorFor(graphiteCss, 'html[data-theme="dark"]:where([data-palette="graphite"]) .split-position-value small');

    expect(graphLabel).not.toBeNull();
    expect(graphStrong).not.toBeNull();
    expect(graphUnit).not.toBeNull();
    expect(contrast(graphLabel!, "#242424")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphStrong!, "#242424")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphUnit!, "#242424")).toBeGreaterThanOrEqual(4.5);
  });
});
