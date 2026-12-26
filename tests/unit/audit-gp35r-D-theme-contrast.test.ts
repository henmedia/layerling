import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  graphiteColors,
  graphiteThemeCss,
  readGraphiteSources,
  silverGrey,
  silverThemeCss,
} from "../../scripts/generate-graphite-theme.mjs";

const root = path.resolve(__dirname, "../..");
const readCss = (rel: string) => readFileSync(path.join(root, rel), "utf8").replace(/\r\n/g, "\n");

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

function contrast(fg: string, bg: string, opacity = 1): number {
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
    const sels = m[1].replace(/\/\*[\s\S]*?\*\//g, "").split(",").map((s) => s.trim().replace(/\s+/g, " "));
    if (!sels.includes(exactSelector)) continue;
    const propRe = new RegExp(`(?:^|;|\\s)${prop}\\s*:\\s*([^;]+);`);
    const pm = propRe.exec(m[2]);
    if (pm) value = pm[1].trim();
  }
  return value;
}

describe("Audit gp35r-D (3): text and icon contrast meets WCAG AA across light, silver, dark, graphite and guide", () => {
  it("gives --muted-strong >= 4.5:1 across light, silver, dark and graphite surfaces", () => {
    const allSrc = readGraphiteSources(root);
    const graphiteCss = graphiteThemeCss(allSrc);
    const silverCss = silverThemeCss(allSrc);

    const lightVars = extractVars(allSrc, (s) => s === ":root");
    const darkVars = { ...lightVars, ...extractVars(allSrc, (s) => s === 'html[data-theme="dark"]') };
    const graphiteVars = {
      ...darkVars,
      ...extractVars(graphiteCss, (s) => s.includes(':where([data-theme="dark"][data-palette="graphite"])') || s.includes('html[data-theme="dark"]:where([data-palette="graphite"])')),
    };
    const silverVars = {
      ...lightVars,
      ...extractVars(silverCss, (s) => s.includes(':where([data-theme="light"][data-palette="silver"])') || s.includes('html[data-theme="light"]:where([data-palette="silver"])')),
    };

    const surfaces = ["--background", "--subbar", "--panel", "--tile", "--tile-hover", "--toolbar-bg", "--toolbar-tile"];
    for (const [theme, vars] of [["light", lightVars], ["silver", silverVars], ["dark", darkVars], ["graphite", graphiteVars]] as const) {
      const fg = resolveVar(vars, vars["--muted-strong"]);
      for (const bgKey of surfaces) {
        const bg = resolveVar(vars, vars[bgKey]);
        expect(contrast(fg, bg), `${theme} --muted-strong (${fg}) on ${bgKey} (${bg})`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("gives user-guide CSS variables >= 4.5:1 across light, silver, dark and graphite", () => {
    const guideSrc = readCss("scripts/build-guide.mjs");
    const styleMatch = /export const STYLE = `([\s\S]*?)`;/.exec(guideSrc);
    expect(styleMatch).not.toBeNull();
    const gcss = styleMatch![1];

    const gLight = extractVars(gcss, (s) => s === ":root");
    const gDark = { ...gLight, ...extractVars(gcss, (s) => s === ':root[data-theme="dark"]') };
    const gGraphite = { ...gDark, ...extractVars(gcss, (s) => s === ':root[data-theme="dark"][data-palette="graphite"]') };
    const gSilver = { ...gLight, ...extractVars(gcss, (s) => s === ':root[data-theme="light"][data-palette="silver"]') };

    for (const [name, vars] of [["light", gLight], ["silver", gSilver], ["dark", gDark], ["graphite", gGraphite]] as const) {
      for (const fgKey of ["--ink", "--muted", "--accent"]) {
        for (const bgKey of ["--ground", "--card", "--tint", "--code"]) {
          expect(contrast(vars[fgKey], vars[bgKey]), `guide ${name} ${fgKey} on ${bgKey}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(contrast(vars["--accent-ink"], vars["--accent"]), `guide ${name} --accent-ink on --accent`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps ribbon group labels, ViewCube faces, Solid/Hole cards, outliner badges and action buttons >= 4.5:1", () => {
    const globals = readCss("apps/web/src/app/globals.css");
    const viewCube = readCss("apps/web/src/app/viewCube.css");
    const shortcuts = readCss("apps/web/src/app/shortcuts.css");
    const dashboard = readCss("apps/web/src/app/dashboard.css");
    const lightVars = extractVars(globals, (s) => s === ":root");

    // Ribbon section labels in light & silver
    for (const groupVar of [
      "--group-label-home",
      "--group-label-clipboard",
      "--group-label-history",
      "--group-label-shapes",
      "--group-label-combine",
      "--group-label-modify",
      "--group-label-arrange",
      "--group-label-print",
      "--group-label-manage",
      "--group-label-sketch",
      "--group-label-neutral",
    ]) {
      const val = lightVars[groupVar];
      expect(val, `${groupVar} defined`).toBeTruthy();
      expect(contrast(val, "#faf7f3"), `${groupVar} light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(graphiteColors(val, silverGrey), "#f6f6f6"), `${groupVar} silver`).toBeGreaterThanOrEqual(4.5);
    }

    // ViewCube faces (light, silver, dark, graphite)
    const vcFront = ruleProp(viewCube, ".cube-front", "color")!;
    const vcBottom = ruleProp(viewCube, ".cube-bottom", "color")!;
    const vcDarkBottom = ruleProp(viewCube, 'html[data-theme="dark"] .cube-bottom', "color")!;
    expect(contrast(vcFront, "#ffffff", 0.9), "ViewCube light front").toBeGreaterThanOrEqual(4.5);
    expect(contrast(vcBottom, "#f7f3ee", 0.9), "ViewCube light bottom").toBeGreaterThanOrEqual(4.5);
    expect(contrast(vcDarkBottom, "#2a2015", 0.9), "ViewCube dark bottom").toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphiteColors(vcDarkBottom), graphiteColors("#2a2015"), 0.9), "ViewCube graphite bottom").toBeGreaterThanOrEqual(4.5);

    // Key light & dark UI controls
    const solidActive = ruleProp(globals, ".shape-state-card button.active", "color")!;
    const keyHintOp = Number(ruleProp(globals, ".key-hint", "opacity") ?? "1");
    expect(contrast(solidActive, "#ffffff", keyHintOp), "Solid (S) light").toBeGreaterThanOrEqual(4.5);

    const statusActionBg = ruleProp(globals, ".editor-status-action", "background")!;
    expect(contrast("#ffffff", statusActionBg), ".editor-status-action").toBeGreaterThanOrEqual(4.5);

    const whatsNewBg = ruleProp(globals, ".whats-new-done", "background")!;
    expect(contrast("#ffffff", whatsNewBg), ".whats-new-done").toBeGreaterThanOrEqual(4.5);

    const brandTld = ruleProp(globals, ".brand-tld", "color")!;
    expect(contrast(brandTld, "#faf7f3"), ".brand-tld light").toBeGreaterThanOrEqual(4.5);

    const originDim = ruleProp(globals, ".dimension-label.origin-dimension-value", "color")!;
    expect(contrast(originDim, "#eef8fc", 0.92), ".origin-dimension-value light").toBeGreaterThanOrEqual(4.5);

    const darkOutlinerKind = ruleProp(globals, 'html[data-theme="dark"] .outliner-shape-kind', "color")!;
    expect(contrast(darkOutlinerKind, "#5a4424"), "outliner kind dark selected").toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphiteColors(darkOutlinerKind), graphiteColors("#5a4424")), "outliner kind graphite selected").toBeGreaterThanOrEqual(4.5);

    const darkSolidBadge = ruleProp(globals, 'html[data-theme="dark"] .outliner-badge.badge-solid', "color")!;
    expect(contrast(darkSolidBadge, "#525046"), "outliner S badge dark").toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkSolidBadge, "#3f4f5e"), "outliner S badge graphite").toBeGreaterThanOrEqual(4.5);

    const darkSegActive = ruleProp(globals, 'html[data-theme="dark"] .dashboard-segmented button.active', "color");
    expect(darkSegActive, "dark segmented active button color").toBeTruthy();
    expect(contrast(darkSegActive!, "#6f5840"), "dark segmented active").toBeGreaterThanOrEqual(4.5);

    const darkRibbonPin = ruleProp(globals, 'html[data-theme="dark"] .toolbar-ribbon-pin', "color");
    expect(darkRibbonPin, "dark ribbon pin icon color").toBeTruthy();
    expect(contrast(darkRibbonPin!, "#30251a"), "dark ribbon pin").toBeGreaterThanOrEqual(3.0);
    expect(contrast(graphiteColors(darkRibbonPin!), graphiteColors("#30251a")), "graphite ribbon pin").toBeGreaterThanOrEqual(3.0);

    const shortcutsOr = ruleProp(shortcuts, ".shortcuts-or", "color")!;
    expect(contrast(shortcutsOr, "#ffffff"), "shortcuts-or light").toBeGreaterThanOrEqual(4.5);

    const welcomeHint = ruleProp(dashboard, ".dashboard-welcome-summary-hint", "color")!;
    expect(contrast(welcomeHint, "#ffffff"), "dashboard welcome hint light").toBeGreaterThanOrEqual(4.5);
  });
});
