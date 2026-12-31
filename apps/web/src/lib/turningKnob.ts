import * as THREE from "three";
import type { CadModifierProfileLoop, CadModifierProfileSegment } from "@/lib/cadModifierTypes";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { roundToothArcs } from "@/lib/gearGeometry";
import { MIN_KNURL_PITCH, maxRoundKnurlDepth, roundKnurlWave } from "@/lib/knurlGeometry";
import { nutPocketMeasures } from "@/lib/nutPocketSizes";
import { metricClearanceHoleDiameter, type MetricScrewHoleSize } from "@/lib/screwHoleSizes";
import {
  normalizeBoreClearance,
  normalizeBoreFlat,
  normalizeBoreRotation,
  normalizeBoreTeeth,
  normalizeShaftBoreForm,
  shaftBore,
  shaftBoreReach,
  shaftBoreRing,
  normalizeBoreKeyWidth,
  type ShaftBore,
  type ShaftBoreFields,
} from "@/lib/shaftBore";
import { CUSTOM_THREAD_INSERT, THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import {
  DEFAULT_TURNING_KNOB_ARM_TIP_WIDTH,
  DEFAULT_TURNING_KNOB_ARM_WIDTH,
  DEFAULT_TURNING_KNOB_CHAMFER,
  DEFAULT_TURNING_KNOB_COLLAR_DIAMETER,
  DEFAULT_TURNING_KNOB_COLLAR_HEIGHT,
  DEFAULT_TURNING_KNOB_DIAMETER,
  DEFAULT_TURNING_KNOB_FLUTES,
  DEFAULT_TURNING_KNOB_FLUTE_DEPTH,
  DEFAULT_TURNING_KNOB_HEIGHT,
  DEFAULT_TURNING_KNOB_HOLE_DEPTH,
  DEFAULT_TURNING_KNOB_HOLE_DIAMETER,
  DEFAULT_TURNING_KNOB_HUB_DIAMETER,
  DEFAULT_TURNING_KNOB_LOBES,
  DEFAULT_TURNING_KNOB_NOTCH_DEPTH,
  DEFAULT_TURNING_KNOB_POCKET_ROOM,
  DEFAULT_TURNING_KNOB_POINTER_LENGTH,
  DEFAULT_TURNING_KNOB_TIP_RADIUS,
  DEFAULT_TURNING_KNOB_WING_LENGTH,
  TURNING_KNOB_COLLAR_LEDGE,
  TURNING_KNOB_INSERT_EXTRA_DEPTH,
  TURNING_KNOB_MAX_DIAMETER,
  TURNING_KNOB_MAX_FLUTES,
  TURNING_KNOB_MAX_HEIGHT,
  TURNING_KNOB_MAX_LOBES,
  TURNING_KNOB_MAX_POCKET_ROOM,
  TURNING_KNOB_MIN_FLOOR,
  TURNING_KNOB_MIN_FLUTES,
  TURNING_KNOB_MIN_FLUTE_DEPTH,
  TURNING_KNOB_MIN_GRIP_HEIGHT,
  TURNING_KNOB_MIN_LOBES,
  TURNING_KNOB_MIN_STAR_NECK,
  TURNING_KNOB_MIN_STAR_NOTCH_RADIUS,
  TURNING_KNOB_MIN_STAR_TIP_GAP,
  TURNING_KNOB_MIN_TIP_RADIUS,
  TURNING_KNOB_MIN_WALL,
  TURNING_KNOB_OPENING_RING,
  normalizeTurningKnobCenter,
  normalizeTurningKnobGrip,
  normalizeTurningKnobHexSize,
  normalizeTurningKnobInsertSize,
  normalizeTurningKnobPocketSide,
  validateTurningKnobMcpParams,
  type TurningKnobCenter,
  type TurningKnobGrip,
  type TurningKnobHexSize,
  type TurningKnobPocketSide,
} from "@/lib/turningKnobSettings";
import type { WorkplaneShape } from "@/types/layerling";

export * from "@/lib/turningKnobSettings";

/*
 * Turning knob (Discussion #3116): a grip without a printed thread that takes a bought hex bolt head or nut,
 * a heat-set threaded insert, a motor/control shaft, a plain round hole, or stays solid.
 *
 * Frame: y up, the grip stands on the plate at y = 0, the collar is on top (y = gripHeight..totalHeight).
 * The collar side is the side that faces the workpiece, so the knob prints upright without supports.
 * The body fills its bounding box [-width/2, width/2] x [0, totalHeight] x [-depth/2, depth/2] exactly;
 * for odd lobe counts and pointers the centre axis lies at (axisX, axisZ) != (0, 0) in local coordinates.
 *
 * Conflict resolution chain (one fixed order for inspector, saved files, MCP and handle drags):
 *   centre at its widest (hex across corners / insert d3 / shaft bore outer / round diameter)
 *     + 2 * 1.2 mm wall
 *     <= collar diameter (when collarHeight > 0)
 *     and collar diameter + 2 * (chamfer + 0.3 mm ledge) <= narrowest place of the grip
 *     (star root circle / wing & pointer hub / flute foot)
 *   Without a collar, each grip end that has an opening keeps at least a 0.4 mm flat ring between the
 *   chamfer and the opening.
 *   For height:
 *     pocket or blind hole depth + 0.8 mm floor <= totalHeight (= gripHeight + collarHeight).
 *
 * A larger centre makes the collar and then the grip grow as far as needed (for a star, the root grows by
 * enlarging the outer diameter while keeping lobes, notch depth and tip radius where possible). Making the
 * grip or collar smaller stops at that limit; making the collar wider stops at the ledge limit; the centre
 * never shrinks by itself and no wall is cut through. The requested chamfer is kept unless its own geometric
 * limit (outline radius, half grip height, or opening flat ring) cuts it.
 *
 * Scaling by percent and stretched groups (same rule as the pulley's bore):
 *   The centre (hex pocket, insert hole, shaft bore, round hole) holds bought hardware and never scales.
 *   Outer grip and collar measures scale with the box and pass through `turningKnobPlan`, keeping all minimum
 *   walls and floors intact.
 */

export type TurningKnobFields = ShaftBoreFields & {
  height?: number;
  turningKnobGrip?: TurningKnobGrip;
  turningKnobDiameter?: number;
  turningKnobLobes?: number;
  turningKnobNotchDepth?: number;
  turningKnobTipRadius?: number;
  turningKnobLength?: number;
  turningKnobHubDiameter?: number;
  turningKnobArmWidth?: number;
  turningKnobArmTipWidth?: number;
  turningKnobFlutes?: number;
  turningKnobFluteDepth?: number;
  turningKnobCollarHeight?: number;
  turningKnobCollarDiameter?: number;
  turningKnobChamfer?: number;
  turningKnobCenter?: TurningKnobCenter;
  turningKnobHexSize?: TurningKnobHexSize;
  turningKnobHexAcrossFlats?: number;
  turningKnobHexHoleDiameter?: number;
  turningKnobPocketDepth?: number;
  turningKnobPocketSide?: TurningKnobPocketSide;
  turningKnobPocketRoom?: number;
  turningKnobInsertSize?: string;
  turningKnobInsertDiameter?: number;
  turningKnobInsertLength?: number;
  turningKnobHoleDepth?: number;
  centerHoleSize?: number;
};

export const TURNING_KNOB_KEYS: ReadonlyArray<keyof TurningKnobFields> = [
  "turningKnobGrip",
  "turningKnobDiameter",
  "turningKnobLobes",
  "turningKnobNotchDepth",
  "turningKnobTipRadius",
  "turningKnobLength",
  "turningKnobHubDiameter",
  "turningKnobArmWidth",
  "turningKnobArmTipWidth",
  "turningKnobFlutes",
  "turningKnobFluteDepth",
  "turningKnobCollarHeight",
  "turningKnobCollarDiameter",
  "turningKnobChamfer",
  "turningKnobCenter",
  "turningKnobHexSize",
  "turningKnobHexAcrossFlats",
  "turningKnobHexHoleDiameter",
  "turningKnobPocketDepth",
  "turningKnobPocketSide",
  "turningKnobPocketRoom",
  "turningKnobInsertSize",
  "turningKnobInsertDiameter",
  "turningKnobInsertLength",
  "turningKnobHoleDepth",
  "centerHoleSize",
  "boreForm",
  "boreFlat",
  "boreTeeth",
  "boreKeyWidth",
  "boreClearance",
  "boreRotation",
];

type Vec2 = { x: number; z: number };

export type StarGeometry = {
  outerRadius: number;
  rootRadius: number;
  lobes: number;
  tipRadius: number;
  notchCenterDistance: number;
  notchRadius: number;
};

export type WingGeometry = {
  double: boolean;
  hubRadius: number;
  tipCenterX: number;
  tipRadius: number;
  armHalfWidth: number;
  filletRadius: number;
  /** Upper flank unit direction from hub towards tip. */
  flankDir: Vec2;
  /** Upper flank outward unit normal. */
  flankNormal: Vec2;
  /** Upper flank line offset: p . flankNormal = flankOffset. */
  flankOffset: number;
  /** Fillet centre for upper-right (+x, +z) junction. */
  filletCenter: Vec2;
  /** Tangent point on hub for upper-right junction. */
  hubTangent: Vec2;
  /** Tangent point on flank for upper-right junction. */
  flankTangent: Vec2;
  /** Tangent point on tip circle for upper-right junction. */
  tipTangent: Vec2;
};

export type TurningKnobLimits = {
  minDiameter: number;
  maxDiameter: number;
  minNotchDepth: number;
  maxNotchDepth: number;
  minTipRadius: number;
  maxTipRadius: number;
  minLength: number;
  maxLength: number;
  minHubDiameter: number;
  maxHubDiameter: number;
  minArmWidth: number;
  maxArmWidth: number;
  minArmTipWidth: number;
  maxArmTipWidth: number;
  minFlutes: number;
  maxFlutes: number;
  minFluteDepth: number;
  maxFluteDepth: number;
  minCollarDiameter: number;
  maxCollarDiameter: number;
  minHeight: number;
  maxHeight: number;
  maxChamfer: number;
  maxHoleDepth: number;
  maxPocketDepth: number;
};

export type TurningKnobPlan = {
  grip: TurningKnobGrip;
  diameter: number;
  lobes: number;
  notchDepth: number;
  tipRadius: number;
  length: number;
  hubDiameter: number;
  armWidth: number;
  armTipWidth: number;
  flutes: number;
  fluteDepth: number;
  gripHeight: number;
  collarHeight: number;
  totalHeight: number;
  collarDiameter: number;
  chamfer: number;
  gripTopChamfer: number;
  collarChamfer: number;
  gripNarrowestDiameter: number;
  center: TurningKnobCenter;
  hexSize: TurningKnobHexSize;
  hexAcrossFlats: number;
  hexPocketAcrossFlats: number;
  hexPocketAcrossCorners: number;
  hexHoleDiameter: number;
  pocketDepth: number;
  pocketSide: TurningKnobPocketSide;
  pocketRoom: number;
  insertSize: string;
  insertDiameter: number;
  insertLength: number;
  insertHoleDepth: number;
  centerHoleSize: number;
  holeDepth: number;
  shaftBore: ShaftBore | null;
  boreForm: ShaftBoreFields["boreForm"];
  boreFlat: number;
  boreTeeth: number;
  boreKeyWidth: number;
  boreClearance: number;
  boreRotation: number;
  /** Widest diameter of the centre cavity (hex across corners, insert d3, shaft bore 2*r, round d, or 0). */
  centerMaxDiameter: number;
  /** Minimum diameter around the centre: centerMaxDiameter + 2 * 1.2 mm (or 0 when none). */
  minCollarDiameter: number;
  /** Exact bounding box width (X) and depth (Z). */
  width: number;
  depth: number;
  /** Local coordinates of the centre axis in the centered bounding-box frame. */
  axisX: number;
  axisZ: number;
  star: StarGeometry | null;
  wing: WingGeometry | null;
  limits: TurningKnobLimits;
};

const round4 = (value: number) => Math.round(value * 10000) / 10000;
// Not imported from workplaneShapes: it reaches this file through pulleyGeometry, and a circle of imports
// leaves constants undefined in the CAD worker.
const cleanNearZero = (value: number) => (Math.abs(value) < 0.005 ? 0 : value);
const mirrorSign = (value?: boolean) => (value ? -1 : 1);
const ceil4 = (value: number) => Math.ceil(value * 10000 - 1e-9) / 10000;
const floor4 = (value: number) => Math.floor(value * 10000 + 1e-9) / 10000;
const finite = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Minimum gap between neighbouring convex lobe arcs and narrowest neck width of a lobe
 * (measured only on the arc spans that actually appear in the outline), at the given inward `inset`.
 */
export function starClearances(star: StarGeometry, inset = 0): { tipGap: number; neck: number } {
  const { outerRadius: R, lobes: n, tipRadius: t, notchCenterDistance: D, notchRadius: rho } = star;
  const alpha = Math.PI / n;
  const c = R - t;
  const tEff = t - inset;
  const rhoEff = rho + inset;
  const beta = Math.atan2(D * Math.sin(alpha), D * Math.cos(alpha) - c);
  const tipGap = beta >= alpha + Math.PI / 2
    ? 2 * (c * Math.sin(alpha) - tEff)
    : 2 * (c * Math.sin(alpha) - tEff * Math.sin(beta - alpha));
  const neck = beta >= Math.PI / 2
    ? 2 * (D * Math.sin(alpha) - rhoEff)
    : 2 * (tEff * Math.sin(beta));
  return { tipGap, neck };
}

/**
 * Star knob concave notch geometry for outer radius R, root radius r = R - notchDepth, lobes n, tip radius t.
 * Returns null if the tangent circle does not exist, the concave radius is < minNotchRadius,
 * neighbouring tips come closer than TURNING_KNOB_MIN_STAR_TIP_GAP, or a lobe neck is narrower than TURNING_KNOB_MIN_STAR_NECK.
 */
export function solveStarNotch(R: number, r: number, n: number, t: number, minNotchRadius = TURNING_KNOB_MIN_STAR_NOTCH_RADIUS): StarGeometry | null {
  if (!(R > 0 && r > 0 && r < R && t >= TURNING_KNOB_MIN_TIP_RADIUS && t < R - 0.1 && n >= TURNING_KNOB_MIN_LOBES)) return null;
  const cosAlpha = Math.cos(Math.PI / n);
  const rmT = R - t;
  const rMinusT = r - t;
  const den = rmT * cosAlpha - rMinusT;
  if (!(den > 1e-4)) return null;
  const D = (rmT * rmT - rMinusT * rMinusT) / (2 * den);
  const rho = D - r;
  if (!(rho >= minNotchRadius - 1e-9) || !Number.isFinite(D) || D > 1e5) return null;
  const disc = rmT * rmT + r * r - 2 * rmT * r * cosAlpha - t * t;
  if (!(disc > 0)) return null;
  const candidate: StarGeometry = { outerRadius: R, rootRadius: r, lobes: n, tipRadius: t, notchCenterDistance: D, notchRadius: rho };
  const { tipGap, neck } = starClearances(candidate, 0);
  if (tipGap < TURNING_KNOB_MIN_STAR_TIP_GAP - 1e-6) return null;
  if (neck < TURNING_KNOB_MIN_STAR_NECK - 1e-6) return null;
  return candidate;
}

/**
 * Unchecked star circle solution (ignoring tip-gap and neck limits) used internally to bracket bounds.
 */
function rawStarNotch(R: number, r: number, n: number, t: number): StarGeometry | null {
  if (!(R > 0 && r > 0 && r < R && t >= TURNING_KNOB_MIN_TIP_RADIUS && t < R - 0.1 && n >= TURNING_KNOB_MIN_LOBES)) return null;
  const cosAlpha = Math.cos(Math.PI / n);
  const rmT = R - t;
  const rMinusT = r - t;
  const den = rmT * cosAlpha - rMinusT;
  if (!(den > 1e-4)) return null;
  const D = (rmT * rmT - rMinusT * rMinusT) / (2 * den);
  const rho = D - r;
  if (!(rho >= TURNING_KNOB_MIN_STAR_NOTCH_RADIUS - 1e-9) || !Number.isFinite(D) || D > 1e5) return null;
  const disc = rmT * rmT + r * r - 2 * rmT * r * cosAlpha - t * t;
  if (!(disc > 0)) return null;
  return { outerRadius: R, rootRadius: r, lobes: n, tipRadius: t, notchCenterDistance: D, notchRadius: rho };
}

/**
 * Valid tipRadius bounds [min, max] for a star knob of outer radius R, root radius r, and n lobes,
 * enforcing den > 0, concave radius >= minNotchRadius, tip gap >= 0.5 mm, and lobe neck >= 2 mm.
 */
export function starTipRadiusBounds(R: number, r: number, n: number, minNotchRadius = TURNING_KNOB_MIN_STAR_NOTCH_RADIUS): { min: number; max: number } {
  const cosAlpha = Math.cos(Math.PI / n);
  const oneMinusCos = 1 - cosAlpha;
  const minFromDen = (r - R * cosAlpha) / oneMinusCos + 0.05;
  const num = R * R + r * r - 2 * R * r * cosAlpha - 2 * minNotchRadius * (R * cosAlpha - r);
  const den = 2 * (R - r * cosAlpha + minNotchRadius * oneMinusCos);
  const maxFromRho = den > 1e-9 ? num / den : 0;
  const maxFromR = R - 0.5;
  let lo = Math.max(TURNING_KNOB_MIN_TIP_RADIUS, minFromDen);
  let hi = Math.min(maxFromRho, maxFromR);
  if (lo > hi) return { min: lo, max: hi };

  // Neck width increases monotonically with t: tighten `lo` until neck >= TURNING_KNOB_MIN_STAR_NECK.
  const neckAt = (t: number) => {
    const s = rawStarNotch(R, r, n, t);
    return s ? starClearances(s, 0).neck : -Infinity;
  };
  if (neckAt(hi) < TURNING_KNOB_MIN_STAR_NECK) return { min: hi + 1, max: hi };
  if (neckAt(lo) < TURNING_KNOB_MIN_STAR_NECK) {
    let a = lo;
    let b = hi;
    for (let i = 0; i < 28; i += 1) {
      const mid = (a + b) / 2;
      if (neckAt(mid) >= TURNING_KNOB_MIN_STAR_NECK) b = mid;
      else a = mid;
    }
    lo = b;
  }

  // Tip gap decreases monotonically with t: tighten `hi` until tipGap >= TURNING_KNOB_MIN_STAR_TIP_GAP.
  const gapAt = (t: number) => {
    const s = rawStarNotch(R, r, n, t);
    return s ? starClearances(s, 0).tipGap : -Infinity;
  };
  if (gapAt(lo) < TURNING_KNOB_MIN_STAR_TIP_GAP) return { min: lo, max: lo - 1 };
  if (gapAt(hi) < TURNING_KNOB_MIN_STAR_TIP_GAP) {
    let a = lo;
    let b = hi;
    for (let i = 0; i < 28; i += 1) {
      const mid = (a + b) / 2;
      if (gapAt(mid) >= TURNING_KNOB_MIN_STAR_TIP_GAP) a = mid;
      else b = mid;
    }
    hi = a;
  }

  return { min: lo, max: hi };
}

/**
 * Valid notchDepth bounds [min, max] for a star knob of outer radius R, n lobes, tip radius t,
 * and minimum root radius minRoot.
 */
export function starNotchDepthBounds(R: number, n: number, t: number, minRoot: number): { min: number; max: number } {
  const cosAlpha = Math.cos(Math.PI / n);
  const minFromDen = Math.max(0.5, (R - t) * (1 - cosAlpha) + 0.15);
  const rawMax = Math.max(minFromDen, R - minRoot);
  if (solveStarNotch(R, R - minFromDen, n, t) === null) {
    return { min: minFromDen, max: rawMax };
  }
  if (solveStarNotch(R, R - rawMax, n, t) !== null) {
    return { min: minFromDen, max: rawMax };
  }
  // Deepening the notch narrows both the lobe neck and the tip gap: bisect the deepest valid notch.
  let lo = minFromDen;
  let hi = rawMax;
  for (let i = 0; i < 28; i += 1) {
    const mid = (lo + hi) / 2;
    if (solveStarNotch(R, R - mid, n, t) !== null) lo = mid;
    else hi = mid;
  }
  return { min: minFromDen, max: lo };
}

/**
 * Wing / pointer exact tangent-arc geometry: hub circle (0, 0, R_h), tip circle (x_tip, 0, r_tip),
 * straight flanks tangent to the tip circle and meeting the hub at half-width w_0 with a tangent fillet r_f.
 */
function solveWingGeometry(double: boolean, hubDiameter: number, length: number, armWidth: number, armTipWidth: number): WingGeometry {
  const hubRadius = hubDiameter / 2;
  const tipRadius = Math.max(0.5, Math.min(armTipWidth / 2, armWidth / 2, hubRadius - 0.25));
  const armHalfWidth = Math.max(tipRadius, Math.min(armWidth / 2, hubRadius - 0.25));
  const tipCenterX = double ? Math.max(hubRadius + 0.5, length / 2 - tipRadius) : Math.max(hubRadius + 0.5, length - hubRadius - tipRadius);

  // Upper un-filleted junction point on the hub circle.
  const xHub = Math.sqrt(Math.max(0, hubRadius * hubRadius - armHalfWidth * armHalfWidth));
  const p0: Vec2 = { x: xHub, z: armHalfWidth };
  const dx = tipCenterX - p0.x;
  const dz = -p0.z;
  const dist = Math.hypot(dx, dz);
  const phi = Math.atan2(dz, dx);
  const delta = Math.asin(Math.min(0.999, tipRadius / Math.max(dist, tipRadius + 1e-4)));
  const flankDir: Vec2 = { x: Math.cos(phi + delta), z: Math.sin(phi + delta) };
  // Outward normal for upper flank (+z side): rotate flankDir by +90 deg -> (-z, x).
  const flankNormal: Vec2 = { x: -flankDir.z, z: flankDir.x };
  const flankOffset = p0.x * flankNormal.x + p0.z * flankNormal.z;
  const tipTangent: Vec2 = { x: tipCenterX + tipRadius * flankNormal.x, z: tipRadius * flankNormal.z };
  const tipAlong = tipTangent.x * flankDir.x + tipTangent.z * flankDir.z;

  // Choose the largest valid fillet radius up to the target (25% of hubRadius, capped at 4 mm).
  const targetFillet = Math.min(4, Math.max(0.5, hubRadius * 0.25));
  const evalFillet = (rf: number) => {
    const a = flankOffset + rf;
    const hyp = hubRadius + rf;
    const under = hyp * hyp - a * a;
    if (under <= 1e-8) return null;
    const s = Math.sqrt(under);
    const center: Vec2 = { x: a * flankNormal.x + s * flankDir.x, z: a * flankNormal.z + s * flankDir.z };
    const hubTangent: Vec2 = { x: (hubRadius / hyp) * center.x, z: (hubRadius / hyp) * center.z };
    const flankTangent: Vec2 = { x: center.x - rf * flankNormal.x, z: center.z - rf * flankNormal.z };
    // Must stay before tipTangent along the flank, and for wing must not cross x = 0 on the hub.
    if (s >= tipAlong - 0.1) return null;
    if (double && hubTangent.x <= 0.15) return null;
    if (!double && hubTangent.x <= -hubRadius + 0.15) return null;
    return { rf, center, hubTangent, flankTangent };
  };

  let chosen = evalFillet(targetFillet);
  if (!chosen) {
    let lo = 0.2;
    let hi = targetFillet;
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) / 2;
      const res = evalFillet(mid);
      if (res) {
        chosen = res;
        lo = mid;
      } else {
        hi = mid;
      }
    }
  }
  if (!chosen) {
    // Fallback tiny fillet if arm is extremely short.
    chosen = evalFillet(0.05) ?? {
      rf: 0,
      center: p0,
      hubTangent: p0,
      flankTangent: p0,
    };
  }

  return {
    double,
    hubRadius,
    tipCenterX,
    tipRadius,
    armHalfWidth,
    filletRadius: chosen.rf,
    flankDir,
    flankNormal,
    flankOffset,
    filletCenter: chosen.center,
    hubTangent: chosen.hubTangent,
    flankTangent: chosen.flankTangent,
    tipTangent,
  };
}

/**
 * Builds the 2D outer outline loop of the grip in axis-centered coordinates (origin at bolt axis),
 * offset inward by `inset` mm (>= 0) for the 45-degree chamfer. Every segment is an exact line or circular arc.
 */
function rawGripOutlineLoop(plan: Pick<TurningKnobPlan, "grip" | "star" | "wing" | "diameter" | "flutes" | "fluteDepth">, inset: number): CadModifierProfileLoop {
  const segments: CadModifierProfileSegment[] = [];
  const pushArc = (cx: number, cz: number, r: number, start: number, end: number) => {
    // Split arcs > pi so OCCT never sees an ambiguous 180+ degree arc.
    const sweep = end - start;
    const parts = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI - 0.01)));
    for (let p = 0; p < parts; p += 1) {
      const a0 = start + (sweep * p) / parts;
      const a1 = start + (sweep * (p + 1)) / parts;
      segments.push({ kind: "arc", x: cx + r * Math.cos(a1), z: cz + r * Math.sin(a1), cx, cz, rx: r, rz: r, start: a0, end: a1 });
    }
  };

  if (plan.grip === "star" && plan.star) {
    const { outerRadius: R, lobes: n, tipRadius: t, notchCenterDistance: D, notchRadius: rho } = plan.star;
    const tOff = Math.max(0.05, t - inset);
    const rhoOff = rho + inset;
    const step = (2 * Math.PI) / n;
    const alpha = Math.PI / n;
    // Tangent direction from C_0 = (R - t, 0) to M_0 = (D cos(alpha), D sin(alpha)).
    const c0x = R - t;
    const m0x = D * Math.cos(alpha);
    const m0z = D * Math.sin(alpha);
    const beta = Math.atan2(m0z, m0x - c0x); // > 0, angle on convex circle C_0 where it meets M_0
    // Start at the beginning of lobe 0's convex arc: angle -beta on C_0.
    const startX = c0x + tOff * Math.cos(-beta);
    const startZ = tOff * Math.sin(-beta);
    for (let i = 0; i < n; i += 1) {
      const theta = i * step;
      const cx = (R - t) * Math.cos(theta);
      const cz = (R - t) * Math.sin(theta);
      // Convex lobe arc: counter-clockwise from theta - beta to theta + beta.
      pushArc(cx, cz, tOff, theta - beta, theta + beta);
      // Concave notch arc between lobe i and lobe i+1, centred at M_i.
      const bisector = theta + alpha;
      const mx = D * Math.cos(bisector);
      const mz = D * Math.sin(bisector);
      // Entry angle on M_i is opposite to (theta + beta) -> theta + beta + pi (or wrapped near bisector + pi).
      // Exit angle on M_i is opposite to (theta + step - beta) -> theta + step - beta + pi.
      let aStart = theta + beta + Math.PI;
      let aEnd = theta + step - beta + Math.PI;
      // Concave arc sweeps clockwise (decreasing angle) through bisector + pi.
      while (aStart <= aEnd) aStart += 2 * Math.PI;
      while (aStart - aEnd > Math.PI) aStart -= 2 * Math.PI;
      if (aStart < aEnd) aStart += 2 * Math.PI;
      pushArc(mx, mz, rhoOff, aStart, aEnd);
    }
    return { x: startX, z: startZ, segments };
  }

  if (plan.grip === "fluted") {
    const wave = roundKnurlWave(plan.diameter, plan.flutes, plan.fluteDepth, true);
    const first = roundToothArcs(wave, 0);
    const tR = Math.max(0.05, first.tooth.radius - inset);
    const gR = first.gap.radius + inset;
    const startX = first.tooth.x + tR * Math.cos(first.tooth.start);
    const startZ = first.tooth.z + tR * Math.sin(first.tooth.start);
    for (let i = 0; i < plan.flutes; i += 1) {
      const { tooth, gap } = roundToothArcs(wave, i);
      pushArc(tooth.x, tooth.z, tR, tooth.start, tooth.end);
      pushArc(gap.x, gap.z, gR, gap.start, gap.end);
    }
    return { x: startX, z: startZ, segments };
  }

  // Wing or pointer.
  const w = plan.wing!;
  const rHub = Math.max(0.1, w.hubRadius - inset);
  const rTip = Math.max(0.05, w.tipRadius - inset);
  const rFil = w.filletRadius > 1e-6 ? w.filletRadius + inset : 0;
  const n = w.flankNormal;
  // Offset tangent points for upper-right (+x, +z) quadrant:
  const tipTanUR: Vec2 = { x: w.tipTangent.x - inset * n.x, z: w.tipTangent.z - inset * n.z };
  const flankTanUR: Vec2 = { x: w.flankTangent.x - inset * n.x, z: w.flankTangent.z - inset * n.z };
  const hubAngleUR = Math.atan2(w.hubTangent.z, w.hubTangent.x);
  const tipAngleUR = Math.atan2(tipTanUR.z, tipTanUR.x - w.tipCenterX); // in (0, pi)
  const filStartUR = Math.atan2(flankTanUR.z - w.filletCenter.z, flankTanUR.x - w.filletCenter.x);
  const filEndUR = Math.atan2(w.hubTangent.z - w.filletCenter.z, w.hubTangent.x - w.filletCenter.x);

  const cwDelta = (from: number, to: number) => {
    let d = to - from;
    while (d > 0) d -= 2 * Math.PI;
    while (d <= -2 * Math.PI) d += 2 * Math.PI;
    return d;
  };
  const ccwDelta = (from: number, to: number) => {
    let d = to - from;
    while (d < 0) d += 2 * Math.PI;
    while (d >= 2 * Math.PI) d -= 2 * Math.PI;
    return d;
  };

  // Start at lower-right tip tangent (x = tipTanUR.x, z = -tipTanUR.z).
  const startX = tipTanUR.x;
  const startZ = -tipTanUR.z;

  // 1. Right tip arc (CCW from -tipAngleUR to +tipAngleUR).
  pushArc(w.tipCenterX, 0, rTip, -tipAngleUR, tipAngleUR);
  // 2. Upper-right straight flank.
  segments.push({ kind: "line", x: flankTanUR.x, z: flankTanUR.z });
  // 3. Upper-right concave fillet (CW).
  if (rFil > 0) {
    const d = cwDelta(filStartUR, filEndUR);
    pushArc(w.filletCenter.x, w.filletCenter.z, rFil, filStartUR, filStartUR + d);
  }

  if (w.double) {
    // 4. Top hub arc (CCW from hubAngleUR to pi - hubAngleUR).
    pushArc(0, 0, rHub, hubAngleUR, Math.PI - hubAngleUR);
    // 5. Upper-left concave fillet (mirror across x = 0: center (-fc.x, fc.z), CW).
    if (rFil > 0) {
      const a0 = Math.PI - filEndUR;
      const a1 = Math.PI - filStartUR;
      const d = cwDelta(a0, a1);
      pushArc(-w.filletCenter.x, w.filletCenter.z, rFil, a0, a0 + d);
    }
    // 6. Upper-left straight flank to left tip tangent.
    segments.push({ kind: "line", x: -tipTanUR.x, z: tipTanUR.z });
    // 7. Left tip arc (CCW from pi - tipAngleUR to pi + tipAngleUR).
    pushArc(-w.tipCenterX, 0, rTip, Math.PI - tipAngleUR, Math.PI + tipAngleUR);
    // 8. Lower-left straight flank.
    segments.push({ kind: "line", x: -flankTanUR.x, z: -flankTanUR.z });
    // 9. Lower-left concave fillet (mirror across origin: center (-fc.x, -fc.z), CW).
    if (rFil > 0) {
      const a0 = filStartUR + Math.PI;
      const a1 = filEndUR + Math.PI;
      const d = cwDelta(a0, a1);
      pushArc(-w.filletCenter.x, -w.filletCenter.z, rFil, a0, a0 + d);
    }
    // 10. Bottom hub arc (CCW from pi + hubAngleUR to 2*pi - hubAngleUR).
    pushArc(0, 0, rHub, Math.PI + hubAngleUR, 2 * Math.PI - hubAngleUR);
    // 11. Lower-right concave fillet (mirror across z = 0: center (fc.x, -fc.z), CW).
    if (rFil > 0) {
      const a0 = -filEndUR;
      const a1 = -filStartUR;
      const d = cwDelta(a0, a1);
      pushArc(w.filletCenter.x, -w.filletCenter.z, rFil, a0, a0 + d);
    }
    // 12. Lower-right straight flank back to start.
    segments.push({ kind: "line", x: startX, z: startZ });
  } else {
    // Pointer: single arm on +x.
    // 4. Back hub arc (CCW from hubAngleUR to 2*pi - hubAngleUR).
    const hubEnd = 2 * Math.PI - hubAngleUR;
    const hubSweep = ccwDelta(hubAngleUR, hubEnd);
    pushArc(0, 0, rHub, hubAngleUR, hubAngleUR + hubSweep);
    // 5. Lower-right concave fillet (CW).
    if (rFil > 0) {
      const a0 = -filEndUR;
      const a1 = -filStartUR;
      const d = cwDelta(a0, a1);
      pushArc(w.filletCenter.x, -w.filletCenter.z, rFil, a0, a0 + d);
    }
    // 6. Lower-right straight flank back to start.
    segments.push({ kind: "line", x: startX, z: startZ });
  }

  return { x: startX, z: startZ, segments };
}

/** Exact axis-aligned bounds [minX, minZ, maxX, maxZ] of a loop of lines and circular arcs. */
function loopExactBounds(loop: CadModifierProfileLoop): [number, number, number, number] {
  let minX = loop.x;
  let maxX = loop.x;
  let minZ = loop.z;
  let maxZ = loop.z;
  const add = (x: number, z: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  };
  for (const seg of loop.segments) {
    add(seg.x, seg.z);
    if (seg.kind !== "arc") continue;
    const lo = Math.min(seg.start, seg.end);
    const hi = Math.max(seg.start, seg.end);
    for (let q = Math.ceil(lo / (Math.PI / 2)); q * (Math.PI / 2) <= hi; q += 1) {
      const a = q * (Math.PI / 2);
      add(seg.cx + seg.rx * Math.cos(a), seg.cz + seg.rz * Math.sin(a));
    }
  }
  return [minX, minZ, maxX, maxZ];
}

/**
 * The grip's exact 2D outline loop in the shape's centered bounding-box frame (ready for OCCT and mesh sampling).
 */
export function turningKnobOutlineLoop(plan: TurningKnobPlan, inset = 0): CadModifierProfileLoop {
  const raw = rawGripOutlineLoop(plan, inset);
  const dx = plan.axisX;
  const dz = plan.axisZ;
  if (Math.abs(dx) < 1e-12 && Math.abs(dz) < 1e-12) return raw;
  return {
    x: raw.x + dx,
    z: raw.z + dz,
    segments: raw.segments.map((seg) =>
      seg.kind === "arc"
        ? { ...seg, x: seg.x + dx, z: seg.z + dz, cx: seg.cx + dx, cz: seg.cz + dz }
        : seg.kind === "bezier"
          ? { ...seg, x: seg.x + dx, z: seg.z + dz, controls: seg.controls.map((c) => ({ x: c.x + dx, z: c.z + dz })) }
          : { ...seg, x: seg.x + dx, z: seg.z + dz },
    ),
  };
}

/**
 * Resolves and clamps all turning knob fields in one pure pass, enforcing the conflict chain:
 *   centre widest + 2 * 1.2 mm <= collarDiameter (if collar) <= narrowest grip
 *   cavity depth + 0.8 mm <= totalHeight
 */
export function turningKnobPlan(fields: TurningKnobFields = {}): TurningKnobPlan {
  const grip = normalizeTurningKnobGrip(fields.turningKnobGrip);
  const center = normalizeTurningKnobCenter(fields.turningKnobCenter);

  // 1. Resolve centre measures (bought hardware: never shrunk to fit a small grip).
  const hexSize = normalizeTurningKnobHexSize(fields.turningKnobHexSize);
  const pocketSide = normalizeTurningKnobPocketSide(fields.turningKnobPocketSide);
  const pocketRoom = clamp(finite(fields.turningKnobPocketRoom, DEFAULT_TURNING_KNOB_POCKET_ROOM), 0, TURNING_KNOB_MAX_POCKET_ROOM);

  let hexAcrossFlats: number;
  let hexHoleDiameter: number;
  let defaultPocketDepth: number;
  if (hexSize === "custom") {
    hexAcrossFlats = clamp(finite(fields.turningKnobHexAcrossFlats, 10), 2, 100);
    hexHoleDiameter = clamp(finite(fields.turningKnobHexHoleDiameter, 6.6), 0.5, Math.max(0.5, hexAcrossFlats - 0.4));
    defaultPocketDepth = round4(hexAcrossFlats * 0.52 + pocketRoom);
  } else {
    const nut = nutPocketMeasures(hexSize);
    hexAcrossFlats = nut.acrossFlats;
    hexHoleDiameter = metricClearanceHoleDiameter(hexSize as MetricScrewHoleSize);
    defaultPocketDepth = round4(nut.height + pocketRoom);
  }
  const hexPocketAcrossFlats = hexAcrossFlats + pocketRoom;
  const hexPocketAcrossCorners = hexPocketAcrossFlats / Math.cos(Math.PI / 6);
  // Ensure clearance hole stays smaller than hex pocket flats so the pocket has a floor.
  hexHoleDiameter = Math.min(hexHoleDiameter, Math.max(0.5, hexPocketAcrossFlats - 0.2));
  const pocketDepth = clamp(finite(fields.turningKnobPocketDepth, defaultPocketDepth), 1, TURNING_KNOB_MAX_HEIGHT - TURNING_KNOB_MIN_FLOOR);

  const insertSize = normalizeTurningKnobInsertSize(fields.turningKnobInsertSize);
  const insertSpec = insertSize === CUSTOM_THREAD_INSERT ? null : THREAD_INSERT_SIZES.find((s) => s.name === insertSize) ?? THREAD_INSERT_SIZES[0];
  const insertDiameter = insertSpec ? insertSpec.d3 : clamp(finite(fields.turningKnobInsertDiameter, 4), 1, 60);
  const insertLength = insertSpec ? insertSpec.L : clamp(finite(fields.turningKnobInsertLength, 5.7), 1, 100);
  const insertHoleDepth = round4(insertLength + TURNING_KNOB_INSERT_EXTRA_DEPTH);

  const centerHoleSize = clamp(finite(fields.centerHoleSize, DEFAULT_TURNING_KNOB_HOLE_DIAMETER), 1, 100);
  const boreForm = normalizeShaftBoreForm(fields.boreForm);
  const boreTeeth = normalizeBoreTeeth(fields.boreTeeth);
  const boreClearance = normalizeBoreClearance(fields.boreClearance);
  const boreRotation = normalizeBoreRotation(fields.boreRotation);
  const boreFlat = boreForm === "round" ? 0 : normalizeBoreFlat(fields.boreFlat, centerHoleSize, boreForm, boreTeeth);
  const boreKeyWidth = boreForm === "keyway" ? normalizeBoreKeyWidth(fields.boreKeyWidth, centerHoleSize) : 0;
  const resolvedShaftBore = center === "shaft" ? shaftBore(centerHoleSize, { boreForm, boreFlat, boreTeeth, boreKeyWidth, boreClearance, boreRotation }) : null;

  const rawHoleDepth = clamp(finite(fields.turningKnobHoleDepth, DEFAULT_TURNING_KNOB_HOLE_DEPTH), 0, TURNING_KNOB_MAX_HEIGHT - TURNING_KNOB_MIN_FLOOR);

  let centerMaxDiameter = 0;
  let requiredDepth = 0;
  if (center === "hex") {
    centerMaxDiameter = hexPocketAcrossCorners;
    requiredDepth = pocketDepth;
  } else if (center === "insert") {
    centerMaxDiameter = insertDiameter;
    requiredDepth = insertHoleDepth;
  } else if (center === "shaft") {
    centerMaxDiameter = resolvedShaftBore ? 2 * shaftBoreReach(resolvedShaftBore) : centerHoleSize;
    requiredDepth = rawHoleDepth;
  } else if (center === "round") {
    centerMaxDiameter = centerHoleSize;
    requiredDepth = rawHoleDepth;
  }

  const minCollarDiameter = center === "none" ? 0 : round4(centerMaxDiameter + 2 * TURNING_KNOB_MIN_WALL);

  // 2. Resolve collar height and total height (height conflict chain: cavity + 0.8 mm <= totalHeight).
  const collarHeight = clamp(finite(fields.turningKnobCollarHeight, DEFAULT_TURNING_KNOB_COLLAR_HEIGHT), 0, 80);
  const minTotalHeight = Math.max(TURNING_KNOB_MIN_GRIP_HEIGHT + collarHeight, requiredDepth > 0 ? round4(requiredDepth + TURNING_KNOB_MIN_FLOOR) : 0);
  const totalHeight = clamp(finite(fields.height, DEFAULT_TURNING_KNOB_HEIGHT), minTotalHeight, TURNING_KNOB_MAX_HEIGHT);
  const gripHeight = round4(totalHeight - collarHeight);

  // If insert or blind hole was clamped by maxHeight, clamp depth to totalHeight - MIN_FLOOR.
  const finalPocketDepth = Math.min(pocketDepth, Math.max(1, totalHeight - TURNING_KNOB_MIN_FLOOR));
  const finalInsertHoleDepth = Math.min(insertHoleDepth, Math.max(1, totalHeight - TURNING_KNOB_MIN_FLOOR));
  const holeDepth = rawHoleDepth > 0 ? Math.min(rawHoleDepth, Math.max(0.5, totalHeight - TURNING_KNOB_MIN_FLOOR)) : 0;

  // 3. Determine centre openings on the bottom (grip) and top (collar) faces.
  const bottomOpeningDiameter =
    center === "hex"
      ? (pocketSide === "grip" ? hexPocketAcrossCorners : hexHoleDiameter)
      : center === "insert"
        ? 0
        : center === "shaft"
          ? (holeDepth > 0 ? 0 : centerMaxDiameter)
          : center === "round"
            ? (holeDepth > 0 ? 0 : centerHoleSize)
            : 0;
  const topOpeningDiameter =
    center === "hex"
      ? (pocketSide === "collar" ? hexPocketAcrossCorners : hexHoleDiameter)
      : center === "insert"
        ? insertDiameter
        : center === "shaft"
          ? centerMaxDiameter
          : center === "round"
            ? centerHoleSize
            : 0;

  // 4. Resolve grip geometry along the conflict chain:
  //    centre + 2 * 1.2 mm <= collar (if present), and collar + 2 * (chamfer + 0.3 mm) <= narrowest grip.
  const minCollar = Math.max(4, minCollarDiameter);
  const maxChamferFromHeight = Math.max(0, gripHeight / 2 - 0.1);
  const wantedChamfer = clamp(finite(fields.turningKnobChamfer, DEFAULT_TURNING_KNOB_CHAMFER), 0, maxChamferFromHeight);

  const lobes = clamp(Math.round(finite(fields.turningKnobLobes, DEFAULT_TURNING_KNOB_LOBES)), TURNING_KNOB_MIN_LOBES, TURNING_KNOB_MAX_LOBES);

  const resolveGripForChamfer = (chamferForRoot: number) => {
    const minNeededRootDiameter = collarHeight > 0
      ? Math.max(6, ceil4(minCollar + 2 * (chamferForRoot + TURNING_KNOB_COLLAR_LEDGE)))
      : Math.max(6, ceil4(minCollarDiameter));

    let diameter = clamp(finite(fields.turningKnobDiameter, DEFAULT_TURNING_KNOB_DIAMETER), 10, TURNING_KNOB_MAX_DIAMETER);
    let notchDepth = Math.max(0.5, finite(fields.turningKnobNotchDepth, DEFAULT_TURNING_KNOB_NOTCH_DEPTH));
    let tipRadius = Math.max(TURNING_KNOB_MIN_TIP_RADIUS, finite(fields.turningKnobTipRadius, DEFAULT_TURNING_KNOB_TIP_RADIUS));

    let hubDiameter = clamp(finite(fields.turningKnobHubDiameter, DEFAULT_TURNING_KNOB_HUB_DIAMETER), minNeededRootDiameter, TURNING_KNOB_MAX_DIAMETER);
    let length = finite(fields.turningKnobLength, grip === "pointer" ? DEFAULT_TURNING_KNOB_POINTER_LENGTH : DEFAULT_TURNING_KNOB_WING_LENGTH);
    let armWidth = finite(fields.turningKnobArmWidth, DEFAULT_TURNING_KNOB_ARM_WIDTH);
    let armTipWidth = finite(fields.turningKnobArmTipWidth, DEFAULT_TURNING_KNOB_ARM_TIP_WIDTH);

    let flutes = clamp(Math.round(finite(fields.turningKnobFlutes, DEFAULT_TURNING_KNOB_FLUTES)), TURNING_KNOB_MIN_FLUTES, TURNING_KNOB_MAX_FLUTES);
    let fluteDepth = Math.max(TURNING_KNOB_MIN_FLUTE_DEPTH, finite(fields.turningKnobFluteDepth, DEFAULT_TURNING_KNOB_FLUTE_DEPTH));

    let star: StarGeometry | null = null;
    let wing: WingGeometry | null = null;
    let gripNarrowestDiameter = diameter;
    let maxChamferFromOutline = maxChamferFromHeight;

    let minDiameter = minNeededRootDiameter + 2;
    let minNotchDepth = 0.5;
    let maxNotchDepth = 10;
    let minTipRadius = TURNING_KNOB_MIN_TIP_RADIUS;
    let maxTipRadius = 10;
    let minLength = hubDiameter + 4;
    let minArmWidth = 3;
    let maxArmWidth = Math.max(3, hubDiameter - 0.5);
    let minArmTipWidth = 2;
    let maxArmTipWidth = armWidth;
    let maxFlutes = TURNING_KNOB_MAX_FLUTES;
    let maxFluteDepth = 5;

    if (grip === "star") {
      const minRoot = minNeededRootDiameter / 2;
      const cosAlpha = Math.cos(Math.PI / lobes);
      // Grow diameter if the root circle would be narrower than minRoot, keeping notchDepth where possible.
      if (diameter / 2 - notchDepth < minRoot) {
        diameter = Math.min(TURNING_KNOB_MAX_DIAMETER, ceil4(2 * (minRoot + notchDepth)));
      }
      const minR = Math.max(5, (minRoot + 0.25) / Math.max(0.2, cosAlpha));
      minDiameter = ceil4(Math.max(2 * minRoot + 2, 2 * minR));
      diameter = clamp(diameter, minDiameter, TURNING_KNOB_MAX_DIAMETER);

      // Find a feasible notchDepth in [0.5, R - minRoot] closest to the requested value; grow R if none fits.
      const findFeasibleNotch = (R: number, targetNotch: number): { notch: number; bounds: { min: number; max: number } } | null => {
        const hiLimit = R - minRoot;
        if (hiLimit < 0.5) return null;
        const clamped = clamp(targetNotch, 0.5, hiLimit);
        const atClamped = starTipRadiusBounds(R, R - clamped, lobes);
        if (atClamped.min <= atClamped.max) return { notch: clamped, bounds: atClamped };

        // Probe the range to locate a feasible notchDepth, then bisect towards targetNotch.
        const probes = 32;
        let bestFeasible: number | null = null;
        for (let i = 0; i <= probes; i += 1) {
          const d = 0.5 + ((hiLimit - 0.5) * i) / probes;
          const b = starTipRadiusBounds(R, R - d, lobes);
          if (b.min <= b.max) {
            if (bestFeasible === null || Math.abs(d - clamped) < Math.abs(bestFeasible - clamped)) {
              bestFeasible = d;
            }
          }
        }
        if (bestFeasible === null) return null;

        let ok = bestFeasible;
        let bad = clamped;
        for (let i = 0; i < 24; i += 1) {
          const mid = (ok + bad) / 2;
          const b = starTipRadiusBounds(R, R - mid, lobes);
          if (b.min <= b.max) ok = mid;
          else bad = mid;
        }
        const finalD = round4(ok);
        const finalB = starTipRadiusBounds(R, R - finalD, lobes);
        if (finalB.min <= finalB.max) return { notch: finalD, bounds: finalB };
        return { notch: bestFeasible, bounds: starTipRadiusBounds(R, R - bestFeasible, lobes) };
      };

      let R = diameter / 2;
      let feasible = findFeasibleNotch(R, notchDepth);
      while (!feasible && R < TURNING_KNOB_MAX_DIAMETER / 2) {
        R = Math.min(TURNING_KNOB_MAX_DIAMETER / 2, ceil4(R + Math.max(1.5, R * 0.08)));
        feasible = findFeasibleNotch(R, notchDepth);
      }
      diameter = round4(2 * R);
      minDiameter = Math.min(minDiameter, diameter);

      if (feasible) {
        notchDepth = feasible.notch;
        const tb = feasible.bounds;
        minTipRadius = ceil4(Math.max(TURNING_KNOB_MIN_TIP_RADIUS, tb.min));
        maxTipRadius = floor4(Math.max(minTipRadius, tb.max));
        if (minTipRadius > maxTipRadius) {
          const mid = round4((tb.min + tb.max) / 2);
          minTipRadius = mid;
          maxTipRadius = mid;
        }
        tipRadius = clamp(tipRadius, minTipRadius, maxTipRadius);

        const finalNotchBounds = starNotchDepthBounds(R, lobes, tipRadius, minRoot);
        minNotchDepth = ceil4(finalNotchBounds.min);
        maxNotchDepth = floor4(Math.max(minNotchDepth, finalNotchBounds.max));
        if (minNotchDepth > maxNotchDepth) {
          minNotchDepth = notchDepth;
          maxNotchDepth = notchDepth;
        }
        notchDepth = clamp(notchDepth, minNotchDepth, maxNotchDepth);
        star = solveStarNotch(R, R - notchDepth, lobes, tipRadius);
      }

      if (!star) {
        // Fallback when diameter is capped at TURNING_KNOB_MAX_DIAMETER and minRoot left no feasible star.
        const fallback = findFeasibleNotch(R, Math.min(R - minRoot, Math.max(1.5, R * (1 - cosAlpha) + 0.5)));
        if (fallback) {
          notchDepth = round4(fallback.notch);
          tipRadius = round4((fallback.bounds.min + fallback.bounds.max) / 2);
          minNotchDepth = notchDepth;
          maxNotchDepth = notchDepth;
          minTipRadius = tipRadius;
          maxTipRadius = tipRadius;
          star = solveStarNotch(R, R - notchDepth, lobes, tipRadius);
        }
      }
      if (!star) {
        const safeNotch = Math.max(0.5, R * (1 - cosAlpha) + 0.5);
        const nf = Math.max(0.5, Math.min(R - minRoot, safeNotch));
        tipRadius = TURNING_KNOB_MIN_TIP_RADIUS;
        star = rawStarNotch(R, R - nf, lobes, tipRadius) ?? rawStarNotch(R, R - safeNotch, lobes, tipRadius)!;
        notchDepth = round4(R - star.rootRadius);
        minNotchDepth = notchDepth;
        maxNotchDepth = notchDepth;
        minTipRadius = tipRadius;
        maxTipRadius = tipRadius;
      }
      minDiameter = Math.min(minDiameter, TURNING_KNOB_MAX_DIAMETER);

      gripNarrowestDiameter = round4(2 * star.rootRadius);
      // Chamfer inset loop must keep tip radius >= 0.15 mm and lobe neck >= 0.5 mm.
      const alpha = Math.PI / star.lobes;
      const c = star.outerRadius - star.tipRadius;
      const beta = Math.atan2(star.notchCenterDistance * Math.sin(alpha), star.notchCenterDistance * Math.cos(alpha) - c);
      const minInsetNeck = 0.5;
      const maxFromNeck = beta >= Math.PI / 2
        ? star.notchCenterDistance * Math.sin(alpha) - star.notchRadius - minInsetNeck / 2
        : star.tipRadius - minInsetNeck / Math.max(1e-6, 2 * Math.sin(beta));
      maxChamferFromOutline = Math.max(0, Math.min(star.tipRadius - 0.15, maxFromNeck));
    } else if (grip === "wing" || grip === "pointer") {
      const double = grip === "wing";
      hubDiameter = clamp(hubDiameter, minNeededRootDiameter, TURNING_KNOB_MAX_DIAMETER);
      maxArmWidth = floor4(Math.max(2, hubDiameter - 0.5));
      minArmWidth = Math.min(3, maxArmWidth);
      armWidth = clamp(armWidth, minArmWidth, maxArmWidth);
      minArmTipWidth = Math.min(2, armWidth);
      maxArmTipWidth = armWidth;
      armTipWidth = clamp(armTipWidth, minArmTipWidth, maxArmTipWidth);

      minLength = ceil4(double ? hubDiameter + armTipWidth + 4 : hubDiameter + armTipWidth / 2 + 3);
      length = clamp(length, minLength, TURNING_KNOB_MAX_DIAMETER);
      wing = solveWingGeometry(double, hubDiameter, length, armWidth, armTipWidth);
      gripNarrowestDiameter = hubDiameter;
      maxChamferFromOutline = Math.max(0, Math.min(wing.tipRadius, wing.hubRadius) - 0.15);
    } else {
      // Fluted grip: round knurl wave.
      const minRoot = minNeededRootDiameter / 2;
      minDiameter = ceil4(Math.max(10, 2 * (minRoot + TURNING_KNOB_MIN_FLUTE_DEPTH)));
      if (diameter / 2 - fluteDepth < minRoot) {
        diameter = Math.min(TURNING_KNOB_MAX_DIAMETER, ceil4(2 * (minRoot + fluteDepth)));
      }
      diameter = clamp(diameter, minDiameter, TURNING_KNOB_MAX_DIAMETER);
      maxFlutes = clamp(Math.floor((Math.PI * diameter) / MIN_KNURL_PITCH), TURNING_KNOB_MIN_FLUTES, TURNING_KNOB_MAX_FLUTES);
      flutes = clamp(flutes, TURNING_KNOB_MIN_FLUTES, maxFlutes);
      maxFluteDepth = floor4(Math.max(
        TURNING_KNOB_MIN_FLUTE_DEPTH,
        Math.min(maxRoundKnurlDepth(diameter, flutes), diameter / 2 - minRoot),
      ));
      fluteDepth = clamp(fluteDepth, TURNING_KNOB_MIN_FLUTE_DEPTH, maxFluteDepth);
      gripNarrowestDiameter = round4(diameter - 2 * fluteDepth);
      const wave = roundKnurlWave(diameter, flutes, fluteDepth, true);
      const arcs = roundToothArcs(wave, 0);
      // When a deep flute's convex ridge sweeps past 180 deg, the neighbouring concave gap arcs pinch
      // the ridge neck as chamfer insets them outward (gapRadius + inset); cap chamfer so gap arcs stay >= 0.2 mm apart.
      const fluteBeta = (arcs.tooth.end - arcs.tooth.start) / 2;
      const fluteMaxFromNeck = fluteBeta >= Math.PI / 2
        ? wave.gapCentre * Math.sin(Math.PI / flutes) - wave.gapRadius - 0.1
        : Infinity;
      maxChamferFromOutline = Math.max(0, Math.min(arcs.tooth.radius - 0.1, fluteMaxFromNeck));
      minDiameter = Math.min(minDiameter, TURNING_KNOB_MAX_DIAMETER);
    }

    return {
      minNeededRootDiameter: Math.min(minNeededRootDiameter, TURNING_KNOB_MAX_DIAMETER),
      diameter,
      notchDepth,
      tipRadius,
      hubDiameter,
      length,
      armWidth,
      armTipWidth,
      flutes,
      fluteDepth,
      star,
      wing,
      gripNarrowestDiameter,
      maxChamferFromOutline,
      minDiameter,
      minNotchDepth,
      maxNotchDepth,
      minTipRadius,
      maxTipRadius,
      minLength,
      minArmWidth,
      maxArmWidth,
      minArmTipWidth,
      maxArmTipWidth,
      maxFlutes,
      maxFluteDepth,
    };
  };

  const maxChamferForDiameter = collarHeight > 0
    ? Math.max(0, floor4((TURNING_KNOB_MAX_DIAMETER - (grip === "fluted" ? 2 * TURNING_KNOB_MIN_FLUTE_DEPTH : grip === "star" ? 2 : 0) - minCollar) / 2 - TURNING_KNOB_COLLAR_LEDGE))
    : wantedChamfer;
  let resolvedGrip = resolveGripForChamfer(Math.min(wantedChamfer, maxChamferForDiameter));
  if (collarHeight > 0) {
    const feasibleChamfer = Math.min(
      resolvedGrip.maxChamferFromOutline,
      Math.max(0, (resolvedGrip.gripNarrowestDiameter - minCollar) / 2 - TURNING_KNOB_COLLAR_LEDGE),
    );
    if (Math.min(wantedChamfer, maxChamferForDiameter) > feasibleChamfer + 1e-6) {
      // Re-resolve with the geometrically achievable chamfer so the grip does not grow for an impossible chamfer.
      resolvedGrip = resolveGripForChamfer(floor4(feasibleChamfer));
    }
  }

  const {
    minNeededRootDiameter,
    diameter,
    notchDepth,
    tipRadius,
    hubDiameter,
    length,
    armWidth,
    armTipWidth,
    flutes,
    fluteDepth,
    star,
    wing,
    gripNarrowestDiameter,
    maxChamferFromOutline,
    minDiameter,
    minNotchDepth,
    maxNotchDepth,
    minTipRadius,
    maxTipRadius,
    minLength,
    minArmWidth,
    maxArmWidth,
    minArmTipWidth,
    maxArmTipWidth,
    maxFlutes,
    maxFluteDepth,
  } = resolvedGrip;

  // 5. Finalize chamfers: bounded by outline arcs, half grip height, collar ledge (when collared),
  //    and the 0.4 mm flat ring around any centre opening on the grip's ends.
  const maxChamferFromCollar = collarHeight > 0
    ? Math.max(0, (gripNarrowestDiameter - minCollar) / 2 - TURNING_KNOB_COLLAR_LEDGE)
    : Infinity;
  const maxGripEndOpening = collarHeight > 0
    ? bottomOpeningDiameter
    : Math.max(bottomOpeningDiameter, topOpeningDiameter);
  const maxChamferFromOpening = maxGripEndOpening > 0
    ? Math.max(0, (gripNarrowestDiameter - maxGripEndOpening) / 2 - TURNING_KNOB_OPENING_RING)
    : Infinity;
  const maxChamfer = floor4(Math.max(0, Math.min(maxChamferFromOutline, maxChamferFromHeight, maxChamferFromCollar, maxChamferFromOpening)));
  const chamfer = clamp(wantedChamfer, 0, maxChamfer);
  const gripTopChamfer = chamfer;

  // 6. Finalize collar diameter: minCollar <= collarDiameter <= gripNarrowestDiameter - 2 * (chamfer + 0.3 mm).
  const maxCollar = collarHeight > 0
    ? Math.max(minCollar, floor4(gripNarrowestDiameter - 2 * (gripTopChamfer + TURNING_KNOB_COLLAR_LEDGE)))
    : Math.max(minCollar, gripNarrowestDiameter);
  const collarDiameter = collarHeight > 0
    ? clamp(finite(fields.turningKnobCollarDiameter, DEFAULT_TURNING_KNOB_COLLAR_DIAMETER), minCollar, maxCollar)
    : minCollar;

  // Rim chamfer on collar: small, never eats into the top centre opening.
  const collarWall = Math.max(0, (collarDiameter - topOpeningDiameter) / 2);
  const collarChamfer = collarHeight > 0 && chamfer > 0
    ? floor4(Math.min(chamfer, 0.6, collarHeight * 0.4, collarWall * 0.5))
    : 0;

  // 7. Compute exact bounding box and local axis offset from the raw outline loop.
  const rawLoop = rawGripOutlineLoop({ grip, star, wing, diameter, flutes, fluteDepth }, 0);
  const [minX, minZ, maxX, maxZ] = loopExactBounds(rawLoop);
  const width = round4(maxX - minX);
  const depth = round4(maxZ - minZ);
  const axisX = cleanNearZero(round4(-(minX + maxX) / 2));
  const axisZ = cleanNearZero(round4(-(minZ + maxZ) / 2));

  const limits: TurningKnobLimits = {
    minDiameter,
    maxDiameter: TURNING_KNOB_MAX_DIAMETER,
    minNotchDepth,
    maxNotchDepth,
    minTipRadius,
    maxTipRadius,
    minLength,
    maxLength: TURNING_KNOB_MAX_DIAMETER,
    minHubDiameter: round4(minNeededRootDiameter),
    maxHubDiameter: TURNING_KNOB_MAX_DIAMETER,
    minArmWidth,
    maxArmWidth,
    minArmTipWidth,
    maxArmTipWidth,
    minFlutes: TURNING_KNOB_MIN_FLUTES,
    maxFlutes,
    minFluteDepth: TURNING_KNOB_MIN_FLUTE_DEPTH,
    maxFluteDepth,
    minCollarDiameter: round4(minCollar),
    maxCollarDiameter: round4(maxCollar),
    minHeight: round4(minTotalHeight),
    maxHeight: TURNING_KNOB_MAX_HEIGHT,
    maxChamfer,
    maxHoleDepth: round4(Math.max(0, totalHeight - TURNING_KNOB_MIN_FLOOR)),
    maxPocketDepth: round4(Math.max(1, totalHeight - TURNING_KNOB_MIN_FLOOR)),
  };

  return {
    grip,
    diameter,
    lobes,
    notchDepth,
    tipRadius,
    length,
    hubDiameter,
    armWidth,
    armTipWidth,
    flutes,
    fluteDepth,
    gripHeight,
    collarHeight,
    totalHeight,
    collarDiameter,
    chamfer,
    gripTopChamfer,
    collarChamfer,
    gripNarrowestDiameter,
    center,
    hexSize,
    hexAcrossFlats,
    hexPocketAcrossFlats,
    hexPocketAcrossCorners,
    hexHoleDiameter,
    pocketDepth: finalPocketDepth,
    pocketSide,
    pocketRoom,
    insertSize,
    insertDiameter,
    insertLength,
    insertHoleDepth: finalInsertHoleDepth,
    centerHoleSize,
    holeDepth,
    shaftBore: resolvedShaftBore,
    boreForm,
    boreFlat,
    boreTeeth,
    boreKeyWidth,
    boreClearance,
    boreRotation,
    centerMaxDiameter,
    minCollarDiameter,
    width,
    depth,
    axisX,
    axisZ,
    star,
    wing,
    limits,
  };
}

/** A split, rounded, hollowed or cut knob: a body of its own that stretches with its box, no longer built from the settings. */
export const isBakedTurningKnob = (shape: Partial<WorkplaneShape>) =>
  Boolean(shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length);

/** Extracts the turning knob fields from a WorkplaneShape. */
export function turningKnobFieldsOf(shape: Partial<WorkplaneShape>): TurningKnobFields {
  const fields: TurningKnobFields = { height: shape.height };
  for (const key of TURNING_KNOB_KEYS) {
    if (shape[key] !== undefined) (fields as Record<string, unknown>)[key] = shape[key];
  }
  return fields;
}

/**
 * Computes the world-space position adjustment `{ x, z, elevation? }` so that the knob's centre axis
 * stays at the exact same line in the scene when grip, lobes, or any dimension changes — even on a rotated
 * or mirrored knob.
 */
export function turningKnobAxisKeepPatch(
  oldShape: Pick<WorkplaneShape, "x" | "z" | "elevation" | "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorY" | "mirrorZ"> & Partial<TurningKnobFields>,
  nextPlan: TurningKnobPlan,
): Partial<WorkplaneShape> {
  const oldPlan = turningKnobPlan(turningKnobFieldsOf(oldShape));
  const dAxisX = nextPlan.axisX - oldPlan.axisX;
  const dAxisZ = nextPlan.axisZ - oldPlan.axisZ;
  if (Math.abs(dAxisX) < 1e-9 && Math.abs(dAxisZ) < 1e-9) return {};

  const delta = new THREE.Vector3(
    dAxisX * mirrorSign(oldShape.mirrorX),
    0,
    dAxisZ * mirrorSign(oldShape.mirrorZ),
  ).applyEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(oldShape.rotationX ?? 0),
      THREE.MathUtils.degToRad(oldShape.rotation),
      THREE.MathUtils.degToRad(oldShape.rotationZ ?? 0),
      "XYZ",
    ),
  );

  const patch: Partial<WorkplaneShape> = {
    x: cleanNearZero(oldShape.x - delta.x),
    z: cleanNearZero(oldShape.z - delta.z),
  };
  if (Math.abs(delta.y) > 1e-9) {
    patch.elevation = cleanNearZero((oldShape.elevation ?? 0) - delta.y);
  }
  return patch;
}

function defaultTurningKnobPocketDepth(hexSize: TurningKnobHexSize, hexAcrossFlats: number, pocketRoom: number): number {
  return hexSize === "custom"
    ? round4(hexAcrossFlats * 0.52 + pocketRoom)
    : round4(nutPocketMeasures(hexSize).height + pocketRoom);
}

/**
 * Resolves a partial edit to a turning knob into a complete, valid shape patch (including box size,
 * any fields grown by the conflict chain, and the axis-keep position shift) for a single undo step.
 */
export function turningKnobResolvedPatch(shape: WorkplaneShape, edits: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const merged: WorkplaneShape = { ...shape, ...edits };
  // Changing pocket room moves a pocket depth that is still at the standard (nut height + old room) along;
  // a depth the user explicitly typed stays.
  if (
    edits.turningKnobPocketRoom !== undefined
    && edits.turningKnobPocketDepth === undefined
    && shape.turningKnobPocketDepth !== undefined
  ) {
    const prevPlan = turningKnobPlan(turningKnobFieldsOf(shape));
    const prevDefault = defaultTurningKnobPocketDepth(prevPlan.hexSize, prevPlan.hexAcrossFlats, prevPlan.pocketRoom);
    if (prevPlan.center === "hex" && Math.abs(prevPlan.pocketDepth - prevDefault) < 1e-3) {
      merged.turningKnobPocketDepth = undefined;
    }
  }
  const plan = turningKnobPlan(turningKnobFieldsOf(merged));
  const axisPatch = turningKnobAxisKeepPatch(shape, plan);
  const resolved: Partial<WorkplaneShape> = {
    ...edits,
    ...axisPatch,
    width: plan.width,
    depth: plan.depth,
    size: Math.max(plan.width, plan.depth),
    height: plan.totalHeight,
    turningKnobGrip: plan.grip,
    turningKnobCollarHeight: plan.collarHeight,
    turningKnobCollarDiameter: plan.collarDiameter,
    turningKnobChamfer: plan.chamfer,
    turningKnobCenter: plan.center,
  };
  if (plan.grip === "star") {
    resolved.turningKnobDiameter = plan.diameter;
    resolved.turningKnobLobes = plan.lobes;
    resolved.turningKnobNotchDepth = plan.notchDepth;
    resolved.turningKnobTipRadius = plan.tipRadius;
  } else if (plan.grip === "wing" || plan.grip === "pointer") {
    resolved.turningKnobLength = plan.length;
    resolved.turningKnobHubDiameter = plan.hubDiameter;
    resolved.turningKnobArmWidth = plan.armWidth;
    resolved.turningKnobArmTipWidth = plan.armTipWidth;
  } else {
    resolved.turningKnobDiameter = plan.diameter;
    resolved.turningKnobFlutes = plan.flutes;
    resolved.turningKnobFluteDepth = plan.fluteDepth;
  }
  if (plan.center === "hex") {
    resolved.turningKnobHexSize = plan.hexSize;
    resolved.turningKnobPocketDepth = plan.pocketDepth;
    resolved.turningKnobPocketSide = plan.pocketSide;
    resolved.turningKnobPocketRoom = plan.pocketRoom;
    if (plan.hexSize === "custom") {
      resolved.turningKnobHexAcrossFlats = plan.hexAcrossFlats;
      resolved.turningKnobHexHoleDiameter = plan.hexHoleDiameter;
    }
  } else if (plan.center === "insert") {
    resolved.turningKnobInsertSize = plan.insertSize;
    if (plan.insertSize === CUSTOM_THREAD_INSERT) {
      resolved.turningKnobInsertDiameter = plan.insertDiameter;
      resolved.turningKnobInsertLength = plan.insertLength;
    }
  } else if (plan.center === "shaft" || plan.center === "round") {
    resolved.centerHoleSize = plan.centerHoleSize;
    resolved.turningKnobHoleDepth = plan.holeDepth;
  }
  return resolved;
}

/**
 * Switches the grip style while keeping the centre hardware and choosing sensible measures for the new grip.
 */
export function turningKnobGripSwitchPatch(shape: WorkplaneShape, nextGrip: TurningKnobGrip): Partial<WorkplaneShape> {
  const current = turningKnobPlan(turningKnobFieldsOf(shape));
  const edits: Partial<WorkplaneShape> = { turningKnobGrip: nextGrip };
  if (nextGrip === "star") {
    edits.turningKnobDiameter = Math.max(DEFAULT_TURNING_KNOB_DIAMETER, current.minCollarDiameter + 2 * DEFAULT_TURNING_KNOB_NOTCH_DEPTH);
    edits.turningKnobLobes = shape.turningKnobLobes ?? DEFAULT_TURNING_KNOB_LOBES;
    edits.turningKnobNotchDepth = shape.turningKnobNotchDepth ?? DEFAULT_TURNING_KNOB_NOTCH_DEPTH;
    edits.turningKnobTipRadius = shape.turningKnobTipRadius ?? DEFAULT_TURNING_KNOB_TIP_RADIUS;
  } else if (nextGrip === "wing" || nextGrip === "pointer") {
    const minHub = current.collarHeight > 0
      ? Math.max(4, current.minCollarDiameter) + 2 * (current.chamfer + TURNING_KNOB_COLLAR_LEDGE)
      : current.minCollarDiameter;
    const hub = Math.max(DEFAULT_TURNING_KNOB_HUB_DIAMETER, ceil4(minHub));
    edits.turningKnobHubDiameter = hub;
    edits.turningKnobArmWidth = Math.min(DEFAULT_TURNING_KNOB_ARM_WIDTH, round4(hub * 0.65));
    edits.turningKnobArmTipWidth = Math.min(DEFAULT_TURNING_KNOB_ARM_TIP_WIDTH, round4(hub * 0.38));
    edits.turningKnobLength = nextGrip === "wing"
      ? Math.max(DEFAULT_TURNING_KNOB_WING_LENGTH, round4(hub * 2.4))
      : Math.max(DEFAULT_TURNING_KNOB_POINTER_LENGTH, round4(hub * 1.8));
  } else {
    edits.turningKnobDiameter = Math.max(DEFAULT_TURNING_KNOB_DIAMETER, current.minCollarDiameter + 2 * DEFAULT_TURNING_KNOB_FLUTE_DEPTH);
    edits.turningKnobFlutes = shape.turningKnobFlutes ?? DEFAULT_TURNING_KNOB_FLUTES;
    edits.turningKnobFluteDepth = shape.turningKnobFluteDepth ?? DEFAULT_TURNING_KNOB_FLUTE_DEPTH;
  }
  return turningKnobResolvedPatch(shape, edits);
}

/**
 * Resolves an AI bridge (MCP) update on a turning knob: validates enums, applies grip switches, maps requested box
 * width/depth onto the active grip's outer measures when explicit knob dimensions were omitted, and resolves conflicts.
 */
export function turningKnobMcpUpdatePatch(
  target: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  params: Record<string, unknown>,
): Partial<WorkplaneShape> {
  if (isBakedTurningKnob(target)) return patch;
  validateTurningKnobMcpParams(params);
  const gripChanged = typeof patch.turningKnobGrip === "string" && patch.turningKnobGrip !== target.turningKnobGrip;
  const base: Partial<WorkplaneShape> = gripChanged
    ? { ...turningKnobGripSwitchPatch(target, patch.turningKnobGrip as TurningKnobGrip), ...patch }
    : { ...patch };
  const nextGrip = normalizeTurningKnobGrip(base.turningKnobGrip ?? target.turningKnobGrip);
  const hasBoxWidth = typeof patch.width === "number" && Number.isFinite(patch.width);
  const hasBoxDepth = typeof patch.depth === "number" && Number.isFinite(patch.depth);
  if (nextGrip === "star" || nextGrip === "fluted") {
    if (params.turningKnobDiameter === undefined && (hasBoxWidth || hasBoxDepth)) {
      if (!gripChanged) {
        const sized = turningKnobSizedPatch(target, {
          ...(hasBoxWidth ? { width: patch.width } : {}),
          ...(hasBoxDepth ? { depth: patch.depth } : {}),
        });
        if (sized.turningKnobDiameter !== undefined) base.turningKnobDiameter = sized.turningKnobDiameter;
      } else {
        base.turningKnobDiameter = hasBoxWidth ? patch.width : patch.depth;
      }
    }
  } else {
    if (params.turningKnobLength === undefined && hasBoxWidth) base.turningKnobLength = patch.width;
    if (params.turningKnobHubDiameter === undefined && hasBoxDepth) base.turningKnobHubDiameter = patch.depth;
  }
  // If hex size changed without an explicit pocketDepth, let the plan default pocketDepth to the new nut height + room.
  if (patch.turningKnobHexSize !== undefined && patch.turningKnobHexSize !== target.turningKnobHexSize && params.turningKnobPocketDepth === undefined) {
    base.turningKnobPocketDepth = undefined;
  }
  return turningKnobResolvedPatch(target, base);
}

/**
 * Handles viewport handle drags and typed box dimensions (hooked into `pulleySizedPatch`):
 * - Star & fluted: changes diameter evenly (never into an oval), using whichever of width/depth changed most.
 * - Wing & pointer: width handle (along arm) changes length; depth handle (across arm) changes hubDiameter.
 * - Height handle: changes totalHeight (so gripHeight changes while collarHeight stays fixed).
 * - Centre hardware never shrinks; stops at the conflict limit.
 */
export function turningKnobSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "turningKnob" || isBakedTurningKnob(shape)) return patch;
  const current = turningKnobPlan(turningKnobFieldsOf(shape));
  const edits: Partial<WorkplaneShape> = {};

  const changeRatio = (next: number | undefined, prev: number) =>
    typeof next === "number" && Number.isFinite(next) && next > 0 && prev > 0 && Math.abs(next - prev) > 1e-6
      ? Math.abs(Math.log(next / prev))
      : 0;
  const wChange = changeRatio(patch.width, current.width);
  const dChange = changeRatio(patch.depth, current.depth);

  if (current.grip === "star" || current.grip === "fluted") {
    if (wChange > 0 || dChange > 0) {
      const ratio = dChange > wChange
        ? (patch.depth as number) / current.depth
        : (patch.width as number) / current.width;
      edits.turningKnobDiameter = round4(current.diameter * ratio);
    }
  } else {
    // Wing / pointer: width = length, depth = hubDiameter.
    if (wChange > 0 && typeof patch.width === "number") {
      edits.turningKnobLength = round4(patch.width);
    }
    if (dChange > 0 && typeof patch.depth === "number") {
      edits.turningKnobHubDiameter = round4(patch.depth);
    }
  }

  if (typeof patch.height === "number" && Number.isFinite(patch.height) && patch.height > 0) {
    edits.height = round4(patch.height);
  }

  const nextPlan = turningKnobPlan(turningKnobFieldsOf({ ...shape, ...patch, ...edits }));
  const result: Partial<WorkplaneShape> = {
    ...patch,
    ...edits,
    width: nextPlan.width,
    depth: nextPlan.depth,
    size: Math.max(nextPlan.width, nextPlan.depth),
    height: nextPlan.totalHeight,
    turningKnobCollarDiameter: nextPlan.collarDiameter,
    turningKnobChamfer: nextPlan.chamfer,
  };
  if (nextPlan.grip === "star") {
    result.turningKnobDiameter = nextPlan.diameter;
    result.turningKnobNotchDepth = nextPlan.notchDepth;
    result.turningKnobTipRadius = nextPlan.tipRadius;
  } else if (nextPlan.grip === "wing" || nextPlan.grip === "pointer") {
    result.turningKnobLength = nextPlan.length;
    result.turningKnobHubDiameter = nextPlan.hubDiameter;
    result.turningKnobArmWidth = nextPlan.armWidth;
    result.turningKnobArmTipWidth = nextPlan.armTipWidth;
  } else {
    result.turningKnobDiameter = nextPlan.diameter;
    result.turningKnobFlutes = nextPlan.flutes;
    result.turningKnobFluteDepth = nextPlan.fluteDepth;
  }
  return result;
}

/**
 * Scales the knob's outer grip and collar measures by percent (or in a stretched group),
 * keeping bought-part centre measures fixed and enforcing the conflict chain.
 */
export function turningKnobScaledPatch(shape: WorkplaneShape, scaleX: number, scaleZ = scaleX, scaleHeight = scaleX): Partial<WorkplaneShape> {
  if (isBakedTurningKnob(shape)) return {};
  const current = turningKnobPlan(turningKnobFieldsOf(shape));
  const radialScale = Math.sqrt(Math.max(1e-4, scaleX * scaleZ));
  const edits: Partial<WorkplaneShape> = {
    height: round4(current.totalHeight * scaleHeight),
    turningKnobCollarHeight: current.collarHeight > 0 ? round4(current.collarHeight * scaleHeight) : 0,
    turningKnobCollarDiameter: round4(current.collarDiameter * radialScale),
    turningKnobChamfer: current.chamfer > 0 ? round4(current.chamfer * Math.min(radialScale, scaleHeight)) : 0,
  };
  if (current.grip === "star") {
    edits.turningKnobDiameter = round4(current.diameter * radialScale);
    edits.turningKnobNotchDepth = round4(current.notchDepth * radialScale);
    edits.turningKnobTipRadius = round4(current.tipRadius * radialScale);
  } else if (current.grip === "wing" || current.grip === "pointer") {
    edits.turningKnobLength = round4(current.length * scaleX);
    edits.turningKnobHubDiameter = round4(current.hubDiameter * scaleZ);
    edits.turningKnobArmWidth = round4(current.armWidth * scaleZ);
    edits.turningKnobArmTipWidth = round4(current.armTipWidth * scaleZ);
  } else {
    edits.turningKnobDiameter = round4(current.diameter * radialScale);
    edits.turningKnobFluteDepth = round4(current.fluteDepth * radialScale);
  }
  const nextPlan = turningKnobPlan(turningKnobFieldsOf({ ...shape, ...edits }));
  const result: Partial<WorkplaneShape> = {
    ...edits,
    width: nextPlan.width,
    depth: nextPlan.depth,
    size: Math.max(nextPlan.width, nextPlan.depth),
    height: nextPlan.totalHeight,
    turningKnobCollarHeight: nextPlan.collarHeight,
    turningKnobCollarDiameter: nextPlan.collarDiameter,
    turningKnobChamfer: nextPlan.chamfer,
  };
  if (nextPlan.grip === "star") {
    result.turningKnobDiameter = nextPlan.diameter;
    result.turningKnobNotchDepth = nextPlan.notchDepth;
    result.turningKnobTipRadius = nextPlan.tipRadius;
  } else if (nextPlan.grip === "wing" || nextPlan.grip === "pointer") {
    result.turningKnobLength = nextPlan.length;
    result.turningKnobHubDiameter = nextPlan.hubDiameter;
    result.turningKnobArmWidth = nextPlan.armWidth;
    result.turningKnobArmTipWidth = nextPlan.armTipWidth;
  } else {
    result.turningKnobDiameter = nextPlan.diameter;
    result.turningKnobFlutes = nextPlan.flutes;
    result.turningKnobFluteDepth = nextPlan.fluteDepth;
  }
  return result;
}

const MAX_CHORD_ERROR = 0.01;

/**
 * Builds deterministic sample angles for every segment of a `CadModifierProfileLoop`,
 * including every interior cardinal angle (multiples of pi/2) so the sampled outline
 * hits all outermost +/-x and +/-z spots of the exact bounding box.
 */
function loopSegmentAngles(loop: CadModifierProfileLoop, grip: TurningKnobGrip): number[][] {
  const maxAngle = grip === "fluted" ? Math.PI / 20 : Math.PI / 48;
  return loop.segments.map((seg) => {
    if (seg.kind !== "arc") return [];
    const sweep = seg.end - seg.start;
    // A wide arc needs finer steps than the angle alone gives: no chord strays more than 0.01 mm from it.
    const chordAngle = 2 * Math.acos(1 - Math.min(1, MAX_CHORD_ERROR / Math.max(seg.rx, seg.rz)));
    const steps = Math.max(4, Math.ceil(Math.abs(sweep) / Math.min(maxAngle, chordAngle)));
    const angles: number[] = [];
    for (let s = 0; s < steps; s += 1) {
      angles.push(seg.start + (sweep * s) / steps);
    }
    // Insert every strictly interior cardinal angle (q * pi/2) on convex (CCW) arcs so +/-x and +/-z extrema are exact vertices.
    // Snap an adjacent uniform sample when close so earcut never sees near-duplicate vertices.
    if (sweep > 0) {
      const edgeTol = 1e-3;
      const snapGap = Math.max(edgeTol, sweep / (steps * 4));
      for (let q = Math.ceil((seg.start + edgeTol) / (Math.PI / 2)); q * (Math.PI / 2) < seg.end - edgeTol; q += 1) {
        const card = q * (Math.PI / 2);
        let snapped = false;
        for (let k = 1; k < angles.length; k += 1) {
          if (Math.abs(angles[k] - card) < snapGap) {
            angles[k] = card;
            snapped = true;
            break;
          }
        }
        if (!snapped) angles.push(card);
      }
      angles.sort((a, b) => a - b);
    }
    return angles;
  });
}

/**
 * Samples a `CadModifierProfileLoop` with the shared `segmentAngles` so that
 * two offset loops (e.g. chamfered vs unchamfered) have exact 1-to-1 vertex correspondence.
 */
function sampleLoopPoints(loop: CadModifierProfileLoop, segmentAngles: number[][]): Vec2[] {
  const points: Vec2[] = [];
  let cx = loop.x;
  let cz = loop.z;
  for (let i = 0; i < loop.segments.length; i += 1) {
    const seg = loop.segments[i];
    if (seg.kind === "line") {
      points.push({ x: cx, z: cz });
      cx = seg.x;
      cz = seg.z;
    } else if (seg.kind === "arc") {
      const angles = segmentAngles[i];
      for (const a of angles) {
        points.push({ x: seg.cx + seg.rx * Math.cos(a), z: seg.cz + seg.rz * Math.sin(a) });
      }
      cx = seg.x;
      cz = seg.z;
    } else {
      points.push({ x: cx, z: cz });
      cx = seg.x;
      cz = seg.z;
    }
  }
  return points;
}

function circleRing(cx: number, cz: number, radius: number, segments = 64): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({ x: cx + radius * Math.cos(a), z: cz + radius * Math.sin(a) });
  }
  return pts;
}

/** Regular hexagon ring centred at (cx, cz), flats parallel to Z (corners on +/-Z, flats on +/-X, matching nutPocketSizes). */
export function hexPocketRing(cx: number, cz: number, acrossFlats: number): Vec2[] {
  const r = acrossFlats / (2 * Math.cos(Math.PI / 6));
  const pts: Vec2[] = [];
  for (let i = 0; i < 6; i += 1) {
    // Corners at 30, 90, 150, 210, 270, 330 deg -> flats at 0, 60, 120, 180, 240, 300 deg (i.e. +/-X are flats).
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    pts.push({ x: cx + r * Math.cos(a), z: cz + r * Math.sin(a) });
  }
  return pts;
}

/**
 * Builds the closed, watertight display mesh for the turning knob in its centered bounding-box frame.
 * Every ring shares vertex indices with its adjacent walls and caps (zero T-junctions).
 */
export function createTurningKnobGeometry(fields: TurningKnobFields = {}): THREE.BufferGeometry {
  const plan = turningKnobPlan(fields);
  const positions: number[] = [];
  const indices: number[] = [];

  const addRing = (pts: Vec2[], y: number): number[] => {
    const ring: number[] = [];
    for (const p of pts) {
      ring.push(positions.length / 3);
      positions.push(p.x, y, p.z);
    }
    return ring;
  };

  // Stitch two rings of equal length: low (y0) to high (y1).
  // `outward = true`: normal points outward from a CCW (increasing atan2(z, x)) ring.
  // `outward = false`: normal points inward (for a bore/pocket wall).
  const stitchRings = (low: number[], high: number[], outward: boolean) => {
    const n = low.length;
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      if (outward) {
        indices.push(low[i], high[i], low[j]);
        indices.push(low[j], high[i], high[j]);
      } else {
        indices.push(low[i], low[j], high[i]);
        indices.push(low[j], high[j], high[i]);
      }
    }
  };

  // Triangulate a horizontal planar face at constant y bounded by `outerRing` (CCW in (x, z))
  // and optional `holeRing` (also CCW in (x, z)).
  // `faceUp = true` -> normal +Y; `faceUp = false` -> normal -Y.
  const addPlanarCap = (outerRing: number[], holeRing: number[] | null, faceUp: boolean) => {
    const toVec2 = (idx: number) => new THREE.Vector2(positions[idx * 3], positions[idx * 3 + 2]);
    const contour = outerRing.map(toVec2);
    const holes = holeRing ? [holeRing.map(toVec2)] : [];
    const tris = THREE.ShapeUtils.triangulateShape(contour, holes);
    const allIds = holeRing ? [...outerRing, ...holeRing] : outerRing;
    for (const [a, b, c] of tris) {
      // triangulateShape returns CCW triangles in 2D (x, z).
      // In Y-up 3D, CCW in (x, z) has normal (0, -1, 0) (-Y).
      if (faceUp) {
        indices.push(allIds[a], allIds[c], allIds[b]);
      } else {
        indices.push(allIds[a], allIds[b], allIds[c]);
      }
    }
  };

  // 1. Sample grip outer loops (same segment angles for full and chamfered loops).
  const mainLoop = turningKnobOutlineLoop(plan, 0);
  const segAngles = loopSegmentAngles(mainLoop, plan.grip);
  const mainPts = sampleLoopPoints(mainLoop, segAngles);

  const botChamfer = plan.chamfer;
  const topChamfer = plan.gripTopChamfer;

  const ringGripBotOut = addRing(mainPts, botChamfer);
  const ringGripBotIn = botChamfer > 1e-6
    ? addRing(sampleLoopPoints(turningKnobOutlineLoop(plan, botChamfer), segAngles), 0)
    : ringGripBotOut;

  const hasMiddleWall = plan.gripHeight - botChamfer - topChamfer > 1e-6;
  const ringGripTopOut = hasMiddleWall ? addRing(mainPts, plan.gripHeight - topChamfer) : ringGripBotOut;
  const ringGripTopIn = topChamfer > 1e-6
    ? addRing(sampleLoopPoints(turningKnobOutlineLoop(plan, topChamfer), segAngles), plan.gripHeight)
    : ringGripTopOut;

  if (botChamfer > 1e-6) stitchRings(ringGripBotIn, ringGripBotOut, true);
  if (hasMiddleWall) stitchRings(ringGripBotOut, ringGripTopOut, true);
  if (topChamfer > 1e-6) stitchRings(ringGripTopOut, ringGripTopIn, true);

  // 2. Collar outer wall (if collarHeight > 0). The plan guarantees a >= 0.3 mm radial ledge inside ringGripTopIn.
  const collarR = plan.collarDiameter / 2;
  let topOuterRing = ringGripTopIn;
  if (plan.collarHeight > 1e-6) {
    const ringCollarBot = addRing(circleRing(plan.axisX, plan.axisZ, collarR, 64), plan.gripHeight);
    addPlanarCap(ringGripTopIn, ringCollarBot, true);

    if (plan.collarChamfer > 1e-6) {
      const ringCollarRim = addRing(circleRing(plan.axisX, plan.axisZ, collarR, 64), plan.totalHeight - plan.collarChamfer);
      const ringCollarTop = addRing(circleRing(plan.axisX, plan.axisZ, Math.max(0.1, collarR - plan.collarChamfer), 64), plan.totalHeight);
      stitchRings(ringCollarBot, ringCollarRim, true);
      stitchRings(ringCollarRim, ringCollarTop, true);
      topOuterRing = ringCollarTop;
    } else {
      const ringCollarTop = addRing(circleRing(plan.axisX, plan.axisZ, collarR, 64), plan.totalHeight);
      stitchRings(ringCollarBot, ringCollarTop, true);
      topOuterRing = ringCollarTop;
    }
  }

  // 3. Centre cavity & top/bottom caps.
  const shiftPts = (pts: Vec2[]) => pts.map((p) => ({ x: p.x + plan.axisX, z: p.z + plan.axisZ }));

  if (plan.center === "none") {
    addPlanarCap(ringGripBotIn, null, false);
    addPlanarCap(topOuterRing, null, true);
  } else if (plan.center === "hex") {
    const hexPts = hexPocketRing(plan.axisX, plan.axisZ, plan.hexPocketAcrossFlats);
    const clearPts = circleRing(plan.axisX, plan.axisZ, plan.hexHoleDiameter / 2, 48);
    if (plan.pocketSide === "grip") {
      const ringHexBot = addRing(hexPts, 0);
      const ringHexTop = addRing(hexPts, plan.pocketDepth);
      const ringClearBot = addRing(clearPts, plan.pocketDepth);
      const ringClearTop = addRing(clearPts, plan.totalHeight);
      stitchRings(ringHexBot, ringHexTop, false);
      addPlanarCap(ringHexTop, ringClearBot, false);
      stitchRings(ringClearBot, ringClearTop, false);
      addPlanarCap(ringGripBotIn, ringHexBot, false);
      addPlanarCap(topOuterRing, ringClearTop, true);
    } else {
      const floorY = plan.totalHeight - plan.pocketDepth;
      const ringClearBot = addRing(clearPts, 0);
      const ringClearTop = addRing(clearPts, floorY);
      const ringHexBot = addRing(hexPts, floorY);
      const ringHexTop = addRing(hexPts, plan.totalHeight);
      stitchRings(ringClearBot, ringClearTop, false);
      addPlanarCap(ringHexBot, ringClearTop, true);
      stitchRings(ringHexBot, ringHexTop, false);
      addPlanarCap(ringGripBotIn, ringClearBot, false);
      addPlanarCap(topOuterRing, ringHexTop, true);
    }
  } else if (plan.center === "insert") {
    const floorY = plan.totalHeight - plan.insertHoleDepth;
    const pts = circleRing(plan.axisX, plan.axisZ, plan.insertDiameter / 2, 48);
    const ringFloor = addRing(pts, floorY);
    const ringTop = addRing(pts, plan.totalHeight);
    stitchRings(ringFloor, ringTop, false);
    addPlanarCap(ringFloor, null, true);
    addPlanarCap(ringGripBotIn, null, false);
    addPlanarCap(topOuterRing, ringTop, true);
  } else {
    // "shaft" or "round"
    const borePts = plan.center === "shaft" && plan.shaftBore
      ? shiftPts(shaftBoreRing(plan.shaftBore, Math.PI / 32))
      : circleRing(plan.axisX, plan.axisZ, plan.centerHoleSize / 2, 48);
    if (plan.holeDepth > 1e-6) {
      const floorY = plan.totalHeight - plan.holeDepth;
      const ringFloor = addRing(borePts, floorY);
      const ringTop = addRing(borePts, plan.totalHeight);
      stitchRings(ringFloor, ringTop, false);
      addPlanarCap(ringFloor, null, true);
      addPlanarCap(ringGripBotIn, null, false);
      addPlanarCap(topOuterRing, ringTop, true);
    } else {
      const ringBot = addRing(borePts, 0);
      const ringTop = addRing(borePts, plan.totalHeight);
      stitchRings(ringBot, ringTop, false);
      addPlanarCap(ringGripBotIn, ringBot, false);
      addPlanarCap(topOuterRing, ringTop, true);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return toCreasedNormals(geometry, Math.PI / 6);
}
