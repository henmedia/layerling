import { describe, expect, it } from "vitest";
import { gearModuleOf } from "@/lib/gearGeometry";
import { pulleyMeasures, pulleyToothArcs } from "@/lib/pulleyGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { canonicalizeShape, keepsRoundFootprint } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const gearAsset = toolbarShapeAssets.find((asset) => asset.id === "gear")!;

describe("Antigravity round 36, gears and pulleys", () => {
  it("keeps ring gears, worms and worm wheels round whatever profile is stored (point 7)", () => {
    for (const gearType of ["internal", "worm", "wormWheel"] as const) {
      expect(keepsRoundFootprint({ kind: "gear", gearType, gearProfile: "simple" })).toBe(true);
      expect(keepsRoundFootprint({ kind: "gear", gearType, gearProfile: undefined })).toBe(true);
      const shape = canonicalizeShape({ ...makeShapeFromAsset(gearAsset, { x: 0, z: 0 }, { gearType }), gearProfile: "simple", width: 40, depth: 30 } as WorkplaneShape);
      expect(shape.depth).toBe(shape.width);
    }
    // A simple spur gear may still be stretched, a rack keeps its own depth.
    expect(keepsRoundFootprint({ kind: "gear", gearType: "spur", gearProfile: "simple" })).toBe(false);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "rack", gearProfile: "involute" })).toBe(false);
  });

  it("keeps a flangeless GT2 pulley's thrust ring inside the tooth roots (point 8)", () => {
    const measures = pulleyMeasures({ kind: "pulley", pulleyGroove: "gt2", pulleyFlange: 0, pulleyHubHeight: 0, pulleyThrustRing: true, pulleyThrustRingDiameter: 999 } as WorkplaneShape);
    // The deepest point of every groove lies on the root circle; the ring must not reach it.
    let deepest = Infinity;
    for (const arc of pulleyToothArcs(measures)) {
      for (let step = 0; step <= 64; step += 1) {
        const angle = arc.start + ((arc.end - arc.start) * step) / 64;
        deepest = Math.min(deepest, Math.hypot(arc.cx + arc.radius * Math.cos(angle), arc.cz + arc.radius * Math.sin(angle)));
      }
    }
    expect(deepest).toBeCloseTo(measures.rootRadius, 4);
    expect(measures.thrustRingRadius).toBeGreaterThan(0);
    expect(measures.thrustRingRadius).toBeCloseTo(measures.rootRadius - 0.2, 9);
  });

  it("sizes a new worm by its stored diameter factor, so the module stays 2 (point 9)", () => {
    const worm = makeShapeFromAsset(gearAsset, { x: 0, z: 0 }, { gearType: "worm", wormStarts: 4, wormDiameterFactor: 6 });
    expect(worm.wormStarts).toBe(4);
    expect(gearModuleOf(worm)).toBeCloseTo(2, 9);
  });

  it("keeps the worm gear settings in Save as default (point 20)", () => {
    const worm = makeShapeFromAsset(gearAsset, { x: 0, z: 0 }, { gearType: "worm", wormStarts: 2, wormDiameterFactor: 12, wormHand: "left" });
    const defaults = shapeDefaultsFromShape(worm);
    expect(defaults?.wormStarts).toBe(2);
    expect(defaults?.wormDiameterFactor).toBe(12);
    expect(defaults?.wormHand).toBe("left");
  });
});
