import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp25-07: Braille's box follows its text and settings (shapeDefaults.ts sets boxFollowsSettings=true
 * and makeShapeFromAsset computes size via brailleNaturalSize(brailleSettings(customization))).
 * WorkspaceSettingsModal still displayed generic Width / Length / Height inputs for braille that were ignored.
 */

function makeBraille(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = shapeDefaultsAsset("braille");
  if (!asset) throw new Error("no braille asset");
  return { ...makeShapeFromAsset(asset), ...patch };
}

describe("Audit gp25-07: Braille shape defaults and settings modal", () => {
  it("hides dead generic box dimension rows for braille in WorkspaceSettingsModal", () => {
    const src = readFileSync(resolve("apps/web/src/components/workplane/WorkspaceSettingsModal.tsx"), "utf8");
    const start = src.indexOf("const selectedShapeDimensionKeys");
    expect(start).toBeGreaterThan(-1);
    const end = src.indexOf("? []", start);
    expect(end).toBeGreaterThan(start);
    expect(src.slice(start, end)).toContain('selectedShapeKind === "braille"');
  });

  it("saves Braille settings without width/depth/height and round-trips through makeShapeFromAsset", () => {
    expect(shapeDefaultsFromShape(makeBraille())).toBeNull();
    const custom = makeBraille({ brailleDotDiameter: 1.6, braillePlateThickness: 3, brailleMargin: 4 });
    const entry = shapeDefaultsFromShape(custom);
    expect(entry).toEqual({ brailleDotDiameter: 1.6, braillePlateThickness: 3, brailleMargin: 4 });
    expect(entry).not.toHaveProperty("width");
    expect(entry).not.toHaveProperty("depth");
    expect(entry).not.toHaveProperty("height");

    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { braille: entry } });
    const fresh = makeShapeFromAsset(shapeDefaultsAsset("braille")!, undefined, settings.shapeCustomizations.braille);
    expect(fresh.brailleDotDiameter).toBe(1.6);
    expect(fresh.braillePlateThickness).toBe(3);
    expect(fresh.brailleMargin).toBe(4);
  });
});
