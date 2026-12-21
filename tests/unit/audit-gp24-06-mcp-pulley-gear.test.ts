import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { gearCenterHoleLimits, gearSizeForModule } from "@/lib/gearGeometry";
import { mcpGearHirthPatch, mcpPulleySizePatch } from "@/lib/mcpShapeSettings";
import { pulleyFootprint } from "@/lib/pulleyGeometry";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const pulleyAsset = toolbarShapeAssets.find((entry) => entry.kind === "pulley")!;
const gearAsset = toolbarShapeAssets.find((entry) => entry.kind === "gear")!;

function makePulley(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(pulleyAsset, { x: 0, z: 0, elevation: 0 }),
    id: "pulley-1",
    ...overrides,
  } as WorkplaneShape);
}

function makeGear(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(gearAsset, { x: 0, z: 0, elevation: 0 }),
    id: "gear-1",
    ...overrides,
  } as WorkplaneShape);
}

describe("Audit gp24-06: MCP create/update for pulley and gear", () => {
  it("honors depth alone when creating a pulley or round modular gear via makeShapeFromAsset", () => {
    const createdPulley = makeShapeFromAsset(pulleyAsset, undefined, { depth: 30 });
    expect(shapeWidth(createdPulley)).toBeCloseTo(30, 0);
    expect(shapeDepth(createdPulley)).toBeCloseTo(30, 0);
    expect(createdPulley.teeth).toBeGreaterThan(30);

    const createdGear = makeShapeFromAsset(gearAsset, undefined, { depth: 60 });
    expect(shapeWidth(createdGear)).toBeCloseTo(60, 4);
    expect(shapeDepth(createdGear)).toBeCloseTo(60, 4);

    // Control cases: rack keeps its own depth while deriving length from module; simple spur gear allows oval depth.
    const rack = makeShapeFromAsset(gearAsset, undefined, { gearType: "rack", depth: 12 });
    expect(shapeDepth(rack)).toBeCloseTo(12, 5);
    expect(shapeWidth(rack)).toBeGreaterThan(50);

    const simple = makeShapeFromAsset(gearAsset, undefined, { gearProfile: "simple", depth: 30 });
    const defaultGear = makeShapeFromAsset(gearAsset, undefined, { gearProfile: "simple" });
    expect(shapeWidth(simple)).toBeCloseTo(shapeWidth(defaultGear), 5);
    expect(shapeDepth(simple)).toBeCloseTo(30, 5);
  });

  it("populates pulley footprint (and height before heightPatchKeepingBase) when pulley* settings change without width/height", () => {
    const tilted = makePulley({ rotationX: 45, elevation: 5 });
    const mcpPatch = mcpPulleySizePatch(tilted, { pulleyBeltWidth: 16 });
    const expected = pulleyFootprint({ ...tilted, pulleyBeltWidth: 16 });
    expect(mcpPatch.height).toBeCloseTo(expected.height, 6);
    expect(mcpPatch.width).toBeCloseTo(expected.width, 6);

    const kept = heightPatchKeepingBase(tilted, { pulleyBeltWidth: 16, ...mcpPatch });
    expect(kept.z).toBeDefined();
    expect(Math.abs((kept.z ?? 0) - tilted.z)).toBeGreaterThan(1);
    expect(kept.elevation).toBeDefined();

    // Idempotence: sending the same pulley settings again changes nothing.
    const updated = canonicalizeShape({ ...tilted, pulleyBeltWidth: 16, ...mcpPatch });
    const again = mcpPulleySizePatch(updated, { pulleyBeltWidth: 16, teeth: updated.teeth });
    expect(again.width).toBeCloseTo(updated.width, 6);
    expect(again.height).toBeCloseTo(updated.height, 6);
    expect(again.teeth).toBe(updated.teeth);
    expect(again.pulleyBeltWidth).toBeCloseTo(16, 6);
  });

  it("checks groove-appropriate diameter/band overrides in mcpPulleySizePatch when switching grooves with width/height", () => {
    const gt2 = makePulley();
    // Echoing gt2 teeth: 20 while switching to V-groove with width: 40 must honor width: 40 (not treat teeth as V diameter).
    const toV = mcpPulleySizePatch(gt2, { pulleyGroove: "v", teeth: 20, width: 40 });
    expect(toV.width).toBeCloseTo(40, 4);
    expect(toV.pulleyDiameter).toBeDefined();
    expect(toV.pulleyDiameter!).toBeGreaterThan(30);

    // Echoing pulleyDiameter while switching back to GT2 with width: 32 must honor width: 32.
    const vPulley = makePulley({ pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveDepth: 4, pulleyGrooveWidth: 6 });
    const toGt2 = mcpPulleySizePatch(vPulley, { pulleyGroove: undefined, pulleyDiameter: 24, width: 32 });
    expect(toGt2.teeth).toBeGreaterThan(30);
    expect(Math.abs((toGt2.width ?? 0) - 32)).toBeLessThan(2);
  });

  it("clears stale pulleyBearingCount when pulleyBearing is set back to none", () => {
    const doubleBearing = makePulley({ teeth: 40, pulleyBeltWidth: 14, pulleyBearing: "623", pulleyBearingCount: 2 });
    const cleared = mcpPulleySizePatch(doubleBearing, { pulleyBearing: undefined });
    expect("pulleyBearingCount" in cleared && cleared.pulleyBearingCount === undefined).toBe(true);
    const src = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(src).toContain('if (params.pulleyBearing === "none") { patch.pulleyBearing = undefined; patch.pulleyBearingCount = undefined; }');
  });

  it("clamps centerHoleSize when switching a gear to ratchet/simple or shrinking its width", () => {
    const ringSize = gearSizeForModule(2, { width: 80, gearType: "internal", gearProfile: "involute", teeth: 36, gearRim: 4 });
    const ring = makeGear({ gearType: "internal", gearProfile: "involute", teeth: 36, gearRim: 4, width: ringSize.width, depth: ringSize.depth, size: ringSize.width, centerHoleSize: 72 });

    const toRatchet = mcpGearHirthPatch(ring, { gearType: "ratchet" }, { gearType: "ratchet" });
    const ratchetLimit = gearCenterHoleLimits(ring.width, ring.depth, ring.toothSize, { ...ring, gearType: "ratchet", gearProfile: "simple" }).max;
    expect(ring.centerHoleSize!).toBeGreaterThan(ratchetLimit);
    expect(toRatchet.centerHoleSize).toBeDefined();
    expect(toRatchet.centerHoleSize!).toBeLessThanOrEqual(ratchetLimit + 1e-9);

    const spur = makeGear({ width: 60, depth: 60, size: 60, centerHoleSize: 24 });
    const shrunk = mcpGearHirthPatch(spur, { width: 16, depth: 16, size: 16 }, { width: 16 });
    const shrunkLimit = gearCenterHoleLimits(16, 16, spur.toothSize, spur).max;
    expect(shrunk.centerHoleSize).toBeDefined();
    expect(shrunk.centerHoleSize!).toBeLessThanOrEqual(shrunkLimit + 1e-9);
  });

  it("clears stale subtype-only gear fields when switching gearType or zeroing helix angles, while staying idempotent on repeated values", () => {
    const worm = makeGear({ gearType: "wormWheel", wormStarts: 2, wormDiameterFactor: 12, wormHand: "left", wormThroated: true });
    const toSpur = mcpGearHirthPatch(worm, { gearType: "spur" }, { gearType: "spur" });
    expect("wormStarts" in toSpur && toSpur.wormStarts === undefined).toBe(true);
    expect("wormDiameterFactor" in toSpur && toSpur.wormDiameterFactor === undefined).toBe(true);
    expect("wormHand" in toSpur && toSpur.wormHand === undefined).toBe(true);
    expect("wormThroated" in toSpur && toSpur.wormThroated === undefined).toBe(true);

    const bevel = makeGear({ gearType: "bevel", bevelHelixAngle: 25 });
    const flatBevel = mcpGearHirthPatch(bevel, { bevelHelixAngle: 0 }, { bevelHelixAngle: 0 });
    expect("bevelHelixAngle" in flatBevel && flatBevel.bevelHelixAngle === undefined).toBe(true);

    const ring = makeGear({ gearType: "internal", ringRackHelixAngle: 20, ringRackHerringbone: true });
    const flatRing = mcpGearHirthPatch(ring, { ringRackHelixAngle: 0 }, { ringRackHelixAngle: 0 });
    expect("ringRackHelixAngle" in flatRing && flatRing.ringRackHelixAngle === undefined).toBe(true);
    expect("ringRackHerringbone" in flatRing && flatRing.ringRackHerringbone === undefined).toBe(true);

    // Sending the same spur values again returns {} (idempotent).
    const cleanSpur = makeGear({ gearType: "spur", teeth: 16 });
    expect(mcpGearHirthPatch(cleanSpur, { gearType: "spur", teeth: 16 }, { gearType: "spur", teeth: 16 })).toEqual({});
  });
});
