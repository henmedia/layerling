import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { graphiteColors } from "../../scripts/generate-graphite-theme.mjs";

const globalsCss = () => readFileSync(path.resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");

type Rgba = [number, number, number, number];

function parseColor(value: string): Rgba {
  const trimmed = value.trim();
  if (trimmed.startsWith("#")) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) hex = [...hex].map((ch) => ch + ch).join("");
    return [
      Number.parseInt(hex.slice(0, 2), 16),
      Number.parseInt(hex.slice(2, 4), 16),
      Number.parseInt(hex.slice(4, 6), 16),
      1,
    ];
  }
  const match = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/.exec(trimmed);
  if (!match) throw new Error(`Unsupported colour: ${value}`);
  return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] === undefined ? 1 : Number(match[4])];
}

function contrastOn(fg: string, bg: string, opacity = 1): number {
  const f = parseColor(fg);
  const b = parseColor(bg);
  const a = f[3] * opacity;
  const blended = [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a)];
  const lum = (rgb: readonly number[]) => rgb.slice(0, 3)
    .map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    })
    .reduce((sum, part, i) => sum + part * [0.2126, 0.7152, 0.0722][i], 0);
  const [hi, lo] = [lum(blended), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Finds the last rule block matching `selector` and returns the value of `property`. */
function ruleProp(css: string, selector: string, property: string): string | null {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?:^|\\n)[^\\n{}]*${escaped}\\s*(?:,[^{]*)?\\{([^{}]*)\\}`, "g");
  let value: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css)) !== null) {
    const propRe = new RegExp(`(?:^|;|\\s)${property}\\s*:\\s*([^;]+);`);
    const pm = propRe.exec(m[1]);
    if (pm) value = pm[1].trim();
  }
  return value;
}

describe("Audit gp35r-D (2): turn wheel rings, ticks and zero mark are readable in dark and graphite themes", () => {
  it("defines dark-theme strokes and label colours with >= 3:1 contrast on dark and graphite workplanes", () => {
    const css = globalsCss();
    const darkBg = "#4a3e30"; // dark workplane surface
    const graphiteBg = graphiteColors(darkBg);

    const checks: Array<{ selector: string; prop: string; minContrast: number }> = [
      { selector: 'html[data-theme="dark"] .rotation-protractor-outer', prop: "stroke", minContrast: 3.0 },
      { selector: 'html[data-theme="dark"] .rotation-protractor-inner', prop: "stroke", minContrast: 3.0 },
      { selector: 'html[data-theme="dark"] .rotation-tick', prop: "stroke", minContrast: 3.0 },
      { selector: 'html[data-theme="dark"] .rotation-tick.major', prop: "stroke", minContrast: 4.5 },
      { selector: 'html[data-theme="dark"] .rotation-tick.fine', prop: "stroke", minContrast: 3.0 },
      { selector: 'html[data-theme="dark"] .rotation-zero-line', prop: "stroke", minContrast: 3.0 },
      { selector: 'html[data-theme="dark"] .rotation-zero-label', prop: "fill", minContrast: 4.5 },
    ];

    for (const check of checks) {
      const val = ruleProp(css, check.selector, check.prop);
      expect(val, `${check.selector} ${check.prop}`).not.toBeNull();
      const darkRatio = contrastOn(val!, darkBg, 0.9);
      const graphiteVal = graphiteColors(val!);
      const graphiteRatio = contrastOn(graphiteVal, graphiteBg, 0.9);
      expect(darkRatio, `${check.selector} dark (${val} on ${darkBg})`).toBeGreaterThanOrEqual(check.minContrast);
      expect(graphiteRatio, `${check.selector} graphite (${graphiteVal} on ${graphiteBg})`).toBeGreaterThanOrEqual(check.minContrast);
    }

    const labelHalo = ruleProp(css, 'html[data-theme="dark"] .rotation-zero-label', "stroke");
    expect(labelHalo, "dark zero-label halo stroke").not.toBeNull();
  });
});
