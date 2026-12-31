import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  graphiteThemeCss,
  readGraphiteSources,
  silverThemeCss,
} from "../../scripts/generate-graphite-theme.mjs";

const root = path.resolve(__dirname, "../..");
const readCss = (rel: string) => readFileSync(path.join(root, rel), "utf8").replace(/\r\n/g, "\n");

type Rgb = [number, number, number];

function parseHex(value: string): Rgb {
  let hex = value.trim().replace(/^#/, "");
  if (hex.length === 3) hex = [...hex].map((ch) => ch + ch).join("");
  if (hex.length !== 6) throw new Error(`Unsupported hex colour: ${value}`);
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

function mixSrgb(a: Rgb, pctA: number, b: Rgb): Rgb {
  const f = pctA / 100;
  return [a[0] * f + b[0] * (1 - f), a[1] * f + b[1] * (1 - f), a[2] * f + b[2] * (1 - f)];
}

function relativeLuminance([r, g, b]: Rgb): number {
  return [r, g, b]
    .map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    })
    .reduce((sum, part, i) => sum + part * [0.2126, 0.7152, 0.0722][i], 0);
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function extractVars(css: string, selectorFilter: (sel: string) => boolean): Record<string, string> {
  const vars: Record<string, string> = {};
  const re = /([^{}@]+)\{([^{}]+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css)) !== null) {
    const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim();
    if (!selectorFilter(sel)) continue;
    const cleanBody = m[2].replace(/\/\*[\s\S]*?\*\//g, "");
    for (const decl of cleanBody.split(";")) {
      const idx = decl.indexOf(":");
      if (idx < 0) continue;
      const key = decl.slice(0, idx).trim();
      const val = decl.slice(idx + 1).trim();
      if (key.startsWith("--")) vars[key] = val;
    }
  }
  return vars;
}

function resolveVar(vars: Record<string, string>, val: string, depth = 0): string {
  if (depth > 8 || !val) return val;
  return val.replace(/var\((--[^,)]+)(?:,([^)]+))?\)/g, (_, name: string, fb?: string) => {
    const target = vars[name.trim()] ?? fb?.trim() ?? "";
    return resolveVar(vars, target, depth + 1);
  });
}

function ruleProp(css: string, exactSelector: string, prop: string): string | null {
  const re = /([^{}@]+)\{([^{}]+)\}/g;
  let value: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css)) !== null) {
    const sels = splitTopLevelCommas(m[1].replace(/\/\*[\s\S]*?\*\//g, "")).map((s) => s.replace(/\s+/g, " "));
    if (!sels.includes(exactSelector)) continue;
    const propRe = new RegExp(`(?:^|;|\\s)${prop}\\s*:\\s*([^;]+)(?:;|$)`);
    const pm = propRe.exec(m[2].replace(/\/\*[\s\S]*?\*\//g, ""));
    if (pm) value = pm[1].trim();
  }
  return value;
}

function splitTopLevelCommas(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(") depth += 1;
    else if (ch === ")") depth -= 1;
    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseColorMix(expr: string, vars: Record<string, string>, groupHex: string): Rgb {
  const outer = /^color-mix\(([\s\S]+)\)$/.exec(expr.trim());
  if (!outer) throw new Error(`Expected color-mix(...), got: ${expr}`);
  const parts = splitTopLevelCommas(outer[1]);
  if (parts.length !== 3 || parts[0] !== "in srgb") {
    throw new Error(`Expected color-mix(in srgb, <c1> <pct>%, <c2>), got: ${expr}`);
  }
  const first = /^(.+?)\s+(\d+(?:\.\d+)?)%$/.exec(parts[1]);
  if (!first) throw new Error(`Expected <colour> <pct>%, got: ${parts[1]}`);
  const resolveSide = (side: string) => {
    const trimmed = side.trim();
    if (trimmed === "var(--group-color)" || trimmed.startsWith("var(--group-color,")) return groupHex;
    return resolveVar(vars, trimmed);
  };
  const c1 = parseHex(resolveSide(first[1]));
  const c2 = parseHex(resolveSide(parts[2]));
  return mixSrgb(c1, Number(first[2]), c2);
}

const GROUP_VARS = [
  "--group-neutral",
  "--group-home",
  "--group-clipboard",
  "--group-history",
  "--group-shapes",
  "--group-visibility",
  "--group-combine",
  "--group-modify",
  "--group-arrange",
  "--group-print",
  "--group-manage",
  "--group-help",
  "--group-sketch",
] as const;

describe("Discussion #3198: dark and Graphite active tool states meet contrast targets", () => {
  const allSrc = readGraphiteSources(root);
  const globals = readCss("apps/web/src/app/globals.css");
  const ribbonButtons = readCss("apps/web/src/app/ribbonButtons.css");
  const graphiteCss = graphiteThemeCss(allSrc);
  const silverCss = silverThemeCss(allSrc);

  const lightVars = extractVars(allSrc, (s) => s === ":root");
  const darkVars = { ...lightVars, ...extractVars(allSrc, (s) => s === 'html[data-theme="dark"]') };
  const graphiteVars = {
    ...darkVars,
    ...extractVars(
      graphiteCss,
      (s) =>
        s.includes(':where([data-theme="dark"][data-palette="graphite"])') ||
        s.includes('html[data-theme="dark"]:where([data-palette="graphite"])'),
    ),
  };

  it("gives every toolbar group colour >= 3:1 ring contrast and >= 4.5:1 icon contrast in dark and Graphite", () => {
    const darkBgRule = ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon.active', "background");
    const darkColorRule = ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon.active', "color");
    const darkShadowRule = ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon.active', "box-shadow");
    expect(darkBgRule).toMatch(/^color-mix\(in srgb,\s*var\(--group-color\)\s+\d+%/);
    expect(darkColorRule).toBe("#ffffff");
    expect(darkShadowRule).toBe("inset 0 0 0 2px var(--group-color)");

    const graphiteSelector = 'html[data-theme="dark"]:where([data-palette="graphite"]) .toolbar-icon.active';
    const graphiteBgRule = ruleProp(graphiteCss, graphiteSelector, "background");
    const graphiteColorRule = ruleProp(graphiteCss, graphiteSelector, "color");
    const graphiteShadowRule = ruleProp(graphiteCss, graphiteSelector, "box-shadow");
    expect(graphiteBgRule).toMatch(/^color-mix\(in srgb,\s*var\(--group-color\)\s+\d+%,\s*#262626\)$/);
    expect(graphiteColorRule).toBe("#ffffff");
    expect(graphiteShadowRule).toBe("inset 0 0 0 2px var(--group-color)");

    for (const [theme, vars, bgExpr, iconHex] of [
      ["dark", darkVars, darkBgRule!, darkColorRule!],
      ["graphite", graphiteVars, graphiteBgRule!, graphiteColorRule!],
    ] as const) {
      const tileBase = parseHex(resolveVar(vars, vars["--toolbar-tile"]));
      const iconRgb = parseHex(iconHex);
      for (const groupVar of GROUP_VARS) {
        const groupHex = resolveVar(vars, vars[groupVar]);
        const groupRgb = parseHex(groupHex);
        // Dark mixes 7% group colour into the tile; Graphite resets section tiles to plain --toolbar-tile.
        const tileRgb = theme === "dark" ? mixSrgb(groupRgb, 7, tileBase) : tileBase;
        const fillRgb = parseColorMix(bgExpr, vars, groupHex);

        expect(contrast(groupRgb, tileRgb), `${theme} ${groupVar} ring (${groupHex}) vs tile`).toBeGreaterThanOrEqual(3.0);
        expect(contrast(iconRgb, fillRgb), `${theme} ${groupVar} icon (${iconHex}) vs active fill`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps floating favourites, sketch command, point-action and view-bar active states readable in dark and Graphite", () => {
    // Floating favourites bar mirrors .toolbar-icon.active
    const favDarkBg = ruleProp(
      ribbonButtons,
      'html[data-theme="dark"] .camera-controls.favorites-bar .favorite-slot > .toolbar-icon.active',
      "background",
    );
    const favDarkShadow = ruleProp(
      ribbonButtons,
      'html[data-theme="dark"] .camera-controls.favorites-bar .favorite-slot > .toolbar-icon.active',
      "box-shadow",
    );
    expect(favDarkBg).toBe(ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon.active', "background"));
    expect(favDarkShadow).toBe("inset 0 0 0 2px var(--group-color)");

    // Sketch command button (.sketch-command-button.active, inside Finish group = --group-sketch)
    for (const [theme, css, vars, sel] of [
      ["dark", globals, darkVars, 'html[data-theme="dark"] .sketch-command-button.active'],
      ["graphite", graphiteCss, graphiteVars, 'html[data-theme="dark"]:where([data-palette="graphite"]) .sketch-command-button.active'],
    ] as const) {
      const bg = ruleProp(css, sel, "background")!;
      const fg = ruleProp(css, sel, "color")!;
      const sketchHex = resolveVar(vars, vars["--group-sketch"]);
      const fillRgb = parseColorMix(bg, vars, sketchHex);
      expect(contrast(parseHex(fg), fillRgb), `${theme} .sketch-command-button.active text`).toBeGreaterThanOrEqual(4.5);
    }

    // Sketch point actions (.sketch-point-actions button.active)
    for (const [theme, css, vars, sel, barHex] of [
      ["dark", globals, darkVars, 'html[data-theme="dark"] .sketch-point-actions button.active', "#1e1a16"],
      ["graphite", graphiteCss, graphiteVars, 'html[data-theme="dark"]:where([data-palette="graphite"]) .sketch-point-actions button.active', "#202020"],
    ] as const) {
      const bg = ruleProp(css, sel, "background")!;
      const fg = ruleProp(css, sel, "color")!;
      const border = ruleProp(css, sel, "border-color")!;
      const fillRgb = parseColorMix(bg, vars, border);
      expect(contrast(parseHex(border), parseHex(barHex)), `${theme} .sketch-point-actions active ring`).toBeGreaterThanOrEqual(3.0);
      expect(contrast(parseHex(fg), fillRgb), `${theme} .sketch-point-actions active text`).toBeGreaterThanOrEqual(4.5);
    }

    // View bar active toggles
    const viewBarDarkSel =
      'html[data-theme="dark"] .camera-controls button.active:where(:not(.section-toggle-btn, .section-axis-btn, .section-flip-btn, .section-measure-btn, .tape-delete-button))';
    const viewBarGraphiteSel =
      'html[data-theme="dark"]:where([data-palette="graphite"]) .camera-controls button.active:where(:not(.section-toggle-btn, .section-axis-btn, .section-flip-btn, .section-measure-btn, .tape-delete-button))';
    for (const [theme, css, vars, sel, barHex] of [
      ["dark", globals, darkVars, viewBarDarkSel, "#281e14"],
      ["graphite", graphiteCss, graphiteVars, viewBarGraphiteSel, "#242424"],
    ] as const) {
      const bg = ruleProp(css, sel, "background")!;
      const fg = ruleProp(css, sel, "color")!;
      const border = ruleProp(css, sel, "border-color")!;
      const fillRgb = parseColorMix(bg, vars, border);
      expect(contrast(parseHex(border), parseHex(barHex)), `${theme} view-bar active ring`).toBeGreaterThanOrEqual(3.0);
      expect(contrast(parseHex(fg), fillRgb), `${theme} view-bar active icon`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("handles hover, disabled, focus-visible, sprite/sketch icons in dark themes without altering light or Silver", () => {
    expect(ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon.active:not(.disabled):hover', "background")).toContain("color-mix(");
    expect(ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon.active.disabled', "background")).toContain("color-mix(");
    expect(ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon:focus-visible', "outline")).toContain("#ffffff");
    expect(ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon.active:not(.disabled) .sketch-reference-icon', "filter")).toContain("invert(1)");
    expect(ruleProp(globals, 'html[data-theme="dark"] .toolbar-icon.active:not(.disabled) .toolbar-sprite-icon', "filter")).toContain("brightness(");

    // Light and Silver .toolbar-icon.active remain untouched
    expect(ruleProp(globals, ".toolbar-icon.active", "background")).toBe("var(--group-color)");
    expect(ruleProp(globals, ".toolbar-icon.active", "color")).toBe("#ffffff");
    expect(ruleProp(silverCss, ':where(html[data-theme="light"][data-palette="silver"]) .toolbar-icon.active', "background")).toBe("var(--group-color)");
  });
});
