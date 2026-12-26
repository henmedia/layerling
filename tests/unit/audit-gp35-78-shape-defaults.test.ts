import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape, withShapeDefaults } from "@/lib/shapeDefaults";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

describe("Audit gp35-78: shape defaults keep gridfinityClipCount and braillePlateWidth/Depth", () => {
  it("saves and restores gridfinityClipCount on a Gridfinity baseplate and resets to factory", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const baseplate = makeShapeFromAsset(asset, undefined, {
      gridfinityType: "baseplate",
      gridfinityClipNotches: true,
      gridfinityClipCount: 3,
    });
    const entry = shapeDefaultsFromShape(baseplate);
    expect(entry).not.toBeNull();
    expect(entry?.gridfinityClipCount).toBe(3);

    const normalized = normalizeWorkspaceSettings({ shapeCustomizations: { gridfinity: entry } });
    const placed = makeShapeFromAsset(asset, undefined, normalized.shapeCustomizations.gridfinity);
    expect(placed.gridfinityType).toBe("baseplate");
    expect(placed.gridfinityClipNotches).toBe(true);
    expect(placed.gridfinityClipCount).toBe(3);

    const resetMap = withShapeDefaults(normalized.shapeCustomizations, "gridfinity", null);
    const factory = makeShapeFromAsset(asset, undefined, resetMap.gridfinity);
    expect(factory.gridfinityClipCount).toBeUndefined();
    expect(factory.gridfinityType).toBe("bin");
  });

  it("saves and restores braillePlateWidth and braillePlateDepth on a resized Braille plate", () => {
    const asset = shapeDefaultsAsset("braille")!;
    // Factory Braille still has nothing to save.
    expect(shapeDefaultsFromShape(makeShapeFromAsset(asset))).toBeNull();

    const resized = makeShapeFromAsset(asset, undefined, {
      braillePlate: true,
      braillePlateWidth: 60,
      braillePlateDepth: 30,
    });
    const entry = shapeDefaultsFromShape(resized);
    expect(entry).toMatchObject({ braillePlateWidth: 60, braillePlateDepth: 30 });
    expect(entry).not.toHaveProperty("width");
    expect(entry).not.toHaveProperty("depth");
    expect(entry).not.toHaveProperty("height");

    const normalized = normalizeWorkspaceSettings({ shapeCustomizations: { braille: entry } });
    const placed = makeShapeFromAsset(asset, undefined, normalized.shapeCustomizations.braille);
    expect(placed.braillePlateWidth).toBe(60);
    expect(placed.braillePlateDepth).toBe(30);
    expect(placed.width).toBe(60);
    expect(placed.depth).toBe(30);

    const resetMap = withShapeDefaults(normalized.shapeCustomizations, "braille", null);
    const factory = makeShapeFromAsset(asset, undefined, resetMap.braille);
    expect(factory.braillePlateWidth).toBeUndefined();
    expect(factory.braillePlateDepth).toBeUndefined();
  });
});
