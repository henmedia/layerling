import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const globalsCss = readFileSync(resolve(root, "apps/web/src/app/globals.css"), "utf8");

describe("Audit gp57-39: PlateBar main geometry from 1200px, 12-plate chip floor, and 701-1199px clearance", () => {
  it("keeps the exact main-branch PlateBar rule at @media (min-width: 1200px) so nothing shifts vs layerling/main", () => {
    const match = globalsCss.match(
      /@media\s*\(min-width:\s*1200px\)\s*\{\s*\.workplane-stage:has\(>\s*\.shape-inspector\)\s*\.plate-bar\s*\{([^}]+)\}/,
    );
    expect(match).not.toBeNull();
    expect(match![1]).toContain("left: calc(50% - 125px)");
    expect(match![1]).toContain("max-width: calc(100% - 420px)");
  });

  it("reserves a minimum chip width for 1+ and 2+ plates while letting .plate-bar-tools scroll so narrow widths never crush chips", () => {
    const chipsRule = globalsCss.match(/^\.plate-bar-chips\s*\{([^}]+)\}/gm);
    expect(chipsRule).not.toBeNull();
    expect(chipsRule!.some((rule) => /min-width:\s*\d+px/.test(rule))).toBe(true);
    expect(globalsCss).toMatch(/\.plate-bar-chips:has\(\.plate-bar-chip:nth-of-type\(2\)\)\s*\{[^}]*min-width:\s*\d+px/);
    const toolsRule = globalsCss.match(/^\.plate-bar-tools\s*\{([^}]+)\}/gm);
    expect(toolsRule).not.toBeNull();
    expect(toolsRule!.some((rule) => rule.includes("overflow-x: auto") && rule.includes("flex: 0 1 auto"))).toBe(true);
  });

  it("keeps .plate-bar clear of two-column .camera-controls and bottom-right .grid-settings at 701-1199px", () => {
    const blockMatch = globalsCss.match(/@media\s*\(min-width:\s*701px\)\s*and\s*\(max-width:\s*1199px\)\s*\{([\s\S]*?)\n\}/);
    expect(blockMatch).not.toBeNull();
    const block = blockMatch![1];
    // Clearance when inspector is docked
    expect(block).toContain(".workplane-stage:has(> .shape-inspector:not(.floating):not(.minimized)) .plate-bar");
    // Extra left clearance when two-column camera controls are open
    expect(block).toContain('.camera-controls[data-two-columns="true"]');
    // Right clearance for .grid-settings when inspector is minimized or floating
    expect(block).toContain(".workplane-stage:not(:has(> .shape-inspector:not(.floating):not(.minimized))) .plate-bar");
  });
});
