import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { graphiteColors, graphiteGrey, silverGrey } from "../../scripts/generate-graphite-theme.mjs";

const root = resolve(__dirname, "../..");
const globalsCss = readFileSync(resolve(root, "apps/web/src/app/globals.css"), "utf8");
const fileBackupsCss = readFileSync(resolve(root, "apps/web/src/app/fileBackups.css"), "utf8");
const sketchImageCss = readFileSync(resolve(root, "apps/web/src/app/sketchImage.css"), "utf8");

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

const LIGHT_VARS: Record<string, string> = {
  "--foreground": "#5d4731",
  "--muted-strong": "#74624e",
  "--panel": "#fafafa",
  "--tile": "#f7f6f4",
  "--primary": "#dd7906",
};

const DARK_VARS: Record<string, string> = {
  "--foreground": "#f5f0e8",
  "--muted-strong": "#bfa992",
  "--panel": "#2d2217",
  "--tile": "#33271b",
  "--tile-hover": "#413222",
  "--primary": "#dd7906",
};

function resolveColor(val: string, vars: Record<string, string>): string {
  const m = val.match(/var\((--[^)]+)\)/);
  if (m) return vars[m[1]] ?? val;
  return val;
}

describe("Audit gp57-56: WCAG contrast and focus indicators (light, dark, silver, graphite)", () => {
  it("gives .your-backup-now >= 4.5:1 across all themes", () => {
    const rule = fileBackupsCss.match(/\.your-backup-actions \.your-backup-now\s*\{([^}]+)\}/);
    expect(rule).not.toBeNull();
    const fg = resolveColor(rule![1].match(/color:\s*([^;]+)/)![1].trim(), LIGHT_VARS);
    const bg = resolveColor(rule![1].match(/background:\s*([^;]+)/)![1].trim(), LIGHT_VARS);
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphiteColors(fg, graphiteGrey), graphiteColors(bg, graphiteGrey))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphiteColors(fg, silverGrey), graphiteColors(bg, silverGrey))).toBeGreaterThanOrEqual(4.5);
  });

  it("gives .box-actions-card and hollow/lid buttons dark theme rules with >= 4.5:1 contrast", () => {
    const darkCard = globalsCss.match(/html\[data-theme="dark"\]\s*\.box-actions-card\s*\{([^}]+)\}/);
    expect(darkCard).not.toBeNull();
    const darkBtn = globalsCss.match(/html\[data-theme="dark"\]\s*\.box-actions-buttons button,\s*\r?\nhtml\[data-theme="dark"\]\s*\.tool-next-step button,\s*\r?\nhtml\[data-theme="dark"\]\s*\.lid-change-rooms\s*\{([^}]+)\}/);
    expect(darkBtn).not.toBeNull();
    const fg = resolveColor(darkBtn![1].match(/color:\s*([^;]+)/)![1].trim(), DARK_VARS);
    const bg = resolveColor(darkBtn![1].match(/background:\s*([^;]+)/)![1].trim(), DARK_VARS);
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphiteColors(fg, graphiteGrey), graphiteColors(bg, graphiteGrey))).toBeGreaterThanOrEqual(4.5);
  });

  it("gives .command-palette-search input a >= 3:1 focus-visible ring in light and dark", () => {
    const lightFocus = globalsCss.match(/\.command-palette-search input:focus-visible\s*\{([^}]+)\}/);
    expect(lightFocus).not.toBeNull();
    const lightColor = resolveColor(lightFocus![1].match(/outline:\s*2px solid\s*([^;]+)/)![1].trim(), LIGHT_VARS);
    expect(contrast(lightColor, LIGHT_VARS["--panel"])).toBeGreaterThanOrEqual(3.0);

    const darkFocus = globalsCss.match(/html\[data-theme="dark"\]\s*\.command-palette-search input:focus-visible\s*\{([^}]+)\}/);
    expect(darkFocus).not.toBeNull();
    const darkColor = resolveColor(darkFocus![1].match(/outline-color:\s*([^;]+)/)![1].trim(), DARK_VARS);
    expect(contrast(darkColor, DARK_VARS["--panel"])).toBeGreaterThanOrEqual(3.0);
    expect(contrast(graphiteColors(darkColor, graphiteGrey), graphiteColors(DARK_VARS["--panel"], graphiteGrey))).toBeGreaterThanOrEqual(3.0);
  });

  it("gives inspector .select-property, .text-property, .name-tag-sides, and .sketch-image-position-field >= 4.5:1 in light and silver", () => {
    for (const [css, selector] of [
      [globalsCss, ".select-property"],
      [globalsCss, ".text-property"],
      [globalsCss, ".name-tag-sides"],
      [sketchImageCss, ".sketch-image-position-field"],
    ] as const) {
      const escaped = selector.replace(".", "\\.");
      const rule = css.match(new RegExp(`^${escaped}\\s*\\{([^}]+)\\}`, "m"));
      expect(rule, selector).not.toBeNull();
      const fg = resolveColor(rule![1].match(/color:\s*([^;]+)/)![1].trim(), LIGHT_VARS);
      expect(contrast(fg, LIGHT_VARS["--panel"]), selector).toBeGreaterThanOrEqual(4.5);
      expect(contrast(graphiteColors(fg, silverGrey), graphiteColors(LIGHT_VARS["--panel"], silverGrey)), `${selector} silver`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives .sketch-corner-unit >= 4.5:1 in light, silver, dark, and graphite", () => {
    const lightRule = globalsCss.match(/^\.sketch-corner-unit\s*\{([^}]+)\}/m);
    expect(lightRule).not.toBeNull();
    const lightFg = resolveColor(lightRule![1].match(/color:\s*([^;]+)/)![1].trim(), LIGHT_VARS);
    expect(contrast(lightFg, "#faf7f3")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphiteColors(lightFg, silverGrey), graphiteColors("#faf7f3", silverGrey))).toBeGreaterThanOrEqual(4.5);

    const darkRule = globalsCss.match(/html\[data-theme="dark"\]\s*\.sketch-corner-unit\s*\{([^}]+)\}/);
    expect(darkRule).not.toBeNull();
    const darkFg = resolveColor(darkRule![1].match(/color:\s*([^;]+)/)![1].trim(), DARK_VARS);
    expect(contrast(darkFg, DARK_VARS["--panel"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphiteColors(darkFg, graphiteGrey), graphiteColors(DARK_VARS["--panel"], graphiteGrey))).toBeGreaterThanOrEqual(4.5);
  });
});
