import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { withPrinterPlay } from "@/lib/printerPlay";
import type { WorkplaneShape } from "@/types/layerling";

function makeBearing(patch: Partial<WorkplaneShape> = {}, printerPlay: number | null = null): WorkplaneShape {
  const asset = shapeDefaultsAsset("bearing");
  if (!asset) throw new Error("no bearing asset");
  return { ...makeShapeFromAsset(asset, undefined, withPrinterPlay("bearing", undefined, printerPlay)), ...patch };
}

describe("Audit gp23-01: bearing shape defaults and settings modal", () => {
  it("returns null for an unmodified default bearing (with or without printer play)", () => {
    expect(shapeDefaultsFromShape(makeBearing())).toBeNull();
    expect(shapeDefaultsFromShape(makeBearing({}, 0.25), {}, 0.25)).toBeNull();
  });

  it("saves all five bearing fields without duplicating box width/depth/height", () => {
    const custom = makeBearing({
      bearingBore: 12,
      bearingOuterDiameter: 28,
      bearingWidth: 8,
      bearingClearance: 0.3,
      bearingRidgeDepth: 1.5,
      width: 28,
      depth: 28,
      height: 8,
    });
    const entry = shapeDefaultsFromShape(custom);
    expect(entry).toEqual({
      bearingBore: 12,
      bearingOuterDiameter: 28,
      bearingWidth: 8,
      bearingClearance: 0.3,
      bearingRidgeDepth: 1.5,
    });
    expect(entry).not.toHaveProperty("width");
    expect(entry).not.toHaveProperty("depth");
    expect(entry).not.toHaveProperty("height");

    // Round-trip through workspace settings and makeShapeFromAsset
    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { bearing: entry } });
    const saved = settings.shapeCustomizations.bearing;
    expect(saved).toEqual(entry);
    const fresh = makeShapeFromAsset(shapeDefaultsAsset("bearing")!, undefined, saved);
    expect(fresh.bearingBore).toBe(12);
    expect(fresh.bearingOuterDiameter).toBe(28);
    expect(fresh.bearingWidth).toBe(8);
    expect(fresh.bearingClearance).toBe(0.3);
    expect(fresh.bearingRidgeDepth).toBe(1.5);
    expect(fresh.width).toBe(28);
    expect(fresh.depth).toBe(28);
    expect(fresh.height).toBe(8);

    // A fresh bearing built from saved defaults matches saved defaults (sameDefaults in ShapeInspector)
    expect(shapeDefaultsFromShape(fresh, settings.shapeCustomizations)).toEqual(saved);
  });

  it("saves bore, clearance or ridge depth changes even when outer diameter and width stay at 608 defaults", () => {
    expect(shapeDefaultsFromShape(makeBearing({ bearingBore: 10 }))).toEqual({ bearingBore: 10 });
    expect(shapeDefaultsFromShape(makeBearing({ bearingClearance: 0.3 }))).toEqual({ bearingClearance: 0.3 });
    expect(shapeDefaultsFromShape(makeBearing({ bearingRidgeDepth: 1.5 }))).toEqual({ bearingRidgeDepth: 1.5 });
  });

  it("keeps clearance following printer play when unchanged, and stores it when changed", () => {
    const keptPlay = makeBearing({ bearingBore: 10 }, 0.25);
    expect(shapeDefaultsFromShape(keptPlay, {}, 0.25)).toEqual({ bearingBore: 10 });

    const overridePlay = makeBearing({ bearingClearance: 0.35 }, 0.25);
    expect(shapeDefaultsFromShape(overridePlay, {}, 0.25)).toEqual({ bearingClearance: 0.35 });
  });

  it("still reads legacy width/height bearing defaults saved by 1.209.0", () => {
    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { bearing: { width: 28, depth: 28, height: 8 } } });
    const fresh = makeShapeFromAsset(shapeDefaultsAsset("bearing")!, undefined, settings.shapeCustomizations.bearing);
    expect(fresh.bearingOuterDiameter).toBe(28);
    expect(fresh.bearingWidth).toBe(8);
    expect(fresh.width).toBe(28);
    expect(fresh.depth).toBe(28);
    expect(fresh.height).toBe(8);
  });

  it("hides duplicate generic box dimension rows for bearing in WorkspaceSettingsModal", () => {
    const src = readFileSync(resolve("apps/web/src/components/workplane/WorkspaceSettingsModal.tsx"), "utf8");
    const start = src.indexOf("const selectedShapeDimensionKeys");
    expect(start).toBeGreaterThan(-1);
    const end = src.indexOf("? []", start);
    expect(end).toBeGreaterThan(start);
    const decl = src.slice(start, end);
    expect(decl).toContain('selectedShapeKind === "bearing"');
  });
});
