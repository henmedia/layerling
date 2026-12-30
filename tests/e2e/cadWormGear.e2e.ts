import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import {
  DEFAULT_WORM_DIAMETER_FACTOR,
  DEFAULT_WORM_LENGTH,
  DEFAULT_WORM_WHEEL_HEIGHT,
  DEFAULT_WORM_WHEEL_TEETH,
  wormOuterDiameter,
  wormWheelDiameter,
} from "@/lib/gearGeometry";
import { stepSourceForShape } from "@/lib/stepExport";
import { cad, displayMesh, gear } from "./helpers/gearHarness";
import { buildExactWormOrWheelSolid } from "./helpers/wormGearHarness";

/*
 * Worm and worm wheel exact CAD bodies (Discussion #2603).
 * Meshing revolution tests live in cadWormGearMeshing1Start.e2e.ts and cadWormGearMeshingMultiStart.e2e.ts
 * so CI runs them in parallel.
 */

describe("worm and worm wheel exact CAD bodies (Discussion #2603)", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    ["1-start right worm with round bore", { wormStarts: 1, wormHand: "right", centerHoleSize: 6 }],
    ["2-start left worm without bore", { wormStarts: 2, wormHand: "left", centerHoleSize: 0 }],
    ["4-start right worm with D-bore", { wormStarts: 4, wormHand: "right", centerHoleSize: 6, boreForm: "d" }],
    ["1-start right worm with a splined bore", { wormStarts: 1, wormHand: "right", centerHoleSize: 5.92, boreForm: "spline", boreFlat: 5.32, boreTeeth: 25, boreClearance: 0.1 }],
    ["turned and lifted worm", { wormStarts: 1, wormHand: "right", rotationZ: -90, rotationX: 25, elevation: 3, x: 5, z: 31 }],
  ])("builds exact CAD worm matching display mesh: %s", (_name, extra) => {
    const d = wormOuterDiameter(2, DEFAULT_WORM_DIAMETER_FACTOR);
    const shape = gear({
      gearType: "worm",
      gearProfile: "involute",
      width: d,
      depth: d,
      size: d,
      height: DEFAULT_WORM_LENGTH,
      wormDiameterFactor: DEFAULT_WORM_DIAMETER_FACTOR,
      gearPressureAngle: 20,
      gearBacklash: 0.2,
      ...extra,
    });
    const solid = buildExactWormOrWheelSolid(shape);
    expect(cad.isValid(solid)).toBe(true);
    const expected = displayMesh(shape);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
    expect(stepSourceForShape(shape)).toBe("thread");
    cad.release(solid);
  });

  it.each<[string, Partial<WorkplaneShape>]>([
    ["throated 1-start right worm wheel", { wormThroated: true, wormStarts: 1, wormHand: "right", centerHoleSize: 6 }],
    ["cylindrical 1-start right worm wheel", { wormThroated: false, wormStarts: 1, wormHand: "right", centerHoleSize: 6 }],
    ["throated 2-start left worm wheel with D-bore", { wormThroated: true, wormStarts: 2, wormHand: "left", centerHoleSize: 6, boreForm: "d" }],
    ["throated 1-start right worm wheel with a splined bore", { wormThroated: true, wormStarts: 1, wormHand: "right", centerHoleSize: 5.92, boreForm: "spline", boreFlat: 5.32, boreTeeth: 25, boreClearance: 0.1 }],
    ["throated 4-start right worm wheel", { wormThroated: true, wormStarts: 4, wormHand: "right", centerHoleSize: 5 }],
  ])("builds exact CAD worm wheel matching display mesh: %s", (_name, extra) => {
    const throated = extra.wormThroated !== false;
    const d = wormWheelDiameter(2, DEFAULT_WORM_WHEEL_TEETH, throated);
    const shape = gear({
      gearType: "wormWheel",
      gearProfile: "involute",
      teeth: DEFAULT_WORM_WHEEL_TEETH,
      width: d,
      depth: d,
      size: d,
      height: DEFAULT_WORM_WHEEL_HEIGHT,
      wormDiameterFactor: DEFAULT_WORM_DIAMETER_FACTOR,
      gearPressureAngle: 20,
      gearBacklash: 0.2,
      ...extra,
    });
    const solid = buildExactWormOrWheelSolid(shape);
    expect(cad.isValid(solid)).toBe(true);
    const expected = displayMesh(shape);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
    expect(stepSourceForShape(shape)).toBe("helicalGear");
    if (throated) {
      const tori = cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === "torus").length;
      expect(tori).toBeGreaterThan(0);
    }
    cad.release(solid);
  });
});
