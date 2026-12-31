import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { normalizeBoreClearance, normalizeShaftBoreForm, shaftBore, shaftBoreReach, shaftBoreRing, shaftDiameterLimit, type ShaftBore } from "@/lib/shaftBore";
import { bearingSizedPatch } from "@/lib/bearingGeometry";
import { eggSizedPatch } from "@/lib/eggPlan";
import { shapedSizedPatch } from "@/lib/shapedCylinder";
import { turningKnobSizedPatch } from "@/lib/turningKnob";
import { shelfConnectorSizedPatch } from "@/lib/shelfConnector";
import { pipeFittingSizedPatch } from "@/lib/pipeFittingPlan";
import { tubeBellSizedPatch, tubeHasActiveBell } from "@/lib/tubeBell";
import { hingeScaledPatch } from "@/lib/hingeGeometry";
import { brickSizedPatch } from "@/lib/brickResize";
import { brailleSizedPatch } from "@/lib/brailleResize";
import { latchSizedPatch } from "@/lib/latchShape";
import { isToothedPulleyGroove, minPulleyTeeth, PULLEY_BELTS, pulleyBeltOutsideDiameter, pulleyBeltPitchDiameter, pulleyGrooveForm, type ToothedPulleyGroove } from "@/lib/pulleyBelts";
import type { PulleyBearing, PulleyGroove, WorkplaneShape } from "@/types/layerling";
import {
  PULLEY_GROOVES,
  MAX_PULLEY_TEETH,
  MIN_PULLEY_BELT_WIDTH,
  MAX_PULLEY_BELT_WIDTH,
  MAX_PULLEY_FLANGE,
  MIN_PULLEY_FLANGE_RISE,
  MAX_PULLEY_FLANGE_RISE,
  MAX_PULLEY_HUB_HEIGHT,
  MIN_PULLEY_DIAMETER,
  MAX_PULLEY_DIAMETER,
  MIN_PULLEY_GROOVE_ANGLE,
  MAX_PULLEY_GROOVE_ANGLE,
  MIN_PULLEY_GROOVE_DEPTH,
  MAX_PULLEY_GROOVE_DEPTH,
  MIN_PULLEY_GROOVE_WIDTH,
  MAX_PULLEY_GROOVE_WIDTH,
  MIN_PULLEY_ROPE_DIAMETER,
  MAX_PULLEY_ROPE_DIAMETER,
  MIN_PULLEY_THRUST_RING_HEIGHT,
  MAX_PULLEY_THRUST_RING_HEIGHT,
} from "@/lib/shapeSettingLimits";

export {
  MIN_PULLEY_TEETH,
  MAX_PULLEY_TEETH,
  MIN_PULLEY_BELT_WIDTH,
  MAX_PULLEY_BELT_WIDTH,
  MAX_PULLEY_FLANGE,
  MIN_PULLEY_FLANGE_RISE,
  MAX_PULLEY_FLANGE_RISE,
  MAX_PULLEY_HUB_HEIGHT,
  MIN_PULLEY_DIAMETER,
  MAX_PULLEY_DIAMETER,
  MIN_PULLEY_GROOVE_ANGLE,
  MAX_PULLEY_GROOVE_ANGLE,
  MIN_PULLEY_GROOVE_DEPTH,
  MAX_PULLEY_GROOVE_DEPTH,
  MIN_PULLEY_GROOVE_WIDTH,
  MAX_PULLEY_GROOVE_WIDTH,
  MIN_PULLEY_ROPE_DIAMETER,
  MAX_PULLEY_ROPE_DIAMETER,
  MIN_PULLEY_THRUST_RING_HEIGHT,
  MAX_PULLEY_THRUST_RING_HEIGHT,
  MIN_PULLEY_THRUST_RING_DIAMETER,
  MAX_PULLEY_THRUST_RING_DIAMETER,
  PULLEY_GROOVES,
  PULLEY_BEARINGS,
} from "@/lib/shapeSettingLimits";

/*
 * Pulley (Discussions #1319 and #2603):
 * - "gt2": a 2 mm GT2 timing belt pulley with true-arc grooves, flanges, hub and bore.
 * - "htd3", "htd5", "htd8", "t5", "at5": the same pulley for the timing belts in pulleyBelts.ts.
 * - "v": a V-groove pulley for V-belts or ropes, sized by its groove-bottom (root) diameter,
 *   groove angle (default 40°), groove depth and top width.
 * - "round": a round-groove rope pulley (sheave) for a rope of diameter d, with semicircular
 *   trough radius r_g = d/2 + max(0.2, 0.05 * d) and side flanges rising above the rope.
 *
 * All three groove types optionally take either:
 * - Thrust rings on both end faces around the shaft bore to reduce bracket friction, or
 * - A seat for a standard deep-groove ball bearing (623, 625, 688, 608, 6001) instead of
 *   the shaft bore, from the bottom or from both sides with a shoulder and free-running
 *   through-hole between them (with a bearing no thrust ring is built; the pulley runs on
 *   the bearing's inner race or a washer).
 *
 * Built in the shape's own frame: y up from y = 0, centred on x and z, angles from +x towards +z.
 */

export const GT2_GROOVE_DEPTH = 0.75;
export const GT2_TIP_RADIUS = 0.555;
export const GT2_FLANK_RADIUS = 1;
export const GT2_FLANK_OFFSET = 0.4;
export const GT2_FILLET_RADIUS = 0.15;

export const DEFAULT_PULLEY_TEETH = 20;
export const DEFAULT_PULLEY_BELT_WIDTH = 7;
export const DEFAULT_PULLEY_FLANGE = 1;
export const DEFAULT_PULLEY_FLANGE_RISE = 1.5;
export const DEFAULT_PULLEY_HUB_HEIGHT = 6;
export const DEFAULT_PULLEY_HUB_DIAMETER = 12;
export const DEFAULT_PULLEY_BORE = 5;

export const DEFAULT_PULLEY_DIAMETER = 24;
export const DEFAULT_PULLEY_GROOVE_ANGLE = 40;
export const DEFAULT_PULLEY_GROOVE_DEPTH = 4;
export const DEFAULT_PULLEY_GROOVE_WIDTH = 4;
export const DEFAULT_PULLEY_ROPE_DIAMETER = 4;
export const DEFAULT_PULLEY_THRUST_RING_HEIGHT = 0.6;

/** The thinnest wall left round the bore or bearing seat, in mm. */
export const MIN_PULLEY_WALL = 0.8;
/** The thinnest shoulder between two bearing seats (or above one), in mm. */
export const MIN_BEARING_SHOULDER = 1;
/** Below this a flange or a hub counts as none. */
const MIN_PART = 0.05;

export type PulleyBearingSpec = {
  id: Exclude<PulleyBearing, "none">;
  /** Inner diameter (shaft size), in mm. */
  bore: number;
  /** Outer diameter (seat size before clearance), in mm. */
  od: number;
  /** Axial width (seat depth), in mm. */
  width: number;
  /**
   * The hole through the shoulder on a new pulley, in mm: wider than the inner ring's shoulder (623 5.2, 625 8.4,
   * 688 10.2, 608 12.1, 6001 17 mm), so that ring turns free, and narrower than the outer ring's inside, so the
   * shoulder still holds the outer one all round.
   */
  throughDiameter: number;
};

export const PULLEY_BEARING_SPECS: readonly PulleyBearingSpec[] = [
  { id: "623", bore: 3, od: 10, width: 4, throughDiameter: 6.2 },
  { id: "625", bore: 5, od: 16, width: 5, throughDiameter: 10 },
  { id: "688", bore: 8, od: 16, width: 5, throughDiameter: 11.6 },
  { id: "608", bore: 8, od: 22, width: 7, throughDiameter: 14.3 },
  { id: "6001", bore: 12, od: 28, width: 8, throughDiameter: 19.2 },
];

export function pulleyBearingSpec(bearing?: PulleyBearing): PulleyBearingSpec | null {
  if (!bearing || bearing === "none") return null;
  return PULLEY_BEARING_SPECS.find((spec) => spec.id === bearing) ?? null;
}

export function normalizePulleyGroove(value?: unknown): PulleyGroove {
  return (PULLEY_GROOVES as readonly unknown[]).includes(value) ? (value as PulleyGroove) : "gt2";
}

export function normalizePulleyBearing(value?: unknown): PulleyBearing {
  return value === "623" || value === "625" || value === "688" || value === "608" || value === "6001" ? value : "none";
}

export function normalizePulleyBearingCount(value?: unknown): 1 | 2 {
  return value === 2 ? 2 : 1;
}

/** Round rope groove radius for rope diameter `d`: d/2 + small clearance (at least 0.2 mm or 5% of d). */
export function ropeGrooveRadius(ropeDiameter: number): number {
  const d = clamp(ropeDiameter, MIN_PULLEY_ROPE_DIAMETER, MAX_PULLEY_ROPE_DIAMETER);
  return d / 2 + Math.max(0.2, 0.05 * d);
}

/** Default flange rise above the semicircular trough for a round rope pulley: at least 0.5 * d (total depth >= ~1.05 * d). */
export function defaultRoundFlangeRise(ropeDiameter: number): number {
  return clamp(Math.max(DEFAULT_PULLEY_FLANGE_RISE, Math.round(ropeDiameter * 5) / 10), MIN_PULLEY_FLANGE_RISE, MAX_PULLEY_FLANGE_RISE);
}

type PulleySource = Pick<
  WorkplaneShape,
  | "teeth"
  | "centerHoleSize"
  | "boreForm"
  | "boreFlat"
  | "boreTeeth"
  | "boreKeyWidth"
  | "boreClearance"
  | "boreRotation"
  | "pulleyGroove"
  | "pulleyDiameter"
  | "pulleyGrooveAngle"
  | "pulleyGrooveDepth"
  | "pulleyGrooveWidth"
  | "pulleyRopeDiameter"
  | "pulleyThrustRing"
  | "pulleyThrustRingHeight"
  | "pulleyThrustRingDiameter"
  | "pulleyBearing"
  | "pulleyBearingCount"
  | "pulleyBeltWidth"
  | "pulleyFlange"
  | "pulleyFlangeRise"
  | "pulleyHubHeight"
  | "pulleyHubDiameter"
  | "pulleyV2"
>;

export type PulleyBearingSeat = {
  spec: PulleyBearingSpec;
  /** Seat radius (OD/2 + clearance). */
  seatRadius: number;
  /** Through-hole radius for the shaft & inner race clearance. */
  throughRadius: number;
  /** Axial seat depth (= bearing width). */
  depth: number;
  /** True when two seats are cut (one from bottom, one from top). */
  bothEnds: boolean;
  /** True when there is a retaining shoulder (always true for bothEnds; for single when height >= depth + shoulder). */
  hasShoulder: boolean;
};

export type PulleyMeasures = {
  groove: PulleyGroove;
  teeth: number;
  /** Groove bottom (root) diameter for v/round, or 2 * rootRadius. */
  grooveDiameter: number;
  /** V-groove included angle in degrees. */
  grooveAngle: number;
  /** V-groove radial depth in mm. */
  grooveDepth: number;
  /** V-groove effective top width in mm (>= 2 * grooveDepth * tan(angle/2)). */
  grooveWidth: number;
  /** V-groove flat bottom width in mm (>= 0). */
  grooveBottomWidth: number;
  /** Round rope diameter in mm. */
  ropeDiameter: number;
  /** Round rope groove arc radius in mm. */
  ropeGrooveRadius: number;
  /** The outside circle the lands / groove top lie on, and the circle through the groove bottom. */
  outsideRadius: number;
  rootRadius: number;
  /** Axial width of the groove / toothed band. */
  beltWidth: number;
  /** 0 for none. */
  flange: number;
  flangeRadius: number;
  /** 0 for none. */
  hubHeight: number;
  hubRadius: number;
  /** Thrust ring on each end face (0 height for none). */
  thrustRingHeight: number;
  thrustRingRadius: number;
  thrustRingMinDiameter: number;
  thrustRingMaxDiameter: number;
  /** Active bearing seat, or null when using a shaft bore (or when the chosen bearing does not fit). */
  bearing: PulleyBearingSeat | null;
  /** Requested bearing id ("none" for shaft bore). */
  bearingKind: PulleyBearing;
  /** Whether the chosen bearing fits, or why it cannot be cut without growing the pulley. */
  bearingFit: "none" | "ok" | "tooWide" | "tooThin";
  /** Whether 2 bearings fit axially (and radially into the hub if present). */
  bearingDoubleFits: boolean;
  /** Minimum root diameter needed for the chosen bearing (with current clearance). */
  bearingMinDiameter: number;
  /** Minimum body height needed for 1 or 2 bearings. */
  bearingMinHeight: number;
  /** 0 for none; the round part of the bore, its clearance included (0 when bearing is active). */
  boreRadius: number;
  /** The bore as it is cut, round or with flats for a motor shaft (Discussion #2436); null for none or bearing. */
  bore: ShaftBore | null;
  /** The shaft's diameter the bore is made for, within what the pulley allows: the field's value. */
  shaftDiameter: number;
  /** The widest shaft the pulley takes with this clearance. */
  shaftLimit: number;
  /** Bottom to top. */
  height: number;
  /** Across the widest part. */
  diameter: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finite(value: number | undefined, fallback: number) {
  return Number.isFinite(value) ? (value as number) : fallback;
}

/** The number of teeth a pulley is built with: a belt of a larger pitch does not bend round as few as GT2 does. */
export function normalizePulleyTeeth(value?: number, groove: PulleyGroove = "gt2") {
  return clamp(Math.round(finite(value, DEFAULT_PULLEY_TEETH)), minPulleyTeeth(groove), MAX_PULLEY_TEETH);
}

export function pulleyPitchDiameter(teeth?: number, groove: ToothedPulleyGroove = "gt2") {
  return pulleyBeltPitchDiameter(groove, normalizePulleyTeeth(teeth, groove));
}

export function pulleyOutsideDiameter(teeth?: number, groove: ToothedPulleyGroove = "gt2") {
  return pulleyBeltOutsideDiameter(groove, normalizePulleyTeeth(teeth, groove));
}

export function pulleyMeasures(shape: PulleySource): PulleyMeasures {
  const groove = normalizePulleyGroove(shape.pulleyGroove);
  const toothed = isToothedPulleyGroove(groove);
  const teeth = normalizePulleyTeeth(shape.teeth, groove);
  const grooveDiameter = clamp(finite(shape.pulleyDiameter, DEFAULT_PULLEY_DIAMETER), MIN_PULLEY_DIAMETER, MAX_PULLEY_DIAMETER);
  const grooveAngle = clamp(finite(shape.pulleyGrooveAngle, DEFAULT_PULLEY_GROOVE_ANGLE), MIN_PULLEY_GROOVE_ANGLE, MAX_PULLEY_GROOVE_ANGLE);
  const grooveDepth = clamp(finite(shape.pulleyGrooveDepth, DEFAULT_PULLEY_GROOVE_DEPTH), MIN_PULLEY_GROOVE_DEPTH, MAX_PULLEY_GROOVE_DEPTH);
  const ropeDiameter = clamp(finite(shape.pulleyRopeDiameter, DEFAULT_PULLEY_ROPE_DIAMETER), MIN_PULLEY_ROPE_DIAMETER, MAX_PULLEY_ROPE_DIAMETER);
  const rGroove = ropeGrooveRadius(ropeDiameter);

  const halfAngleRad = ((grooveAngle / 2) * Math.PI) / 180;
  const minVTopWidth = 2 * grooveDepth * Math.tan(halfAngleRad);
  const wantedVWidth = clamp(finite(shape.pulleyGrooveWidth, DEFAULT_PULLEY_GROOVE_WIDTH), MIN_PULLEY_GROOVE_WIDTH, MAX_PULLEY_GROOVE_WIDTH);
  const grooveWidth = Math.max(wantedVWidth, minVTopWidth);
  const grooveBottomWidth = Math.max(0, grooveWidth - minVTopWidth);

  let outsideRadius: number;
  let rootRadius: number;
  let beltWidth: number;

  if (groove === "v") {
    rootRadius = grooveDiameter / 2;
    outsideRadius = rootRadius + grooveDepth;
    beltWidth = grooveWidth;
  } else if (groove === "round") {
    rootRadius = grooveDiameter / 2;
    outsideRadius = rootRadius + rGroove;
    beltWidth = 2 * rGroove;
  } else {
    outsideRadius = pulleyOutsideDiameter(teeth, groove) / 2;
    rootRadius = outsideRadius - (groove === "gt2" ? GT2_GROOVE_DEPTH : pulleyGrooveForm(groove, teeth).depth);
    beltWidth = clamp(finite(shape.pulleyBeltWidth, DEFAULT_PULLEY_BELT_WIDTH), MIN_PULLEY_BELT_WIDTH, MAX_PULLEY_BELT_WIDTH);
  }

  let flange = clamp(finite(shape.pulleyFlange, DEFAULT_PULLEY_FLANGE), 0, MAX_PULLEY_FLANGE);
  if (flange < MIN_PART) flange = 0;

  let flangeRadius: number;
  if (groove === "v") {
    // On a V-pulley the groove flanks already rise to outsideRadius; flange is the cheek thickness on each side.
    flangeRadius = outsideRadius;
  } else if (flange > 0) {
    const defaultRise = groove === "round" ? defaultRoundFlangeRise(ropeDiameter) : DEFAULT_PULLEY_FLANGE_RISE;
    const rise = clamp(finite(shape.pulleyFlangeRise, defaultRise), MIN_PULLEY_FLANGE_RISE, MAX_PULLEY_FLANGE_RISE);
    flangeRadius = outsideRadius + rise;
  } else {
    flangeRadius = outsideRadius;
  }

  let hubHeight = clamp(finite(shape.pulleyHubHeight, DEFAULT_PULLEY_HUB_HEIGHT), 0, MAX_PULLEY_HUB_HEIGHT);
  if (hubHeight < MIN_PART) hubHeight = 0;

  // The hub stands on the top flange (or top face) and stays within it; without flanges on a toothed one it stays inside the tooth roots.
  const hubLimit = flange > 0 ? flangeRadius : toothed ? rootRadius - 0.2 : outsideRadius;
  const clearance = normalizeBoreClearance(shape.boreClearance);

  const bearingKind = normalizePulleyBearing(shape.pulleyBearing);
  const bearingSpec = pulleyBearingSpec(bearingKind);
  const bearingCountWanted = normalizePulleyBearingCount(shape.pulleyBearingCount);
  const bodyHeight = 2 * flange + beltWidth + hubHeight;

  let bearing: PulleyBearingSeat | null = null;
  let bearingFit: PulleyMeasures["bearingFit"] = "none";
  let bearingDoubleFits = false;
  let bearingMinDiameter = 0;
  let bearingMinHeight = 0;
  let hubRadius = 0;
  let bore: ShaftBore | null = null;
  let boreRadius = 0;
  let shaftDiameter = 0;
  let shaftLimit = 0;

  if (bearingSpec) {
    const seatRadius = bearingSpec.od / 2 + clearance;
    // One saved before `pulleyV2` keeps the hole 2 mm wider than the shaft, whose shoulder rubs on the inner ring.
    const throughRadius = (shape.pulleyV2 === true ? bearingSpec.throughDiameter : Math.min(bearingSpec.bore + 2, bearingSpec.od - 2 * MIN_PULLEY_WALL)) / 2;
    bearingMinDiameter = 2 * (seatRadius + MIN_PULLEY_WALL);
    bearingMinHeight = bearingCountWanted === 2 ? 2 * bearingSpec.width + MIN_BEARING_SHOULDER : bearingSpec.width;

    const fitsBodyRadial = seatRadius <= rootRadius - MIN_PULLEY_WALL + 1e-9;
    const fitsSingleAxial = bodyHeight >= bearingSpec.width - 1e-9;
    const fitsDoubleAxial = bodyHeight >= 2 * bearingSpec.width + MIN_BEARING_SHOULDER - 1e-9;
    // A single seat without a shoulder is cut through the whole height, hub included, so the hub must take it then too.
    // On a new pulley (`pulleyV2`), if the main body holds less than MIN_BEARING_SHOULDER above the seat, the retaining
    // shoulder sits inside the hub: keeping the hub narrower than the seat wall detaches it at `width === 2 * flange + beltWidth`
    // (2 solids in OCCT) or leaves a paper-thin web.
    const singleHasShoulder = bodyHeight >= bearingSpec.width + MIN_BEARING_SHOULDER - 1e-9;
    const singleReachesHub = hubHeight > 0 && (!singleHasShoulder || bearingSpec.width + (shape.pulleyV2 === true ? MIN_BEARING_SHOULDER : 0) > 2 * flange + beltWidth + 1e-9);
    const hubCanTakeSeat = hubHeight === 0 || hubLimit >= seatRadius + MIN_PULLEY_WALL - 1e-9;

    bearingDoubleFits = fitsBodyRadial && fitsDoubleAxial && hubCanTakeSeat;
    const useDouble = bearingCountWanted === 2 && bearingDoubleFits;
    const hubHoleWanted = useDouble || singleReachesHub ? seatRadius : throughRadius;
    const hubFloor = Math.min(hubLimit, hubHoleWanted + MIN_PULLEY_WALL);
    hubRadius = hubHeight > 0 ? clamp(finite(shape.pulleyHubDiameter, DEFAULT_PULLEY_HUB_DIAMETER) / 2, hubFloor, hubLimit) : 0;

    const fitsHubRadial = !singleReachesHub || hubRadius >= seatRadius + MIN_PULLEY_WALL - 1e-9;
    const fitsHubDouble = !useDouble || hubHeight === 0 || hubRadius >= seatRadius + MIN_PULLEY_WALL - 1e-9;

    if (!fitsBodyRadial || !fitsHubRadial) {
      bearingFit = "tooWide";
    } else if (!fitsSingleAxial) {
      bearingFit = "tooThin";
    } else {
      bearingFit = "ok";
      const bothEnds = useDouble && fitsHubDouble;
      bearing = {
        spec: bearingSpec,
        seatRadius,
        throughRadius,
        depth: bearingSpec.width,
        bothEnds,
        hasShoulder: bothEnds || singleHasShoulder,
      };
    }
    const boreLimit = Math.max(0, Math.min(rootRadius, hubHeight > 0 ? hubRadius : Infinity) - MIN_PULLEY_WALL);
    shaftLimit = 2 * Math.max(0, boreLimit - clearance);
  } else {
    // The shaft's own size, and the room round it (Discussion #2436): the hole is cut that much wider all round.
    const shaftWanted = Math.max(0, finite(shape.centerHoleSize, DEFAULT_PULLEY_BORE)) / 2;
    const boreWanted = shaftWanted > 0 ? shaftWanted + clearance : 0;
    // A keyway goes further out than the round part; what is held within the walls is the farthest it reaches.
    const keyed = normalizeShaftBoreForm(shape.boreForm) === "keyway";
    const hubFloor = Math.min(hubLimit, (keyed ? shaftBoreReach(shaftBore(2 * shaftWanted, shape)) : boreWanted) + MIN_PULLEY_WALL);
    hubRadius = hubHeight > 0 ? clamp(finite(shape.pulleyHubDiameter, DEFAULT_PULLEY_HUB_DIAMETER) / 2, hubFloor, hubLimit) : 0;
    const boreLimit = Math.max(0, Math.min(rootRadius, hubHeight > 0 ? hubRadius : Infinity) - MIN_PULLEY_WALL);
    const widest = keyed ? shaftDiameterLimit(2 * boreLimit, shape) / 2 : Math.max(0, boreLimit - clearance);
    let shaftRadius = Math.min(shaftWanted, widest);
    if (shaftRadius < MIN_PART) shaftRadius = 0;
    bore = shaftBore(2 * shaftRadius, shape, 2 * boreLimit);
    boreRadius = bore?.radius ?? 0;
    shaftDiameter = 2 * shaftRadius;
    shaftLimit = 2 * widest;
  }

  // Thrust ring on both end faces around the shaft bore (Discussion #2603).
  // With a ball bearing selected, the pulley rotates with the outer race and runs on the inner race or a washer,
  // so no thrust ring is built while keeping stored thrust-ring values for when switching back to a shaft bore.
  // Without flanges on a toothed pulley the ring stays 0.2 mm inside the tooth roots as the hub does: at rootRadius it would touch every groove bottom.
  const bottomFaceRadius = flange > 0 ? flangeRadius : toothed ? rootRadius - 0.2 : outsideRadius;
  const topFaceRadius = hubHeight > 0 ? hubRadius : bottomFaceRadius;
  const ringMinRadius = shaftBoreReach(bore) + MIN_PULLEY_WALL;
  const ringMaxRadius = Math.min(bottomFaceRadius, topFaceRadius);

  let thrustRingHeight = 0;
  let thrustRingRadius = 0;
  if (!bearingSpec && shape.pulleyThrustRing && ringMaxRadius > ringMinRadius + 1e-4) {
    thrustRingHeight = clamp(finite(shape.pulleyThrustRingHeight, DEFAULT_PULLEY_THRUST_RING_HEIGHT), MIN_PULLEY_THRUST_RING_HEIGHT, MAX_PULLEY_THRUST_RING_HEIGHT);
    const defaultRingRadius = Math.min(ringMaxRadius, ringMinRadius + 1.5);
    const wantedRingRadius = finite(shape.pulleyThrustRingDiameter, 2 * defaultRingRadius) / 2;
    thrustRingRadius = clamp(wantedRingRadius, ringMinRadius, ringMaxRadius);
  }

  const height = bodyHeight + 2 * thrustRingHeight;

  return {
    groove,
    teeth,
    grooveDiameter: 2 * rootRadius,
    grooveAngle,
    grooveDepth,
    grooveWidth,
    grooveBottomWidth,
    ropeDiameter,
    ropeGrooveRadius: rGroove,
    outsideRadius,
    rootRadius,
    beltWidth,
    flange,
    flangeRadius,
    hubHeight,
    hubRadius,
    thrustRingHeight,
    thrustRingRadius,
    thrustRingMinDiameter: 2 * ringMinRadius,
    thrustRingMaxDiameter: 2 * ringMaxRadius,
    bearing,
    bearingKind,
    bearingFit,
    bearingDoubleFits,
    bearingMinDiameter,
    bearingMinHeight,
    boreRadius,
    bore,
    shaftDiameter,
    shaftLimit,
    height,
    diameter: 2 * Math.max(flangeRadius, outsideRadius, hubRadius),
  };
}

/** The shape's box as its measures make it. */
export function pulleyFootprint(shape: PulleySource) {
  const measures = pulleyMeasures(shape);
  return { width: measures.diameter, depth: measures.diameter, height: measures.height, size: measures.diameter };
}

/**
 * A handle dragged to a new width or height:
 * - Timing belts: nearest teeth for width, belt width for height.
 * - V-groove: groove bottom diameter for width, groove top width for height.
 * - Round rope groove: groove bottom diameter for width, rope diameter for height.
 * Missing sizes keep what they set.
 */
export function pulleyFromSize(
  shape: PulleySource,
  size: { width?: number; height?: number },
): Partial<Pick<WorkplaneShape, "teeth" | "pulleyBeltWidth" | "pulleyDiameter" | "pulleyGrooveWidth" | "pulleyRopeDiameter">> {
  const measures = pulleyMeasures(shape);
  const fixedHeight = 2 * measures.flange + measures.hubHeight + 2 * measures.thrustRingHeight;

  if (measures.groove === "v") {
    const out: Partial<Pick<WorkplaneShape, "pulleyDiameter" | "pulleyGrooveWidth">> = {};
    if (Number.isFinite(size.width) && Math.abs((size.width as number) - measures.diameter) > 1e-6) {
      out.pulleyDiameter = clamp((size.width as number) - 2 * measures.grooveDepth, MIN_PULLEY_DIAMETER, MAX_PULLEY_DIAMETER);
    }
    if (Number.isFinite(size.height) && Math.abs((size.height as number) - measures.height) > 1e-6) {
      out.pulleyGrooveWidth = clamp((size.height as number) - fixedHeight, MIN_PULLEY_GROOVE_WIDTH, MAX_PULLEY_GROOVE_WIDTH);
    }
    return out;
  }

  if (measures.groove === "round") {
    const out: Partial<Pick<WorkplaneShape, "pulleyDiameter" | "pulleyRopeDiameter">> = {};
    if (Number.isFinite(size.height) && Math.abs((size.height as number) - measures.height) > 1e-6) {
      const targetBand = (size.height as number) - fixedHeight;
      // Inverse of 2 * ropeGrooveRadius(d) = d + 2 * max(0.2, 0.05 * d).
      const d = targetBand <= 4.4 ? targetBand - 0.4 : targetBand / 1.1;
      out.pulleyRopeDiameter = clamp(d, MIN_PULLEY_ROPE_DIAMETER, MAX_PULLEY_ROPE_DIAMETER);
    }
    if (Number.isFinite(size.width) && Math.abs((size.width as number) - measures.diameter) > 1e-6) {
      // Rope diameter changes both groove radius and default flange rise, so measure the rim after updating height.
      const nextMeasures = out.pulleyRopeDiameter !== undefined ? pulleyMeasures({ ...shape, ...out }) : measures;
      const radialRim = nextMeasures.flangeRadius - nextMeasures.rootRadius;
      out.pulleyDiameter = clamp((size.width as number) - 2 * radialRim, MIN_PULLEY_DIAMETER, MAX_PULLEY_DIAMETER);
    }
    return out;
  }

  let teeth = measures.teeth;
  if (Number.isFinite(size.width) && Math.abs((size.width as number) - measures.diameter) > 1e-6) {
    // The flange (or the outside circle) is what is wider than the hub when that is dragged; past the hub's width the teeth still follow.
    const rim = measures.flange > 0 ? measures.flangeRadius - measures.outsideRadius : 0;
    const outside = (size.width as number) - 2 * rim;
    const belt = PULLEY_BELTS[measures.groove];
    teeth = normalizePulleyTeeth((Math.PI * (outside + belt.drop)) / belt.pitch, measures.groove);
    if (belt.chordal) {
      // HTD 8M's chordal addition at 28-33 teeth shifts those outside diameters; pick the closest tooth count.
      let bestError = Math.abs(pulleyOutsideDiameter(teeth, measures.groove) - outside);
      for (const delta of [-1, 1]) {
        const candidate = normalizePulleyTeeth(teeth + delta, measures.groove);
        const error = Math.abs(pulleyOutsideDiameter(candidate, measures.groove) - outside);
        if (error < bestError) { bestError = error; teeth = candidate; }
      }
    }
  }
  let beltWidth = measures.beltWidth;
  if (Number.isFinite(size.height) && Math.abs((size.height as number) - measures.height) > 1e-6) {
    beltWidth = clamp((size.height as number) - fixedHeight, MIN_PULLEY_BELT_WIDTH, MAX_PULLEY_BELT_WIDTH);
  }
  return { teeth, pulleyBeltWidth: beltWidth };
}

/**
 * A patch that sizes a pulley - a dragged handle, a typed width or height, a scale - turned into the groove
 * measures that make that size, with the box they then give. Other shapes' patches pass. Its
 * diameter is the width or the depth that changes; of two that change apart, the one that changes the most.
 */
export function pulleySizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  // A hinge scaled the same all round takes its pin and leaf along (Discussion #2845); it shares this hook with the pulley.
  if (shape.kind === "hinge") return hingeScaledPatch(shape, patch);
  if (shape.kind === "bearing") return bearingSizedPatch(shape, patch);
  if (shape.kind === "egg") return eggSizedPatch(shape, patch);
  if (shape.kind === "shapedCylinder") return shapedSizedPatch(shape, patch);
  if (shape.kind === "turningKnob") return turningKnobSizedPatch(shape, patch);
  if (shape.kind === "shelfConnector") return shelfConnectorSizedPatch(shape, patch);
  if (shape.kind === "pipeFitting") return pipeFittingSizedPatch(shape, patch);
  if ((shape.kind === "tube" || shape.kind === "ring") && tubeHasActiveBell(shape)) return tubeBellSizedPatch(shape, patch);
  // A building brick takes the size as whole studs and plates, never stretched; it shares this hook too.
  if (shape.kind === "brick") return brickSizedPatch(shape, patch);
  // Braille keeps ISO 17049 dots untouched; width/depth size the plate independently and height adjusts only plate thickness.
  if (shape.kind === "braille") return brailleSizedPatch(shape, patch);
  if (shape.kind === "latch") return latchSizedPatch(shape, patch);
  if (shape.kind !== "pulley") return patch;
  const change = (next: number | undefined, current: number) => (Number.isFinite(next) && (next as number) > 0 && current > 0 && Math.abs((next as number) - current) > 1e-6 ? Math.abs(Math.log((next as number) / current)) : 0);
  const widthChange = change(patch.width, shape.width);
  const depthChange = change(patch.depth, shape.depth ?? shape.width);
  const diameter = depthChange > widthChange ? patch.depth : widthChange > 0 ? patch.width : patch.width ?? patch.depth;
  const sized = pulleyFromSize({ ...shape, ...patch }, { width: diameter, height: patch.height });
  return { ...patch, ...sized, ...pulleyFootprint({ ...shape, ...patch, ...sized }) };
}

export type PulleyArc = { cx: number; cz: number; radius: number; start: number; end: number };

type Vec = { x: number; z: number };

const add = (a: Vec, b: Vec, scale = 1): Vec => ({ x: a.x + b.x * scale, z: a.z + b.z * scale });
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, z: a.z - b.z });
const length = (a: Vec) => Math.hypot(a.x, a.z);

/** Where two circles cross: the two points, the one on the left of the line from the first centre to the second first. */
function circleCrossings(c1: Vec, r1: number, c2: Vec, r2: number): [Vec, Vec] {
  const d = length(sub(c2, c1));
  const along = (d * d + r1 * r1 - r2 * r2) / (2 * d);
  const across = Math.sqrt(Math.max(0, r1 * r1 - along * along));
  const unit = { x: (c2.x - c1.x) / d, z: (c2.z - c1.z) / d };
  const foot = add(c1, unit, along);
  const normal = { x: -unit.z, z: unit.x };
  return [add(foot, normal, across), add(foot, normal, -across)];
}

function arcBetween(centre: Vec, radius: number, from: Vec, to: Vec): PulleyArc {
  const start = Math.atan2(from.z - centre.z, from.x - centre.x);
  let delta = Math.atan2(to.z - centre.z, to.x - centre.x) - start;
  // Every arc of the outline is less than half a turn.
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  return { cx: centre.x, cz: centre.z, radius, start, end: start + delta };
}

/**
 * The outline of the toothed band as true arcs, in order with rising angle from the left end of the
 * first groove's fillet (groove 0 is centred on +x): per groove fillet, flank, tip, flank, fillet,
 * then the land on the outside circle to the next groove.
 */
export function pulleyToothArcs(measures: Pick<PulleyMeasures, "teeth" | "outsideRadius">): PulleyArc[] {
  const { teeth, outsideRadius: R } = measures;
  const origin = { x: 0, z: 0 };
  const grooves = Array.from({ length: teeth }, (_, index) => {
    const angle = (index * 2 * Math.PI) / teeth;
    const out = { x: Math.cos(angle), z: Math.sin(angle) };
    const across = { x: -out.z, z: out.x };
    const local = (a: number, b: number) => add(add({ x: R * out.x, z: R * out.z }, across, a), out, b);
    const tip = local(0, -(GT2_GROOVE_DEPTH - GT2_TIP_RADIUS));
    // The flank on the side towards the next groove (a > 0) is the circle centred 0.4 mm back across the middle.
    const side = (sign: 1 | -1) => {
      const flank = local(-sign * GT2_FLANK_OFFSET, 0);
      const crossings = circleCrossings(origin, R - GT2_FILLET_RADIUS, flank, GT2_FLANK_RADIUS + GT2_FILLET_RADIUS);
      const across0 = (point: Vec) => (point.x - R * out.x) * across.x + (point.z - R * out.z) * across.z;
      const fillet = sign > 0 ? (across0(crossings[0]) > across0(crossings[1]) ? crossings[0] : crossings[1]) : (across0(crossings[0]) < across0(crossings[1]) ? crossings[0] : crossings[1]);
      const land = { x: (fillet.x * R) / length(fillet), z: (fillet.z * R) / length(fillet) };
      const toFillet = sub(fillet, flank);
      const filletFlank = add(flank, toFillet, GT2_FLANK_RADIUS / length(toFillet));
      const toTip = sub(tip, flank);
      const flankTip = add(flank, toTip, GT2_FLANK_RADIUS / length(toTip));
      return { flank, fillet, land, filletFlank, flankTip };
    };
    return { tip, left: side(-1), right: side(1) };
  });
  const arcs: PulleyArc[] = [];
  grooves.forEach((groove, index) => {
    const { left, right, tip } = groove;
    arcs.push(arcBetween(left.fillet, GT2_FILLET_RADIUS, left.land, left.filletFlank));
    arcs.push(arcBetween(left.flank, GT2_FLANK_RADIUS, left.filletFlank, left.flankTip));
    arcs.push(arcBetween(tip, GT2_TIP_RADIUS, left.flankTip, right.flankTip));
    arcs.push(arcBetween(right.flank, GT2_FLANK_RADIUS, right.flankTip, right.filletFlank));
    arcs.push(arcBetween(right.fillet, GT2_FILLET_RADIUS, right.filletFlank, right.land));
    arcs.push(arcBetween(origin, R, right.land, grooves[(index + 1) % teeth].left.land));
  });
  return arcs;
}

/** A piece of the toothed band's outline: a true arc, or a straight flank or groove bottom. */
export type PulleyOutlinePiece = ({ kind: "arc" } & PulleyArc) | { kind: "line"; from: Vec; to: Vec };

/**
 * The toothed band's outline of any timing belt, in order with rising angle, groove 0 centred on +x. GT2 is its
 * arcs above; the others are, per groove, the rounding from the outside circle, the straight flank, the radius to
 * the bottom, the flat there (where there is one) and the same back up, then the land to the next groove.
 */
export function pulleyToothOutline(measures: Pick<PulleyMeasures, "teeth" | "outsideRadius" | "groove">): PulleyOutlinePiece[] {
  const { teeth, outsideRadius: R, groove } = measures;
  if (groove === "gt2" || !isToothedPulleyGroove(groove)) return pulleyToothArcs(measures).map((arc) => ({ kind: "arc", ...arc }));
  const form = pulleyGrooveForm(groove, teeth);
  const lean = (form.flank * Math.PI) / 180;
  // One side of the groove in its own frame: a across the middle, b out from the axis.
  const normal = { a: Math.cos(lean), b: -Math.sin(lean) };
  const along = { a: Math.sin(lean), b: Math.cos(lean) };
  const root = { a: form.floorHalf, b: R - form.depth + form.rootRadius };
  const flankFoot = { a: root.a + form.rootRadius * normal.a, b: root.b + form.rootRadius * normal.b };
  // The rounding's centre lies its radius outside the flank and as far inside the outside circle.
  const offset = flankFoot.a * normal.a + flankFoot.b * normal.b + form.tipRadius;
  const reach = Math.sqrt(Math.max(0, (R - form.tipRadius) ** 2 - offset * offset));
  const tip = { a: offset * normal.a + reach * along.a, b: offset * normal.b + reach * along.b };
  const flankTop = { a: tip.a - form.tipRadius * normal.a, b: tip.b - form.tipRadius * normal.b };
  const land = { a: (tip.a * R) / (R - form.tipRadius), b: (tip.b * R) / (R - form.tipRadius) };
  const floor = { a: root.a, b: R - form.depth };
  const flat = form.floorHalf > 1e-6;
  const origin = { x: 0, z: 0 };
  const place = (index: number, sign: 1 | -1, point: { a: number; b: number }): Vec => {
    const angle = (index * 2 * Math.PI) / teeth;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: point.b * cos - sign * point.a * sin, z: point.b * sin + sign * point.a * cos };
  };
  const pieces: PulleyOutlinePiece[] = [];
  const arc = (centre: Vec, radius: number, from: Vec, to: Vec) => pieces.push({ kind: "arc", ...arcBetween(centre, radius, from, to) });
  for (let index = 0; index < teeth; index += 1) {
    const left = (point: { a: number; b: number }) => place(index, -1, point);
    const right = (point: { a: number; b: number }) => place(index, 1, point);
    arc(left(tip), form.tipRadius, left(land), left(flankTop));
    pieces.push({ kind: "line", from: left(flankTop), to: left(flankFoot) });
    if (flat) {
      arc(left(root), form.rootRadius, left(flankFoot), left(floor));
      pieces.push({ kind: "line", from: left(floor), to: right(floor) });
      arc(right(root), form.rootRadius, right(floor), right(flankFoot));
    } else {
      arc(right(root), form.rootRadius, left(flankFoot), right(flankFoot));
    }
    pieces.push({ kind: "line", from: right(flankFoot), to: right(flankTop) });
    arc(right(tip), form.tipRadius, right(flankTop), right(land));
    arc(origin, R, right(land), place((index + 1) % teeth, -1, land));
  }
  return pieces;
}

/** The point of an arc at the given angle. */
export function pulleyArcPoint(arc: Pick<PulleyArc, "cx" | "cz" | "radius">, angle: number): Vec {
  return { x: arc.cx + arc.radius * Math.cos(angle), z: arc.cz + arc.radius * Math.sin(angle) };
}

/** The outline as points, each arc in steps of at most `step` radians (its end is the next piece's start). */
function sampleOutline(pieces: PulleyOutlinePiece[], step: number) {
  const points: Vec[] = [];
  for (const arc of pieces) {
    if (arc.kind === "line") {
      points.push(arc.from);
      continue;
    }
    const count = Math.max(1, Math.ceil(Math.abs(arc.end - arc.start) / step));
    for (let index = 0; index < count; index += 1) points.push(pulleyArcPoint(arc, arc.start + ((arc.end - arc.start) * index) / count));
  }
  return points;
}

function circlePoints(radius: number, sides: number) {
  return Array.from({ length: sides }, (_, index) => {
    const angle = (index / sides) * Math.PI * 2;
    return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
  });
}

export type PulleySectionSegment =
  | { kind: "line"; r: number; y: number }
  | { kind: "arc"; r: number; y: number; cr: number; cy: number; radius: number; start: number; end: number };

export type PulleySectionProfile = {
  startR: number;
  startY: number;
  segments: PulleySectionSegment[];
};

/**
 * The exact half-section (r >= 0, y from 0 to height) of a V-groove or round rope pulley,
 * running counter-clockwise: outer contour up from y = 0 to y = height, then inner contour
 * (bearing seat, round bore, or axis r = 0) back down to y = 0.
 * Shared by both the display mesh and the exact CAD revolution body.
 */
export function pulleyRevolutionProfile(measures: PulleyMeasures, includeInner = true): PulleySectionProfile {
  const {
    groove,
    outsideRadius,
    rootRadius,
    beltWidth,
    grooveBottomWidth,
    ropeGrooveRadius: rGroove,
    flange,
    flangeRadius,
    hubHeight,
    hubRadius,
    thrustRingHeight,
    thrustRingRadius,
    bearing,
    bore,
    height,
  } = measures;

  const useInner = includeInner && !(bore && bore.flat);
  const startR = !useInner ? 0 : bearing ? bearing.seatRadius : bore ? bore.radius : 0;
  const startY = 0;
  const segments: PulleySectionSegment[] = [];
  let curR = startR;
  let curY = startY;

  const lineTo = (r: number, y: number) => {
    if (Math.hypot(r - curR, y - curY) > 1e-7) {
      segments.push({ kind: "line", r, y });
      curR = r;
      curY = y;
    }
  };

  const yBody0 = thrustRingHeight;
  const yGroove0 = yBody0 + flange;
  const yGroove1 = yGroove0 + beltWidth;
  const yGrooveMid = (yGroove0 + yGroove1) / 2;
  const yBodyTop = yGroove1 + flange;
  const yHubTop = yBodyTop + hubHeight;
  const outerRim = flange > 0 ? flangeRadius : outsideRadius;

  // 1. Bottom thrust ring (if any) and bottom face
  if (thrustRingHeight > 0) {
    lineTo(thrustRingRadius, 0);
    lineTo(thrustRingRadius, yBody0);
    lineTo(outerRim, yBody0);
  } else {
    lineTo(outerRim, 0);
  }

  // 2. Bottom flange
  if (flange > 0) {
    lineTo(flangeRadius, yGroove0);
    if (flangeRadius > outsideRadius + 1e-7) lineTo(outsideRadius, yGroove0);
  }

  // 3. Groove
  if (groove === "v") {
    if (grooveBottomWidth > 1e-4) {
      lineTo(rootRadius, yGrooveMid - grooveBottomWidth / 2);
      lineTo(rootRadius, yGrooveMid + grooveBottomWidth / 2);
    } else {
      lineTo(rootRadius, yGrooveMid);
    }
    lineTo(outsideRadius, yGroove1);
  } else {
    // Round rope groove: semicircle curving inward from (outsideRadius, yGroove0) through (rootRadius, yGrooveMid) to (outsideRadius, yGroove1).
    const start = -Math.PI / 2;
    const end = (-3 * Math.PI) / 2;
    segments.push({ kind: "arc", r: outsideRadius, y: yGroove1, cr: outsideRadius, cy: yGrooveMid, radius: rGroove, start, end });
    curR = outsideRadius;
    curY = yGroove1;
  }

  // 4. Top flange
  if (flange > 0) {
    if (flangeRadius > outsideRadius + 1e-7) lineTo(flangeRadius, yGroove1);
    lineTo(flangeRadius, yBodyTop);
  }

  // 5. Hub
  if (hubHeight > 0) {
    lineTo(hubRadius, yBodyTop);
    lineTo(hubRadius, yHubTop);
  }

  // 6. Top thrust ring
  if (thrustRingHeight > 0) {
    lineTo(thrustRingRadius, yHubTop);
    lineTo(thrustRingRadius, height);
  }

  // 7. Inner contour back down to (startR, 0)
  if (!useInner) {
    lineTo(0, height);
    lineTo(0, 0);
  } else if (bearing) {
    if (bearing.bothEnds) {
      lineTo(bearing.seatRadius, height);
      lineTo(bearing.seatRadius, height - bearing.depth);
      lineTo(bearing.throughRadius, height - bearing.depth);
      lineTo(bearing.throughRadius, bearing.depth);
      lineTo(bearing.seatRadius, bearing.depth);
      lineTo(bearing.seatRadius, 0);
    } else if (bearing.hasShoulder) {
      lineTo(bearing.throughRadius, height);
      lineTo(bearing.throughRadius, bearing.depth);
      lineTo(bearing.seatRadius, bearing.depth);
      lineTo(bearing.seatRadius, 0);
    } else {
      lineTo(bearing.seatRadius, height);
      lineTo(bearing.seatRadius, 0);
    }
  } else if (bore) {
    lineTo(bore.radius, height);
    lineTo(bore.radius, 0);
  } else {
    lineTo(0, height);
    lineTo(0, 0);
  }

  return { startR, startY, segments };
}

/** Sample a revolution half-section into (r, y) vertices (closed: last point equals first, omitted). */
function sampleSectionPoints(section: PulleySectionProfile, arcSteps = 24): Array<{ r: number; y: number }> {
  const points: Array<{ r: number; y: number }> = [{ r: section.startR, y: section.startY }];
  for (const segment of section.segments) {
    if (segment.kind === "line") {
      points.push({ r: segment.r, y: segment.y });
    } else {
      for (let step = 1; step <= arcSteps; step += 1) {
        const angle = segment.start + ((segment.end - segment.start) * step) / arcSteps;
        points.push({ r: segment.cr + segment.radius * Math.cos(angle), y: segment.cy + segment.radius * Math.sin(angle) });
      }
    }
  }
  // Drop closing duplicate of start point.
  if (points.length > 1) {
    const first = points[0];
    const last = points[points.length - 1];
    if (Math.hypot(first.r - last.r, first.y - last.y) < 1e-6) points.pop();
  }
  return points;
}

/**
 * Watertight display mesh for V-groove and round rope pulleys, built from `pulleyRevolutionProfile`.
 * When a D or double-D shaft bore is present, the outer revolved shell is capped to the shaft bore ring.
 */
function createRevolvedPulleyGeometry(measures: PulleyMeasures) {
  const sides = 96;
  const positions: number[] = [];
  const indices: number[] = [];

  const placeCircle = (radius: number, y: number) => {
    const first = positions.length / 3;
    for (let i = 0; i < sides; i += 1) {
      const angle = (i / sides) * Math.PI * 2;
      positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    }
    return first;
  };

  if (measures.bore && measures.bore.flat) {
    // Outer contour only (from bottom outer to top outer), capped to the flat-sided shaft bore.
    const full = pulleyRevolutionProfile(measures, false);
    const allPts = sampleSectionPoints(full);
    // Drop the axis points (r = 0) at start and end so we have only the outer profile from bottom to top.
    const outerPts = allPts.filter((p) => p.r > 1e-7);
    const ringStarts = outerPts.map((p) => placeCircle(p.r, p.y));
    for (let s = 0; s < outerPts.length - 1; s += 1) {
      const low = ringStarts[s];
      const high = ringStarts[s + 1];
      for (let i = 0; i < sides; i += 1) {
        const next = (i + 1) % sides;
        indices.push(low + i, high + i, high + next, low + i, high + next, low + next);
      }
    }
    const boreSides = 48;
    const boreRing = shaftBoreRing(measures.bore, (2 * Math.PI) / boreSides);
    const boreLow = positions.length / 3;
    for (const p of boreRing) positions.push(p.x, 0, p.z);
    const boreHigh = positions.length / 3;
    for (const p of boreRing) positions.push(p.x, measures.height, p.z);
    for (let i = 0; i < boreRing.length; i += 1) {
      const next = (i + 1) % boreRing.length;
      indices.push(boreLow + i, boreLow + next, boreHigh + next, boreLow + i, boreHigh + next, boreHigh + i);
    }
    const cap = (outerR: number, outerAt: number, innerAt: number, up: boolean) => {
      const outerRing = circlePoints(outerR, sides);
      const triangles = THREE.ShapeUtils.triangulateShape(
        outerRing.map((p) => new THREE.Vector2(p.x, p.z)),
        [boreRing.map((p) => new THREE.Vector2(p.x, p.z))],
      );
      const vertex = (idx: number) => (idx < outerRing.length ? outerAt + idx : innerAt + idx - outerRing.length);
      const pointOf = (idx: number) => (idx < outerRing.length ? outerRing[idx] : boreRing[idx - outerRing.length]);
      for (const [a, b, c] of triangles) {
        const pa = pointOf(a);
        const pb = pointOf(b);
        const pc = pointOf(c);
        const facesUp = (pb.z - pa.z) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.z - pa.z) > 0;
        indices.push(vertex(a), ...(facesUp === up ? [vertex(b), vertex(c)] : [vertex(c), vertex(b)]));
      }
    };
    cap(outerPts[0].r, ringStarts[0], boreLow, false);
    cap(outerPts[outerPts.length - 1].r, ringStarts[ringStarts.length - 1], boreHigh, true);
  } else {
    const section = pulleyRevolutionProfile(measures, true);
    const pts = sampleSectionPoints(section);
    // For each point in the closed half-section: if r === 0, allocate a single pole vertex; else a ring of `sides`.
    const handles = pts.map((p) => {
      if (p.r <= 1e-7) {
        const idx = positions.length / 3;
        positions.push(0, p.y, 0);
        return { pole: true as const, idx };
      }
      return { pole: false as const, idx: placeCircle(p.r, p.y) };
    });

    const n = pts.length;
    for (let s = 0; s < n; s += 1) {
      const a = handles[s];
      const b = handles[(s + 1) % n];
      if (a.pole && b.pole) continue;
      if (a.pole && !b.pole) {
        for (let i = 0; i < sides; i += 1) {
          const next = (i + 1) % sides;
          indices.push(a.idx, b.idx + i, b.idx + next);
        }
      } else if (!a.pole && b.pole) {
        for (let i = 0; i < sides; i += 1) {
          const next = (i + 1) % sides;
          indices.push(a.idx + i, b.idx, a.idx + next);
        }
      } else {
        for (let i = 0; i < sides; i += 1) {
          const next = (i + 1) % sides;
          indices.push(a.idx + i, b.idx + i, b.idx + next, a.idx + i, b.idx + next, a.idx + next);
        }
      }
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
 * The display mesh:
 * - For V-groove and round rope pulleys: revolved half-section (exact match to CAD revolution).
 * - For a timing belt: a stack of prisms - thrust ring, flange, toothed band, flange, hub, thrust ring - each
 *   with its wall, the ring between two neighbours as a flat face, and the bore or stepped bearing
 *   seat through all of them. Every ring is drawn once per height and shared, so the mesh is closed.
 */
export function createPulleyGeometry(shape: PulleySource) {
  const measures = pulleyMeasures(shape);
  if (!isToothedPulleyGroove(measures.groove)) return createRevolvedPulleyGeometry(measures);

  const { flange, beltWidth, hubHeight, flangeRadius, hubRadius, thrustRingHeight, thrustRingRadius, bearing, bore, height } = measures;
  const teethRing = sampleOutline(pulleyToothOutline(measures), (6 * Math.PI) / 180);
  const sides = Math.max(96, measures.teeth * 4);
  const flangeRing = circlePoints(flangeRadius, sides);
  const hubRing = circlePoints(hubRadius, sides);
  const thrustRing = thrustRingHeight > 0 ? circlePoints(thrustRingRadius, sides) : null;
  // Round as before, or with the flats of a motor shaft, their corners exact (Discussion #2436).
  const boreSides = Math.max(48, Math.round(sides / 2));
  const boreRing = bore ? (bore.flat ? shaftBoreRing(bore, (2 * Math.PI) / boreSides) : circlePoints(bore.radius, boreSides)) : null;

  // `radius`: how far out a level reaches, the teeth to the outside circle.
  type Level = { ring: Vec[]; bottom: number; top: number; radius: number };
  const levels: Level[] = [];
  let y = 0;
  if (thrustRingHeight > 0 && thrustRing) {
    levels.push({ ring: thrustRing, bottom: y, top: y + thrustRingHeight, radius: thrustRingRadius });
    y += thrustRingHeight;
  }
  if (flange > 0) {
    levels.push({ ring: flangeRing, bottom: y, top: y + flange, radius: flangeRadius });
    y += flange;
  }
  levels.push({ ring: teethRing, bottom: y, top: y + beltWidth, radius: measures.outsideRadius });
  y += beltWidth;
  if (flange > 0) {
    levels.push({ ring: flangeRing, bottom: y, top: y + flange, radius: flangeRadius });
    y += flange;
  }
  if (hubHeight > 0) {
    levels.push({ ring: hubRing, bottom: y, top: y + hubHeight, radius: hubRadius });
    y += hubHeight;
  }
  if (thrustRingHeight > 0 && thrustRing) {
    levels.push({ ring: thrustRing, bottom: y, top: height, radius: thrustRingRadius });
  }

  const positions: number[] = [];
  const indices: number[] = [];
  const placeRing = (ring: Vec[], yPos: number) => {
    const first = positions.length / 3;
    for (const point of ring) positions.push(point.x, yPos, point.z);
    return first;
  };
  // A wall between two copies of a ring; outward for an outline, inward for the bore.
  const wall = (ring: Vec[], bottom: number, top: number, inward: boolean) => {
    const low = placeRing(ring, bottom);
    const high = placeRing(ring, top);
    ring.forEach((_, point) => {
      const next = (point + 1) % ring.length;
      const a = low + point;
      const b = low + next;
      const c = high + point;
      const d = high + next;
      if (!inward) indices.push(a, c, d, a, d, b);
      else indices.push(a, b, d, a, d, c);
    });
    return { low, high };
  };
  // A flat face: the outline `outer` (its first index `outerAt`) less the `inner` one, facing up or down.
  const cap = (outer: Vec[], outerAt: number, inner: Vec[] | null, innerAt: number, up: boolean) => {
    const triangles = THREE.ShapeUtils.triangulateShape(outer.map((point) => new THREE.Vector2(point.x, point.z)), inner ? [inner.map((point) => new THREE.Vector2(point.x, point.z))] : []);
    const vertex = (index: number) => (index < outer.length ? outerAt + index : innerAt + index - outer.length);
    const pointOf = (index: number) => (index < outer.length ? outer[index] : (inner as Vec[])[index - outer.length]);
    for (const [a, b, c] of triangles) {
      const pa = pointOf(a);
      const pb = pointOf(b);
      const pc = pointOf(c);
      const facesUp = (pb.z - pa.z) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.z - pa.z) > 0;
      indices.push(vertex(a), ...(facesUp === up ? [vertex(b), vertex(c)] : [vertex(c), vertex(b)]));
    }
  };

  const walls = levels.map((level) => wall(level.ring, level.bottom, level.top, false));

  let bottomInnerRing: Vec[] | null = null;
  let bottomInnerAt = 0;
  let topInnerRing: Vec[] | null = null;
  let topInnerAt = 0;

  if (bearing) {
    const seatRing = circlePoints(bearing.seatRadius, boreSides);
    if (bearing.bothEnds) {
      const throughRing = circlePoints(bearing.throughRadius, boreSides);
      const lowSeat = wall(seatRing, 0, bearing.depth, true);
      const midHole = wall(throughRing, bearing.depth, height - bearing.depth, true);
      const highSeat = wall(seatRing, height - bearing.depth, height, true);
      // Shoulders inside the bearing pockets: bottom shoulder faces down (-y), top shoulder faces up (+y).
      cap(seatRing, lowSeat.high, throughRing, midHole.low, false);
      cap(seatRing, highSeat.low, throughRing, midHole.high, true);
      bottomInnerRing = seatRing;
      bottomInnerAt = lowSeat.low;
      topInnerRing = seatRing;
      topInnerAt = highSeat.high;
    } else if (bearing.hasShoulder) {
      const throughRing = circlePoints(bearing.throughRadius, boreSides);
      const lowSeat = wall(seatRing, 0, bearing.depth, true);
      const topHole = wall(throughRing, bearing.depth, height, true);
      cap(seatRing, lowSeat.high, throughRing, topHole.low, false);
      bottomInnerRing = seatRing;
      bottomInnerAt = lowSeat.low;
      topInnerRing = throughRing;
      topInnerAt = topHole.high;
    } else {
      const fullSeat = wall(seatRing, 0, height, true);
      bottomInnerRing = seatRing;
      bottomInnerAt = fullSeat.low;
      topInnerRing = seatRing;
      topInnerAt = fullSeat.high;
    }
  } else if (boreRing) {
    const boreWall = wall(boreRing, 0, height, true);
    bottomInnerRing = boreRing;
    bottomInnerAt = boreWall.low;
    topInnerRing = boreRing;
    topInnerAt = boreWall.high;
  }

  // The two ends, round the bore or bearing seat.
  cap(levels[0].ring, walls[0].low, bottomInnerRing, bottomInnerAt, false);
  const last = levels.length - 1;
  cap(levels[last].ring, walls[last].high, topInnerRing, topInnerAt, true);
  // Between two levels: the wider one's ring less the narrower one's, facing away from the narrower.
  for (let index = 0; index < last; index += 1) {
    const below = levels[index];
    const above = levels[index + 1];
    // A hub or thrust ring as wide as the level under it leaves no step.
    if (Math.abs(below.radius - above.radius) < 1e-9) continue;
    if (below.radius > above.radius) cap(below.ring, walls[index].high, above.ring, walls[index + 1].low, true);
    else cap(above.ring, walls[index + 1].low, below.ring, walls[index].high, false);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
