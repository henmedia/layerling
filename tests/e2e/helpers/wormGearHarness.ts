import { expect } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierHelicalGearForShape, cadModifierThreadForShape } from "@/lib/cadProfileExtrusion";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { helicalGearPartSolid } from "@/lib/gearSolid";
import { threadPartSolid } from "@/lib/threadSolid";
import {
  DEFAULT_WORM_LENGTH,
  DEFAULT_WORM_WHEEL_HEIGHT,
  wormGearPairPlacement,
} from "@/lib/gearGeometry";
import { cad, gear } from "./gearHarness";

export function buildExactWormOrWheelSolid(shape: WorkplaneShape): ShapeHandle {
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

export function intersectionVolume(a: ShapeHandle, b: ShapeHandle): number {
  const common = cad.common(a, b);
  try {
    const solids = cad.isSolid(common) ? [common] : cad.getSubShapes(common, "solid");
    return solids.reduce((sum, s) => sum + Math.max(0, cad.getVolume(s)), 0);
  } finally {
    cad.release(common);
  }
}

export type WormMeshingConfig = {
  starts: number;
  q: number;
  hand: "right" | "left";
  throated: boolean;
  wheelTeeth: number;
};

export function verifyWormGearMeshing(cfg: WormMeshingConfig) {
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
}
