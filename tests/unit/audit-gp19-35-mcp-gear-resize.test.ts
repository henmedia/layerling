import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { mcpGearHirthPatch } from "@/lib/mcpShapeSettings";
import { DEFAULT_GEAR_RIM, gearModuleOf, gearSizeForModule } from "@/lib/gearGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";

function makeGear(fields: Record<string, unknown>) {
  const asset = toolbarShapeAssets.find((a) => a.kind === "gear")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
  return canonicalizeShape({ ...base, ...fields });
}

describe("Audit gp19-35: mcpGearHirthPatch preserves module for gearRim, wormThroated, and wormStarts", () => {
  it("resizes an internal ring gear when gearRim changes so its module stays constant", () => {
    const start = gearSizeForModule(2, { width: 80, gearType: "internal", gearProfile: "involute", teeth: 36, gearRim: DEFAULT_GEAR_RIM });
    const ring = makeGear({ gearType: "internal", gearProfile: "involute", teeth: 36, gearRim: DEFAULT_GEAR_RIM, width: start.width, depth: start.depth, size: start.width });
    expect(gearModuleOf(ring)).toBeCloseTo(2, 6);

    const patch = mcpGearHirthPatch(ring, { gearRim: 10 }, { gearRim: 10 });
    const after = canonicalizeShape({ ...ring, gearRim: 10, ...patch });
    expect(patch.width).toBeCloseTo(start.width + 2 * (10 - DEFAULT_GEAR_RIM), 4);
    expect(gearModuleOf(after)).toBeCloseTo(2, 6);
  });

  it("resizes a worm wheel when wormThroated changes so its module stays constant", () => {
    const start = gearSizeForModule(2, { width: 46, gearType: "wormWheel", gearProfile: "involute", teeth: 20, wormThroated: true });
    const wheel = makeGear({ gearType: "wormWheel", gearProfile: "involute", teeth: 20, wormThroated: true, width: start.width, depth: start.depth, size: start.width });
    expect(gearModuleOf(wheel)).toBeCloseTo(2, 6);

    const patch = mcpGearHirthPatch(wheel, { wormThroated: false }, { wormThroated: false });
    const after = canonicalizeShape({ ...wheel, wormThroated: false, ...patch });
    expect(patch.width).toBeCloseTo(44, 4);
    expect(gearModuleOf(after)).toBeCloseTo(2, 6);
  });

  it("resizes a worm when wormStarts raises the minimum diameter factor so its module stays constant", () => {
    const start = gearSizeForModule(2, { width: 16, gearType: "worm", gearProfile: "involute", wormStarts: 1, wormDiameterFactor: 6 });
    const worm = makeGear({ gearType: "worm", gearProfile: "involute", wormStarts: 1, wormDiameterFactor: 6, width: start.width, depth: start.depth, size: start.width });
    expect(gearModuleOf(worm)).toBeCloseTo(2, 6);

    const patch = mcpGearHirthPatch(worm, { wormStarts: 4 }, { wormStarts: 4 });
    const after = canonicalizeShape({ ...worm, wormStarts: 4, ...patch });
    // starts=4 raises min diameter factor to ceil(4 * 2.5) = 10 -> outer diameter 2 * (10 + 2) = 24 mm.
    expect(patch.width).toBeCloseTo(24, 4);
    expect(gearModuleOf(after)).toBeCloseTo(2, 6);
  });

  it("leaves hand-resized gears untouched when default-equivalent values are sent again", () => {
    const ring = makeGear({ gearType: "internal", gearProfile: "involute", teeth: 36, width: 90, depth: 92 });
    expect(mcpGearHirthPatch(ring, { gearRim: DEFAULT_GEAR_RIM }, { gearRim: DEFAULT_GEAR_RIM })).toEqual({});

    const wheel = makeGear({ gearType: "wormWheel", gearProfile: "involute", teeth: 20, width: 50, depth: 52 });
    expect(mcpGearHirthPatch(wheel, { wormThroated: true }, { wormThroated: true })).toEqual({});

    const worm = makeGear({ gearType: "worm", gearProfile: "involute", wormStarts: 1, wormDiameterFactor: 11, width: 30, depth: 32 });
    expect(mcpGearHirthPatch(worm, { wormStarts: 1 }, { wormStarts: 1 })).toEqual({});
  });
});
