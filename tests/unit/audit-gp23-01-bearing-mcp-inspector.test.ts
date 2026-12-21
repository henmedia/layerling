import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { bearingMeasures } from "@/lib/bearingGeometry";
import { mcpPulleySizePatch } from "@/lib/mcpShapeSettings";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBearing(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: "bearing-1",
    ...overrides,
  });
}

describe("Audit gp23-01: bearing size sync, MCP create/update, and preset reset guard", () => {
  it("keeps shape.size synced with outerDiameter in canonicalizeShape and pulleySizedPatch", () => {
    const start = makeBearing();
    const enlarged = canonicalizeShape({ ...start, bearingOuterDiameter: 30 });
    expect(enlarged.width).toBe(30);
    expect(enlarged.depth).toBe(30);
    expect(enlarged.size).toBe(30);

    const clamped = pulleySizedPatch(start, { width: 4, depth: 4, size: 4 });
    expect(clamped.width).toBe(8);
    expect(clamped.depth).toBe(8);
    expect(clamped.size).toBe(8);
  });

  it("honors depth alone when creating a bearing via makeShapeFromAsset (MCP create_object)", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "bearing")!;
    const created = makeShapeFromAsset(asset, undefined, { depth: 30 });
    expect(created.bearingOuterDiameter).toBe(30);
    expect(shapeWidth(created)).toBe(30);
    expect(shapeDepth(created)).toBe(30);
    expect(created.size).toBe(30);

    // Explicit bearingOuterDiameter still wins over depth/width.
    const explicit = makeShapeFromAsset(asset, undefined, { bearingOuterDiameter: 26, width: 30, depth: 34 });
    expect(explicit.bearingOuterDiameter).toBe(26);
  });

  it("resolves clamped bearing measures and box size when MCP update_object changes bearing* fields", () => {
    const start = makeBearing(); // 608: bore 8, OD 22, width 7, clearance 0.4, ridge 1.2
    const patch = mcpPulleySizePatch(start, { bearingOuterDiameter: 10 });
    const expected = bearingMeasures({ ...start, bearingOuterDiameter: 10 });
    expect(patch.bearingOuterDiameter).toBe(10);
    expect(patch.bearingBore).toBeCloseTo(expected.bore, 6);
    expect(patch.bearingRidgeDepth).toBeCloseTo(expected.ridgeDepth, 6);
    expect(patch.width).toBe(10);
    expect(patch.depth).toBe(10);
    expect(patch.size).toBe(10);
    expect(patch.height).toBe(7);

    // Sending the same resolved values again produces identical measures.
    const next = canonicalizeShape({ ...start, ...patch });
    const again = mcpPulleySizePatch(next, { bearingOuterDiameter: next.bearingOuterDiameter, bearingBore: next.bearingBore });
    expect(again.bearingOuterDiameter).toBe(next.bearingOuterDiameter);
    expect(again.bearingBore).toBe(next.bearingBore);
    expect(again.bearingRidgeDepth).toBe(next.bearingRidgeDepth);
  });

  it("populates height before heightPatchKeepingBase when MCP update_object changes bearingWidth on a tilted bearing", () => {
    const tilted = makeBearing({ rotationX: 45, elevation: 5 });
    const mcpPatch = mcpPulleySizePatch(tilted, { bearingWidth: 14 });
    expect(mcpPatch.height).toBe(14);
    const kept = heightPatchKeepingBase(tilted, { bearingWidth: 14, ...mcpPatch });
    // Tilted 45 deg about X: expanding height from 7 to 14 shifts center along rotated +Y by 3.5 mm -> delta z and delta y non-zero.
    expect(kept.z).toBeDefined();
    expect(Math.abs((kept.z ?? 0) - tilted.z)).toBeGreaterThan(1);
    expect(kept.elevation).toBeDefined();
  });

  it("excludes bearingPreset from single-row reset arrows in ShapeInspector (preventing dead no-op reset)", () => {
    const src = readFileSync(resolve("apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");
    const start = src.indexOf("const NO_RESET_PROPERTY_IDS");
    expect(start).toBeGreaterThan(-1);
    const end = src.indexOf(";", start);
    expect(src.slice(start, end)).toContain('"bearingPreset"');
  });
});
