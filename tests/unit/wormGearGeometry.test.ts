import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_GEAR_MODULE,
  DEFAULT_WORM_DIAMETER_FACTOR,
  DEFAULT_WORM_LENGTH,
  DEFAULT_WORM_STARTS,
  DEFAULT_WORM_WHEEL_HEIGHT,
  DEFAULT_WORM_WHEEL_TEETH,
  MAX_WORM_DIAMETER_FACTOR,
  MAX_WORM_STARTS,
  MIN_WORM_DIAMETER_FACTOR,
  MIN_WORM_STARTS,
  createGearGeometry,
  gearModuleOf,
  gearPairKeepPatches,
  gearSizeForModule,
  involuteGearPair,
  minWormDiameterFactor,
  normalizeGearType,
  normalizeWormDiameterFactor,
  normalizeWormHand,
  normalizeWormStarts,
  normalizeWormThroated,
  wormCentreDistance,
  wormGearPairPlacement,
  wormLeadAngleDegrees,
  wormMeasures,
  wormModule,
  wormOuterDiameter,
  wormPitchDiameter,
  wormWheelDiameter,
  wormWheelMeasures,
  wormWheelModule,
} from "@/lib/gearGeometry";

/** Watertight check (geometrie-dichtheit-pruefen.md): every edge belongs to 2 triangles, positive signed volume. */
function checkWatertight(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const vertexAt = (i: number) => (index ? index.getX(i) : i);
  const keyOf = (v: number) => `${Math.round(position.getX(v) * 1e5)},${Math.round(position.getY(v) * 1e5)},${Math.round(position.getZ(v) * 1e5)}`;
  const edges = new Map<string, number>();
  let volume6 = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = vertexAt(i);
    const b = vertexAt(i + 1);
    const c = vertexAt(i + 2);
    const ka = keyOf(a);
    const kb = keyOf(b);
    const kc = keyOf(c);
    if (ka === kb || kb === kc || ka === kc) continue;
    const ax = position.getX(a), ay = position.getY(a), az = position.getZ(a);
    const bx = position.getX(b), by = position.getY(b), bz = position.getZ(b);
    const cx = position.getX(c), cy = position.getY(c), cz = position.getZ(c);
    volume6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    for (const [u, v] of [[ka, kb], [kb, kc], [kc, ka]] as const) {
      const k = u < v ? `${u}|${v}` : `${v}|${u}`;
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  }
  const badEdges = [...edges.values()].filter((n) => n !== 2).length;
  return { badEdges, volume: volume6 / 6 };
}

describe("worm and worm wheel geometry (Discussion #2603)", () => {
  it("normalizes worm gear types and parameter bounds", () => {
    expect(normalizeGearType("worm")).toBe("worm");
    expect(normalizeGearType("wormWheel")).toBe("wormWheel");
    expect(normalizeWormStarts(undefined)).toBe(DEFAULT_WORM_STARTS);
    expect(normalizeWormStarts(0)).toBe(MIN_WORM_STARTS);
    expect(normalizeWormStarts(9)).toBe(MAX_WORM_STARTS);
    expect(normalizeWormStarts(2.6)).toBe(3);
    expect(normalizeWormDiameterFactor(undefined)).toBe(DEFAULT_WORM_DIAMETER_FACTOR);
    expect(normalizeWormDiameterFactor(2)).toBe(MIN_WORM_DIAMETER_FACTOR);
    expect(normalizeWormDiameterFactor(99)).toBe(MAX_WORM_DIAMETER_FACTOR);
    expect(normalizeWormHand(undefined)).toBe("right");
    expect(normalizeWormHand("left")).toBe("left");
    expect(normalizeWormThroated(undefined)).toBe(true);
    expect(normalizeWormThroated(false)).toBe(false);
  });

  it("computes lead angle, pitch/outer diameters, module round-trip and centre distance", () => {
    // Default q = 11 gives ~5.19 deg for 1 start.
    const gamma1 = wormLeadAngleDegrees(1, DEFAULT_WORM_DIAMETER_FACTOR);
    expect(gamma1).toBeCloseTo(Math.atan(1 / 11) * (180 / Math.PI), 6);
    expect(gamma1).toBeGreaterThan(4.5);
    expect(gamma1).toBeLessThan(6.0);

    const gamma4 = wormLeadAngleDegrees(4, DEFAULT_WORM_DIAMETER_FACTOR);
    expect(gamma4).toBeCloseTo(Math.atan(4 / 11) * (180 / Math.PI), 6);

    const m = DEFAULT_GEAR_MODULE;
    const q = DEFAULT_WORM_DIAMETER_FACTOR;
    const z2 = DEFAULT_WORM_WHEEL_TEETH;
    expect(wormPitchDiameter(m, q)).toBeCloseTo(m * q, 9);
    const dWorm = wormOuterDiameter(m, q);
    expect(dWorm).toBeCloseTo(m * (q + 2), 9);
    expect(wormModule(dWorm, dWorm, q)).toBeCloseTo(m, 9);

    const dWheelThroated = wormWheelDiameter(m, z2, true);
    expect(dWheelThroated).toBeCloseTo(m * (z2 + 3), 9);
    expect(wormWheelModule(dWheelThroated, dWheelThroated, z2, true)).toBeCloseTo(m, 9);

    const dWheelPlain = wormWheelDiameter(m, z2, false);
    expect(dWheelPlain).toBeCloseTo(m * (z2 + 2), 9);
    expect(wormWheelModule(dWheelPlain, dWheelPlain, z2, false)).toBeCloseTo(m, 9);

    expect(wormCentreDistance(m, q, z2)).toBeCloseTo((m * (q + z2)) / 2, 9);

    // gearModuleOf and gearSizeForModule round-trip
    const wormShape = { gearType: "worm" as const, width: dWorm, depth: dWorm, teeth: 12, wormDiameterFactor: q };
    expect(gearModuleOf(wormShape)).toBeCloseTo(m, 9);
    expect(gearSizeForModule(2.5, wormShape).width).toBeCloseTo(2.5 * (q + 2), 9);

    const wheelShape = { gearType: "wormWheel" as const, width: dWheelThroated, depth: dWheelThroated, teeth: z2, wormDiameterFactor: q, wormThroated: true };
    expect(gearModuleOf(wheelShape)).toBeCloseTo(m, 9);
    expect(gearSizeForModule(2.5, wheelShape).width).toBeCloseTo(2.5 * (z2 + 3), 9);
  });

  it("enforces minimum diameter factor q per starts so lead angle stays <= 22 deg", () => {
    expect(minWormDiameterFactor(1)).toBe(6);
    expect(minWormDiameterFactor(2)).toBe(6);
    expect(minWormDiameterFactor(3)).toBe(8);
    expect(minWormDiameterFactor(4)).toBe(10);
    expect(normalizeWormDiameterFactor(6, 3)).toBe(8);
    expect(normalizeWormDiameterFactor(6, 4)).toBe(10);
    expect(wormLeadAngleDegrees(4, 6)).toBeLessThan(22);
    expect(wormLeadAngleDegrees(3, 6)).toBeLessThan(22);
    expect(wormLeadAngleDegrees(2, 6)).toBeLessThan(22);
    expect(wormLeadAngleDegrees(1, 6)).toBeLessThan(22);
  });

  it("reports worm + wormWheel pair centre distance, pose checks, and warns on mismatches (#201)", () => {
    const placed = wormGearPairPlacement({ module: 2, starts: 2, diameterFactor: 11, wheelTeeth: 24, hand: "right" });
    const worm = {
      id: "w", kind: "gear" as const, gearType: "worm" as const, gearProfile: "involute" as const,
      width: placed.worm.width, depth: placed.worm.depth, size: placed.worm.width, height: placed.worm.height, teeth: 12,
      wormStarts: 2, wormDiameterFactor: 11, wormHand: "right" as const,
      x: placed.worm.x, z: placed.worm.z, elevation: placed.worm.elevation,
      rotation: placed.worm.rotation, rotationX: placed.worm.rotationX, rotationZ: placed.worm.rotationZ,
    };
    const wheel = {
      id: "ww", kind: "gear" as const, gearType: "wormWheel" as const, gearProfile: "involute" as const,
      width: placed.wheel.width, depth: placed.wheel.depth, size: placed.wheel.width, height: placed.wheel.height, teeth: 24,
      wormStarts: 2, wormDiameterFactor: 11, wormHand: "right" as const, wormThroated: true,
      x: placed.wheel.x, z: placed.wheel.z, elevation: placed.wheel.elevation,
      rotation: placed.wheel.rotation, rotationX: 0, rotationZ: 0,
    };

    const ok = involuteGearPair(worm, wheel);
    expect(ok).not.toBeNull();
    expect(ok!.worm).toBe(true);
    expect(ok!.wormMismatch).toBeNull();
    expect(ok!.wormPose).toEqual({ horizontal: true, crossAxis: true, midHeight: true });
    expect(ok!.distance).toBeCloseTo(35, 6);
    expect(ok!.current).toBeCloseTo(35, 6);

    // Upright worm at exact centre distance: flagged as not horizontal
    const upright = involuteGearPair({ ...worm, rotationZ: 0, rotationX: 0 }, wheel);
    expect(upright?.wormPose?.horizontal).toBe(false);
    expect(upright?.wormPose?.crossAxis).toBe(false);

    // Horizontal worm pointing radially at the wheel: flagged as not cross-axis
    const radial = involuteGearPair({ ...worm, rotation: 90, rotationX: 0, rotationZ: -90 }, wheel);
    expect(radial?.wormPose?.horizontal).toBe(true);
    expect(radial?.wormPose?.crossAxis).toBe(false);
    expect(radial?.wormPose?.midHeight).toBe(true);

    // Horizontal cross-axis worm at wrong height: flagged as wrong midHeight
    const wrongY = involuteGearPair({ ...worm, elevation: worm.elevation + 5 }, wheel);
    expect(wrongY?.wormPose?.horizontal).toBe(true);
    expect(wrongY?.wormPose?.crossAxis).toBe(true);
    expect(wrongY?.wormPose?.midHeight).toBe(false);

    // Mismatched starts
    const badStarts = involuteGearPair({ ...worm, wormStarts: 3 }, wheel);
    expect(badStarts?.wormMismatch).toBe("starts");
    expect(badStarts?.distance).toBeNull();

    // Mismatched hand
    const badHand = involuteGearPair({ ...worm, wormHand: "left" }, wheel);
    expect(badHand?.wormMismatch).toBe("hand");
    expect(badHand?.distance).toBeNull();

    // Mismatched diameter factor (at same module)
    const dq14 = wormOuterDiameter(2, 14);
    const badQ = involuteGearPair({ ...worm, wormDiameterFactor: 14, width: dq14, depth: dq14, size: dq14 }, wheel);
    expect(badQ?.wormMismatch).toBe("diameterFactor");
    expect(badQ?.distance).toBeNull();

    // Mismatched module
    const d3 = wormOuterDiameter(3, 11);
    const badMod = involuteGearPair({ ...worm, width: d3, depth: d3, size: d3 }, wheel);
    expect(badMod?.wormMismatch).toBe("module");
    expect(badMod?.distance).toBeNull();

    // Two worms or worm + spur do not form a pair
    expect(involuteGearPair(worm, worm)).toBeNull();
    expect(involuteGearPair(worm, { ...wheel, gearType: "spur" })).toBeNull();

    // Keeping wheel lays an upright, misplaced worm horizontally across the wheel at mid-height
    const uprightWorm = { ...worm, x: 20, z: 20, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 };
    const keptWheel = gearPairKeepPatches(wheel, uprightWorm);
    expect(keptWheel).not.toBeNull();
    const snappedWorm = { ...uprightWorm, ...keptWheel!.patch.patch };
    const afterWheelKeep = involuteGearPair(snappedWorm, wheel);
    expect(afterWheelKeep?.wormPose).toEqual({ horizontal: true, crossAxis: true, midHeight: true });
    expect(afterWheelKeep?.current).toBeCloseTo(35, 6);

    // Keeping a horizontal worm syncs params and places the wheel across the worm axis at mid-height
    const keptWorm = gearPairKeepPatches(worm, { ...wheel, wormStarts: 1, wormHand: "left", x: 10, z: 10, elevation: 0 });
    expect(keptWorm).not.toBeNull();
    expect(keptWorm!.distance).toBeCloseTo(35, 6);
    expect(keptWorm!.patch.patch.wormStarts).toBe(2);
    expect(keptWorm!.patch.patch.wormHand).toBe("right");
    const snappedWheel = { ...wheel, ...keptWorm!.patch.patch };
    const afterWormKeep = involuteGearPair(worm, snappedWheel);
    expect(afterWormKeep?.wormPose).toEqual({ horizontal: true, crossAxis: true, midHeight: true });
    expect(afterWormKeep?.current).toBeCloseTo(35, 6);
  });

  it.each([
    ["1-start right worm with bore", { wormStarts: 1, wormHand: "right" as const, centerHoleSize: 6 }],
    ["2-start left worm without bore", { wormStarts: 2, wormHand: "left" as const, centerHoleSize: 0 }],
    ["4-start right worm with D-bore", { wormStarts: 4, wormHand: "right" as const, centerHoleSize: 6, boreForm: "d" as const }],
  ])("builds a watertight mesh for %s", (_name, extra) => {
    const d = wormOuterDiameter(2, 11);
    const geom = createGearGeometry({
      width: d,
      depth: d,
      height: DEFAULT_WORM_LENGTH,
      gearType: "worm",
      wormDiameterFactor: 11,
      gearPressureAngle: 20,
      gearBacklash: 0.2,
      ...extra,
    });
    const { badEdges, volume } = checkWatertight(geom);
    expect(badEdges).toBe(0);
    expect(volume).toBeGreaterThan(0);
    geom.computeBoundingBox();
    expect(geom.boundingBox!.min.y).toBeCloseTo(0, 4);
    expect(geom.boundingBox!.max.y).toBeCloseTo(DEFAULT_WORM_LENGTH, 4);
    geom.dispose();
  });

  it.each([
    ["throated 1-start right wheel", { wormThroated: true, wormStarts: 1, wormHand: "right" as const, centerHoleSize: 6 }],
    ["cylindrical 2-start left wheel", { wormThroated: false, wormStarts: 2, wormHand: "left" as const, centerHoleSize: 0 }],
    ["throated 4-start wheel with double-D bore", { wormThroated: true, wormStarts: 4, wormHand: "right" as const, centerHoleSize: 6, boreForm: "doubleD" as const }],
  ])("builds a watertight mesh for %s", (_name, extra) => {
    const d = wormWheelDiameter(2, DEFAULT_WORM_WHEEL_TEETH, extra.wormThroated);
    const geom = createGearGeometry({
      width: d,
      depth: d,
      height: DEFAULT_WORM_WHEEL_HEIGHT,
      teeth: DEFAULT_WORM_WHEEL_TEETH,
      gearType: "wormWheel",
      wormDiameterFactor: 11,
      gearPressureAngle: 20,
      gearBacklash: 0.2,
      ...extra,
    });
    const { badEdges, volume } = checkWatertight(geom);
    expect(badEdges).toBe(0);
    expect(volume).toBeGreaterThan(0);
    geom.computeBoundingBox();
    expect(geom.boundingBox!.min.y).toBeCloseTo(0, 4);
    expect(geom.boundingBox!.max.y).toBeCloseTo(DEFAULT_WORM_WHEEL_HEIGHT, 4);
    geom.dispose();
  });

  it("keeps worm profile symmetric with rack tooth heights", () => {
    const d = wormOuterDiameter(2, 11);
    const m = wormMeasures(d, d, 32, { wormStarts: 1, wormDiameterFactor: 11, wormHand: "right", gearPressureAngle: 20, gearBacklash: 0.2 });
    expect(m.majorRadius - m.pitchRadius).toBeCloseTo(2, 9);
    expect(m.pitchRadius - m.minorRadius).toBeCloseTo(2.5, 9);
    expect(m.profile[1].u + m.profile[4].u).toBeCloseTo(1, 9);
    expect(m.profile[2].u + m.profile[3].u).toBeCloseTo(1, 9);
    const w = wormWheelMeasures(wormWheelDiameter(2, 20, true), wormWheelDiameter(2, 20, true), { teeth: 20, wormStarts: 1, wormDiameterFactor: 11, wormThroated: true });
    expect(w.throat).not.toBeNull();
    expect(w.throat!.majorRadius).toBeCloseTo(31, 9);
    expect(w.throat!.minorRadius).toBeCloseTo(9, 9);
  });
});
