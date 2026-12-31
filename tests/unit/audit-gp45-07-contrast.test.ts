import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { graphiteColors, silverGrey } from "../../scripts/generate-graphite-theme.mjs";

const root = path.resolve(__dirname, "../..");
const readCss = (rel: string) => readFileSync(path.join(root, "apps/web/src/app", rel), "utf8").replace(/\r\n/g, "\n");

function parseHex(hex: string): [number, number, number] {
  let h = hex.trim().slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function contrast(fgHex: string, bgHex: string): number {
  const lum = (hex: string) =>
    parseHex(hex)
      .map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      })
      .reduce((sum, p, i) => sum + p * [0.2126, 0.7152, 0.0722][i], 0);
  const [hi, lo] = [lum(fgHex), lum(bgHex)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

function ruleProp(css: string, exactSelector: string, prop: string): string | null {
  const re = /([^{}@]+)\{([^{}]+)\}/g;
  let value: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css)) !== null) {
    const sels = m[1].replace(/\/\*[\s\S]*?\*\//g, "").split(",").map((s) => s.trim().replace(/\s+/g, " "));
    if (!sels.includes(exactSelector)) continue;
    const pm = new RegExp(`(?:^|;|\\s)${prop}\\s*:\\s*([^;]+);`).exec(m[2]);
    if (pm) value = pm[1].trim();
  }
  return value;
}

describe("Audit gp45-07: WCAG AA (>= 4.5:1) text contrast across light, dark, and graphite panels", () => {
  it("uses theme-aware --muted-strong for empty outliner, tool panel subtitles/hints, history subtitles, and ribbon counters", () => {
    const globals = readCss("globals.css");
    const history = readCss("historyView.css");
    const ribbon = readCss("ribbonButtons.css");

    expect(ruleProp(globals, ".outliner-empty-state", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".edge-modifier-header span", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".edge-modifier-selection-help", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".split-panel-header span", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".shell-openings-summary", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".print-check-nozzle-field span", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".print-check-nozzle-hint", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".print-check-export", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".shape-inspector .name-tag-hint", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".workspace-color-popover-footer label", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(globals, ".pattern-picker-search", "color")).toBe("var(--muted-strong)");

    expect(ruleProp(history, ".history-view-play label", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(history, ".history-view-heading span", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(history, ".history-view-step-label", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(history, ".history-view-step.none .history-view-step-text", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(history, ".history-view-facts", "color")).toBe("var(--muted-strong)");

    expect(ruleProp(ribbon, ".ribbon-buttons-group > summary small", "color")).toBe("var(--muted-strong)");
    expect(ruleProp(ribbon, ".ribbon-buttons-group > summary small", "opacity")).toBeNull();
  });

  it("gives active theme/language items, history current badge, name-tag buttons, badges, and tool primary buttons >= 4.5:1", () => {
    const globals = readCss("globals.css");
    const history = readCss("historyView.css");
    const backups = readCss("fileBackups.css");

    // Active menu item in ThemeSwitch & LanguageSwitch
    const activeItemFg = ruleProp(globals, ".theme-dropdown-item.active", "color")!;
    expect(contrast(activeItemFg, "#faf4eb"), "theme-dropdown-item.active light").toBeGreaterThanOrEqual(4.5);
    expect(contrast(graphiteColors(activeItemFg, silverGrey), "#f3f3f3"), "theme-dropdown-item.active silver").toBeGreaterThanOrEqual(4.5);

    // History current status text (light)
    const histCurrent = ruleProp(history, ".history-view-facts .current", "color")!;
    expect(contrast(histCurrent, "#fefcfa"), "history-view-facts .current light").toBeGreaterThanOrEqual(4.5);

    // Name tag buttons (light & dark)
    const ntStart = ruleProp(globals, ".shape-inspector .name-tag-start .name-tag-start-button", "background")!;
    const ntStartDark = ruleProp(globals, 'html[data-theme="dark"] .shape-inspector .name-tag-start .name-tag-start-button', "background")!;
    const ntSide = ruleProp(globals, ".shape-inspector .tag-side-switch button.active", "background")!;
    const ntSides = ruleProp(globals, ".name-tag-sides button.active", "background")!;
    for (const [label, bg] of [
      ["name-tag-start light", ntStart],
      ["name-tag-start dark", ntStartDark],
      ["tag-side-switch active", ntSide],
      ["name-tag-sides active", ntSides],
    ] as const) {
      expect(contrast("#ffffff", bg), label).toBeGreaterThanOrEqual(4.5);
    }

    // Badges & backup button
    expect(contrast("#ffffff", ruleProp(globals, ".sketch-mode-badge", "background")!), "sketch-mode-badge").toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", ruleProp(globals, ".visibility-hidden-badge", "background")!), "visibility-hidden-badge").toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", ruleProp(backups, ".browser-backup-now", "background")!), "browser-backup-now").toBeGreaterThanOrEqual(4.5);

    // Tool panel primary action buttons (light, dark, graphite)
    for (const [label, bg] of [
      ["edge-modifier primary", ruleProp(globals, ".edge-modifier-footer .primary", "background")!],
      ["split-panel primary", ruleProp(globals, ".split-panel-footer .primary", "background")!],
      ["mesh-compare primary", ruleProp(globals, ".mesh-compare-actions .primary", "background")!],
      ["history primary", ruleProp(history, ".history-view-actions .primary", "background")!],
    ] as const) {
      expect(contrast("#ffffff", bg), label).toBeGreaterThanOrEqual(4.5);
    }
  });
});
