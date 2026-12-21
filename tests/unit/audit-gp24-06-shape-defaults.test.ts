import { describe, expect, it } from "vitest";
import { DEFAULT_PULLEY_BELT_WIDTH } from "@/lib/pulleyGeometry";
import { libraryShapeAssets, makeShapeFromAsset, ropePulleyAsset, skadisBoardAsset, skadisBinAsset, skadisTClipSeatAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp24-06: shapeDefaults avoids duplicate/stale box dimensions", () => {
  it("omits box width/depth/height when saving pulley defaults so Rope Pulleys are not corrupted and hidden box dims do not override settings", () => {
    const gt2 = canonicalizeShape(makeShapeFromAsset(shapeDefaultsAsset("pulley")!, undefined, { teeth: 30, pulleyBeltWidth: 10 }));
    const saved = shapeDefaultsFromShape(gt2);
    expect(saved).toEqual({ teeth: 30, pulleyBeltWidth: 10 });
    expect(saved).not.toHaveProperty("width");
    expect(saved).not.toHaveProperty("depth");
    expect(saved).not.toHaveProperty("height");

    // Creating a Rope Pulley with saved GT2 defaults must keep Rope Pulley diameter (24) and rope diameter (4),
    // not read GT2 width/height into pulleyFromSize.
    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { pulley: saved } });
    const rope = makeShapeFromAsset(ropePulleyAsset, undefined, settings.shapeCustomizations.pulley);
    expect(rope.pulleyGroove).toBe("round");
    expect(rope.pulleyDiameter).toBeCloseTo(24, 6);
    expect(rope.pulleyRopeDiameter).toBeCloseTo(4, 6);

    // Editing pulleyHubHeight back to 0 in WorkspaceSettingsModal must not let a hidden saved height inflate pulleyBeltWidth.
    const hubbed = canonicalizeShape(makeShapeFromAsset(shapeDefaultsAsset("pulley")!, undefined, { pulleyHubHeight: 10 }));
    const savedHub = shapeDefaultsFromShape(hubbed)!;
    expect(savedHub).toEqual({ pulleyHubHeight: 10 });
    const clearedHub = { ...savedHub, pulleyHubHeight: 0 };
    const afterClear = makeShapeFromAsset(shapeDefaultsAsset("pulley")!, undefined, clearedHub);
    expect(afterClear.pulleyBeltWidth).toBeCloseTo(DEFAULT_PULLEY_BELT_WIDTH, 6);

    // Legacy 1.209.0 saved pulley defaults that stored width/height still work.
    const legacy = makeShapeFromAsset(shapeDefaultsAsset("pulley")!, undefined, { width: 22, height: 18 });
    expect(legacy.teeth).toBeGreaterThan(20);
    expect(legacy.pulleyBeltWidth).toBeGreaterThan(DEFAULT_PULLEY_BELT_WIDTH);
  });

  it("omits box width/depth/height for bentTube and width/depth for thread and loft (matching WorkspaceSettingsModal)", () => {
    const tube = makeShapeFromAsset(shapeDefaultsAsset("bentTube")!, undefined, { bentTubeSize: 20 });
    const savedTube = shapeDefaultsFromShape(tube);
    expect(savedTube).toEqual({ bentTubeSize: 20 });
    expect(savedTube).not.toHaveProperty("width");
    expect(savedTube).not.toHaveProperty("depth");
    expect(savedTube).not.toHaveProperty("height");

    // A bentTube whose only change is its segments (not a saved default field) has nothing to save.
    const bentOnlySegments: WorkplaneShape = { ...makeShapeFromAsset(shapeDefaultsAsset("bentTube")!), width: 85, depth: 45, height: 60 };
    expect(shapeDefaultsFromShape(bentOnlySegments)).toBeNull();

    const bolt = makeShapeFromAsset(shapeDefaultsAsset("thread")!, undefined, { threadDiameter: 16, height: 40 });
    const savedBolt = shapeDefaultsFromShape(bolt);
    expect(savedBolt).toMatchObject({ threadDiameter: 16, height: 40 });
    expect(savedBolt).not.toHaveProperty("width");
    expect(savedBolt).not.toHaveProperty("depth");

    const loft = makeShapeFromAsset(shapeDefaultsAsset("loft")!, undefined, { loftBottomWidth: 50, height: 40 });
    const savedLoft = shapeDefaultsFromShape(loft);
    expect(savedLoft).toMatchObject({ loftBottomWidth: 50, height: 40 });
    expect(savedLoft).not.toHaveProperty("width");
    expect(savedLoft).not.toHaveProperty("depth");
  });

  it("omits box width/depth/height when saving defaults from non-hook Wall-System parts so new Nordic Hooks and Bins keep their natural sizes", () => {
    const board = makeShapeFromAsset(skadisBoardAsset, undefined, { skadisBoardPattern: "mesh", skadisPatternRib: 4 });
    const savedBoard = shapeDefaultsFromShape(board);
    expect(savedBoard).toMatchObject({ skadisBoardPattern: "mesh", skadisPatternRib: 4 });
    expect(savedBoard).not.toHaveProperty("width");
    expect(savedBoard).not.toHaveProperty("depth");
    expect(savedBoard).not.toHaveProperty("height");

    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { skadis: savedBoard } });
    // A new Nordic Hook keeps its 30 x 12.4 x 30 size instead of becoming a 200 x 13 x 200 giant.
    const hook = makeShapeFromAsset(shapeDefaultsAsset("skadis")!, undefined, settings.shapeCustomizations.skadis);
    expect(shapeWidth(hook)).toBeCloseTo(30, 5);
    expect(hook.height).toBeCloseTo(30, 5);
    expect(shapeDepth(hook)).toBeCloseTo(12.4, 5);

    // A new Nordic Box (bin) keeps its natural box instead of being flattened to 13 mm depth.
    const defaultBin = makeShapeFromAsset(skadisBinAsset);
    const bin = makeShapeFromAsset(skadisBinAsset, undefined, settings.shapeCustomizations.skadis);
    expect(shapeWidth(bin)).toBeCloseTo(shapeWidth(defaultBin), 5);
    expect(bin.height).toBeCloseTo(defaultBin.height, 5);
    expect(shapeDepth(bin)).toBeCloseTo(shapeDepth(defaultBin), 5);

    // A T-Clip Seat still saves its hole settings without overwriting hook dimensions.
    const seat = makeShapeFromAsset(skadisTClipSeatAsset, undefined, { tubeBoreHole: true, tClipSeatWall: 15 });
    const savedSeat = shapeDefaultsFromShape(seat);
    expect(savedSeat).toMatchObject({ tubeBoreHole: true, tClipSeatWall: 15 });
    expect(savedSeat).not.toHaveProperty("width");
    expect(savedSeat).not.toHaveProperty("depth");
    expect(savedSeat).not.toHaveProperty("height");

    // Control case: saving defaults from a modified Nordic Hook STILL keeps custom hook dimensions.
    const wideHook = makeShapeFromAsset(shapeDefaultsAsset("skadis")!, undefined, { width: 60, height: 40 });
    const savedHook = shapeDefaultsFromShape(wideHook);
    expect(savedHook).toEqual({ width: 60, height: 40 });

    // A hook with a holder style (e.g. J-hook) omits depth (which holds the arm reach while style is not saved)
    // so new standard hooks do not inherit a 52 mm solid slab depth.
    const jHook = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "skadis")!, undefined, { skadisHookStyle: "j", skadisArm: 40 });
    const savedJHook = shapeDefaultsFromShape(jHook);
    expect(savedJHook).not.toHaveProperty("depth");
  });
});
