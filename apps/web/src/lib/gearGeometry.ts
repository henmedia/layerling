import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { shaftBore, shaftBoreRing, shaftDiameterLimit, type ShaftBore, type ShaftBoreFields } from "@/lib/shaftBore";
import { createHelicalShaftGeometry } from "@/lib/threadGeometry";
import type { GearProfile, GearType, RatchetDirection, ThreadHand, WorkplaneShape } from "@/types/layerling";
import { MIN_GEAR_TEETH, MAX_GEAR_TEETH, MIN_RATCHET_TOOTH_DEPTH, MAX_RATCHET_TOOTH_DEPTH, ratchetDirectionOf } from "@/lib/shapeSettingLimits";

export { MIN_GEAR_TEETH, MAX_GEAR_TEETH, MIN_RATCHET_TOOTH_DEPTH, MAX_RATCHET_TOOTH_DEPTH } from "@/lib/shapeSettingLimits";

export const DEFAULT_GEAR_TEETH = 12;
export const DEFAULT_GEAR_TOOTH_SIZE = 2.5;
export const DEFAULT_GEAR_CENTER_HOLE_SIZE = 6;
export const DEFAULT_GEAR_TYPE: GearType = "spur";
export const DEFAULT_GEAR_HELIX_ANGLE = 22.5;
export const DEFAULT_GEAR_HELIX_QUALITY = 16;
export const MIN_GEAR_HELIX_ANGLE = -45;
export const MAX_GEAR_HELIX_ANGLE = 45;
export const MIN_GEAR_HELIX_QUALITY = 4;
export const MAX_GEAR_HELIX_QUALITY = 32;
/** Ein Kegelrad ist oben um diesen Faktor kleiner als am Fuss, zur Achse hin. */
export const BEVEL_GEAR_TOP_SCALE = 0.68;
/** The widest centre hole of a bevel gear, as a share of the foot of its teeth at the top. */
const BEVEL_GEAR_HOLE_SHARE = 0.95;
/** Involute teeth (#201): the standard 20° pressure angle, and the play a printed pair needs. */
export const DEFAULT_GEAR_PRESSURE_ANGLE = 20;
export const MIN_GEAR_PRESSURE_ANGLE = 14.5;
export const MAX_GEAR_PRESSURE_ANGLE = 30;
export const DEFAULT_GEAR_BACKLASH = 0.2;
/** New involute gears start at this module. */
export const DEFAULT_GEAR_MODULE = 2;
/** Smallest module the generator builds without clamping up. */
export const MIN_GEAR_MODULE = 0.001;
export const MAX_GEAR_BACKLASH = 2;
/** Ring gear (#201): the rim outside its teeth, in mm. */
export const DEFAULT_GEAR_RIM = 3;
export const MIN_GEAR_RIM = 0.5;
export const MAX_GEAR_RIM = 60;
/**
 * Worm gear set (Discussion #2603):
 * - Diameter factor q = d1 / m defaults to 11 (DIN 3976 standard range): a single-start worm has
 *   lead angle atan(1 / 11) = 5.19 deg (right around 5 deg, self-locking for printed plastics).
 * - Throated worm wheels flare out by half a module to 1.5 m at the rims so the torus cut forms
 *   a concave throat down to the standard 1.0 m addendum at the mid-plane.
 */
export const DEFAULT_WORM_STARTS = 1;
export const MIN_WORM_STARTS = 1;
export const MAX_WORM_STARTS = 4;
export const DEFAULT_WORM_DIAMETER_FACTOR = 11;
export const MIN_WORM_DIAMETER_FACTOR = 6;
export const MAX_WORM_DIAMETER_FACTOR = 24;
export const DEFAULT_WORM_HAND: ThreadHand = "right";
export const DEFAULT_WORM_THROATED = true;
export const DEFAULT_WORM_LENGTH = 32;
export const DEFAULT_WORM_WHEEL_TEETH = 20;
export const DEFAULT_WORM_WHEEL_HEIGHT = 12;
export const WORM_WHEEL_THROAT_ADDENDUM = 1.5;
/**
 * Ratchet wheel (Discussion #2707): saw-tooth gear with one radial locking flank and one sloped ramp flank.
 * Tooth depth is a share of the outer tooth pitch (clamped so the hub stays at least 45% of the outer radius).
 */
export const DEFAULT_RATCHET_TOOTH_DEPTH = 0.45;
export const DEFAULT_RATCHET_DIRECTION: RatchetDirection = "clockwise";
/** Small flat land at each saw-tooth tip (share of one pitch) so tips print cleanly and edges fillet well. */
const RATCHET_TIP_SHARE = 0.08;
/** Deepest a ratchet tooth may cut into the wheel, as a share of outer radius. */
const RATCHET_MAX_DEPTH_SHARE = 0.55;
/** Points along one involute flank of the drawn outline; the exact body takes the true curve. */
const INVOLUTE_FLANK_STEPS = 5;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** A gear saved before involute teeth (#201) has no profile and keeps its straight teeth. */
export function normalizeGearProfile(value?: string): GearProfile {
  return value === "involute" || value === "round" ? value : "simple";
}

/**
 * Involute and round teeth (#201) are set by module and number of teeth: the outside diameter is
 * module x (teeth + 2), gears with the same module mesh, backlash applies. Simple teeth are not.
 */
export function gearUsesModule(value?: string) {
  return normalizeGearProfile(value) !== "simple";
}

export function normalizeGearPressureAngle(value?: number) {
  return clamp(Number.isFinite(value) ? value as number : DEFAULT_GEAR_PRESSURE_ANGLE, MIN_GEAR_PRESSURE_ANGLE, MAX_GEAR_PRESSURE_ANGLE);
}

/**
 * Round teeth stand lower than involute ones: a module above the pitch circle they would bulge
 * at their foot, wider there than at the gap's mouth. The tip sits this many modules above it,
 * the root this many below.
 */
export const ROUND_GEAR_ADDENDUM = 0.6;
export const ROUND_GEAR_DEDENDUM = 0.85;

/** How many modules a tooth stands above the pitch line: one for involute teeth, 0.6 for round ones. */
export function gearAddendum(profile?: string) {
  return normalizeGearProfile(profile) === "round" ? ROUND_GEAR_ADDENDUM : 1;
}

/** How many modules the root lies below the pitch line: 1.25 for involute teeth, 0.85 for round ones. */
export function gearDedendum(profile?: string) {
  return normalizeGearProfile(profile) === "round" ? ROUND_GEAR_DEDENDUM : 1.25;
}

/** How many modules the outside diameter adds to the teeth: 2 for involute teeth, 1.2 for round ones. */
function gearDiameterTeethOffset(profile?: string) {
  return 2 * gearAddendum(profile);
}

/** The module of a gear set by module: its outside diameter is module x (teeth + 2), round teeth module x (teeth + 1.2). */
export function involuteGearModule(width: number, depth: number, teeth?: number, profile?: string) {
  return Math.max(0.01, Math.min(width, depth)) / (normalizeGearTeeth(teeth) + gearDiameterTeethOffset(profile));
}

/** The outside diameter for a module and a number of teeth - the gear's width and length. */
export function involuteGearDiameter(module: number, teeth?: number, profile?: string) {
  return Math.max(0.001, module) * (normalizeGearTeeth(teeth) + gearDiameterTeethOffset(profile));
}

/**
 * Ring gear (#201): its teeth point in, and its outside diameter is the root circle of those
 * teeth plus the rim on both sides - module x (teeth + 2 x dedendum) + 2 x rim. The module
 * follows from the diameter, as with the other gears.
 */
export function internalGearModule(width: number, depth: number, teeth?: number, rim?: number, profile?: string) {
  return Math.max(0.01, Math.min(width, depth) - 2 * normalizeGearRim(rim)) / (normalizeGearTeeth(teeth) + 2 * gearDedendum(profile));
}

export function internalGearDiameter(module: number, teeth?: number, rim?: number, profile?: string) {
  return Math.max(0.001, module) * (normalizeGearTeeth(teeth) + 2 * gearDedendum(profile)) + 2 * normalizeGearRim(rim);
}

/** Rack (#201): its length is teeth x pitch, the pitch π x module, so racks of one module line up end to end. */
export function rackModule(width: number, teeth?: number) {
  return Math.max(0.01, width) / (Math.PI * normalizeGearTeeth(teeth));
}

export function rackLength(module: number, teeth?: number) {
  return Math.PI * Math.max(0.001, module) * normalizeGearTeeth(teeth);
}

/** From a rack's tooth tips to its root line. */
export function rackToothHeight(module: number, profile?: string) {
  return module * (gearAddendum(profile) + gearDedendum(profile));
}

/** The least depth a rack can have: its teeth and half a millimetre of bar behind them. */
export function rackMinDepth(module: number, profile?: string) {
  return rackToothHeight(module, profile) + MIN_GEAR_RIM;
}

export function normalizeWormStarts(value?: number) {
  return clamp(Math.round(Number.isFinite(value) ? value as number : DEFAULT_WORM_STARTS), MIN_WORM_STARTS, MAX_WORM_STARTS);
}

/**
 * Minimum diameter factor q = d1 / m for a given number of starts so the lead angle stays <= 22 deg
 * (measured 0.000 mm^3 intersection between cylindrical worm and helical involute wheel across a full turn):
 * 1-2 starts -> q >= 6, 3 starts -> q >= 8, 4 starts -> q >= 10.
 */
export function minWormDiameterFactor(starts?: number) {
  return Math.max(MIN_WORM_DIAMETER_FACTOR, Math.ceil(normalizeWormStarts(starts) * 2.5));
}

export function normalizeWormDiameterFactor(value?: number, starts?: number) {
  const min = starts === undefined ? MIN_WORM_DIAMETER_FACTOR : minWormDiameterFactor(starts);
  return clamp(Number.isFinite(value) ? value as number : DEFAULT_WORM_DIAMETER_FACTOR, min, MAX_WORM_DIAMETER_FACTOR);
}

export function normalizeWormHand(value?: string): ThreadHand {
  return value === "left" ? "left" : DEFAULT_WORM_HAND;
}

export function normalizeWormThroated(value?: boolean) {
  return value !== false;
}

/** Lead angle gamma = atan(z1 / q) of a worm and the matching helix angle of its wheel, in degrees. */
export function wormLeadAngleDegrees(starts?: number, diameterFactor?: number) {
  const z1 = normalizeWormStarts(starts);
  return THREE.MathUtils.radToDeg(Math.atan(z1 / normalizeWormDiameterFactor(diameterFactor, z1)));
}

/** Pitch diameter d1 = q * m of a worm. */
export function wormPitchDiameter(module: number, diameterFactor?: number, starts?: number) {
  return Math.max(0.001, module) * normalizeWormDiameterFactor(diameterFactor, starts);
}

/** Tip (outside) diameter d_a1 = m * (q + 2) of a worm. */
export function wormOuterDiameter(module: number, diameterFactor?: number, starts?: number) {
  return Math.max(0.001, module) * (normalizeWormDiameterFactor(diameterFactor, starts) + 2);
}

/** Axial module of a worm from its outside diameter and diameter factor q. */
export function wormModule(width: number, depth: number, diameterFactor?: number, starts?: number) {
  return Math.max(0.01, Math.min(width, depth)) / (normalizeWormDiameterFactor(diameterFactor, starts) + 2);
}

/** Nominal outside diameter of a worm wheel: m * (z2 + 3) when throated, m * (z2 + 2) when cylindrical. */
export function wormWheelDiameter(module: number, teeth?: number, throated?: boolean) {
  const offset = normalizeWormThroated(throated) ? 2 * WORM_WHEEL_THROAT_ADDENDUM : 2;
  return Math.max(0.001, module) * (normalizeGearTeeth(teeth) + offset);
}

/** Transverse module of a worm wheel from its outside diameter, teeth and throated flag. */
export function wormWheelModule(width: number, depth: number, teeth?: number, throated?: boolean) {
  const offset = normalizeWormThroated(throated) ? 2 * WORM_WHEEL_THROAT_ADDENDUM : 2;
  return Math.max(0.01, Math.min(width, depth)) / (normalizeGearTeeth(teeth) + offset);
}

/** Centre distance a = m * (q + z2) / 2 of a worm and its mating worm wheel. */
export function wormCentreDistance(module: number, diameterFactor?: number, wheelTeeth?: number, starts?: number) {
  return (Math.max(0.001, module) * (normalizeWormDiameterFactor(diameterFactor, starts) + normalizeGearTeeth(wheelTeeth))) / 2;
}

/**
 * Exact meshing placement for a worm and worm wheel pair (Discussion #2603):
 * - Wheel upright on +Y at (0, 0), rotated around Y so a tooth gap sits on +Z at mid-height.
 * - Worm lying along +X (rotationZ = -90) at (0, centreDistance), rotated around +X so a worm
 *   crest sits dead-centre in that gap at mid-height.
 * - Lowest point of the pair rests at y = 0; both mid-planes align at max(d_a1, wheelHeight) / 2.
 */
export function wormGearPairPlacement(options: {
  module?: number;
  starts?: number;
  diameterFactor?: number;
  wheelTeeth?: number;
  hand?: ThreadHand;
  wormLength?: number;
  wheelHeight?: number;
  throated?: boolean;
} = {}) {
  const module = Math.max(0.001, options.module ?? DEFAULT_GEAR_MODULE);
  const starts = normalizeWormStarts(options.starts);
  const diameterFactor = normalizeWormDiameterFactor(options.diameterFactor, starts);
  const wheelTeeth = normalizeGearTeeth(options.wheelTeeth ?? DEFAULT_WORM_WHEEL_TEETH);
  const hand = normalizeWormHand(options.hand);
  const wormLength = Math.max(1, options.wormLength ?? DEFAULT_WORM_LENGTH);
  const wheelHeight = Math.max(1, options.wheelHeight ?? DEFAULT_WORM_WHEEL_HEIGHT);
  const throated = normalizeWormThroated(options.throated);
  const wormDiameter = wormOuterDiameter(module, diameterFactor, starts);
  const wheelDiameter = wormWheelDiameter(module, wheelTeeth, throated);
  const centreDistance = wormCentreDistance(module, diameterFactor, wheelTeeth, starts);
  const midY = Math.max(wormDiameter, wheelHeight) / 2;
  const twist = wormWheelHelixTwist(module, wheelTeeth, wheelHeight, starts, diameterFactor, hand);
  const wheelRotation = THREE.MathUtils.radToDeg(twist / 2 - Math.PI / 2);
  const lead = Math.PI * module * starts;
  const handSign = hand === "left" ? 1 : -1;
  // Normalize worm axial spin into [-180, 180) so the crest aligns with x = 0 on the -Z side facing the wheel.
  const rawSpin = Math.PI / 2 + handSign * ((2 * Math.PI) / lead) * (wormLength / 2);
  const wormRotationX = ((((THREE.MathUtils.radToDeg(rawSpin) + 180) % 360) + 360) % 360) - 180;
  return {
    module,
    starts,
    diameterFactor,
    wheelTeeth,
    hand,
    throated,
    centreDistance,
    midY,
    worm: {
      width: wormDiameter,
      depth: wormDiameter,
      height: wormLength,
      x: 0,
      z: centreDistance,
      // Shape centre in world Y sits at elevation + height / 2; align the lying worm's axis with midY.
      elevation: midY - wormLength / 2,
      rotation: 0,
      rotationX: wormRotationX,
      rotationZ: -90,
    },
    wheel: {
      width: wheelDiameter,
      depth: wheelDiameter,
      height: wheelHeight,
      x: 0,
      z: 0,
      elevation: midY - wheelHeight / 2,
      rotation: wheelRotation,
      rotationX: 0,
      rotationZ: 0,
    },
  };
}

/** 45-degree end chamfer size at both ends of a worm so the helical threads run out cleanly for printing. */
export function wormEndChamfer(module: number, height: number) {
  return Math.min(Math.max(0.001, module) * 1.5, Math.max(0.01, height) * 0.2);
}

/** Signed helix twist (radians from bottom to top) of a worm wheel so its teeth align with the worm at +z. */
export function wormWheelHelixTwist(module: number, teeth: number, height: number, starts?: number, diameterFactor?: number, hand?: ThreadHand) {
  const pitchRadius = (Math.max(0.001, module) * normalizeGearTeeth(teeth)) / 2;
  const z1 = normalizeWormStarts(starts);
  const tanGamma = z1 / normalizeWormDiameterFactor(diameterFactor, z1);
  // Right-hand worm meshes with negative gearGeometry twist (teeth slant towards +x as y rises on +z).
  const sign = normalizeWormHand(hand) === "left" ? 1 : -1;
  return (sign * Math.max(0.01, height) * tanGamma) / pitchRadius;
}

type GearModuleShape = Pick<WorkplaneShape, "width" | "teeth" | "gearType" | "gearProfile" | "gearRim" | "wormStarts" | "wormDiameterFactor" | "wormThroated"> & { depth?: number };

/** The module of any gear set by module: spur, helical, bevel, ring, rack, worm and worm wheel. */
export function gearModuleOf(shape: GearModuleShape) {
  const profile = gearToothProfile(shape);
  const depth = shape.depth ?? shape.width;
  switch (normalizeGearType(shape.gearType)) {
    case "rack": return rackModule(shape.width, shape.teeth);
    case "internal": return internalGearModule(shape.width, depth, shape.teeth, shape.gearRim, profile);
    case "worm": return wormModule(shape.width, depth, shape.wormDiameterFactor, shape.wormStarts);
    case "wormWheel": return wormWheelModule(shape.width, depth, shape.teeth, shape.wormThroated);
    default: return involuteGearModule(shape.width, depth, shape.teeth, profile);
  }
}

/** Smallest module this gear builds without clamping back up (both the 0.001 module floor and the 0.01 mm size floor). */
export function minGearModule(shape: GearModuleShape) {
  return Math.max(MIN_GEAR_MODULE, gearModuleOf({ ...shape, width: 0.01, depth: 0.01 }));
}

/**
 * Width and depth of a gear of this module and these teeth: gears and ring gears are round, a
 * rack is as long as its teeth and keeps its depth, at least its teeth and a little bar.
 */
export function gearSizeForModule(module: number, shape: GearModuleShape, teeth = shape.teeth) {
  const profile = gearToothProfile(shape);
  switch (normalizeGearType(shape.gearType)) {
    case "rack": return { width: rackLength(module, teeth), depth: Math.max(shape.depth ?? 0, rackMinDepth(module, profile)) };
    case "internal": {
      const diameter = internalGearDiameter(module, teeth, shape.gearRim, profile);
      return { width: diameter, depth: diameter };
    }
    case "worm": {
      const diameter = wormOuterDiameter(module, shape.wormDiameterFactor, shape.wormStarts);
      return { width: diameter, depth: diameter };
    }
    case "wormWheel": {
      const diameter = wormWheelDiameter(module, teeth, shape.wormThroated);
      return { width: diameter, depth: diameter };
    }
    default: {
      const diameter = involuteGearDiameter(module, teeth, profile);
      return { width: diameter, depth: diameter };
    }
  }
}

/** Backlash is the play of a meshing pair, half taken off each gear's teeth; at most half a module. */
export function normalizeGearBacklash(value: number | undefined, module: number) {
  return clamp(Number.isFinite(value) ? value as number : DEFAULT_GEAR_BACKLASH, 0, Math.min(MAX_GEAR_BACKLASH, module * 0.5));
}

/** Centre distance of two meshing involute gears with the same module. */
export function involuteCentreDistance(module: number, teethA: number, teethB: number) {
  return (module * (normalizeGearTeeth(teethA) + normalizeGearTeeth(teethB))) / 2;
}

type GearPairShape = Pick<WorkplaneShape, "kind" | "gearProfile" | "gearType" | "gearRim" | "teeth" | "size" | "width" | "depth" | "x" | "z" | "wormStarts" | "wormDiameterFactor" | "wormHand" | "wormThroated">
  & Partial<Pick<WorkplaneShape, "height" | "elevation" | "rotation" | "rotationX" | "rotationZ" | "helixAngle" | "ringRackHelixAngle" | "ringRackHerringbone" | "gearPressureAngle" | "gearBacklash" | "mirrorX" | "mirrorY" | "mirrorZ">>;

export type WormPairMismatch = "module" | "starts" | "hand" | "diameterFactor" | "pressureAngle";
export type GearPairMismatch = "module" | "helix" | "internalTeeth" | "pressureAngle";

export type WormPairPose = {
  /** Worm axis lies horizontally (within ~2 deg) and the wheel stands upright. */
  horizontal: boolean;
  /** Horizontal projection of the worm axis is perpendicular to the centre-to-centre line in x/z. */
  crossAxis: boolean;
  /** Worm axis sits at half the wheel's height (mid-planes align within 0.05 mm). */
  midHeight: boolean;
};

/** World-space direction of a gear's local +Y axis under Layerling's XYZ Euler rotation. */
function gearWorldAxis(shape: Partial<Pick<WorkplaneShape, "rotation" | "rotationX" | "rotationZ">>) {
  return new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation ?? 0),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
    "XYZ",
  ));
}

/** Whether an odd number of mirror axes is set on the shape, flipping handedness in 3D space. */
function gearMirroredOdd(shape: Partial<Pick<WorkplaneShape, "mirrorX" | "mirrorY" | "mirrorZ">>) {
  return (Boolean(shape.mirrorX) !== Boolean(shape.mirrorY)) !== Boolean(shape.mirrorZ);
}

/** Thread hand as seen on the body in the scene: mirroring on an odd number of axes flips left and right. */
function seenWormHand(shape: Pick<GearPairShape, "wormHand" | "mirrorX" | "mirrorY" | "mirrorZ">): ThreadHand {
  const stored = normalizeWormHand(shape.wormHand);
  return gearMirroredOdd(shape) ? (stored === "left" ? "right" : "left") : stored;
}

/** Tooth slant as seen in the scene: helical flips on odd mirrors; herringbone is Y-symmetric so X/Z mirror or turning upside down flips it. */
function seenGearSlant(shape: GearPairShape): { angle: number; herringbone: boolean } {
  const type = normalizeGearType(shape.gearType);
  let raw = 0;
  let herringbone = false;
  if (type === "helical" || type === "herringbone") {
    raw = normalizeGearHelixAngle(shape.helixAngle);
    herringbone = type === "herringbone";
  } else if (type === "internal") {
    raw = normalizeRingRackHelixAngle(shape.ringRackHelixAngle);
    herringbone = Math.abs(raw) > 1e-6 && shape.ringRackHerringbone === true;
  }
  if (Math.abs(raw) <= 1e-6) return { angle: 0, herringbone: false };
  const flipped = herringbone
    ? (Boolean(shape.mirrorX) !== Boolean(shape.mirrorZ)) !== (gearWorldAxis(shape).y < 0)
    : gearMirroredOdd(shape);
  return { angle: flipped ? -raw : raw, herringbone };
}

/** Check whether a worm and worm wheel are oriented and positioned at matching height for crossed-axis meshing. */
export function wormPairPose(worm: GearPairShape, wheel: GearPairShape): WormPairPose {
  const wormAxis = gearWorldAxis(worm);
  const wheelAxis = gearWorldAxis(wheel);
  // sin(2 deg) ~= 0.0349, cos(2 deg) ~= 0.9994 -> tolerate ~2 deg of angular rounding.
  const horizontal = Math.abs(wormAxis.y) <= 0.035 && Math.abs(wheelAxis.y) >= 0.998;
  const dx = worm.x - wheel.x;
  const dz = worm.z - wheel.z;
  const apart = Math.hypot(dx, dz);
  const horizLen = Math.hypot(wormAxis.x, wormAxis.z);
  const crossAxis = horizontal && apart > 1e-6 && horizLen > 1e-6
    && Math.abs((wormAxis.x * dx + wormAxis.z * dz) / (horizLen * apart)) <= 0.035;
  const wormMidY = (worm.elevation ?? 0) + (worm.height ?? DEFAULT_WORM_LENGTH) / 2;
  const wheelMidY = (wheel.elevation ?? 0) + (wheel.height ?? DEFAULT_WORM_WHEEL_HEIGHT) / 2;
  const midHeight = Math.abs(wormMidY - wheelMidY) <= 0.05;
  return { horizontal, crossAxis, midHeight };
}

/** Half-angle of a tooth (or ring gap) from its centre line at radius `radius`, matching the drawn involute + radial root. */
function involuteFlankHalfAngleAt(measures: InvoluteGearMeasures, radius: number) {
  if (radius <= measures.baseRadius) return measures.flankTurn;
  const alpha = Math.acos(Math.min(1, measures.baseRadius / radius));
  return measures.flankTurn - involuteFunction(alpha);
}

/** How deep the teeth may run into one another before a pair counts as one that does not mesh, as a share of the module: less is worn off or lost in the print. */
const RING_PINION_TOLERATED_DEPTH = 0.05;

/** Whether a ring gear and a pinion inside it run into one another so far that they do not mesh. */
export function internalInvoluteInterferes(ring: GearPairShape, pinion: GearPairShape, module: number): boolean {
  return internalInvoluteDepth(ring, pinion, module) > RING_PINION_TOLERATED_DEPTH * Math.max(MIN_GEAR_MODULE, module);
}

/**
 * How deep (mm) the teeth of an involute ring gear and its pinion run into one another as they turn at their pitch centre
 * distance: the ring's tips inside its base circle or in the pinion's radial roots, and tips meeting tips on the way in and
 * out. Endless where the pair cannot stand like that at all. Uses the drawn tooth measures; no geometry is altered.
 */
export function internalInvoluteDepth(ring: GearPairShape, pinion: GearPairShape, module: number): number {
  const ringTeeth = normalizeGearTeeth(ring.teeth);
  const pinionTeeth = normalizeGearTeeth(pinion.teeth);
  if (ringTeeth <= pinionTeeth) return Infinity;
  const alphaRing = normalizeGearPressureAngle(ring.gearPressureAngle);
  const alphaPinion = normalizeGearPressureAngle(pinion.gearPressureAngle);
  if (Math.abs(alphaRing - alphaPinion) > 0.05) return Infinity;

  const safeModule = Math.max(MIN_GEAR_MODULE, module);
  const pinionDiameter = involuteGearDiameter(safeModule, pinionTeeth, "involute");
  const ringDiameter = internalGearDiameter(safeModule, ringTeeth, ring.gearRim, "involute");
  const pM = involuteGearMeasures(pinionDiameter, pinionDiameter, {
    teeth: pinionTeeth,
    gearPressureAngle: alphaPinion,
    gearBacklash: pinion.gearBacklash,
  });
  const rM = internalGearMeasures(ringDiameter, ringDiameter, {
    teeth: ringTeeth,
    gearPressureAngle: alphaRing,
    gearBacklash: ring.gearBacklash,
    gearRim: ring.gearRim,
  });

  const cd = rM.pitchRadius - pM.pitchRadius;
  const ra1 = pM.tipRadius;
  const rf1 = pM.rootRadius;
  const ra2 = rM.rootRadius; // ring inner tip circle
  const rf2 = rM.tipRadius; // ring outer root circle
  if (ra2 < cd - rf1 - 1e-6) return Infinity;

  const cosQ2 = clamp((ra2 * ra2 + cd * cd - ra1 * ra1) / (2 * cd * ra2), -1, 1);
  const q2 = Math.acos(cosQ2);
  const cosQ1 = clamp((ra2 * ra2 - ra1 * ra1 - cd * cd) / (2 * cd * ra1), -1, 1);
  const q1 = Math.acos(cosQ1);
  const psi2 = involuteFlankHalfAngleAt(rM, ra2);
  const psi1 = involuteFlankHalfAngleAt(pM, ra1);
  const pitch1 = (2 * Math.PI) / pinionTeeth;
  const pitch2 = (2 * Math.PI) / ringTeeth;
  // Straight across the middle: the pinion's tips in the ring's roots, and the ring's tips in the pinion's.
  let deepest = Math.max(0, cd + ra1 - rf2, cd + rf1 - ra2);
  const samples = 64;

  // Ring tip corners moving through the pinion's tooth space (catches ring tip inside base circle and involute root interference).
  const maxPhi2 = q2 + psi2 + 0.02;
  for (let i = 0; i <= samples; i += 1) {
    const phi2 = (i / samples) * maxPhi2;
    const phi1 = (phi2 * ringTeeth) / pinionTeeth;
    for (const side of [-1, 1] as const) {
      const gamma2 = phi2 + side * psi2;
      const dx = ra2 * Math.cos(gamma2) - cd;
      const dy = ra2 * Math.sin(gamma2);
      const rho = Math.hypot(dx, dy);
      if (rho <= ra1 + 1e-9 && rho >= rf1 - 1e-9) {
        let beta = Math.atan2(dy, dx) - phi1;
        beta -= Math.round(beta / pitch1) * pitch1;
        deepest = Math.max(deepest, Math.min((involuteFlankHalfAngleAt(pM, rho) - Math.abs(beta)) * rho, ra1 - rho));
      }
    }
  }

  // Pinion tip corners moving past the ring's inner tips (catches trochoidal tip-to-tip interference on exit/entry).
  const checkPinionTip = (phi1: number) => {
    const phi2 = (phi1 * pinionTeeth) / ringTeeth;
    for (const side of [-1, 1] as const) {
      const gamma1 = phi1 + side * psi1;
      const x = cd + ra1 * Math.cos(gamma1);
      const y = ra1 * Math.sin(gamma1);
      const rho2 = Math.hypot(x, y);
      if (rho2 >= ra2 - 1e-9 && rho2 <= rf2 + 1e-9) {
        let beta2 = Math.atan2(y, x) - phi2;
        beta2 -= Math.round(beta2 / pitch2) * pitch2;
        deepest = Math.max(deepest, Math.min((Math.abs(beta2) - involuteFlankHalfAngleAt(rM, rho2)) * rho2, rho2 - ra2));
      }
    }
  };
  checkPinionTip(Math.max(0, q1 - psi1));
  const maxPhi1 = q1 + psi1 + 0.02;
  for (let i = 0; i <= samples; i += 1) {
    checkPinionTip((i / samples) * maxPhi1);
  }
  return deepest;
}

/**
 * Two selected involute gears (#201): the centre distance they mesh at and how far apart their
 * centres stand now, or the two modules when those differ. A ring gear and a pinion inside it
 * mesh at module x (teeth - pinion teeth) / 2; `internal` says so. A worm and a worm wheel (#2603)
 * mesh at module x (q + z2) / 2 when module, starts, hand and diameter factor agree and the worm
 * lies horizontally across the wheel at half wheel height (`wormPose`). Null for anything else -
 * two ring gears, a rack, or a worm paired with a non-worm-wheel.
 */
export function involuteGearPair(a: GearPairShape, b: GearPairShape) {
  const typeA = normalizeGearType(a.gearType);
  const typeB = normalizeGearType(b.gearType);
  const isWormPair = (typeA === "worm" && typeB === "wormWheel") || (typeA === "wormWheel" && typeB === "worm");
  if (a.kind === "gear" && b.kind === "gear" && (gearTypeIsWorm(typeA) || gearTypeIsWorm(typeB))) {
    if (!isWormPair) return null;
    const worm = typeA === "worm" ? a : b;
    const wheel = typeA === "wormWheel" ? a : b;
    const moduleOf = (shape: GearPairShape) => gearModuleOf({ ...shape, width: shape.width ?? shape.size, depth: shape.depth ?? shape.size });
    const modules = [moduleOf(a), moduleOf(b)] as const;
    const mWorm = moduleOf(worm);
    const mWheel = moduleOf(wheel);
    const current = Math.hypot(a.x - b.x, a.z - b.z);
    const startsWorm = normalizeWormStarts(worm.wormStarts);
    const startsWheel = normalizeWormStarts(wheel.wormStarts);
    const qWorm = normalizeWormDiameterFactor(worm.wormDiameterFactor, startsWorm);
    const qWheel = normalizeWormDiameterFactor(wheel.wormDiameterFactor, startsWheel);
    const handWorm = seenWormHand(worm);
    const handWheel = seenWormHand(wheel);
    const paWorm = normalizeGearPressureAngle(worm.gearPressureAngle);
    const paWheel = normalizeGearPressureAngle(wheel.gearPressureAngle);
    const wheelTeeth = normalizeGearTeeth(wheel.teeth);
    const wormPose = wormPairPose(worm, wheel);
    let wormMismatch: WormPairMismatch | null = null;
    if (Math.abs(mWorm - mWheel) > 1e-3 * Math.max(mWorm, mWheel)) wormMismatch = "module";
    else if (startsWorm !== startsWheel) wormMismatch = "starts";
    else if (handWorm !== handWheel) wormMismatch = "hand";
    else if (Math.abs(qWorm - qWheel) > 1e-3) wormMismatch = "diameterFactor";
    else if (Math.abs(paWorm - paWheel) > 1e-3) wormMismatch = "pressureAngle";
    const sameParams = startsWorm === startsWheel && handWorm === handWheel && Math.abs(qWorm - qWheel) <= 1e-3 && Math.abs(paWorm - paWheel) <= 1e-3;
    const fitModule = sameParams && current > 1e-6 ? (current * 2) / (qWorm + wheelTeeth) : null;
    if (wormMismatch) return { modules, current, distance: null, internal: false, fitModule, worm: true as const, wormMismatch, wormPose, pairMismatch: null as GearPairMismatch | null };
    return { modules, current, distance: wormCentreDistance(mWorm, qWorm, wheelTeeth, startsWorm), internal: false, fitModule, worm: true as const, wormMismatch: null, wormPose, pairMismatch: null as GearPairMismatch | null };
  }
  // Round teeth mesh with round ones, involute with involute.
  const byModule = (shape: GearPairShape) => shape.kind === "gear" && gearUsesModule(gearToothProfile(shape)) && normalizeGearType(shape.gearType) !== "rack";
  if (!byModule(a) || !byModule(b) || gearToothProfile(a) !== gearToothProfile(b)) return null;
  const isRing = (shape: GearPairShape) => normalizeGearType(shape.gearType) === "internal";
  if (isRing(a) && isRing(b)) return null;
  const moduleOf = (shape: GearPairShape) => gearModuleOf({ ...shape, width: shape.width ?? shape.size, depth: shape.depth ?? shape.size });
  const modules = [moduleOf(a), moduleOf(b)] as const;
  const current = Math.hypot(a.x - b.x, a.z - b.z);
  const internal = isRing(a) || isRing(b);
  const teethA = normalizeGearTeeth(a.teeth);
  const teethB = normalizeGearTeeth(b.teeth);
  const [ring, pinion] = isRing(a) ? [teethA, teethB] : [teethB, teethA];
  // Mating involute gears need the same pressure angle so their base pitches match.
  if (gearToothProfile(a) === "involute") {
    const paA = normalizeGearPressureAngle(a.gearPressureAngle);
    const paB = normalizeGearPressureAngle(b.gearPressureAngle);
    if (Math.abs(paA - paB) > 1e-3) {
      return { modules, current, distance: null, internal, fitModule: null, worm: false as const, wormMismatch: null, wormPose: null, pairMismatch: "pressureAngle" as GearPairMismatch | null };
    }
  }
  // An internal pair cannot run when the pinion is no smaller than the ring; with involute teeth,
  // check by tooth geometry whether the ring's tips interfere with the pinion's roots or tips.
  if (internal) {
    if (gearToothProfile(a) === "round") {
      if (ring <= pinion) return null;
    } else {
      const [ringShape, pinionShape] = isRing(a) ? [a, b] : [b, a];
      if (internalInvoluteInterferes(ringShape, pinionShape, (modules[0] + modules[1]) / 2)) {
        return { modules, current, distance: null, internal, fitModule: null, worm: false as const, wormMismatch: null, wormPose: null, pairMismatch: "internalTeeth" as GearPairMismatch | null };
      }
    }
  }
  // External helical and herringbone gears need equal angles of opposite sign; a ring gear needs the same angle as its pinion.
  const slantA = seenGearSlant(a);
  const slantB = seenGearSlant(b);
  const eitherSlanted = Math.abs(slantA.angle) > 1e-6 || Math.abs(slantB.angle) > 1e-6;
  const helixMismatch = eitherSlanted && (
    slantA.herringbone !== slantB.herringbone
    || (internal ? Math.abs(slantA.angle - slantB.angle) > 0.05 : Math.abs(slantA.angle + slantB.angle) > 0.05)
  );
  if (helixMismatch) return { modules, current, distance: null, internal, fitModule: null, worm: false as const, wormMismatch: null, wormPose: null, pairMismatch: "helix" as GearPairMismatch | null };
  // The module both would need to mesh where their centres stand now (#645): centre distance x 2 / (teeth + teeth),
  // inside a ring gear / (ring teeth - pinion teeth). None while the centres sit on one another.
  const teethSpan = internal ? ring - pinion : teethA + teethB;
  const fitModule = current > 1e-6 && teethSpan > 0 ? (current * 2) / teethSpan : null;
  if (Math.abs(modules[0] - modules[1]) > 1e-3 * Math.max(modules[0], modules[1])) return { modules, current, distance: null, internal, fitModule, worm: false as const, wormMismatch: null, wormPose: null, pairMismatch: "module" as GearPairMismatch | null };
  if (internal) return { modules, current, distance: (modules[0] * Math.max(0, ring - pinion)) / 2, internal, fitModule, worm: false as const, wormMismatch: null, wormPose: null, pairMismatch: null as GearPairMismatch | null };
  return { modules, current, distance: involuteCentreDistance(modules[0], teethA, teethB), internal, fitModule, worm: false as const, wormMismatch: null, wormPose: null, pairMismatch: null as GearPairMismatch | null };
}

type GearResizeShape = GearPairShape & Pick<WorkplaneShape, "id" | "centerHoleSize" | "toothSize">;

/**
 * "Fit module" (#645): both gears of a pair resized to one module, so they mesh where their
 * centres stand now. Each keeps its teeth, place, height and centre hole - the hole only shrinks
 * when the smaller gear has no room left for it.
 */
export function gearPairFitPatches(a: GearResizeShape, b: GearResizeShape, module: number) {
  return [a, b].map((shape) => {
    const width = shape.width ?? shape.size;
    const depth = shape.depth ?? width;
    const next = gearSizeForModule(module, { ...shape, width, depth });
    // A gear with no hole size of its own has one that follows its size; it is taken as it is now.
    const hole = normalizeGearCenterHoleSize(shape.centerHoleSize, width, depth, shape.toothSize, shape);
    return {
      id: shape.id,
      patch: {
        width: next.width,
        depth: next.depth,
        size: Math.max(next.width, next.depth),
        centerHoleSize: normalizeGearCenterHoleSize(hole, next.width, next.depth, shape.toothSize, shape),
      } satisfies Partial<WorkplaneShape>,
    };
  });
}

/**
 * "Keep this gear" (Discussion #1136): `fixed` stays as it is and `other` is brought to its module and
 * to the centre distance they mesh at, on the line from the fixed gear's centre through its own. So a
 * third gear can be fitted to the second without undoing the first pair, which "Fit module" does by
 * resizing both. `other` keeps its teeth, height and centre hole; with the centres on one another it
 * moves along x. For a worm pair (#2603), this also aligns the moved part's height and lays the worm
 * horizontally across the wheel (or places the wheel across a horizontal worm). Null where the two
 * do not make a pair (a rack, two ring gears, involute with round).
 */
export function gearPairKeepPatches(fixed: GearResizeShape, other: GearResizeShape) {
  const pair = involuteGearPair(fixed, other);
  if (!pair) return null;
  const module = gearModuleOf({ ...fixed, width: fixed.width ?? fixed.size, depth: fixed.depth ?? fixed.size });
  const dx = other.x - fixed.x, dz = other.z - fixed.z;
  const apart = Math.hypot(dx, dz);
  const [ux, uz] = apart > 1e-6 ? [dx / apart, dz / apart] : [0, 1];
  if (pair.worm) {
    const wormStarts = normalizeWormStarts(fixed.wormStarts);
    const wormDiameterFactor = normalizeWormDiameterFactor(fixed.wormDiameterFactor, wormStarts);
    const wantedSeenHand = seenWormHand(fixed);
    const wormHand: ThreadHand = gearMirroredOdd(other) ? (wantedSeenHand === "left" ? "right" : "left") : wantedSeenHand;
    const fixedPA = normalizeGearPressureAngle(fixed.gearPressureAngle);
    const otherPA = normalizeGearPressureAngle(other.gearPressureAngle);
    const pressurePatch: Partial<WorkplaneShape> = Math.abs(fixedPA - otherPA) > 1e-3 ? { gearPressureAngle: fixedPA } : {};
    const fixedIsWheel = normalizeGearType(fixed.gearType) === "wormWheel";
    const wheel = fixedIsWheel ? fixed : other;
    const distance = wormCentreDistance(module, wormDiameterFactor, wheel.teeth, wormStarts);
    const syncedOther = { ...other, wormStarts, wormDiameterFactor, wormHand, ...pressurePatch };
    const [resized] = gearPairFitPatches(syncedOther, syncedOther, module);
    const fixedHeight = fixed.height ?? (fixedIsWheel ? DEFAULT_WORM_WHEEL_HEIGHT : DEFAULT_WORM_LENGTH);
    const otherHeight = other.height ?? (fixedIsWheel ? DEFAULT_WORM_LENGTH : DEFAULT_WORM_WHEEL_HEIGHT);
    const fixedMidY = (fixed.elevation ?? 0) + fixedHeight / 2;
    const nextElevation = fixedMidY - otherHeight / 2;
    if (fixedIsWheel) {
      // Lay the worm horizontally across the radial line (ux, uz) at the wheel's mid-plane,
      // keeping its existing orientation when it is already horizontal and cross-axis.
      const keepOrientation = pair.wormPose?.horizontal && pair.wormPose?.crossAxis;
      const rotationPatch: Partial<WorkplaneShape> = keepOrientation
        ? {}
        : {
            rotation: THREE.MathUtils.radToDeg(Math.atan2(ux, uz)),
            rotationX: 0,
            rotationZ: -90,
          };
      return {
        module,
        distance,
        patch: {
          id: other.id,
          patch: {
            ...resized.patch,
            ...pressurePatch,
            wormStarts,
            wormDiameterFactor,
            wormHand,
            x: fixed.x + ux * distance,
            z: fixed.z + uz * distance,
            elevation: nextElevation,
            ...rotationPatch,
          },
        },
      };
    }
    // Fixed is the worm: if it lies horizontally, place the upright wheel perpendicular to the worm axis.
    const wormAxis = gearWorldAxis(fixed);
    let placeX = ux;
    let placeZ = uz;
    if (Math.abs(wormAxis.y) <= 0.035) {
      const hLen = Math.hypot(wormAxis.x, wormAxis.z);
      if (hLen > 1e-6) {
        let nx = -wormAxis.z / hLen;
        let nz = wormAxis.x / hLen;
        if (apart > 1e-6 && nx * dx + nz * dz < 0) {
          nx = -nx;
          nz = -nz;
        }
        placeX = nx;
        placeZ = nz;
      }
    }
    return {
      module,
      distance,
      patch: {
        id: other.id,
        patch: {
          ...resized.patch,
          ...pressurePatch,
          wormStarts,
          wormDiameterFactor,
          wormHand,
          x: fixed.x + placeX * distance,
          z: fixed.z + placeZ * distance,
          elevation: nextElevation,
          rotationX: 0,
          rotationZ: 0,
        },
      },
    };
  }
  if (pair.pairMismatch === "helix" || pair.pairMismatch === "internalTeeth") return null;
  const [spurUx, spurUz] = apart > 1e-6 ? [dx / apart, dz / apart] : [1, 0];
  const isRing = (shape: GearPairShape) => normalizeGearType(shape.gearType) === "internal";
  const teethFixed = normalizeGearTeeth(fixed.teeth);
  const teethOther = normalizeGearTeeth(other.teeth);
  const [ring, pinion] = isRing(fixed) ? [teethFixed, teethOther] : [teethOther, teethFixed];
  const distance = pair.internal ? (module * Math.max(0, ring - pinion)) / 2 : involuteCentreDistance(module, teethFixed, teethOther);
  const fixedPA = normalizeGearPressureAngle(fixed.gearPressureAngle);
  const otherPA = normalizeGearPressureAngle(other.gearPressureAngle);
  const pressurePatch: Partial<WorkplaneShape> = gearToothProfile(fixed) === "involute" && Math.abs(fixedPA - otherPA) > 1e-3 ? { gearPressureAngle: fixedPA } : {};
  const [resized] = gearPairFitPatches(other, other, module);
  return {
    module,
    distance,
    patch: { id: other.id, patch: { ...resized.patch, ...pressurePatch, x: fixed.x + spurUx * distance, z: fixed.z + spurUz * distance } },
  };
}

/** inv(a) = tan a - a, the angle an involute has turned through at pressure angle a. */
function involuteFunction(angle: number) {
  return Math.tan(angle) - angle;
}

export type InvoluteGearMeasures = {
  teeth: number;
  module: number;
  pitchRadius: number;
  baseRadius: number;
  tipRadius: number;
  rootRadius: number;
  /** Where the involute starts: the base circle, or the root circle when that lies outside it. */
  flankRadius: number;
  /** Turn of a flank's involute from the tooth's centre line, at the base circle. */
  flankTurn: number;
  /** Roll angles of the involute where the flank starts and where it meets the tip. */
  rollStart: number;
  rollEnd: number;
};

/**
 * The standard involute tooth (#201) for a gear of `width` x `depth`: tip at module x
 * (teeth + 2), root a quarter module deeper than one module below the pitch circle, the
 * tooth thinned by half the backlash on the pitch circle. Below the base circle the flank
 * runs straight down to the root, as many generators draw it.
 */
export function involuteGearMeasures(width: number, depth: number, options: Pick<WorkplaneShape, "teeth" | "gearPressureAngle" | "gearBacklash">): InvoluteGearMeasures {
  const teeth = normalizeGearTeeth(options.teeth);
  const module = involuteGearModule(width, depth, teeth);
  const pressure = THREE.MathUtils.degToRad(normalizeGearPressureAngle(options.gearPressureAngle));
  const backlash = normalizeGearBacklash(options.gearBacklash, module);
  const pitchRadius = (module * teeth) / 2;
  return involuteMeasuresFor(teeth, module, pressure, (Math.PI * module) / 2 - backlash / 2, pitchRadius + module, Math.max(pitchRadius * 0.2, pitchRadius - 1.25 * module));
}

export type InternalGearMeasures = InvoluteGearMeasures & {
  /** The rim outside the teeth, and the radius of its outer edge - the ring's outside. */
  rim: number;
  rimRadius: number;
};

/**
 * A ring gear (#201): involute teeth pointing in. Its gaps are the teeth of a gear turned inside
 * out - half a pitch plus half the backlash thick on the pitch circle, reaching out to the ring's
 * root a dedendum beyond it and in to the ring's tips a module inside it - so its outline is that
 * gear's, drawn by the same corners and curves. A pinion of the same module runs in it at a centre
 * distance of module x (teeth - pinion teeth) / 2. Where a tip lies inside the base circle, its
 * flank runs straight in, as the external root does.
 */
export function internalGearMeasures(width: number, depth: number, options: Pick<WorkplaneShape, "teeth" | "gearPressureAngle" | "gearBacklash" | "gearRim">): InternalGearMeasures {
  const teeth = normalizeGearTeeth(options.teeth);
  const rim = normalizeGearRim(options.gearRim);
  const module = internalGearModule(width, depth, teeth, rim, "involute");
  const pressure = THREE.MathUtils.degToRad(normalizeGearPressureAngle(options.gearPressureAngle));
  const backlash = normalizeGearBacklash(options.gearBacklash, module);
  const pitchRadius = (module * teeth) / 2;
  const rootRadius = pitchRadius + 1.25 * module;
  // The tips a module inside the pitch circle - unless the base circle lies just outside them:
  // the straight piece from tip to base circle would be a sliver of an edge no fillet takes, so
  // the tips stop at the base circle then, at most a quarter module short.
  let tipRadius = Math.max(pitchRadius * 0.2, pitchRadius - module);
  const baseRadius = pitchRadius * Math.cos(pressure);
  if (baseRadius > tipRadius && baseRadius - tipRadius < 0.25 * module) tipRadius = baseRadius;
  const measures = involuteMeasuresFor(teeth, module, pressure, (Math.PI * module) / 2 + backlash / 2, rootRadius, tipRadius);
  return { ...measures, rim, rimRadius: rootRadius + rim };
}

/**
 * The involute measures for a tooth `thickness` wide on the pitch circle, with its tip and root
 * on the given circles; a ring gear passes its gaps here as teeth.
 */
function involuteMeasuresFor(teeth: number, module: number, pressure: number, thickness: number, requestedTipRadius: number, rootRadius: number): InvoluteGearMeasures {
  const pitchRadius = (module * teeth) / 2;
  const baseRadius = pitchRadius * Math.cos(pressure);
  const flankRadius = Math.max(baseRadius, rootRadius);
  // Half the tooth's angle on the pitch circle, carried back to the base circle.
  const flankTurn = thickness / (2 * pitchRadius) + involuteFunction(pressure);
  const roll = (radius: number) => Math.sqrt(Math.max(0, (radius / baseRadius) ** 2 - 1));
  // The two flanks meet where the turn is used up; the tip stops short of that point.
  let tipRadius = requestedTipRadius;
  const turnAt = (radius: number) => flankTurn - (roll(radius) - Math.atan(roll(radius)));
  if (turnAt(tipRadius) < flankTurn * 0.08) {
    let low = flankRadius;
    let high = tipRadius;
    for (let step = 0; step < 50; step += 1) {
      const middle = (low + high) / 2;
      if (turnAt(middle) < flankTurn * 0.08) high = middle;
      else low = middle;
    }
    tipRadius = low;
  }
  return { teeth, module, pitchRadius, baseRadius, tipRadius, rootRadius, flankRadius, flankTurn, rollStart: roll(flankRadius), rollEnd: roll(tipRadius) };
}

/**
 * A point of a flank and its derivative by the roll angle `roll`, for the tooth centred at
 * `centre` (radians from +x towards +z); `side` -1 is the flank before the centre, +1 the one
 * after it. The involute unwinds from the base circle away from the tooth's centre line.
 */
export function involuteFlankPoint(measures: InvoluteGearMeasures, centre: number, side: -1 | 1, roll: number) {
  const { baseRadius, flankTurn } = measures;
  const turn = centre + side * flankTurn;
  // The involute of the base circle, unwinding towards smaller angles for side +1.
  const localX = baseRadius * (Math.cos(roll) + roll * Math.sin(roll));
  const localZ = -side * baseRadius * (Math.sin(roll) - roll * Math.cos(roll));
  const dLocalX = baseRadius * roll * Math.cos(roll);
  const dLocalZ = -side * baseRadius * roll * Math.sin(roll);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return {
    x: localX * cos - localZ * sin,
    z: localX * sin + localZ * cos,
    dx: dLocalX * cos - dLocalZ * sin,
    dz: dLocalX * sin + dLocalZ * cos,
  };
}

/** The angle of a flank point from +x towards +z at a radius, as the corners list it. */
function involuteFlankAngle(measures: InvoluteGearMeasures, centre: number, side: -1 | 1, radius: number) {
  const roll = Math.sqrt(Math.max(0, (Math.max(radius, measures.baseRadius) / measures.baseRadius) ** 2 - 1));
  return centre + side * (measures.flankTurn - (roll - Math.atan(roll)));
}

/** The centre angle of tooth `index`, as the straight teeth are laid out. */
export function involuteToothCentre(teeth: number, index: number) {
  return ((index + 0.5) / teeth) * Math.PI * 2;
}

/** The involute outline as corners on circles, for the display mesh and the helical body. */
function involuteOutlineCorners(measures: InvoluteGearMeasures, limitTipRadius?: number) {
  const { teeth, rootRadius, flankRadius, rollStart, baseRadius } = measures;
  const tipRadius = limitTipRadius !== undefined ? Math.max(flankRadius + 1e-6, Math.min(measures.tipRadius, limitTipRadius)) : measures.tipRadius;
  const rollEnd = limitTipRadius !== undefined ? Math.sqrt(Math.max(0, (tipRadius / baseRadius) ** 2 - 1)) : measures.rollEnd;
  const corners: Array<{ angle: number; radiusX: number; radiusZ: number }> = [];
  const push = (angle: number, radius: number) => corners.push({ angle, radiusX: radius, radiusZ: radius });
  const radii = Array.from({ length: INVOLUTE_FLANK_STEPS + 1 }, (_, step) => {
    const roll = rollStart + ((rollEnd - rollStart) * step) / INVOLUTE_FLANK_STEPS;
    return baseRadius * Math.sqrt(1 + roll * roll);
  });
  radii[0] = flankRadius;
  radii[radii.length - 1] = tipRadius;
  const radial = rootRadius < flankRadius - 1e-9;
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const centre = involuteToothCentre(teeth, tooth);
    if (radial) push(involuteFlankAngle(measures, centre, -1, flankRadius), rootRadius);
    for (const radius of radii) push(involuteFlankAngle(measures, centre, -1, radius), radius);
    push(centre, tipRadius);
    for (const radius of [...radii].reverse()) push(involuteFlankAngle(measures, centre, 1, radius), radius);
    if (radial) push(involuteFlankAngle(measures, centre, 1, flankRadius), rootRadius);
    push(centre + Math.PI / teeth, rootRadius);
  }
  return corners;
}

export type WormMeasures = {
  module: number;
  starts: number;
  diameterFactor: number;
  hand: ThreadHand;
  pitch: number;
  lead: number;
  leadAngle: number;
  pitchRadius: number;
  majorRadius: number;
  minorRadius: number;
  chamfer: number;
  pressureAngle: number;
  backlash: number;
  /** Trapezoidal rack axial profile over one axial pitch u in [0, 1), level 1 = majorRadius, 0 = minorRadius. */
  profile: Array<{ u: number; level: number }>;
};

export type WormOptions = Pick<WorkplaneShape, "gearPressureAngle" | "gearBacklash" | "wormStarts" | "wormDiameterFactor" | "wormHand">;

/**
 * Worm (Discussion #2603): a cylindrical screw with a trapezoidal rack axial profile of module m
 * and pressure angle alpha, addendum 1.0 m, dedendum 1.25 m, half the backlash taken off the worm
 * thread thickness, and 45-degree end chamfers so the threads run out cleanly for 3D printing.
 */
export function wormMeasures(width: number, depth: number, height: number, options: WormOptions): WormMeasures {
  const starts = normalizeWormStarts(options.wormStarts);
  const diameterFactor = normalizeWormDiameterFactor(options.wormDiameterFactor, starts);
  const hand = normalizeWormHand(options.wormHand);
  const module = wormModule(width, depth, diameterFactor, starts);
  const pitch = Math.PI * module;
  const lead = pitch * starts;
  const leadAngle = wormLeadAngleDegrees(starts, diameterFactor);
  const pitchRadius = (module * diameterFactor) / 2;
  const addendum = module;
  const dedendum = 1.25 * module;
  const majorRadius = pitchRadius + addendum;
  const minorRadius = Math.max(pitchRadius * 0.2, pitchRadius - dedendum);
  const pressureAngle = normalizeGearPressureAngle(options.gearPressureAngle);
  const backlash = normalizeGearBacklash(options.gearBacklash, module);
  const thickness = pitch / 2 - backlash / 2;
  const slope = Math.tan(THREE.MathUtils.degToRad(pressureAngle));
  const tipHalf = Math.max(pitch * 0.02, thickness / 2 - addendum * slope);
  const rootHalf = Math.min(pitch * 0.48, thickness / 2 + dedendum * slope);
  const uTip = tipHalf / pitch;
  const uRoot = rootHalf / pitch;
  const profile = [
    { u: 0, level: 1 },
    { u: uTip, level: 1 },
    { u: uRoot, level: 0 },
    { u: 1 - uRoot, level: 0 },
    { u: 1 - uTip, level: 1 },
  ];
  const chamfer = Math.min(wormEndChamfer(module, height), Math.max(0, majorRadius - minorRadius));
  return { module, starts, diameterFactor, hand, pitch, lead, leadAngle, pitchRadius, majorRadius, minorRadius, chamfer, pressureAngle, backlash, profile };
}

export type WormWheelMeasures = InvoluteGearMeasures & {
  starts: number;
  diameterFactor: number;
  hand: ThreadHand;
  throated: boolean;
  leadAngle: number;
  centreDistance: number;
  nominalDiameter: number;
  throat: { majorRadius: number; minorRadius: number } | null;
};

export type WormWheelOptions = Pick<WorkplaneShape, "teeth" | "gearPressureAngle" | "gearBacklash" | "wormStarts" | "wormDiameterFactor" | "wormHand" | "wormThroated">;

/**
 * Worm wheel (Discussion #2603): a helical involute gear whose helix angle equals the worm's lead
 * angle, optionally throated by a torus centred on the y axis at mid-height (major radius = centre
 * distance a, minor radius = r1 - m) so the wheel wraps around the worm with 0.25 m tip clearance.
 */
export function wormWheelMeasures(width: number, depth: number, options: WormWheelOptions): WormWheelMeasures {
  const teeth = normalizeGearTeeth(options.teeth);
  const starts = normalizeWormStarts(options.wormStarts);
  const diameterFactor = normalizeWormDiameterFactor(options.wormDiameterFactor, starts);
  const hand = normalizeWormHand(options.wormHand);
  const throated = normalizeWormThroated(options.wormThroated);
  const module = wormWheelModule(width, depth, teeth, throated);
  const pressure = THREE.MathUtils.degToRad(normalizeGearPressureAngle(options.gearPressureAngle));
  const backlash = normalizeGearBacklash(options.gearBacklash, module);
  const pitchRadius = (module * teeth) / 2;
  const requestedTipRadius = pitchRadius + (throated ? WORM_WHEEL_THROAT_ADDENDUM : 1) * module;
  const rootRadius = Math.max(pitchRadius * 0.2, pitchRadius - 1.25 * module);
  const involute = involuteMeasuresFor(teeth, module, pressure, (Math.PI * module) / 2 - backlash / 2, requestedTipRadius, rootRadius);
  const centreDistance = wormCentreDistance(module, diameterFactor, teeth, starts);
  const wormPitchRadius = (module * diameterFactor) / 2;
  const throatMinorRadius = wormPitchRadius - module;
  const throat = throated && throatMinorRadius > 0 && centreDistance > throatMinorRadius
    ? { majorRadius: centreDistance, minorRadius: throatMinorRadius }
    : null;
  const leadAngle = wormLeadAngleDegrees(starts, diameterFactor);
  const nominalDiameter = wormWheelDiameter(module, teeth, throated);
  return { ...involute, starts, diameterFactor, hand, throated, leadAngle, centreDistance, nominalDiameter, throat };
}

/** Throat radius of a throated worm wheel at height y (mid-plane at height / 2), or Infinity outside the torus. */
export function wormWheelThroatRadiusAt(throat: { majorRadius: number; minorRadius: number }, y: number, height: number) {
  const dy = y - height / 2;
  const under = throat.minorRadius * throat.minorRadius - dy * dy;
  return under > 0 ? throat.majorRadius - Math.sqrt(under) : Number.POSITIVE_INFINITY;
}

/** The worm wheel's involute outline corners at height y, clipped cleanly to the torus throat when throated. */
export function wormWheelOutlineCorners(measures: WormWheelMeasures, y?: number, height?: number) {
  if (!measures.throat || y === undefined || height === undefined) return involuteOutlineCorners(measures);
  const limit = wormWheelThroatRadiusAt(measures.throat, y, height);
  return involuteOutlineCorners(measures, limit);
}

/**
 * The longest step along an arc of a round tooth in the drawn outline, in radians: below the 12°
 * the mesh's normals and edge lines break at, so the flanks look smooth. The exact body takes the
 * true arcs.
 */
const ROUND_ARC_STEP = (11 * Math.PI) / 180;

/**
 * A round wave round a circle (#201): `teeth` convex arcs over the tips and as many concave arcs
 * over the roots between them, each touching the next smoothly. Round gear teeth and the round
 * knurl are both one.
 */
export type RoundWave = {
  teeth: number;
  tipRadius: number;
  rootRadius: number;
  /** The tooth's arc: its centre's distance from the axis, on the tooth's centre line, and its radius. */
  toothCentre: number;
  toothRadius: number;
  /** The gap's arc, on the gap's centre line half a pitch further on. */
  gapCentre: number;
  gapRadius: number;
  /** The angle of the first tooth's centre line, from +x towards +z. */
  firstCentre: number;
};

export type RoundGearMeasures = RoundWave & {
  module: number;
  pitchRadius: number;
};

/**
 * The round wave with its tips on `tipRadius`, its roots on `rootRadius`, and each tooth
 * `halfThickness` (an angle from its centre line) wide on each side where it crosses `midRadius`.
 * Two arcs per pitch cannot stand deeper than about half a pitch without bulging at the foot -
 * the callers keep their teeth lower than that.
 *
 * A wide, shallow wave needs tooth arcs rounder than it is deep. Gears and knurls have always stopped
 * at that depth, with narrower teeth, and keep that form so saved designs stay as they are; the wave is
 * only evened out where it would fall apart otherwise. `even` asks for the full thickness always.
 */
export function roundWave(teeth: number, tipRadius: number, rootRadius: number, midRadius: number, halfThickness: number, firstCentre: number, even = false): RoundWave {
  const half = Math.PI / teeth;
  const gapCos = Math.cos(half);
  const gapSin = Math.sin(half);
  // For a tooth arc of radius rt: the gap arc that touches it, found by halving.
  const gapFor = (toothRadius: number) => {
    const toothCentre = tipRadius - toothRadius;
    const miss = (gapRadius: number) => {
      const centre = rootRadius + gapRadius;
      return Math.hypot(centre * gapCos - toothCentre, centre * gapSin) - toothRadius - gapRadius;
    };
    let low = 0;
    let high = tipRadius * 4;
    if (miss(low) <= 0 || miss(high) >= 0) return null;
    for (let step = 0; step < 60; step += 1) {
      const middle = (low + high) / 2;
      if (miss(middle) > 0) low = middle;
      else high = middle;
    }
    return { toothCentre, gapRadius: low, gapCentre: rootRadius + low };
  };
  // How thick the tooth is on the middle circle, as the angle from its centre line.
  const thickness = (toothRadius: number) => {
    const gap = gapFor(toothRadius);
    if (!gap) return null;
    const { toothCentre, gapCentre, gapRadius } = gap;
    const towards = toothRadius / (toothRadius + gapRadius);
    const touchX = toothCentre + (gapCentre * gapCos - toothCentre) * towards;
    const touchZ = gapCentre * gapSin * towards;
    const angleAt = (centre: number, radius: number) => Math.acos(clamp((midRadius ** 2 + centre ** 2 - radius ** 2) / (2 * midRadius * centre), -1, 1));
    return Math.hypot(touchX, touchZ) <= midRadius ? angleAt(toothCentre, toothRadius) : half - angleAt(gapCentre, gapRadius);
  };
  const depth = Math.max(1e-6, tipRadius - rootRadius);
  let low = depth * 0.02;
  let high = depth;
  for (let step = 0; step < 60; step += 1) {
    const middle = (low + high) / 2;
    const at = thickness(middle);
    if (at !== null && at < halfThickness) low = middle;
    else high = middle;
  }
  const within = gapFor(low);
  if (within && (!even || (thickness(depth) ?? 0) >= halfThickness)) {
    return { teeth, tipRadius, rootRadius, toothCentre: within.toothCentre, toothRadius: low, gapCentre: within.gapCentre, gapRadius: within.gapRadius, firstCentre };
  }

  // Shallow wave: the tooth arc needs a radius larger than `depth` to reach `halfThickness`.
  // Closed-form tangent gap circle for any toothRadius in (rtMin, rtMax).
  const gapExact = (toothRadius: number) => {
    const toothCentre = tipRadius - toothRadius;
    const num = toothCentre * toothCentre + rootRadius * rootRadius - 2 * toothCentre * rootRadius * gapCos - toothRadius * toothRadius;
    const den = 2 * (toothRadius + toothCentre * gapCos - rootRadius);
    if (!(num > 0 && den > 1e-12)) return null;
    const gapRadius = num / den;
    if (!Number.isFinite(gapRadius) || gapRadius <= 0) return null;
    return { toothCentre, gapRadius, gapCentre: rootRadius + gapRadius };
  };
  const thicknessExact = (toothRadius: number) => {
    const gap = gapExact(toothRadius);
    if (!gap) return null;
    const { toothCentre, gapCentre, gapRadius } = gap;
    if (toothCentre <= 1e-9 || gapCentre <= 1e-9) return null;
    const towards = toothRadius / (toothRadius + gapRadius);
    const touchX = toothCentre + (gapCentre * gapCos - toothCentre) * towards;
    const touchZ = gapCentre * gapSin * towards;
    const angleAt = (centre: number, radius: number) => Math.acos(clamp((midRadius ** 2 + centre ** 2 - radius ** 2) / (2 * midRadius * centre), -1, 1));
    return Math.hypot(touchX, touchZ) <= midRadius ? angleAt(toothCentre, toothRadius) : half - angleAt(gapCentre, gapRadius);
  };
  const rtMin = Math.max(0, (rootRadius - tipRadius * gapCos) / Math.max(1e-12, 1 - gapCos));
  const rtMaxDen = 2 * (tipRadius - rootRadius * gapCos);
  const rtMax = rtMaxDen > 1e-12
    ? (tipRadius * tipRadius + rootRadius * rootRadius - 2 * tipRadius * rootRadius * gapCos) / rtMaxDen
    : tipRadius;
  high = Math.min(rtMax, tipRadius) * (1 - 1e-9);
  low = Math.min(high, Math.max(depth, rtMin + Math.max(1e-6, (high - rtMin) * 1e-6)));
  const atLow = thicknessExact(low);
  if (atLow !== null && atLow >= halfThickness) {
    low = Math.max(depth * 0.02, rtMin + Math.max(1e-6, (high - rtMin) * 1e-6));
  }
  for (let step = 0; step < 60; step += 1) {
    const middle = (low + high) / 2;
    const at = thicknessExact(middle);
    if (at !== null && at < halfThickness) low = middle;
    else high = middle;
  }
  const gap = gapExact(low) ?? { toothCentre: tipRadius - low, gapRadius: depth * 0.02, gapCentre: rootRadius + depth * 0.02 };
  return { teeth, tipRadius, rootRadius, toothCentre: gap.toothCentre, toothRadius: low, gapCentre: gap.gapCentre, gapRadius: gap.gapRadius, firstCentre };
}

/**
 * Round teeth (#201, like the usual Useful gear): each tooth one convex arc, each gap one
 * concave arc, every arc running smoothly into the next. The tip sits ROUND_GEAR_ADDENDUM modules
 * above the pitch circle, the root ROUND_GEAR_DEDENDUM below it - a quarter module of room for the
 * other gear's tip - and the tooth is as thick on the pitch circle as half a pitch less half the
 * backlash, so round gears with the same module mesh. Forgiving to print small, and a smooth grip
 * on a knob.
 */
/** The root radius of a round-tooth gear, without solving the arc wave. */
function roundGearRootRadius(width: number, depth: number, options: Pick<WorkplaneShape, "teeth">) {
  const teeth = normalizeGearTeeth(options.teeth);
  const module = involuteGearModule(width, depth, teeth, "round");
  const pitchRadius = (module * teeth) / 2;
  return Math.max(pitchRadius * 0.2, pitchRadius - ROUND_GEAR_DEDENDUM * module);
}

export function roundGearMeasures(width: number, depth: number, options: Pick<WorkplaneShape, "teeth" | "gearBacklash">): RoundGearMeasures {
  const teeth = normalizeGearTeeth(options.teeth);
  const module = involuteGearModule(width, depth, teeth, "round");
  const backlash = normalizeGearBacklash(options.gearBacklash, module);
  const pitchRadius = (module * teeth) / 2;
  const tipRadius = pitchRadius + ROUND_GEAR_ADDENDUM * module;
  const rootRadius = Math.max(pitchRadius * 0.2, pitchRadius - ROUND_GEAR_DEDENDUM * module);
  const halfThickness = Math.PI / teeth / 2 - backlash / (4 * pitchRadius);
  const wave = roundWave(teeth, tipRadius, rootRadius, pitchRadius, halfThickness, involuteToothCentre(teeth, 0));
  return { ...wave, module, pitchRadius };
}

export type RoundInternalMeasures = RoundGearMeasures & { rim: number; rimRadius: number };

/**
 * A ring gear with round teeth (#201): the round wave of a gear turned inside out, its tips on
 * the ring's root circle - a dedendum beyond the pitch circle - and its roots on the ring's tip
 * circle an addendum inside it, each gap half a pitch plus half the backlash wide.
 */
export function roundInternalMeasures(width: number, depth: number, options: Pick<WorkplaneShape, "teeth" | "gearBacklash" | "gearRim">): RoundInternalMeasures {
  const teeth = normalizeGearTeeth(options.teeth);
  const rim = normalizeGearRim(options.gearRim);
  const module = internalGearModule(width, depth, teeth, rim, "round");
  const backlash = normalizeGearBacklash(options.gearBacklash, module);
  const pitchRadius = (module * teeth) / 2;
  const rootRadius = pitchRadius + ROUND_GEAR_DEDENDUM * module;
  const tipRadius = Math.max(pitchRadius * 0.2, pitchRadius - ROUND_GEAR_ADDENDUM * module);
  const halfThickness = Math.PI / teeth / 2 + backlash / (4 * pitchRadius);
  const wave = roundWave(teeth, rootRadius, tipRadius, pitchRadius, halfThickness, involuteToothCentre(teeth, 0));
  return { ...wave, module, pitchRadius, rim, rimRadius: rootRadius + rim };
}

/**
 * The two arcs of round tooth `index`, as angles about their own centres (radians from +x towards
 * +z): the tooth arc from its left touch point over the tip to its right one, then the gap arc from
 * there over the root to the next tooth's left touch point.
 */
export function roundToothArcs(measures: RoundWave, index: number) {
  const { teeth, toothCentre, toothRadius, gapCentre, gapRadius } = measures;
  const centre = measures.firstCentre + (index / teeth) * Math.PI * 2;
  const half = Math.PI / teeth;
  const gapX = gapCentre * Math.cos(half);
  const gapZ = gapCentre * Math.sin(half);
  const towards = toothRadius / (toothRadius + gapRadius);
  const touchX = toothCentre + (gapX - toothCentre) * towards;
  const touchZ = gapZ * towards;
  // About the tooth's centre the right touch point lies at +reach, the left one mirrored.
  const reach = Math.atan2(touchZ, touchX - toothCentre);
  // About the gap's centre: from the touch point round over the root (which faces the axis) to its mirror.
  let gapStart = Math.atan2(touchZ - gapZ, touchX - gapX);
  const root = half + Math.PI;
  while (gapStart < root - Math.PI) gapStart += Math.PI * 2;
  while (gapStart >= root + Math.PI) gapStart -= Math.PI * 2;
  const turn = (x: number, z: number) => ({ x: x * Math.cos(centre) - z * Math.sin(centre), z: x * Math.sin(centre) + z * Math.cos(centre) });
  return {
    tooth: { ...turn(toothCentre, 0), radius: toothRadius, start: centre - reach, end: centre + reach },
    gap: { ...turn(gapX, gapZ), radius: gapRadius, start: centre + gapStart, end: centre + 2 * root - gapStart },
  };
}

/** The round outline as corners on circles, for the display mesh and the helical body. */
export function roundWaveCorners(measures: RoundWave) {
  const corners: Array<{ angle: number; radiusX: number; radiusZ: number }> = [];
  const push = (x: number, z: number) => {
    const radius = Math.hypot(x, z);
    corners.push({ angle: Math.atan2(z, x), radiusX: radius, radiusZ: radius });
  };
  for (let tooth = 0; tooth < measures.teeth; tooth += 1) {
    const arcs = roundToothArcs(measures, tooth);
    // An even count puts a corner on the tip and on the root, so the outline spans its frame.
    const steps = (span: number) => 2 * Math.max(1, Math.ceil(Math.abs(span) / (2 * ROUND_ARC_STEP)));
    const toothSteps = steps(arcs.tooth.end - arcs.tooth.start);
    const gapSteps = steps(arcs.gap.end - arcs.gap.start);
    for (let step = 0; step <= toothSteps; step += 1) {
      const angle = arcs.tooth.start + ((arcs.tooth.end - arcs.tooth.start) * step) / toothSteps;
      push(arcs.tooth.x + arcs.tooth.radius * Math.cos(angle), arcs.tooth.z + arcs.tooth.radius * Math.sin(angle));
    }
    for (let step = 1; step < gapSteps; step += 1) {
      const angle = arcs.gap.start + ((arcs.gap.end - arcs.gap.start) * step) / gapSteps;
      push(arcs.gap.x + arcs.gap.radius * Math.cos(angle), arcs.gap.z + arcs.gap.radius * Math.sin(angle));
    }
  }
  // Angles keep rising round the ring, as the straight and involute corners do.
  for (let index = 1; index < corners.length; index += 1) {
    while (corners[index].angle < corners[index - 1].angle - Math.PI) corners[index].angle += Math.PI * 2;
  }
  return corners;
}

export type InternalGearOptions = Pick<WorkplaneShape, "teeth" | "gearProfile" | "gearPressureAngle" | "gearBacklash" | "gearRim">;

/**
 * The ring gear's teeth as corners round its inside (angles rising from +x towards +z, as every
 * gear's corners do), its rim's outer radius, and how the ring is stretched to width x depth: by
 * that rim circle, as involute gears are by their tip circle.
 */
export function internalGearOutline(width: number, depth: number, options: InternalGearOptions) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  const round = normalizeGearProfile(options.gearProfile) === "round";
  const measures = round ? roundInternalMeasures(safeWidth, safeDepth, options) : internalGearMeasures(safeWidth, safeDepth, options);
  const corners = round ? roundWaveCorners(measures as RoundInternalMeasures) : involuteOutlineCorners(measures as InternalGearMeasures);
  return { corners, rimRadius: measures.rimRadius, module: measures.module, stretch: { x: safeWidth / (2 * measures.rimRadius), z: safeDepth / (2 * measures.rimRadius) } };
}

export type RackOptions = Pick<WorkplaneShape, "teeth" | "gearProfile" | "gearPressureAngle" | "gearBacklash">;

export type RackMeasures = {
  teeth: number;
  module: number;
  pitch: number;
  /** The bar: along x, its teeth towards +z. */
  length: number;
  depth: number;
  profile: "involute" | "round";
  /** z of the tooth tips, the pitch line, the root line and the back of the bar. */
  tipZ: number;
  pitchZ: number;
  rootZ: number;
  backZ: number;
  /** Involute teeth: half a tooth's width at the tips and at the root. */
  tipHalf: number;
  rootHalf: number;
  /** Round teeth: the tooth's and the gap's arc radius, and the angle about the tooth's centre (from +x) where they touch. */
  toothRadius: number;
  gapRadius: number;
  touchAngle: number;
};

/** The x of tooth `index` of a rack; the gaps' centres lie half a pitch beside it, and one on each end. */
export function rackToothCentre(measures: RackMeasures, index: number) {
  return -measures.length / 2 + (index + 0.5) * measures.pitch;
}

/**
 * A rack (#201): the gear of endless radius, so an involute flank is a straight line at the
 * pressure angle. The tooth is half a pitch less half the backlash thick on the pitch line, stands
 * an addendum above it and reaches a dedendum below; round teeth are two arcs per pitch touching
 * each other, as on the round gear. The bar runs along x with its teeth towards +z; its ends
 * fall on gap centres, so racks of one module line up end to end.
 */
export function rackMeasures(width: number, depth: number, options: RackOptions): RackMeasures {
  const teeth = normalizeGearTeeth(options.teeth);
  const profile = normalizeGearProfile(options.gearProfile) === "round" ? "round" : "involute";
  const length = Math.max(0.01, width);
  const module = rackModule(length, teeth);
  const pitch = Math.PI * module;
  const backlash = normalizeGearBacklash(options.gearBacklash, module);
  const addendum = gearAddendum(profile) * module;
  const dedendum = gearDedendum(profile) * module;
  const safeDepth = Math.max(depth, addendum + dedendum + module * 0.2);
  const tipZ = safeDepth / 2;
  const rootZ = tipZ - addendum - dedendum;
  const pitchZ = rootZ + dedendum;
  const thickness = pitch / 2 - backlash / 2;
  const measures: RackMeasures = { teeth, module, pitch, length, depth: safeDepth, profile, tipZ, pitchZ, rootZ, backZ: -safeDepth / 2, tipHalf: 0, rootHalf: 0, toothRadius: 0, gapRadius: 0, touchAngle: 0 };
  if (profile === "involute") {
    const slope = Math.tan(THREE.MathUtils.degToRad(normalizeGearPressureAngle(options.gearPressureAngle)));
    measures.tipHalf = Math.max(pitch * 0.02, thickness / 2 - addendum * slope);
    measures.rootHalf = Math.min(pitch * 0.48, thickness / 2 + dedendum * slope);
    return measures;
  }
  // Two arcs per pitch that touch: their radii add up to a sum the pitch and the depth fix, and
  // the split between them sets how thick the tooth is on the pitch line.
  const height = addendum + dedendum;
  const sum = ((pitch * pitch) / 4 + height * height) / (2 * height);
  const touchAngle = Math.atan2(sum - height, pitch / 2);
  const halfAt = (toothRadius: number) => {
    const gapRadius = sum - toothRadius;
    const toothZ = tipZ - toothRadius;
    const gapZ = rootZ + gapRadius;
    const touchZ = toothZ + (gapZ - toothZ) * (toothRadius / sum);
    return pitchZ >= touchZ
      ? Math.sqrt(Math.max(0, toothRadius * toothRadius - (pitchZ - toothZ) ** 2))
      : pitch / 2 - Math.sqrt(Math.max(0, gapRadius * gapRadius - (pitchZ - gapZ) ** 2));
  };
  let low = sum * 0.02;
  let high = sum * 0.98;
  for (let step = 0; step < 60; step += 1) {
    const middle = (low + high) / 2;
    if (halfAt(middle) < thickness / 2) low = middle;
    else high = middle;
  }
  measures.toothRadius = low;
  measures.gapRadius = sum - low;
  measures.touchAngle = touchAngle;
  return measures;
}

/** The arcs of round rack tooth `index` and of the gap on its left, as the outline runs from the right end to the left. */
export function rackToothArcs(measures: RackMeasures, index: number) {
  const { tipZ, rootZ, toothRadius, gapRadius, touchAngle, pitch } = measures;
  const centre = rackToothCentre(measures, index);
  return {
    tooth: { x: centre, z: tipZ - toothRadius, radius: toothRadius, start: touchAngle, end: Math.PI - touchAngle },
    // The gap's arc runs clockwise about its centre below the contour, down through the root and up again.
    gap: { x: centre - pitch / 2, z: rootZ + gapRadius, radius: gapRadius, start: -touchAngle, end: index === 0 ? -Math.PI / 2 : -Math.PI + touchAngle },
  };
}

/**
 * The rack's outline, counter-clockwise in x/z like every gear's corners: along the back, up
 * the right end and back over the teeth from right to left. Display mesh and exact body take it.
 */
export function rackOutlinePoints(measures: RackMeasures) {
  const { length, teeth, tipZ, rootZ, backZ, tipHalf, rootHalf } = measures;
  const points: Array<{ x: number; z: number }> = [{ x: -length / 2, z: backZ }, { x: length / 2, z: backZ }, { x: length / 2, z: rootZ }];
  if (measures.profile === "involute") {
    for (let tooth = teeth - 1; tooth >= 0; tooth -= 1) {
      const centre = rackToothCentre(measures, tooth);
      points.push({ x: centre + rootHalf, z: rootZ }, { x: centre + tipHalf, z: tipZ }, { x: centre - tipHalf, z: tipZ }, { x: centre - rootHalf, z: rootZ });
    }
    points.push({ x: -length / 2, z: rootZ });
    return points;
  }
  const arcPoints = (arc: { x: number; z: number; radius: number; start: number; end: number }) => {
    const steps = Math.max(2, Math.ceil(Math.abs(arc.end - arc.start) / ROUND_ARC_STEP));
    for (let step = 1; step <= steps; step += 1) {
      const angle = arc.start + ((arc.end - arc.start) * step) / steps;
      points.push({ x: arc.x + arc.radius * Math.cos(angle), z: arc.z + arc.radius * Math.sin(angle) });
    }
  };
  // The right end: half a gap from its root up to the last tooth.
  arcPoints({ x: length / 2, z: rootZ + measures.gapRadius, radius: measures.gapRadius, start: -Math.PI / 2, end: -Math.PI + measures.touchAngle });
  for (let tooth = teeth - 1; tooth >= 0; tooth -= 1) {
    const arcs = rackToothArcs(measures, tooth);
    arcPoints(arcs.tooth);
    arcPoints(arcs.gap);
  }
  return points;
}

export type OutlinePoint = { x: number; z: number };

/**
 * A point as the mesh stores it, in single precision. The ends are filled on these: three points of a round rack's
 * outline lie nearly in line where a tooth runs into a gap, and a triangle found flat but upright on the exact
 * points turned over once its corners were rounded.
 */
function storedPoint(point: OutlinePoint) {
  return new THREE.Vector2(Math.fround(point.x), Math.fround(point.z));
}

/**
 * A body from an outline and the holes in it, all running the same way round, its foot at y = 0:
 * the walls, and both ends filled as the outline with its holes - a ring gear's many close corners
 * would fold a fan of spokes over.
 */
export function extrudeOutline(contour: OutlinePoint[], holes: OutlinePoint[][], height: number) {
  const rings = [contour, ...holes];
  const flat = rings.flat();
  // Where each ring's points start in the flat list, as the triangulation numbers them.
  const base: number[] = [];
  let count = 0;
  for (const ring of rings) {
    base.push(count);
    count += ring.length;
  }
  const positions: number[] = [];
  const indices: number[] = [];
  for (const top of [false, true]) for (const point of flat) positions.push(point.x, top ? height : 0, point.z);
  const at = (ring: number, point: number, top: boolean) => (top ? count : 0) + base[ring] + point;
  rings.forEach((ring, index) => {
    ring.forEach((_, point) => {
      const next = (point + 1) % ring.length;
      const a = at(index, point, false);
      const b = at(index, next, false);
      const c = at(index, point, true);
      const d = at(index, next, true);
      if (index === 0) indices.push(a, c, d, a, d, b);
      else indices.push(a, b, d, a, d, c);
    });
  });
  const triangles = THREE.ShapeUtils.triangulateShape(contour.map(storedPoint), holes.map((hole) => hole.map(storedPoint)));
  for (const up of [false, true]) {
    const vertex = (index: number) => index + (up ? count : 0);
    for (const [a, b, c] of triangles) {
      const pa = storedPoint(flat[a]);
      const pb = storedPoint(flat[b]);
      const pc = storedPoint(flat[c]);
      // The y of (b - a) x (c - a), with x/z as here (z is the flat point's y): positive faces up.
      const facesUp = (pb.y - pa.y) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.y - pa.y) > 0;
      indices.push(vertex(a), ...(facesUp === up ? [vertex(b), vertex(c)] : [vertex(c), vertex(b)]));
    }
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/** An outline with its holes at one height, every ring running the same way round. */
export type OutlineLevel = { y: number; contour: OutlinePoint[]; holes: OutlinePoint[][] };

/**
 * A body through outlines at rising heights, as `extrudeOutline` makes one between two (Discussion #1627). The levels
 * come in slabs: within a slab every level has the same rings with the same number of points, each point joined
 * to the same one above it; from one slab to the next the points may change, as long as the last level of the one
 * and the first of the next are the same outline - points that fall together are joined into one and the faces
 * that shrink to nothing are left out, so the body stays closed. The foot and the top are filled as outlines.
 */
export function loftOutlineSlabs(slabs: OutlineLevel[][]) {
  const positions: number[] = [];
  const indices: number[] = [];
  const known = new Map<string, number>();
  const scale = 1e6;
  const vertex = (point: OutlinePoint, y: number) => {
    const key = `${Math.round(point.x * scale)},${Math.round(y * scale)},${Math.round(point.z * scale)}`;
    let index = known.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      positions.push(point.x, y, point.z);
      known.set(key, index);
    }
    return index;
  };
  const triangle = (a: number, b: number, c: number) => {
    if (a !== b && b !== c && a !== c) indices.push(a, b, c);
  };
  for (const slab of slabs) {
    for (let level = 0; level + 1 < slab.length; level += 1) {
      const below = slab[level];
      const above = slab[level + 1];
      [below.contour, ...below.holes].forEach((ring, index) => {
        const upper = index === 0 ? above.contour : above.holes[index - 1];
        ring.forEach((point, at) => {
          const next = (at + 1) % ring.length;
          const a = vertex(point, below.y);
          const b = vertex(ring[next], below.y);
          const c = vertex(upper[at], above.y);
          const d = vertex(upper[next], above.y);
          // The same way round as extrudeOutline's walls: outward on the outline, into the holes.
          if (index === 0) {
            triangle(a, c, d);
            triangle(a, d, b);
          } else {
            triangle(a, b, d);
            triangle(a, d, c);
          }
        });
      });
    }
  }
  const ends: Array<[OutlineLevel, boolean]> = [[slabs[0][0], false], [slabs[slabs.length - 1][slabs[slabs.length - 1].length - 1], true]];
  for (const [level, up] of ends) {
    const flat = [level.contour, ...level.holes].flat();
    const ids = flat.map((point) => vertex(point, level.y));
    const triangles = THREE.ShapeUtils.triangulateShape(level.contour.map(storedPoint), level.holes.map((hole) => hole.map(storedPoint)));
    for (const [a, b, c] of triangles) {
      const pa = storedPoint(flat[a]);
      const pb = storedPoint(flat[b]);
      const pc = storedPoint(flat[c]);
      // The y of (b - a) x (c - a), with x/z as here (z is the flat point's y): positive faces up.
      const facesUp = (pb.y - pa.y) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.y - pa.y) > 0;
      if (facesUp === up) triangle(ids[a], ids[b], ids[c]);
      else triangle(ids[a], ids[c], ids[b]);
    }
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * A rack longer by `extra` teeth at each end, the same module and teeth: what a slanted rack is cut from, so its
 * teeth still reach both ends wherever they have moved to (#1627).
 */
export function extendedRackMeasures(measures: RackMeasures, extra: number): RackMeasures {
  return { ...measures, teeth: measures.teeth + 2 * extra, length: measures.length + 2 * extra * measures.pitch };
}

/** How many teeth a rack whose teeth move by up to `travel` needs at each end to be cut from. */
export function rackExtraTeeth(measures: RackMeasures, travel: number) {
  return Math.ceil(Math.abs(travel) / measures.pitch) + 1;
}

/**
 * A slanted rack (#1627) as slabs of outlines for `loftOutlineSlabs`. At every height its teeth are those of the
 * straight rack moved along it by `shift(y)`, cut off square at both ends where the straight rack ends. The tooth
 * corners move along straight lines and the ends stay where they are, so the faces are flat; a slab ends wherever
 * a corner crosses an end (or the teeth turn back, for herringbone teeth), so that within a slab the same corners
 * lie between the ends.
 */
export function slantedRackSlabs(measures: RackMeasures, height: number, travel: number, herringbone: boolean): OutlineLevel[][] {
  const extra = rackExtraTeeth(measures, travel);
  // The extended rack's teeth from its right end to its left: x falls all the way.
  const top = rackOutlinePoints(extendedRackMeasures(measures, extra)).slice(2);
  const half = measures.length / 2;
  const shiftAt = (y: number) => helixTravelAt(travel, y / height, herringbone);
  const breaks = new Set<number>([0, height]);
  if (herringbone) breaks.add(height / 2);
  // Herringbone teeth move as fast as helical ones, up to the middle and back.
  const slope = travel / height;
  if (Math.abs(slope) > 1e-12) {
    for (const point of top) {
      for (const end of [half, -half]) {
        const rise = (end - point.x) / slope;
        if (!herringbone) {
          if (rise > 0 && rise < height) breaks.add(rise);
        } else {
          if (rise > 0 && rise < height / 2) breaks.add(rise);
          if (height - rise > height / 2 && height - rise < height) breaks.add(height - rise);
        }
      }
    }
  }
  const heights = [...breaks].sort((a, b) => a - b).filter((y, index, all) => index === 0 || y - all[index - 1] > height * 1e-9);
  const slabs: OutlineLevel[][] = [];
  for (let index = 0; index + 1 < heights.length; index += 1) {
    const low = heights[index];
    const high = heights[index + 1];
    const middle = shiftAt((low + high) / 2);
    // The corners between the ends in the middle of the slab: the same all through it.
    const first = top.findIndex((point) => point.x + middle < half);
    let last = -1;
    top.forEach((point, at) => {
      if (point.x + middle > -half) last = at;
    });
    if (first < 1 || last < first || last >= top.length - 1) throw new Error("The rack's teeth do not reach both of its ends");
    const outlineAt = (y: number): OutlineLevel => {
      const shift = shiftAt(y);
      const cut = (a: OutlinePoint, b: OutlinePoint, x: number) => {
        const t = clamp((x - (a.x + shift)) / (b.x - a.x), 0, 1);
        return { x, z: a.z + (b.z - a.z) * t };
      };
      return {
        y,
        contour: [
          { x: -half, z: measures.backZ },
          { x: half, z: measures.backZ },
          cut(top[first - 1], top[first], half),
          ...top.slice(first, last + 1).map((point) => ({ x: point.x + shift, z: point.z })),
          cut(top[last], top[last + 1], -half),
        ],
        holes: [],
      };
    };
    slabs.push([outlineAt(low), outlineAt(high)]);
  }
  return slabs;
}

/** Whether every edge of these triangles is there twice, once each way: a closed body with its faces all looking out. */
function trianglesCloseUp(indices: number[], vertexCount: number) {
  const edges = new Set<number>();
  for (let at = 0; at < indices.length; at += 3) {
    for (let corner = 0; corner < 3; corner += 1) {
      const key = indices[at + corner] * vertexCount + indices[at + ((corner + 1) % 3)];
      if (edges.has(key)) return false;
      edges.add(key);
    }
  }
  for (const key of edges) {
    const from = Math.floor(key / vertexCount);
    if (!edges.has((key - from * vertexCount) * vertexCount + from)) return false;
  }
  return indices.length > 0;
}

/**
 * The same slanted rack (#1627) as `slantedRackSlabs` draws, face by face instead of slab by slab. Every face of it
 * is flat over the whole height (herringbone teeth: over each half): the back, each piece of a tooth between two
 * corners - a parallelogram, cut off where it passes an end - and both ends, whose upper edge is where the teeth pass
 * through. The slabs cut all of the outline at every height at which any corner passes an end, which for round teeth
 * at 45 degrees came to over a million triangles for a rack of 50 teeth; these faces need a few thousand.
 * Null when the faces do not close up to a body: the caller draws the slabs then.
 */
export function slantedRackGeometry(measures: RackMeasures, height: number, travel: number, herringbone: boolean): THREE.BufferGeometry | null {
  const extra = rackExtraTeeth(measures, travel);
  // The extended rack's teeth from its right end to its left: x falls all the way.
  const top = rackOutlinePoints(extendedRackMeasures(measures, extra)).slice(2);
  const count = top.length;
  const half = measures.length / 2;
  const backZ = measures.backZ;
  // Where the faces end: foot and top, and for herringbone teeth the middle, where they turn back.
  const levels = herringbone ? [0, height / 2, height] : [0, height];
  const lastLevel = levels.length - 1;
  // A corner this close to an end lies on it: rounding must not leave a sliver between the two.
  const snap = measures.pitch * 1e-8;
  const xs = levels.map((y) => {
    const shift = helixTravelAt(travel, y / height, herringbone);
    const row = new Float64Array(count);
    for (let k = 0; k < count; k += 1) {
      const x = top[k].x + shift;
      row[k] = Math.abs(x - half) <= snap ? half : Math.abs(x + half) <= snap ? -half : x;
    }
    return row;
  });

  const positions: number[] = [];
  const indices: number[] = [];
  const known = new Map<string, number>();
  const scale = 1e6;
  // Points that fall together are one, as in loftOutlineSlabs.
  const vertex = (x: number, y: number, z: number) => {
    const key = `${Math.round(x * scale)},${Math.round(y * scale)},${Math.round(z * scale)}`;
    let index = known.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      positions.push(x, y, z);
      known.set(key, index);
    }
    return index;
  };
  const triangle = (a: number, b: number, c: number) => {
    if (a !== b && b !== c && a !== c) indices.push(a, b, c);
  };

  // Every point is made once and looked up after that, so the faces that share it get the very same one.
  const cornerIds = levels.map(() => new Int32Array(count).fill(-1));
  const cornerAt = (level: number, k: number) => {
    let id = cornerIds[level][k];
    if (id < 0) {
      id = vertex(xs[level][k], levels[level], top[k].z);
      cornerIds[level][k] = id;
    }
    return id;
  };
  // Where the teeth pass through an end (side 1: x = half, side -1: x = -half) at a level: a corner lying on it, or the
  // cut through the piece between the two corners on either side of it. -2 when the teeth do not reach that end.
  const endIds = levels.map(() => [-1, -1]);
  const endAt = (level: number, side: number) => {
    const slot = side > 0 ? 0 : 1;
    let id = endIds[level][slot];
    if (id !== -1) return id;
    const row = xs[level];
    const end = side * half;
    let inner = -1;
    if (side > 0) {
      inner = row.findIndex((x) => x <= half);
    } else {
      for (let k = count - 1; k >= 0 && inner < 0; k -= 1) if (row[k] >= -half) inner = k;
    }
    const outer = inner - side;
    if (inner >= 0 && row[inner] === end) {
      id = cornerAt(level, inner);
    } else if (inner < 0 || outer < 0 || outer >= count) {
      id = -2;
    } else {
      const t = (end - row[outer]) / (row[inner] - row[outer]);
      id = vertex(end, levels[level], top[outer].z + (top[inner].z - top[outer].z) * t);
    }
    endIds[level][slot] = id;
    return id;
  };
  for (const level of [0, lastLevel]) for (const side of [1, -1]) if (endAt(level, side) < 0) return null;

  const backFoot = [vertex(-half, 0, backZ), vertex(half, 0, backZ)];
  const backTop = [vertex(-half, height, backZ), vertex(half, height, backZ)];
  // The back, looking towards -z.
  triangle(backFoot[1], backFoot[0], backTop[0]);
  triangle(backFoot[1], backTop[0], backTop[1]);

  // What passes through each end, from the foot up: the upper edge of the end's face.
  const profiles: number[][] = [[endAt(0, 1)], [endAt(0, -1)]];
  type Corner = { x: number; id: number; line: number };
  const LINE_BELOW = -1;
  const LINE_ABOVE = -2;
  const LINE_END = -3;
  for (let band = 0; band < lastLevel; band += 1) {
    const below = xs[band];
    const above = xs[band + 1];
    const y0 = levels[band];
    const y1 = levels[band + 1];
    // Where a corner's line passes an end within this band.
    const passIds = [new Int32Array(count).fill(-1), new Int32Array(count).fill(-1)];
    const passAt = (k: number, side: number) => {
      const ids = passIds[side > 0 ? 0 : 1];
      if (ids[k] < 0) {
        const end = side * half;
        ids[k] = vertex(end, y0 + ((y1 - y0) * (end - below[k])) / (above[k] - below[k]), top[k].z);
      }
      return ids[k];
    };
    for (const side of [1, -1]) {
      const end = side * half;
      const passing: Array<{ y: number; id: number }> = [];
      for (let k = 0; k < count; k += 1) {
        if ((below[k] - end) * (above[k] - end) < 0) {
          const id = passAt(k, side);
          passing.push({ y: positions[id * 3 + 1], id });
        }
      }
      passing.sort((a, b) => a.y - b.y);
      const profile = profiles[side > 0 ? 0 : 1];
      for (const pass of passing) profile.push(pass.id);
      const upper = endAt(band + 1, side);
      if (upper < 0) return null;
      profile.push(upper);
    }
    // The polygon's part on the inner side of an end; a cut lands on the point its neighbours get there too.
    const clip = (polygon: Corner[], side: number) => {
      const end = side * half;
      const inside = (corner: Corner) => (side > 0 ? corner.x <= half : corner.x >= -half);
      const result: Corner[] = [];
      polygon.forEach((corner, at) => {
        const next = polygon[(at + 1) % polygon.length];
        const cornerIn = inside(corner);
        const nextIn = inside(next);
        if (cornerIn) result.push(cornerIn !== nextIn && corner.x === end ? { ...corner, line: LINE_END } : corner);
        if (cornerIn === nextIn || (cornerIn ? corner : next).x === end) return;
        const id = corner.line >= 0 ? passAt(corner.line, side) : endAt(corner.line === LINE_BELOW ? band : band + 1, side);
        result.push({ x: end, id, line: cornerIn ? LINE_END : corner.line });
      });
      return result;
    };
    for (let k = 0; k + 1 < count; k += 1) {
      // Wholly beyond an end: nothing of this piece is left.
      if ((below[k + 1] >= half && above[k + 1] >= half) || (below[k] <= -half && above[k] <= -half)) continue;
      const a0 = cornerAt(band, k);
      const a1 = cornerAt(band + 1, k);
      const b1 = cornerAt(band + 1, k + 1);
      const b0 = cornerAt(band, k + 1);
      if (below[k] <= half && above[k] <= half && below[k + 1] >= -half && above[k + 1] >= -half) {
        // Looking towards +z, as the teeth do. Cut across the other way on every second piece, so that a corner has
        // as many triangles of the piece on its left as of the one on its right: round teeth are shaded smooth by
        // the triangles round each corner, and would lean to one side otherwise.
        if (k % 2 === 0) {
          triangle(a0, a1, b1);
          triangle(a0, b1, b0);
        } else {
          triangle(a0, a1, b0);
          triangle(a1, b1, b0);
        }
        continue;
      }
      let polygon: Corner[] = [
        { x: below[k], id: a0, line: k },
        { x: above[k], id: a1, line: LINE_ABOVE },
        { x: above[k + 1], id: b1, line: k + 1 },
        { x: below[k + 1], id: b0, line: LINE_BELOW },
      ];
      polygon = clip(clip(polygon, 1), -1);
      if (polygon.some((corner) => corner.id < 0)) return null;
      const ids = polygon.map((corner) => corner.id).filter((id, at, all) => id !== all[(at + all.length - 1) % all.length]);
      for (let at = 1; at + 1 < ids.length; at += 1) triangle(ids[0], ids[at], ids[at + 1]);
    }
  }

  // A flat face from its outline, in the two axes it lies in; `facing` says whether a turn of that sign looks outwards.
  const fill = (ids: number[], first: number, second: number, facing: (cross: number) => boolean) => {
    const ring = ids.filter((id, at, all) => id !== all[(at + all.length - 1) % all.length]);
    const flat = ring.map((id) => new THREE.Vector2(positions[id * 3 + first], positions[id * 3 + second]));
    const faces = THREE.ShapeUtils.triangulateShape(flat, []);
    const cross = (a: number, b: number, c: number) => (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) - (flat[b].y - flat[a].y) * (flat[c].x - flat[a].x);
    // Round teeth have a corner on the line between its neighbours wherever a tooth's arc runs into a gap's. Cut off as
    // an ear it is a triangle without height, which the float32 corners can turn over - a hairline on the face. Such an
    // ear is joined to the triangle behind it and the two are cut the other way, through that corner.
    const edgeKey = (a: number, b: number) => Math.min(a, b) * ring.length + Math.max(a, b);
    const atEdge = new Map<number, number[]>();
    faces.forEach((face, at) => {
      for (let corner = 0; corner < 3; corner += 1) {
        const key = edgeKey(face[corner], face[(corner + 1) % 3]);
        const list = atEdge.get(key);
        if (list) list.push(at);
        else atEdge.set(key, [at]);
      }
    });
    for (let at = 0; at < faces.length; at += 1) {
      const face = faces[at];
      let longest = 0;
      let reach = -1;
      for (let corner = 0; corner < 3; corner += 1) {
        const length = flat[face[corner]].distanceTo(flat[face[(corner + 1) % 3]]);
        if (length > reach) {
          reach = length;
          longest = corner;
        }
      }
      const rise = Math.abs(cross(face[0], face[1], face[2])) / Math.max(reach, 1e-300);
      if (!(rise < 1e-3 && rise < reach * 1e-2)) continue;
      const u = face[longest];
      const w = face[(longest + 1) % 3];
      const v = face[(longest + 2) % 3];
      const pair = atEdge.get(edgeKey(u, w));
      if (!pair || pair.length !== 2) continue;
      const behind = pair[0] === at ? pair[1] : pair[0];
      const other = faces[behind];
      const q = other.find((corner) => corner !== u && corner !== w);
      if (q === undefined) continue;
      // The triangle behind runs from w to u; the two new ones keep its way round.
      const from = other[(other.indexOf(q) + 1) % 3];
      const to = from === u ? w : u;
      const turn = cross(other[0], other[1], other[2]);
      const one = cross(from, v, q);
      const two = cross(v, to, q);
      if (!(one * turn > 0 && two * turn > 0 && Math.abs(one) > rise * reach && Math.abs(two) > rise * reach)) continue;
      faces[at] = [from, v, q];
      faces[behind] = [v, to, q];
      atEdge.delete(edgeKey(u, w));
      atEdge.set(edgeKey(v, q), [at, behind]);
      // The edges from q now belong to one of the two new triangles each; the ear's own edges to the same.
      const moved: Array<[number, number, number]> = [[from, v, at], [from, q, at], [v, to, behind], [to, q, behind]];
      for (const [a, b, now] of moved) {
        const list = atEdge.get(edgeKey(a, b));
        if (list) list.forEach((entry, slot) => { if (entry === at || entry === behind) list[slot] = now; });
      }
    }
    // The triangles all turn one way; the sum says which, whatever a thin one's own sign.
    let turn = 0;
    for (const [a, b, c] of faces) turn += cross(a, b, c);
    const keep = facing(turn);
    for (const [a, b, c] of faces) {
      if (keep) triangle(ring[a], ring[b], ring[c]);
      else triangle(ring[a], ring[c], ring[b]);
    }
  };
  // Foot and top: the outline there, through the same points the teeth's faces and the ends' faces have.
  for (const [level, back, up] of [[0, backFoot, false], [lastLevel, backTop, true]] as Array<[number, number[], boolean]>) {
    const row = xs[level];
    const outline = [back[0], back[1], endAt(level, 1)];
    for (let k = 0; k < count; k += 1) if (row[k] < half && row[k] > -half) outline.push(cornerAt(level, k));
    outline.push(endAt(level, -1));
    // In x and z a positive turn looks down.
    fill(outline, 0, 2, (cross) => (cross < 0) === up);
  }
  // Both ends: the back's edge from the foot to the top, and back down along the teeth. In y and z a positive turn looks towards +x.
  fill([backFoot[1], backTop[1], ...profiles[0].reverse()], 1, 2, (cross) => cross > 0);
  fill([backFoot[0], backTop[0], ...profiles[1].reverse()], 1, 2, (cross) => cross < 0);

  if (!trianglesCloseUp(indices, positions.length / 3)) return null;
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * A slanted ring gear (#1627) as one slab of outlines for `loftOutlineSlabs`: the rim's circle stays, the teeth
 * inside it turn by their share of `twist` at each of `levels` heights (half of it up to the middle and back for
 * herringbone teeth), then all of it is stretched to width x depth.
 */
export function slantedRingLevels(
  rim: OutlinePoint[],
  corners: Array<{ angle: number; radiusX: number; radiusZ: number }>,
  stretch: { x: number; z: number },
  height: number,
  twist: number,
  herringbone: boolean,
  levels: number,
): OutlineLevel[] {
  return Array.from({ length: levels }, (_, level) => {
    const share = level / (levels - 1);
    const turn = helixTravelAt(twist, share, herringbone);
    return {
      y: share * height,
      contour: rim,
      holes: [corners.map((corner) => ({ x: Math.cos(corner.angle + turn) * corner.radiusX * stretch.x, z: Math.sin(corner.angle + turn) * corner.radiusZ * stretch.z }))],
    };
  });
}

export function normalizeGearTeeth(value?: number) {
  return clamp(Math.round(Number.isFinite(value) ? value as number : DEFAULT_GEAR_TEETH), MIN_GEAR_TEETH, MAX_GEAR_TEETH);
}

export function normalizeGearType(value?: string): GearType {
  return value === "helical" || value === "herringbone" || value === "bevel" || value === "internal" || value === "rack" || value === "worm" || value === "wormWheel" || value === "ratchet" ? value : DEFAULT_GEAR_TYPE;
}

export function normalizeRatchetToothDepth(value?: number) {
  return clamp(Number.isFinite(value) ? value as number : DEFAULT_RATCHET_TOOTH_DEPTH, MIN_RATCHET_TOOTH_DEPTH, MAX_RATCHET_TOOTH_DEPTH);
}

export function normalizeRatchetDirection(value?: string): RatchetDirection {
  return ratchetDirectionOf(value) ?? DEFAULT_RATCHET_DIRECTION;
}

export type RatchetGearOptions = Partial<Pick<WorkplaneShape, "teeth" | "ratchetToothDepth" | "ratchetDirection">>;

/** Dimensions of a ratchet wheel (Discussion #2707): outer ellipse, tooth pitch, actual depth in mm, and root ellipse. */
export function ratchetGearMeasures(width: number, depth: number, options: RatchetGearOptions = {}) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  const teeth = normalizeGearTeeth(options.teeth);
  const outerX = safeWidth / 2;
  const outerZ = safeDepth / 2;
  const outerRadius = Math.min(outerX, outerZ);
  const pitch = (2 * Math.PI * outerRadius) / teeth;
  const toothDepthFraction = normalizeRatchetToothDepth(options.ratchetToothDepth);
  const toothDepth = Math.max(1e-3, Math.min(pitch * toothDepthFraction, outerRadius * RATCHET_MAX_DEPTH_SHARE));
  const rootRadius = Math.max(outerRadius * (1 - RATCHET_MAX_DEPTH_SHARE), outerRadius - toothDepth);
  const rootRatio = rootRadius / outerRadius;
  return {
    teeth,
    outerX,
    outerZ,
    outerRadius,
    rootX: outerX * rootRatio,
    rootZ: outerZ * rootRatio,
    rootRadius,
    pitch,
    toothDepth,
    toothDepthFraction,
    direction: normalizeRatchetDirection(options.ratchetDirection),
  };
}

/**
 * Saw-tooth outline of a ratchet wheel (Discussion #2707): three corners per tooth in order of increasing angle
 * (clockwise from +x towards +z when viewed from +y).
 * - Clockwise free rotation: radial steep flank at the start of each tooth, small tip land, then sloped ramp down
 *   to the next root so a pawl rides up the ramp as the wheel turns clockwise and locks against the radial wall
 *   if reversed.
 * - Anticlockwise free rotation: sloped ramp rising to the tip land and radial steep flank dropping at the tooth end.
 */
export function ratchetOutlineCorners(width: number, depth: number, options: RatchetGearOptions = {}) {
  const { teeth, outerX, outerZ, rootX, rootZ, direction } = ratchetGearMeasures(width, depth, options);
  const step = (Math.PI * 2) / teeth;
  const corners: Array<{ angle: number; radiusX: number; radiusZ: number }> = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const start = tooth * step;
    if (direction === "clockwise") {
      corners.push(
        { angle: start, radiusX: rootX, radiusZ: rootZ },
        { angle: start, radiusX: outerX, radiusZ: outerZ },
        { angle: start + step * RATCHET_TIP_SHARE, radiusX: outerX, radiusZ: outerZ },
      );
    } else {
      const end = (tooth + 1) * step;
      corners.push(
        { angle: start, radiusX: rootX, radiusZ: rootZ },
        { angle: end - step * RATCHET_TIP_SHARE, radiusX: outerX, radiusZ: outerZ },
        { angle: end, radiusX: outerX, radiusZ: outerZ },
      );
    }
  }
  return corners;
}

/** A worm or a worm wheel (Discussion #2603). */
export function gearTypeIsWorm(value?: string) {
  const type = normalizeGearType(value);
  return type === "worm" || type === "wormWheel";
}

/** A ring gear or a rack (#201): modular types that can also have slanted (helical/herringbone) teeth (#1627). */
export function gearTypeIsRingOrRack(value?: string) {
  const type = normalizeGearType(value);
  return type === "internal" || type === "rack";
}

/** A helical gear and a herringbone gear (two helical halves turning opposite ways, #265) have a helix angle. */
export function gearTypeHasHelix(value?: string) {
  const type = normalizeGearType(value);
  return type === "helical" || type === "herringbone";
}

/** A bevel gear's helix angle, 0 (straight teeth) when missing; -45 to 45 degrees like a helical gear's. */
export function normalizeBevelHelixAngle(value?: number) {
  return Number.isFinite(value) ? clamp(value as number, MIN_GEAR_HELIX_ANGLE, MAX_GEAR_HELIX_ANGLE) : 0;
}

/** A ring gear's or a rack's helix angle (Discussion #1627), 0 (straight teeth) when missing; -45 to 45 degrees like a helical gear's. */
export function normalizeRingRackHelixAngle(value?: number) {
  return Number.isFinite(value) ? clamp(value as number, MIN_GEAR_HELIX_ANGLE, MAX_GEAR_HELIX_ANGLE) : 0;
}

/**
 * Whether a ring gear's or a rack's teeth run at a slant (Discussion #1627). The angle is the one of the
 * helical gear that runs with it, taken the same way: a ring gear and a rack take the same angle as that gear.
 */
export function ringRackIsHelical(shape: Pick<WorkplaneShape, "gearType" | "ringRackHelixAngle">) {
  return gearTypeIsRingOrRack(shape.gearType) && Math.abs(normalizeRingRackHelixAngle(shape.ringRackHelixAngle)) > 1e-9;
}

/**
 * How far the teeth of a slanted ring gear or rack have moved at `share` of the height: the full `travel` at the
 * top, or for herringbone teeth half of it at the middle and back to nothing at the top - each half a helical
 * one of half the height, as with the herringbone gear.
 */
export function helixTravelAt(travel: number, share: number, herringbone: boolean) {
  return herringbone ? (travel / 2) * (1 - Math.abs(2 * share - 1)) : travel * share;
}

/** How far a slanted ring gear's teeth turn from foot to top, in radians: the helix angle on its pitch circle (#1627). */
export function ringGearHelixTwist(module: number, teeth: number, height: number, helixAngle?: number) {
  const pitchRadius = (Math.max(0.001, module) * normalizeGearTeeth(teeth)) / 2;
  return (Math.max(0.01, height) * Math.tan(THREE.MathUtils.degToRad(normalizeRingRackHelixAngle(helixAngle)))) / pitchRadius;
}

/** How far a slanted rack's teeth move along it from foot to top (#1627): the height times the tangent of the helix angle. */
export function rackHelixTravel(height: number, helixAngle?: number) {
  return Math.max(0.01, height) * Math.tan(THREE.MathUtils.degToRad(normalizeRingRackHelixAngle(helixAngle)));
}

/** Whether a bevel gear's teeth turn (Discussion #1299): such a spiral bevel gear stays a triangle mesh. */
export function bevelGearIsSpiral(value?: number) {
  return Math.abs(normalizeBevelHelixAngle(value)) > 1e-9;
}

/** Ring gears, racks, worms and worm wheels (#201, #2603) are always set by module, whatever profile is stored. */
export function gearTypeIsModular(value?: string) {
  const type = normalizeGearType(value);
  return type === "internal" || type === "rack" || type === "worm" || type === "wormWheel";
}

/** The tooth shape a gear is drawn with: worms and worm wheels are always involute; ring gears and racks have no straight teeth; ratchet has its own saw teeth. */
export function gearToothProfile(options: Pick<WorkplaneShape, "gearType" | "gearProfile">): GearProfile {
  const type = normalizeGearType(options.gearType);
  if (type === "worm" || type === "wormWheel") return "involute";
  if (type === "ratchet") return "simple";
  const profile = normalizeGearProfile(options.gearProfile);
  return profile === "simple" && gearTypeIsRingOrRack(type) ? "involute" : profile;
}

export function normalizeGearRim(value?: number) {
  return clamp(Number.isFinite(value) ? value as number : DEFAULT_GEAR_RIM, MIN_GEAR_RIM, MAX_GEAR_RIM);
}

export function normalizeGearToothSize(value: number | undefined, width: number, depth: number) {
  const maximum = Math.max(0.2, Math.min(width, depth) * 0.22);
  return clamp(Number.isFinite(value) ? value as number : DEFAULT_GEAR_TOOTH_SIZE, 0.2, maximum);
}

export function gearToothPitch(width: number, depth: number, teeth?: number) {
  return Math.PI * Math.max(0.01, Math.min(width, depth)) / normalizeGearTeeth(teeth);
}

export function normalizeGearToothWidth(value: number | undefined, width: number, depth: number, teeth?: number) {
  const pitch = gearToothPitch(width, depth, teeth);
  return clamp(Number.isFinite(value) ? value as number : pitch * 0.54, pitch * 0.12, pitch * 0.82);
}

/** The radius at the foot of the teeth, by the smaller of width and depth. */
function gearRootRadius(width: number, depth: number, toothSize?: number, profile?: GearHoleLimitsOptions) {
  const type = normalizeGearType(profile?.gearType);
  if (type === "worm") {
    return wormMeasures(Math.max(0.01, width), Math.max(0.01, depth), 1, profile ?? {}).minorRadius;
  }
  if (type === "wormWheel") {
    return wormWheelMeasures(Math.max(0.01, width), Math.max(0.01, depth), profile ?? {}).rootRadius;
  }
  if (type === "ratchet") {
    return ratchetGearMeasures(Math.max(0.01, width), Math.max(0.01, depth), profile ?? {}).rootRadius;
  }
  const outerRadius = Math.max(0.005, Math.min(width, depth) / 2);
  if (normalizeGearProfile(profile?.gearProfile) === "round") {
    return roundGearRootRadius(Math.max(0.01, width), Math.max(0.01, depth), profile ?? {});
  }
  if (normalizeGearProfile(profile?.gearProfile) === "involute") {
    return involuteGearMeasures(Math.max(0.01, width), Math.max(0.01, depth), profile ?? {}).rootRadius;
  }
  const normalizedToothSize = normalizeGearToothSize(toothSize, width, depth);
  return Math.max(outerRadius * 0.34, outerRadius - normalizedToothSize);
}

/** What the centre hole's limits depend on: the teeth, and the type, as a bevel gear is smaller at its top. */
export type GearHoleLimitsOptions = Partial<GearOutlineOptions & Pick<WorkplaneShape, "gearType" | "wormStarts" | "wormDiameterFactor" | "wormHand" | "wormThroated" | "ratchetToothDepth" | "ratchetDirection">>;

export function gearCenterHoleLimits(width: number, depth: number, toothSize?: number, profile?: GearHoleLimitsOptions) {
  const rootRadius = gearRootRadius(width, depth, toothSize, profile);
  // A bevel gear's teeth end smaller at the top, and the hole has to stay inside the foot of the teeth there: the
  // largest hole the field took came out through it, and the gear was no closed body. The limit lies just inside
  // that foot and not at three quarters of it, as on a straight gear, so that no hole that worked gets smaller.
  const share = normalizeGearType(profile?.gearType) === "bevel" ? Math.min(1.5, 2 * BEVEL_GEAR_TOP_SCALE * BEVEL_GEAR_HOLE_SHARE) : 1.5;
  const max = Math.max(0, rootRadius * share);
  return { min: 0, max };
}

/**
 * The gear's bore as it is cut (Discussion #2436): the centre hole within its limits, round or with the flats of a
 * motor shaft, its clearance on top as far as the limit allows; null without one. Ring gears and racks have none.
 */
export function gearShaftBore(shape: { centerHoleSize?: number; toothSize?: number } & ShaftBoreFields, width: number, depth: number, profile?: GearHoleLimitsOptions): ShaftBore | null {
  const type = normalizeGearType(profile?.gearType);
  if (type === "internal" || type === "rack") return null;
  // The tooth size as the gear has it, as the centre hole's limits have always been taken from.
  const toothSize = normalizeGearToothSize(shape.toothSize, width, depth);
  const limits = gearCenterHoleLimits(width, depth, toothSize, profile);
  const diameter = Number.isFinite(shape.centerHoleSize)
    ? clamp(shape.centerHoleSize as number, limits.min, limits.max)
    : normalizeGearCenterHoleSize(shape.centerHoleSize, width, depth, toothSize, profile);
  return shaftBore(Math.min(diameter, shaftDiameterLimit(limits.max, shape)), shape, limits.max);
}

export function normalizeGearCenterHoleSize(value: number | undefined, width: number, depth: number, toothSize?: number, profile?: GearHoleLimitsOptions) {
  const limits = gearCenterHoleLimits(width, depth, toothSize, profile);
  if (Number.isFinite(value)) return clamp(value as number, limits.min, limits.max);
  const outerRadius = Math.max(0.005, Math.min(width, depth) / 2);
  const rootRadius = gearRootRadius(width, depth, toothSize, profile);
  const defaultSize = Math.min(outerRadius * 0.4, rootRadius * 1.1);
  return clamp(defaultSize, limits.min, limits.max);
}

export function normalizeGearHelixAngle(value?: number) {
  return clamp(
    Number.isFinite(value) ? value as number : DEFAULT_GEAR_HELIX_ANGLE,
    MIN_GEAR_HELIX_ANGLE,
    MAX_GEAR_HELIX_ANGLE,
  );
}

export function normalizeGearHelixQuality(value?: number) {
  return clamp(
    Math.round(Number.isFinite(value) ? value as number : DEFAULT_GEAR_HELIX_QUALITY),
    MIN_GEAR_HELIX_QUALITY,
    MAX_GEAR_HELIX_QUALITY,
  );
}

export function gearSettings(shape: Pick<WorkplaneShape, "width" | "depth" | "teeth" | "toothSize" | "toothWidth" | "centerHoleSize" | "gearType" | "helixAngle" | "helixQuality"> & Partial<GearOutlineOptions>) {
  return {
    teeth: normalizeGearTeeth(shape.teeth),
    toothSize: normalizeGearToothSize(shape.toothSize, shape.width, shape.depth),
    toothWidth: normalizeGearToothWidth(shape.toothWidth, shape.width, shape.depth, shape.teeth),
    centerHoleSize: normalizeGearCenterHoleSize(shape.centerHoleSize, shape.width, shape.depth, shape.toothSize, shape),
    gearType: normalizeGearType(shape.gearType),
    helixAngle: normalizeGearHelixAngle(shape.helixAngle),
    helixQuality: normalizeGearHelixQuality(shape.helixQuality),
  };
}

export type GearOutlineOptions = Pick<WorkplaneShape, "teeth" | "toothSize" | "toothWidth" | "gearProfile" | "gearPressureAngle" | "gearBacklash">;

/**
 * How the ring of corners is stretched to width x depth. Straight teeth are stretched until
 * they span exactly that; involute teeth by their tip circle, so the module stays exact even
 * where no tooth tip reaches the frame (#201). Null for the straight teeth.
 */
export function involuteOutlineStretch(width: number, depth: number, options: GearOutlineOptions) {
  if (!gearUsesModule(options.gearProfile)) return null;
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  const teeth = normalizeGearTeeth(options.teeth);
  const diameter = involuteGearDiameter(involuteGearModule(safeWidth, safeDepth, teeth, options.gearProfile), teeth, options.gearProfile);
  return { x: safeWidth / diameter, z: safeDepth / diameter };
}

/**
 * Die Ecken des Zahnkranzes auf einem Ring, vor dem Strecken auf Breite x
 * Tiefe: je Zahn vier (Fuss, Kopf, Kopf, Fuss) auf der Fuss- und der
 * Kopfellipse, beim Winkel `angle` von +x nach +z. Anzeigenetz und exakter
 * Koerper (`cadProfileExtrusion.ts`) nehmen dieselben Ecken.
 */
export function gearOutlineCorners(width: number, depth: number, options: GearOutlineOptions) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  if (normalizeGearProfile(options.gearProfile) === "involute") {
    return involuteOutlineCorners(involuteGearMeasures(safeWidth, safeDepth, options));
  }
  if (normalizeGearProfile(options.gearProfile) === "round") {
    return roundWaveCorners(roundGearMeasures(safeWidth, safeDepth, options));
  }
  const teeth = normalizeGearTeeth(options.teeth);
  const toothSize = normalizeGearToothSize(options.toothSize, safeWidth, safeDepth);
  const toothFraction = normalizeGearToothWidth(options.toothWidth, safeWidth, safeDepth, teeth) / gearToothPitch(safeWidth, safeDepth, teeth);
  const outerX = safeWidth / 2;
  const outerZ = safeDepth / 2;
  const rootX = Math.max(outerX * 0.34, outerX - toothSize);
  const rootZ = Math.max(outerZ * 0.34, outerZ - toothSize);
  const toothPhases = [0.05, (1 - toothFraction) / 2, (1 + toothFraction) / 2, 0.95] as const;
  const corners: Array<{ angle: number; radiusX: number; radiusZ: number }> = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    toothPhases.forEach((phase, phaseIndex) => {
      const isOuter = phaseIndex === 1 || phaseIndex === 2;
      corners.push({ angle: ((tooth + phase) / teeth) * Math.PI * 2, radiusX: isOuter ? outerX : rootX, radiusZ: isOuter ? outerZ : rootZ });
    });
  }
  return corners;
}

type GearGeometryOptions = {
  width: number;
  depth: number;
  height: number;
  teeth?: number;
  toothSize?: number;
  toothWidth?: number;
  centerHoleSize?: number;
  gearType?: GearType;
  helixAngle?: number;
  helixQuality?: number;
  bevelHelixAngle?: number;
  ringRackHelixAngle?: number;
  ringRackHerringbone?: boolean;
  gearProfile?: GearProfile;
  gearPressureAngle?: number;
  gearBacklash?: number;
  gearRim?: number;
  wormStarts?: number;
  wormDiameterFactor?: number;
  wormHand?: ThreadHand;
  wormThroated?: boolean;
  ratchetToothDepth?: number;
  ratchetDirection?: RatchetDirection;
} & ShaftBoreFields;

/**
 * How far a helical gear's teeth turn from foot to top, in radians. Straight teeth take the
 * helix angle as that turn; involute teeth take it as the true helix angle on the pitch
 * circle (#201), so two gears with the same module and angle mesh at any size - one turned
 * the other way.
 */
export function gearHelixTwist(width: number, depth: number, height: number, options: GearOutlineOptions & Pick<WorkplaneShape, "helixAngle">) {
  const angle = THREE.MathUtils.degToRad(normalizeGearHelixAngle(options.helixAngle));
  if (!gearUsesModule(options.gearProfile)) return angle;
  const teeth = normalizeGearTeeth(options.teeth);
  const pitchRadius = (involuteGearModule(Math.max(0.01, width), Math.max(0.01, depth), teeth, options.gearProfile) * teeth) / 2;
  return (Math.max(0.01, height) * Math.tan(angle)) / pitchRadius;
}

/**
 * Triangulates a gear end cap (contour with an optional bore hole). Earcut casts a horizontal ray
 * from the hole's leftmost vertex; when a radial tooth flank (such as an even-tooth ratchet wheel)
 * lies collinear with that ray, Earcut can drop a bridge triangle (leaving open edges) or emit a
 * collinear zero-area bridge sliver whose floating-point winding sign flips cap edges. Retrying
 * with rotated 2D coordinates moves the ray off the flank without moving any 3D vertex, while
 * leaving every already-clean triangulation untouched.
 */
function triangulateGearCap(contour: THREE.Vector2[], hole: THREE.Vector2[] | null) {
  const expected = hole ? contour.length + hole.length : contour.length - 2;
  const n = contour.length;
  const stride = n + (hole ? hole.length : 0);
  const pointOf = (i: number) => (i < n ? contour[i] : hole![i - n]);
  const capIsClean = (candidate: number[][]) => {
    if (candidate.length !== expected) return false;
    const directed = new Set<number>();
    for (const [a, b, c] of candidate) {
      const pa = pointOf(a);
      const pb = pointOf(b);
      const pc = pointOf(c);
      // Match the exact winding check used when emitting cap triangles below: a flipped triangle
      // repeats a directed half-edge already used by its neighbor.
      const cross = (pb.y - pa.y) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.y - pa.y);
      const [i0, i1, i2] = cross > 0 ? [a, b, c] : [a, c, b];
      for (const [u, v] of [[i0, i1], [i1, i2], [i2, i0]]) {
        const key = u * stride + v;
        if (directed.has(key)) return false;
        directed.add(key);
      }
    }
    return true;
  };
  let faces = THREE.ShapeUtils.triangulateShape(contour, hole ? [hole] : []);
  if (capIsClean(faces)) return faces;
  for (const angle of [0.37, 1.13, 2.09]) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const turn = (points: THREE.Vector2[]) => points.map((p) => new THREE.Vector2(p.x * cos - p.y * sin, p.x * sin + p.y * cos));
    const retry = THREE.ShapeUtils.triangulateShape(turn(contour), hole ? [turn(hole)] : []);
    if (capIsClean(retry)) return retry;
    if (retry.length > faces.length) faces = retry;
  }
  return faces;
}

export function createGearGeometry({
  width,
  depth,
  height,
  teeth: requestedTeeth,
  toothSize: requestedToothSize,
  toothWidth: requestedToothWidth,
  centerHoleSize: requestedCenterHoleSize,
  gearType: requestedType,
  helixAngle: requestedHelixAngle,
  helixQuality: requestedHelixQuality,
  bevelHelixAngle: requestedBevelHelixAngle,
  ringRackHelixAngle,
  ringRackHerringbone,
  gearProfile,
  gearPressureAngle,
  gearBacklash,
  gearRim,
  wormStarts,
  wormDiameterFactor,
  wormHand,
  wormThroated,
  ratchetToothDepth,
  ratchetDirection,
  boreForm,
  boreFlat,
  boreTeeth,
  boreKeyWidth,
  boreClearance,
  boreRotation,
}: GearGeometryOptions) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  const safeHeight = Math.max(0.01, height);
  const teeth = normalizeGearTeeth(requestedTeeth);
  const type = normalizeGearType(requestedType);
  // A worm (Discussion #2603): cylindrical screw with trapezoidal rack axial profile, end chamfers and optional bore.
  if (type === "worm") {
    const measures = wormMeasures(safeWidth, safeDepth, safeHeight, { gearPressureAngle, gearBacklash, wormStarts, wormDiameterFactor, wormHand });
    const bore = gearShaftBore(
      { centerHoleSize: requestedCenterHoleSize, toothSize: requestedToothSize, boreForm, boreFlat, boreTeeth, boreKeyWidth, boreClearance, boreRotation },
      safeWidth,
      safeDepth,
      { gearType: "worm", gearPressureAngle, gearBacklash, wormStarts, wormDiameterFactor, wormHand },
    );
    const geometry = createHelicalShaftGeometry({
      major: measures.majorRadius,
      minor: measures.minorRadius,
      pitch: measures.pitch,
      height: safeHeight,
      starts: measures.starts,
      handSign: measures.hand === "left" ? 1 : -1,
      chamfer: measures.chamfer,
      profile: measures.profile,
      quality: Math.max(36, normalizeGearHelixQuality(requestedHelixQuality) * 3),
      bore,
    });
    const nominalDiameter = wormOuterDiameter(measures.module, measures.diameterFactor, measures.starts);
    const sx = safeWidth / nominalDiameter;
    const sz = safeDepth / nominalDiameter;
    if (Math.abs(sx - 1) > 1e-9 || Math.abs(sz - 1) > 1e-9) {
      geometry.scale(sx, 1, sz);
      geometry.computeBoundingBox();
    }
    return geometry;
  }
  // A worm wheel (Discussion #2603): helical involute gear at the worm's lead angle, optionally throated by a torus.
  if (type === "wormWheel") {
    const measures = wormWheelMeasures(safeWidth, safeDepth, { teeth, gearPressureAngle, gearBacklash, wormStarts, wormDiameterFactor, wormHand, wormThroated });
    const bore = gearShaftBore(
      { centerHoleSize: requestedCenterHoleSize, toothSize: requestedToothSize, boreForm, boreFlat, boreTeeth, boreKeyWidth, boreClearance, boreRotation },
      safeWidth,
      safeDepth,
      { teeth, gearType: "wormWheel", gearPressureAngle, gearBacklash, wormStarts, wormDiameterFactor, wormHand, wormThroated },
    );
    const hasCenterHole = bore !== null;
    const shapedBore = bore?.flat ? bore : null;
    const twist = wormWheelHelixTwist(measures.module, teeth, safeHeight, measures.starts, measures.diameterFactor, measures.hand);
    const stretchX = safeWidth / measures.nominalDiameter;
    const stretchZ = safeDepth / measures.nominalDiameter;
    const helixQuality = normalizeGearHelixQuality(requestedHelixQuality);
    const baseSteps = Math.max(24, helixQuality);
    const ringHeightsSet = new Set<number>();
    for (let step = 0; step < baseSteps; step += 1) ringHeightsSet.add((step / (baseSteps - 1)) * safeHeight);
    if (measures.throat) {
      // Add exact ring heights where the torus throat intersects the outer tip cylinder so the throat edge is crisp.
      const dr = measures.throat.majorRadius - measures.tipRadius;
      const under = measures.throat.minorRadius * measures.throat.minorRadius - dr * dr;
      if (under > 0) {
        const dy = Math.sqrt(under);
        if (dy > safeHeight * 1e-4 && dy < safeHeight / 2 - safeHeight * 1e-4) {
          ringHeightsSet.add(safeHeight / 2 - dy);
          ringHeightsSet.add(safeHeight / 2 + dy);
        }
      }
    }
    const ringHeights = [...ringHeightsSet].sort((a, b) => a - b).filter((y, idx, all) => idx === 0 || y - all[idx - 1] > safeHeight * 1e-6);
    const ringCount = ringHeights.length;
    const unclippedCorners = !measures.throat ? involuteOutlineCorners(measures) : null;
    const sampleCorners = unclippedCorners ?? wormWheelOutlineCorners(measures, 0, safeHeight);
    const outlineCount = sampleCorners.length;
    const boreR = bore?.radius ?? 0;
    const positions: number[] = [];
    const indices: number[] = [];
    const outerIndex = (ring: number, point: number) => ring * outlineCount * 2 + point;
    const innerIndex = (ring: number, point: number) => ring * outlineCount * 2 + outlineCount + point;
    let cachedFullCorners = unclippedCorners;
    for (let ring = 0; ring < ringCount; ring += 1) {
      const y = ringHeights[ring];
      const progress = y / safeHeight;
      const ringTwist = progress * twist;
      let ringCorners: ReturnType<typeof involuteOutlineCorners>;
      if (!measures.throat) {
        ringCorners = unclippedCorners!;
      } else {
        const limit = wormWheelThroatRadiusAt(measures.throat, y, safeHeight);
        if (!Number.isFinite(limit)) {
          if (!cachedFullCorners) cachedFullCorners = involuteOutlineCorners(measures);
          ringCorners = cachedFullCorners;
        } else {
          ringCorners = involuteOutlineCorners(measures, limit);
        }
      }
      for (const corner of ringCorners) {
        const angle = corner.angle + ringTwist;
        positions.push(Math.cos(angle) * corner.radiusX * stretchX, y, Math.sin(angle) * corner.radiusZ * stretchZ);
      }
      for (let point = 0; point < outlineCount; point += 1) {
        const angle = (point / outlineCount) * Math.PI * 2 + ringTwist;
        positions.push(Math.cos(angle) * boreR, y, Math.sin(angle) * boreR);
      }
    }
    for (let ring = 0; ring < ringCount - 1; ring += 1) {
      for (let point = 0; point < outlineCount; point += 1) {
        const next = (point + 1) % outlineCount;
        const ob = outerIndex(ring, point);
        const onb = outerIndex(ring, next);
        const ot = outerIndex(ring + 1, point);
        const ont = outerIndex(ring + 1, next);
        indices.push(ob, ot, ont, ob, ont, onb);
        if (hasCenterHole && !shapedBore) {
          const ib = innerIndex(ring, point);
          const inb = innerIndex(ring, next);
          const it = innerIndex(ring + 1, point);
          const int = innerIndex(ring + 1, next);
          indices.push(ib, inb, int, ib, int, it);
        }
      }
    }
    const topRing = ringCount - 1;
    const shapedRing = shapedBore ? shaftBoreRing(shapedBore, (2 * Math.PI) / Math.max(48, outlineCount)) : [];
    const shapedBottom = positions.length / 3;
    const shapedTop = shapedBottom + shapedRing.length;
    if (shapedBore) {
      for (const y of [0, safeHeight]) for (const point of shapedRing) positions.push(point.x, y, point.z);
      shapedRing.forEach((_, point) => {
        const next = (point + 1) % shapedRing.length;
        indices.push(shapedBottom + point, shapedBottom + next, shapedTop + next, shapedBottom + point, shapedTop + next, shapedTop + point);
      });
    }
    for (const [ring, up] of [[0, false], [topRing, true]] as const) {
      const at = (index: number) => new THREE.Vector2(positions[index * 3], positions[index * 3 + 2]);
      const contour = Array.from({ length: outlineCount }, (_, point) => at(outerIndex(ring, point)));
      const holeCount = shapedBore ? shapedRing.length : outlineCount;
      const holeIndex = (point: number) => (shapedBore ? (ring === 0 ? shapedBottom : shapedTop) + point : innerIndex(ring, point));
      const hole = hasCenterHole ? Array.from({ length: holeCount }, (_, point) => at(holeIndex(point))) : null;
      const vertex = (index: number) => (index < outlineCount ? outerIndex(ring, index) : holeIndex(index - outlineCount));
      for (const [a, b, c] of triangulateGearCap(contour, hole)) {
        const pa = a < outlineCount ? contour[a] : hole![a - outlineCount];
        const pb = b < outlineCount ? contour[b] : hole![b - outlineCount];
        const pc = c < outlineCount ? contour[c] : hole![c - outlineCount];
        const facesUp = (pb.y - pa.y) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.y - pa.y) > 0;
        indices.push(vertex(a), ...(facesUp === up ? [vertex(b), vertex(c)] : [vertex(c), vertex(b)]));
      }
    }
    const indexed = new THREE.BufferGeometry();
    indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    indexed.setIndex(indices);
    const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
    indexed.dispose();
    geometry.computeBoundingBox();
    return geometry;
  }
  // A ring gear (#201): its rim's circle round the teeth of a gear turned inside out, both stretched to width x depth.
  // A ring gear or a rack whose teeth run at a slant (Discussion #1627), helical or herringbone.
  const slanted = ringRackIsHelical({ gearType: type, ringRackHelixAngle });
  const herringboneRingRack = slanted && ringRackHerringbone === true;
  if (type === "internal") {
    const { corners, rimRadius, stretch, module } = internalGearOutline(safeWidth, safeDepth, { teeth, gearProfile, gearPressureAngle, gearBacklash, gearRim });
    const inner = corners.map((corner) => ({ x: Math.cos(corner.angle) * corner.radiusX * stretch.x, z: Math.sin(corner.angle) * corner.radiusZ * stretch.z }));
    const sides = Math.max(72, teeth * 6);
    const rim = Array.from({ length: sides }, (_, side) => {
      const angle = (side / sides) * Math.PI * 2;
      return { x: Math.cos(angle) * rimRadius * stretch.x, z: Math.sin(angle) * rimRadius * stretch.z };
    });
    if (!slanted) return extrudeOutline(rim, [inner], safeHeight);
    const quality = normalizeGearHelixQuality(requestedHelixQuality);
    // Herringbone teeth need a level exactly in the middle, where they turn back.
    const levels = herringboneRingRack ? quality + (quality % 2 === 0 ? 1 : 0) : quality;
    const twist = ringGearHelixTwist(module, teeth, safeHeight, ringRackHelixAngle);
    return loftOutlineSlabs([slantedRingLevels(rim, corners, stretch, safeHeight, twist, herringboneRingRack, levels)]);
  }
  // A rack (#201): a bar with teeth along one side.
  if (type === "rack") {
    const measures = rackMeasures(safeWidth, safeDepth, { teeth, gearProfile, gearPressureAngle, gearBacklash });
    if (!slanted) return extrudeOutline(rackOutlinePoints(measures), [], safeHeight);
    const travel = rackHelixTravel(safeHeight, ringRackHelixAngle);
    // Face by face where that closes up, which it does but for a mishap of rounding; slab by slab otherwise.
    return slantedRackGeometry(measures, safeHeight, travel, herringboneRingRack) ?? loftOutlineSlabs(slantedRackSlabs(measures, safeHeight, travel, herringboneRingRack));
  }
  const isRatchet = type === "ratchet";
  const profile: GearOutlineOptions = { teeth, toothSize: requestedToothSize, toothWidth: requestedToothWidth, gearProfile: isRatchet ? "simple" : gearProfile, gearPressureAngle, gearBacklash };
  const corners = isRatchet
    ? ratchetOutlineCorners(safeWidth, safeDepth, { teeth, ratchetToothDepth, ratchetDirection })
    : gearOutlineCorners(safeWidth, safeDepth, profile);
  const involute = isRatchet ? null : involuteOutlineStretch(safeWidth, safeDepth, profile);
  // Round, or with the flats of a motor shaft (Discussion #2436), the clearance included.
  const bore = gearShaftBore(
    { centerHoleSize: requestedCenterHoleSize, toothSize: requestedToothSize, boreForm, boreFlat, boreTeeth, boreKeyWidth, boreClearance, boreRotation },
    safeWidth,
    safeDepth,
    { ...profile, gearType: requestedType, ratchetToothDepth, ratchetDirection },
  );
  const hasCenterHole = bore !== null;
  // A bore with flats is straight and its own ring: it does not turn with the teeth, and its corners are not theirs.
  const shapedBore = bore?.flat ? bore : null;
  const gearType = normalizeGearType(requestedType);
  const helixQuality = normalizeGearHelixQuality(requestedHelixQuality);
  const outlineCount = corners.length;
  const herringbone = gearType === "herringbone";
  // A herringbone gear has a ring exactly in the middle, where the teeth turn round.
  // A spiral bevel gear (Discussion #1299) turns its teeth while they taper, in as many rings as a helical gear.
  const spiralBevel = gearType === "bevel" && bevelGearIsSpiral(requestedBevelHelixAngle);
  const ringCount = herringbone ? helixQuality + (helixQuality % 2 === 0 ? 1 : 0) : gearType === "helical" || spiralBevel ? helixQuality : 2;
  const twist = gearTypeHasHelix(gearType)
    ? gearHelixTwist(safeWidth, safeDepth, safeHeight, { ...profile, helixAngle: requestedHelixAngle })
    : spiralBevel ? gearHelixTwist(safeWidth, safeDepth, safeHeight, { ...profile, helixAngle: requestedBevelHelixAngle }) : 0;
  const topScale = gearType === "bevel" ? BEVEL_GEAR_TOP_SCALE : 1;
  const boreX = bore?.radius ?? 0;
  const boreZ = bore?.radius ?? 0;
  const positions: number[] = [];
  const indices: number[] = [];

  const outerIndex = (ring: number, point: number) => ring * outlineCount * 2 + point;
  const innerIndex = (ring: number, point: number) => ring * outlineCount * 2 + outlineCount + point;

  for (let ring = 0; ring < ringCount; ring += 1) {
    const progress = ring / (ringCount - 1);
    const y = progress * safeHeight;
    // Each half of a herringbone gear is a helical gear of half the height: the teeth turn half the
    // twist up to the middle and back to where they began at the top.
    const ringTwist = herringbone ? (twist / 2) * (1 - Math.abs(2 * progress - 1)) : progress * twist;
    const scale = 1 + (topScale - 1) * progress;

    for (const corner of corners) {
      const angle = corner.angle + ringTwist;
      positions.push(Math.cos(angle) * corner.radiusX * scale, y, Math.sin(angle) * corner.radiusZ * scale);
    }

    for (let point = 0; point < outlineCount; point += 1) {
      // The bore turns with the ring, so every point of it stays under the tooth corner it is joined to at the ends.
      const angle = (point / outlineCount) * Math.PI * 2 + ringTwist;
      positions.push(Math.cos(angle) * boreX, y, Math.sin(angle) * boreZ);
    }
  }

  let outlineMinX = Number.POSITIVE_INFINITY;
  let outlineMaxX = Number.NEGATIVE_INFINITY;
  let outlineMinZ = Number.POSITIVE_INFINITY;
  let outlineMaxZ = Number.NEGATIVE_INFINITY;
  for (let ring = 0; ring < ringCount; ring += 1) {
    for (let point = 0; point < outlineCount; point += 1) {
      const offset = outerIndex(ring, point) * 3;
      outlineMinX = Math.min(outlineMinX, positions[offset]);
      outlineMaxX = Math.max(outlineMaxX, positions[offset]);
      outlineMinZ = Math.min(outlineMinZ, positions[offset + 2]);
      outlineMaxZ = Math.max(outlineMaxZ, positions[offset + 2]);
    }
  }
  const outlineScaleX = isRatchet ? 1 : involute ? involute.x : safeWidth / Math.max(Number.EPSILON, outlineMaxX - outlineMinX);
  const outlineScaleZ = isRatchet ? 1 : involute ? involute.z : safeDepth / Math.max(Number.EPSILON, outlineMaxZ - outlineMinZ);
  for (let ring = 0; ring < ringCount; ring += 1) {
    for (let point = 0; point < outlineCount; point += 1) {
      const offset = outerIndex(ring, point) * 3;
      positions[offset] *= outlineScaleX;
      positions[offset + 2] *= outlineScaleZ;
    }
  }

  for (let ring = 0; ring < ringCount - 1; ring += 1) {
    for (let point = 0; point < outlineCount; point += 1) {
      const next = (point + 1) % outlineCount;
      const outerBottom = outerIndex(ring, point);
      const outerNextBottom = outerIndex(ring, next);
      const outerTop = outerIndex(ring + 1, point);
      const outerNextTop = outerIndex(ring + 1, next);
      indices.push(outerBottom, outerTop, outerNextTop, outerBottom, outerNextTop, outerNextBottom);

      if (hasCenterHole && !shapedBore) {
        const innerBottom = innerIndex(ring, point);
        const innerNextBottom = innerIndex(ring, next);
        const innerTop = innerIndex(ring + 1, point);
        const innerNextTop = innerIndex(ring + 1, next);
        indices.push(innerBottom, innerNextBottom, innerNextTop, innerBottom, innerNextTop, innerTop);
      }
    }
  }

  const topRing = ringCount - 1;
  // A bore with flats: its ring at the foot and at the top, after all the rings, and its straight wall between them.
  const shapedRing = shapedBore ? shaftBoreRing(shapedBore, (2 * Math.PI) / Math.max(48, outlineCount)) : [];
  const shapedBottom = positions.length / 3;
  const shapedTop = shapedBottom + shapedRing.length;
  if (shapedBore) {
    for (const y of [0, safeHeight]) for (const point of shapedRing) positions.push(point.x, y, point.z);
    shapedRing.forEach((_, point) => {
      const next = (point + 1) % shapedRing.length;
      indices.push(shapedBottom + point, shapedBottom + next, shapedTop + next, shapedBottom + point, shapedTop + next, shapedTop + point);
    });
  }
  // Involute teeth have many corners close together, some straight above each other below
  // the base circle: a fan of spokes from the bore would fold over or lose its area there,
  // and the edge lines drew every spoke. Each end is filled as an outline with a hole.
  // A bore with flats is filled round the same way.
  if (involute || shapedBore || isRatchet) {
    for (const [ring, up] of [[0, false], [topRing, true]] as const) {
      const at = (index: number) => new THREE.Vector2(positions[index * 3], positions[index * 3 + 2]);
      const contour = Array.from({ length: outlineCount }, (_, point) => at(outerIndex(ring, point)));
      const holeCount = shapedBore ? shapedRing.length : outlineCount;
      const holeIndex = (point: number) => (shapedBore ? (ring === 0 ? shapedBottom : shapedTop) + point : innerIndex(ring, point));
      const hole = hasCenterHole ? Array.from({ length: holeCount }, (_, point) => at(holeIndex(point))) : null;
      const vertex = (index: number) => (index < outlineCount ? outerIndex(ring, index) : holeIndex(index - outlineCount));
      for (const [a, b, c] of triangulateGearCap(contour, hole)) {
        const pa = a < outlineCount ? contour[a] : hole![a - outlineCount];
        const pb = b < outlineCount ? contour[b] : hole![b - outlineCount];
        const pc = c < outlineCount ? contour[c] : hole![c - outlineCount];
        // The y of (b - a) x (c - a), with x/z as here: positive faces up.
        const facesUp = (pb.y - pa.y) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.y - pa.y) > 0;
        indices.push(vertex(a), ...(facesUp === up ? [vertex(b), vertex(c)] : [vertex(c), vertex(b)]));
      }
    }
  }
  for (let point = 0; point < outlineCount && !involute && !shapedBore && !isRatchet; point += 1) {
    const next = (point + 1) % outlineCount;
    const bottomOuter = outerIndex(0, point);
    const bottomOuterNext = outerIndex(0, next);
    const bottomInner = innerIndex(0, point);
    const bottomInnerNext = innerIndex(0, next);
    if (hasCenterHole) {
      indices.push(bottomOuter, bottomOuterNext, bottomInnerNext, bottomOuter, bottomInnerNext, bottomInner);
    } else {
      indices.push(bottomOuter, bottomOuterNext, innerIndex(0, 0));
    }

    const topOuter = outerIndex(topRing, point);
    const topOuterNext = outerIndex(topRing, next);
    const topInner = innerIndex(topRing, point);
    const topInnerNext = innerIndex(topRing, next);
    if (hasCenterHole) {
      indices.push(topOuter, topInner, topInnerNext, topOuter, topInnerNext, topOuterNext);
    } else {
      indices.push(topOuter, innerIndex(topRing, 0), topOuterNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
