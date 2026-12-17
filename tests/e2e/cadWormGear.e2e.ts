import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierHelicalGearForShape, cadModifierThreadForShape } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { helicalGearPartSolid } from "@/lib/gearSolid";
import { threadPartSolid } from "@/lib/threadSolid";
import {
  DEFAULT_WORM_DIAMETER_FACTOR,
  DEFAULT_WORM_LENGTH,
  DEFAULT_WORM_WHEEL_HEIGHT,
  DEFAULT_WORM_WHEEL_TEETH,
  wormGearPairPlacement,
  wormOuterDiameter,
  wormWheelDiameter,
} from "@/lib/gearGeometry";
import { stepSourceForShape } from "@/lib/stepExport";
import { cad, displayMesh, gear } from "./helpers/gearHarness";

function buildExactSolid(shape: WorkplaneShape): ShapeHandle {
  if (shape.gearType === "worm") {
    const part = cadModifierThreadForShape(shape);
    expect(part).not.toBeNull();
    const local = threadPartSolid(cad, part!);
    const tr = part!.transform;
    return !tr ? local : cadTransformRequiresGeneralTransform(tr) ? cad.generalTransform(local, tr) : cad.transform(local, tr);
  }
  const part = cadModifierHelicalGearForShape(shape);
  expect(part).not.toBeNull();
  const local = helicalGearPartSolid(cad, part!);
  const tr = part!.transform;
  return !tr ? local : cadTransformRequiresGeneralTransform(tr) ? cad.generalTransform(local, tr) : cad.transform(local, tr);
}

function intersectionVolume(a: ShapeHandle, b: ShapeHandle): number {
  const common = cad.common(a, b);
  try {
    const solids = cad.isSolid(common) ? [common] : cad.getSubShapes(common, "solid");
    return solids.reduce((sum, s) => sum + Math.max(0, cad.getVolume(s)), 0);
  } finally {
    cad.release(common);
  }
}

describe("worm and worm wheel exact CAD bodies and meshing (Discussion #2603)", () => {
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
    const solid = buildExactSolid(shape);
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
    const solid = buildExactSolid(shape);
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

  it.each<[string, { starts: number; q: number; hand: "right" | "left"; throated: boolean; wheelTeeth: number }]>([
    ["1-start right throated pair (q=11, gamma=5.2 deg)", { starts: 1, q: 11, hand: "right", throated: true, wheelTeeth: 20 }],
    ["1-start left throated pair (q=11, gamma=5.2 deg)", { starts: 1, q: 11, hand: "left", throated: true, wheelTeeth: 20 }],
    ["2-start right throated pair (q=6, gamma=18.4 deg)", { starts: 2, q: 6, hand: "right", throated: true, wheelTeeth: 20 }],
    ["4-start left throated pair at upper gamma limit (q=10, gamma=21.8 deg)", { starts: 4, q: 10, hand: "left", throated: true, wheelTeeth: 25 }],
  ])("meshes without penetration across a full revolution in 30 deg steps: %s", (_name, cfg) => {
    const backlash = 0.2;
    const placed = wormGearPairPlacement({
      module: 2,
      starts: cfg.starts,
      diameterFactor: cfg.q,
      wheelTeeth: cfg.wheelTeeth,
      hand: cfg.hand,
      wormLength: DEFAULT_WORM_LENGTH,
      wheelHeight: DEFAULT_WORM_WHEEL_HEIGHT,
      throated: cfg.throated,
    });
    const baseWorm = gear({
      gearType: "worm",
      gearProfile: "involute",
      width: placed.worm.width,
      depth: placed.worm.depth,
      size: placed.worm.width,
      height: placed.worm.height,
      x: placed.worm.x,
      z: placed.worm.z,
      elevation: placed.worm.elevation,
      rotation: placed.worm.rotation,
      rotationX: placed.worm.rotationX,
      rotationZ: placed.worm.rotationZ,
      wormStarts: cfg.starts,
      wormDiameterFactor: cfg.q,
      wormHand: cfg.hand,
      gearPressureAngle: 20,
      gearBacklash: backlash,
      centerHoleSize: 4,
    });
    const baseWheel = gear({
      gearType: "wormWheel",
      gearProfile: "involute",
      teeth: cfg.wheelTeeth,
      width: placed.wheel.width,
      depth: placed.wheel.depth,
      size: placed.wheel.width,
      height: placed.wheel.height,
      x: placed.wheel.x,
      z: placed.wheel.z,
      elevation: placed.wheel.elevation,
      rotation: placed.wheel.rotation,
      rotationX: 0,
      rotationZ: 0,
      wormStarts: cfg.starts,
      wormDiameterFactor: cfg.q,
      wormHand: cfg.hand,
      wormThroated: cfg.throated,
      gearPressureAngle: 20,
      gearBacklash: backlash,
      centerHoleSize: 4,
    });
    const localWorm = threadPartSolid(cad, cadModifierThreadForShape(baseWorm)!);
    const localWheel = helicalGearPartSolid(cad, cadModifierHelicalGearForShape(baseWheel)!);
    const apply = (local: ShapeHandle, tr: number[] | null | undefined) => (
      !tr ? local : cadTransformRequiresGeneralTransform(tr) ? cad.generalTransform(local, tr) : cad.transform(local, tr)
    );
    const sign = cfg.hand === "left" ? 1 : -1;
    try {
      // Full worm revolution in 30 deg steps: exact CAD bodies must not penetrate (intersection volume < 0.05 mm^3).
      for (let phi = 0; phi < 360; phi += 30) {
        const wheelSpinDeg = sign * phi * (cfg.starts / cfg.wheelTeeth);
        const wPlaced = apply(localWorm, cadModifierThreadForShape({ ...baseWorm, rotationX: placed.worm.rotationX + phi })!.transform);
        const whPlaced = apply(localWheel, cadModifierHelicalGearForShape({ ...baseWheel, rotation: placed.wheel.rotation + wheelSpinDeg })!.transform);
        const vol = intersectionVolume(wPlaced, whPlaced);
        cad.release(wPlaced);
        cad.release(whPlaced);
        expect(vol).toBeLessThan(0.05);
      }

      // Shifting the worm axially past the backlash must produce positive contact (proving backlash is not overly large).
      const wShifted = apply(localWorm, cadModifierThreadForShape({ ...baseWorm, x: placed.worm.x + backlash * 2.5 })!.transform);
      const whZero = apply(localWheel, cadModifierHelicalGearForShape(baseWheel)!.transform);
      const contactVol = intersectionVolume(wShifted, whZero);
      cad.release(wShifted);
      cad.release(whZero);
      expect(contactVol).toBeGreaterThan(0.1);
    } finally {
      cad.release(localWorm);
      cad.release(localWheel);
    }
  }, 300000);
});
