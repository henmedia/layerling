/*
 * Pure geometry plan, limits, frame conversion, and transition reconciliation for
 * the Bell end of Tube and Bent Tube (Discussion #3229).
 *
 * ZERO three.js imports so workplaneSettings, workplaneShapes, CAD profile builders,
 * and tests can import it without cycles.
 */

import {
  BELL_END_KEYS,
  BELL_END_MODES,
  bellConeAxialLength,
  bellTotalLength,
  buildSocketProfiles,
  cleanSocketProfile,
  DEFAULT_BELL_CLEARANCE,
  defaultBellDepth,
  isBellEndMode,
  MAX_BELL_CLEARANCE,
  MAX_BELL_DEPTH,
  MIN_BELL_CLEARANCE,
  MIN_BELL_DEPTH,
  MIN_BELL_STRAIGHT_RUN,
  normalizeBellEnd,
  pipeOuterDiameterFromBellWidth,
  SOCKET_SQRT2_MINUS_1,
  socketInnerDiameter,
  socketOuterDiameter,
  type BellCutProfile,
  type BellEndFields,
  type BellEndMode,
  type SocketProfilePoint,
} from "@/lib/pipeSocketMath";
import { MIN_TUBE_BORE, MIN_TUBE_OUTER, MIN_TUBE_WALL, tubeInnerDiameter } from "@/lib/tubeDiameters";
import type { BentTubeSegment, WorkplaneShape } from "@/types/layerling";

export {
  BELL_END_KEYS,
  BELL_END_MODES,
  DEFAULT_BELL_CLEARANCE,
  MAX_BELL_CLEARANCE,
  MAX_BELL_DEPTH,
  MIN_BELL_CLEARANCE,
  MIN_BELL_DEPTH,
  MIN_BELL_STRAIGHT_RUN,
  bellConeAxialLength,
  bellTotalLength,
  cleanSocketProfile,
  defaultBellDepth,
  isBellEndMode,
  normalizeBellEnd,
  pipeOuterDiameterFromBellWidth,
  socketInnerDiameter,
  socketOuterDiameter,
  type BellCutProfile,
  type BellEndFields,
  type BellEndMode,
  type SocketProfilePoint,
};

const EPS = 1e-6;
const round4 = (v: number) => Math.round(v * 10000) / 10000;
const floor2 = (v: number) => Math.floor(v * 100 + 1e-9) / 100;
const ceil2 = (v: number) => Math.ceil(v * 100 - 1e-9) / 100;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const finite = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

export type TubeBellIneligibleReason = "profile" | "washer" | "deform" | "oval" | "baked";

export type TubeBellEligibility =
  | { eligible: true }
  | { eligible: false; reason: TubeBellIneligibleReason };

type TubeLike = Pick<
  WorkplaneShape,
  | "kind"
  | "width"
  | "depth"
  | "size"
  | "height"
  | "bevel"
  | "washer"
  | "importedMesh"
  | "groupedShapes"
  | "bentTubeProfile"
  | "bentTubeInnerProfile"
  | "bellEnd"
  | "bellDepth"
  | "bellClearance"
  | "bellCut"
  | "taperTopScale"
  | "taperBottomScale"
  | "taperTopWidth"
  | "taperTopDepth"
  | "taperBottomWidth"
  | "taperBottomDepth"
  | "taperAngleWidth"
  | "taperAngleDepth"
  | "extrudeTwist"
  | "extrudeTopOffsetX"
  | "extrudeTopOffsetZ"
  | "slopeEnd"
  | "sideDrop"
  | "narrowEnd"
>;

function rawWidth(shape: Pick<WorkplaneShape, "width" | "size">): number {
  return typeof shape.width === "number" && Number.isFinite(shape.width) ? shape.width : shape.size;
}

function rawDepth(shape: Pick<WorkplaneShape, "depth" | "size">): number {
  return typeof shape.depth === "number" && Number.isFinite(shape.depth) ? shape.depth : shape.size;
}

function tubeHasDeform(shape: TubeLike): boolean {
  const w = rawWidth(shape);
  const d = rawDepth(shape);
  const h = shape.height;
  // Extrude deform (twist / lean)
  if (Math.abs(shape.extrudeTwist ?? 0) > 1e-6) return true;
  if (Math.abs(shape.extrudeTopOffsetX ?? 0) > 1e-6) return true;
  if (Math.abs(shape.extrudeTopOffsetZ ?? 0) > 1e-6) return true;
  // Taper, also one by an angle whose ends are not worked out yet (withTaperAngles comes after the bell)
  if (leans(shape.taperAngleWidth) || leans(shape.taperAngleDepth)) return true;
  const topScale = typeof shape.taperTopScale === "number" && Number.isFinite(shape.taperTopScale) ? shape.taperTopScale : 1;
  const botScale = typeof shape.taperBottomScale === "number" && Number.isFinite(shape.taperBottomScale) ? shape.taperBottomScale : 1;
  if (Math.abs(topScale - 1) > 1e-4 || Math.abs(botScale - 1) > 1e-4) return true;
  if (typeof shape.taperTopWidth === "number" && Number.isFinite(shape.taperTopWidth) && Math.abs(shape.taperTopWidth - w) > 1e-4) return true;
  if (typeof shape.taperTopDepth === "number" && Number.isFinite(shape.taperTopDepth) && Math.abs(shape.taperTopDepth - d) > 1e-4) return true;
  if (typeof shape.taperBottomWidth === "number" && Number.isFinite(shape.taperBottomWidth) && Math.abs(shape.taperBottomWidth - w) > 1e-4) return true;
  if (typeof shape.taperBottomDepth === "number" && Number.isFinite(shape.taperBottomDepth) && Math.abs(shape.taperBottomDepth - d) > 1e-4) return true;
  // Slope / sideDrop / narrow
  if (typeof shape.slopeEnd === "number" && Number.isFinite(shape.slopeEnd) && h - shape.slopeEnd > 1e-6) return true;
  if (typeof shape.sideDrop === "number" && Number.isFinite(shape.sideDrop) && shape.sideDrop > 1e-6) return true;
  if (typeof shape.narrowEnd === "number" && Number.isFinite(shape.narrowEnd) && Math.min(w, d) - shape.narrowEnd > 1e-6) return true;
  return false;
}

/** Whether a straight Tube or Ring is structurally eligible to have an active bell end. */
export function tubeBellEligibility(shape: TubeLike): TubeBellEligibility {
  if ((shape.kind !== "tube" && shape.kind !== "ring") || shape.importedMesh || shape.groupedShapes?.length) {
    return { eligible: false, reason: "baked" };
  }
  if (shape.washer === true) return { eligible: false, reason: "washer" };
  const outer = shape.bentTubeProfile ?? "round";
  const inner = shape.bentTubeInnerProfile ?? "round";
  if (outer !== "round" || inner !== "round") return { eligible: false, reason: "profile" };
  if (tubeHasDeform(shape)) return { eligible: false, reason: "deform" };
  const w = rawWidth(shape);
  const d = rawDepth(shape);
  if (Math.abs(w - d) >= 0.01) return { eligible: false, reason: "oval" };
  return { eligible: true };
}

export type TubeBellLimits = {
  /** Whether a single bell (Bottom or Top) fits with at least MIN_BELL_DEPTH. */
  canSingle: boolean;
  /** Whether Both bells fit with at least MIN_BELL_DEPTH. */
  canBoth: boolean;
  /** Maximum valid bell depth for the current bellEnd choice (or single bell when bellEnd === "none"). */
  maxDepth: number;
  /** Maximum valid bell depth for a single bell. */
  maxDepthSingle: number;
  /** Maximum valid bell depth for both bells. */
  maxDepthBoth: number;
  /** Maximum valid clearance for the current depth and wall. */
  maxClearance: number;
  /** Maximum valid wall thickness that still leaves room for the bell(s) AND bore. */
  maxWall: number;
  /** Minimum valid height for the current bell(s), depth, wall, and clearance. */
  minHeight: number;
  /** Minimum valid bounding box width (bell OD) that leaves at least MIN_TUBE_BORE inside the pipe with current wall & clearance. */
  minBoxWidth: number;
};

export type TubeBellPlan = {
  /** True when the bell is actually built on this Tube. */
  active: boolean;
  eligibility: TubeBellEligibility;
  /** Normalized stored bellEnd ("none" | "start" | "end" | "both"). */
  bellEnd: BellEndMode;
  /** Effective bellEnd built on the body ("none" when inactive). */
  effectiveBellEnd: BellEndMode;
  pipeOuterDiameter: number;
  pipeInnerDiameter: number;
  wall: number;
  clearance: number;
  depth: number;
  bellInnerDiameter: number;
  bellOuterDiameter: number;
  /** Total axial length of one bell (straight depth + 45-deg cone). */
  oneBellLength: number;
  /** Rim-inward outer profile of one bell (s in [0, oneBellLength]). */
  outerProfile: SocketProfilePoint[];
  /** Rim-inward inner profile of one bell (s in [0, oneBellLength]). */
  innerProfile: SocketProfilePoint[];
  limits: TubeBellLimits;
};

/**
 * Computes the complete, self-consistent bell plan for a straight Tube / Ring.
 * Single source of truth for display mesh, CAD revolution, bounding box conversion,
 * inspector limits, and MCP.
 */
export function tubeBellPlan(shape: TubeLike): TubeBellPlan {
  const eligibility = tubeBellEligibility(shape);
  const bellEnd = normalizeBellEnd(shape.bellEnd);
  const boxW = Math.max(MIN_TUBE_OUTER, rawWidth(shape));
  const height = Math.max(0.01, finite(shape.height, 20));
  const rawWall = Math.max(MIN_TUBE_WALL, finite(shape.bevel, 4));
  const clearance = round4(clamp(finite(shape.bellClearance, DEFAULT_BELL_CLEARANCE), MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE));

  const cone = bellConeAxialLength(rawWall, clearance);
  const maxDepthSingleRaw = floor2(Math.min(MAX_BELL_DEPTH, height - MIN_BELL_STRAIGHT_RUN - cone));
  const maxDepthBothRaw = floor2(Math.min(MAX_BELL_DEPTH, (height - MIN_BELL_STRAIGHT_RUN) / 2 - cone));
  const canSingle = eligibility.eligible && maxDepthSingleRaw >= MIN_BELL_DEPTH;
  const canBoth = eligibility.eligible && maxDepthBothRaw >= MIN_BELL_DEPTH;

  const isBoth = bellEnd === "both";
  const fitsRequested = bellEnd === "none" ? false : isBoth ? canBoth : canSingle;
  const requestedMaxDepth = isBoth ? maxDepthBothRaw : maxDepthSingleRaw;

  // Candidate pipe outer diameter assuming bell is active: boxW = pipeOD + 2*wall + 2*clearance.
  const candidatePipeOD = pipeOuterDiameterFromBellWidth(boxW, rawWall, clearance);
  const pipeHasRoom = candidatePipeOD >= MIN_TUBE_OUTER - 1e-4 && candidatePipeOD - 2 * rawWall >= MIN_TUBE_BORE - 1e-4;

  const active = eligibility.eligible && fitsRequested && pipeHasRoom;
  const effectiveBellEnd: BellEndMode = active ? bellEnd : "none";

  const pipeOuterDiameter = active ? round4(candidatePipeOD) : round4(boxW);
  const maxWallForBore = Math.max(MIN_TUBE_WALL, pipeOuterDiameter / 2 - MIN_TUBE_BORE / 2);
  const wall = round4(clamp(rawWall, MIN_TUBE_WALL, maxWallForBore));
  const pipeInnerDiameter = round4(tubeInnerDiameter(pipeOuterDiameter, wall));

  const maxDepthForChoice = effectiveBellEnd === "both" ? maxDepthBothRaw : maxDepthSingleRaw;
  const fallbackDepth = defaultBellDepth(pipeOuterDiameter, Math.max(MIN_BELL_DEPTH, maxDepthForChoice));
  const depth = round4(
    active
      ? clamp(finite(shape.bellDepth, fallbackDepth), MIN_BELL_DEPTH, Math.max(MIN_BELL_DEPTH, requestedMaxDepth))
      : clamp(finite(shape.bellDepth, fallbackDepth), MIN_BELL_DEPTH, MAX_BELL_DEPTH),
  );

  const count = effectiveBellEnd === "both" ? 2 : effectiveBellEnd === "none" ? 0 : 1;
  const availPerBell = count > 0 ? (height - MIN_BELL_STRAIGHT_RUN) / count : height - MIN_BELL_STRAIGHT_RUN;
  const maxClearance = count > 0
    ? clamp(floor2(availPerBell - depth - wall * Math.SQRT2), MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE)
    : MAX_BELL_CLEARANCE;
  const maxWallByHeight = count > 0
    ? floor2((availPerBell - depth - clearance) / Math.SQRT2)
    : 20;
  const maxWall = clamp(Math.min(maxWallForBore, maxWallByHeight), MIN_TUBE_WALL, 20);
  const oneBellLen = bellTotalLength(depth, wall, clearance);
  const minHeight = count > 0 ? ceil2(count * oneBellLen + MIN_BELL_STRAIGHT_RUN) : 0.1;
  const minBoxWidth = active ? ceil2(socketOuterDiameter(Math.max(MIN_TUBE_OUTER, 2 * wall + MIN_TUBE_BORE), clearance, wall)) : MIN_TUBE_OUTER;

  const bellInnerDiameter = round4(socketInnerDiameter(pipeOuterDiameter, clearance));
  const bellOuterDiameter = round4(socketOuterDiameter(pipeOuterDiameter, clearance, wall));

  const bodyInnerRadius = pipeInnerDiameter / 2;
  const stopLedge = bellInnerDiameter / 2 - bodyInnerRadius;
  const socket = buildSocketProfiles({
    pipeOuterDiameter,
    depth,
    wall,
    clearance,
    bodyInnerRadius,
    stopLedge,
  });

  return {
    active,
    eligibility,
    bellEnd,
    effectiveBellEnd,
    pipeOuterDiameter,
    pipeInnerDiameter,
    wall,
    clearance,
    depth,
    bellInnerDiameter,
    bellOuterDiameter,
    oneBellLength: socket.totalEndLength,
    outerProfile: socket.outerProfile,
    innerProfile: socket.innerProfile,
    limits: {
      canSingle,
      canBoth,
      maxDepth: Math.max(MIN_BELL_DEPTH, maxDepthForChoice),
      maxDepthSingle: Math.max(0, maxDepthSingleRaw),
      maxDepthBoth: Math.max(0, maxDepthBothRaw),
      maxClearance,
      maxWall,
      minHeight,
      minBoxWidth,
    },
  };
}

/** Quick check: does this straight Tube / Ring have an active bell end? */
export function tubeHasActiveBell(shape: TubeLike | null | undefined): boolean {
  if (!shape || (shape.kind !== "tube" && shape.kind !== "ring")) return false;
  if (!shape.bellEnd || shape.bellEnd === "none") return false;
  return tubeBellPlan(shape).active;
}

/**
 * ONE function: given a Tube / Ring, returns the PIPE's outside diameter.
 * When a bell is active, converts `width` (bell OD) -> `width - 2*wall - 2*clearance`.
 * Otherwise returns `width`.
 */
export function tubePipeOuterDiameter(shape: TubeLike): number {
  const plan = tubeBellPlan(shape);
  return plan.pipeOuterDiameter;
}

/**
 * ONE function (the inverse): given a pipe's outside diameter, wall, clearance, and whether a bell is active,
 * returns the Tube's bounding-box `width`/`depth`.
 */
export function tubeBellOuterWidth(pipeOuterDiameter: number, wall: number, clearance: number, bellActive: boolean): number {
  return bellActive ? round4(socketOuterDiameter(pipeOuterDiameter, clearance, wall)) : round4(pipeOuterDiameter);
}

/**
 * Builds the solid outer and bore hole `BellCutProfile` pair for `splitBoreTubeParts` / `cutLoosePieces`
 * from an active Tube bell plan.
 */
export function tubeBellCutProfiles(plan: TubeBellPlan): { outerCut: BellCutProfile; boreCut: BellCutProfile } | null {
  if (!plan.active || plan.effectiveBellEnd === "none") return null;
  const wall = plan.wall;
  const depth = plan.depth;
  const rPipeOut = plan.pipeOuterDiameter / 2;
  const rPipeIn = plan.pipeInnerDiameter / 2;
  const rBellIn = plan.bellInnerDiameter / 2;
  const rBellOut = plan.bellOuterDiameter / 2;
  const outerConeStart = depth + wall * SOCKET_SQRT2_MINUS_1;
  const outerConeEnd = outerConeStart + (rBellOut - rPipeOut);
  const innerConeStart = depth;
  const innerConeEnd = depth + (rBellIn - rPipeIn);
  return {
    outerCut: {
      end: plan.effectiveBellEnd,
      pipeRadius: rPipeOut,
      bellRadius: rBellOut,
      coneStart: outerConeStart,
      coneEnd: outerConeEnd,
    },
    boreCut: {
      end: plan.effectiveBellEnd,
      pipeRadius: rPipeIn,
      bellRadius: rBellIn,
      coneStart: innerConeStart,
      coneEnd: innerConeEnd,
    },
  };
}

/**
 * Builds monotonic axial `(y, r)` profiles from bottom `y = 0` to top `y = height`
 * for a Tube with an active bell OR an explicit internal `bellCut`.
 */
export function tubeBellAxialProfiles(
  height: number,
  source: { kind: "bell"; plan: TubeBellPlan } | { kind: "cut"; cut: BellCutProfile },
): { outer: SocketProfilePoint[]; inner: SocketProfilePoint[] | null } {
  const safeH = Math.max(0.01, height);

  if (source.kind === "cut") {
    const { end, pipeRadius, bellRadius, coneStart, coneEnd } = source.cut;
    const pts: SocketProfilePoint[] = [];
    const hasBottom = end === "start" || end === "both";
    const hasTop = end === "end" || end === "both";
    if (hasBottom) {
      pts.push({ s: 0, r: bellRadius }, { s: Math.min(safeH, coneStart), r: bellRadius }, { s: Math.min(safeH, coneEnd), r: pipeRadius });
    } else {
      pts.push({ s: 0, r: pipeRadius });
    }
    if (hasTop) {
      pts.push(
        { s: Math.max(0, safeH - coneEnd), r: pipeRadius },
        { s: Math.max(0, safeH - coneStart), r: bellRadius },
        { s: safeH, r: bellRadius },
      );
    } else {
      pts.push({ s: safeH, r: pipeRadius });
    }
    return { outer: cleanSocketProfile(pts), inner: null };
  }

  const { plan } = source;
  const hasBottom = plan.effectiveBellEnd === "start" || plan.effectiveBellEnd === "both";
  const hasTop = plan.effectiveBellEnd === "end" || plan.effectiveBellEnd === "both";
  const rPipeOut = plan.pipeOuterDiameter / 2;
  const rPipeIn = plan.pipeInnerDiameter / 2;

  const combine = (endProfile: SocketProfilePoint[], pipeR: number): SocketProfilePoint[] => {
    const pts: SocketProfilePoint[] = [];
    if (hasBottom) {
      for (const pt of endProfile) pts.push({ s: pt.s, r: pt.r });
    } else {
      pts.push({ s: 0, r: pipeR });
    }
    if (hasTop) {
      for (let i = endProfile.length - 1; i >= 0; i -= 1) {
        pts.push({ s: safeH - endProfile[i].s, r: endProfile[i].r });
      }
    } else {
      pts.push({ s: safeH, r: pipeR });
    }
    return cleanSocketProfile(pts);
  };

  return {
    outer: combine(plan.outerProfile, rPipeOut),
    inner: combine(plan.innerProfile, rPipeIn),
  };
}

/**
 * Patch for switching a Tube's `bellEnd` ("none" | "start" | "end" | "both") while keeping
 * pipe outer diameter, pipe inner diameter, wall, axis (x, z), bottom (elevation), and height fixed.
 */
export function tubeBellTogglePatch(
  shape: WorkplaneShape,
  nextBellEnd: BellEndMode,
  printerPlay: number | null = null,
): Partial<WorkplaneShape> {
  const prev = tubeBellPlan(shape);
  if (nextBellEnd === "none") {
    const nextW = tubeBellOuterWidth(prev.pipeOuterDiameter, prev.wall, prev.clearance, false);
    return {
      bellEnd: undefined,
      bellDepth: undefined,
      bellClearance: undefined,
      width: nextW,
      depth: nextW,
      size: nextW,
    };
  }
  const clearance = shape.bellClearance !== undefined
    ? clamp(shape.bellClearance, MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE)
    : clamp(printerPlay ?? DEFAULT_BELL_CLEARANCE, MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE);
  const cone = bellConeAxialLength(prev.wall, clearance);
  const count = nextBellEnd === "both" ? 2 : 1;
  const maxDepth = floor2(Math.min(MAX_BELL_DEPTH, (shape.height - MIN_BELL_STRAIGHT_RUN) / count - cone));
  if (maxDepth < MIN_BELL_DEPTH) return {};

  // First turn-on takes default depth (~0.5 x pipeOD, min 10 mm, clamped to maxDepth); switching ends keeps user's value clamped to fit.
  const depth = prev.active && shape.bellDepth !== undefined
    ? round4(clamp(shape.bellDepth, MIN_BELL_DEPTH, maxDepth))
    : round4(defaultBellDepth(prev.pipeOuterDiameter, maxDepth));

  const nextW = tubeBellOuterWidth(prev.pipeOuterDiameter, prev.wall, clearance, true);
  return {
    bellEnd: nextBellEnd,
    bellDepth: depth,
    bellClearance: round4(clearance),
    width: nextW,
    depth: nextW,
    size: nextW,
  };
}

/**
 * Patch for changing a Tube's `bellDepth` or `bellClearance`, keeping pipe OD, wall, axis, bottom, and height fixed.
 */
export function tubeBellValuePatch(
  shape: WorkplaneShape,
  changes: { bellDepth?: number; bellClearance?: number },
): Partial<WorkplaneShape> {
  const prev = tubeBellPlan(shape);
  if (!prev.active) return changes;
  const count = prev.effectiveBellEnd === "both" ? 2 : 1;
  const avail = (shape.height - MIN_BELL_STRAIGHT_RUN) / count;
  const clearance = changes.bellClearance !== undefined
    ? round4(clamp(changes.bellClearance, MIN_BELL_CLEARANCE, Math.min(MAX_BELL_CLEARANCE, floor2(avail - prev.depth - prev.wall * Math.SQRT2))))
    : prev.clearance;
  const maxDepth = Math.max(MIN_BELL_DEPTH, floor2(Math.min(MAX_BELL_DEPTH, avail - bellConeAxialLength(prev.wall, clearance))));
  const depth = changes.bellDepth !== undefined
    ? round4(clamp(changes.bellDepth, MIN_BELL_DEPTH, maxDepth))
    : round4(clamp(prev.depth, MIN_BELL_DEPTH, maxDepth));
  const nextW = tubeBellOuterWidth(prev.pipeOuterDiameter, prev.wall, clearance, true);
  return {
    bellDepth: depth,
    bellClearance: clearance,
    width: nextW,
    depth: nextW,
    size: nextW,
  };
}

/**
 * Resize hook shared with `pulleySizedPatch` for a Tube with an active bell:
 * - Pulling a side handle changes the pipe's diameter; wall and clearance stay fixed; stays round.
 * - Pulling the height handle never goes below the minimum height that fits the bell(s).
 */
export function tubeBellSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const plan = tubeBellPlan(shape);
  if (!plan.active) return patch;

  const out: Partial<WorkplaneShape> = { ...patch };
  const curW = rawWidth(shape);
  const curD = rawDepth(shape);
  const wChanged = typeof patch.width === "number" && Number.isFinite(patch.width) && Math.abs(patch.width - curW) > 1e-6;
  const dChanged = typeof patch.depth === "number" && Number.isFinite(patch.depth) && Math.abs(patch.depth - curD) > 1e-6;

  if (wChanged || dChanged) {
    const requested = dChanged && !wChanged ? patch.depth! : patch.width ?? patch.depth!;
    const nextW = round4(Math.max(plan.limits.minBoxWidth, requested));
    out.width = nextW;
    out.depth = nextW;
    out.size = nextW;
  }
  if (typeof patch.height === "number" && Number.isFinite(patch.height)) {
    out.height = round4(Math.max(plan.limits.minHeight, patch.height));
  }
  return out;
}

/** Whether a side leans at this angle (Discussion #3292); less than this is upright, as in normalizeTaperAngle. */
const leans = (angle: number | undefined) => typeof angle === "number" && Math.abs(angle) >= 1e-9;

/**
 * A change to the taper without the ends that are then the box again: a bell coming back makes the box wider, and they
 * would stay behind. An end the change does not name grows with the box, so it is held against the box as it was.
 */
function uprightEndsDropped(prev: WorkplaneShape, change: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  let patch = change;
  for (const [top, bottom, angle, box] of [
    ["taperTopWidth", "taperBottomWidth", "taperAngleWidth", rawWidth],
    ["taperTopDepth", "taperBottomDepth", "taperAngleDepth", rawDepth],
  ] as const) {
    if (!(top in change) && !(bottom in change) && !(angle in change)) continue;
    const next = { ...prev, ...change };
    if ((next.taperTopScale ?? 1) !== 1 || (next.taperBottomScale ?? 1) !== 1) continue;
    const isBox = (end: typeof top | typeof bottom) => {
      const value = next[end];
      return value === undefined || Math.abs(value - box(end in change ? next : prev)) <= 1e-4;
    };
    const typedAngle = typeof change[angle] === "number";
    // An angle kept from before goes with a top typed by hand.
    if (typedAngle ? leans(change[angle]) : leans(prev[angle]) && !(top in change)) continue;
    if (!isBox(bottom) || (!typedAngle && !isBox(top))) continue;
    patch = { ...patch, [top]: undefined, [bottom]: undefined, ...(!typedAngle && leans(prev[angle]) ? { [angle]: undefined } : {}) };
  }
  return patch;
}

/**
 * Reconciles `width`/`depth` whenever ANY edit transitions a Tube between bell-active and bell-inactive,
 * or keeps it bell-active while changing wall (`bevel`) or `bellClearance` without an explicit new box.
 * Ensures the PIPE's outside diameter stays invariant across every transition, and never double-converts
 * a patch whose caller (panel, toggle, value patch, handle drag, explicit MCP box) already sized the box.
 */
export function reconcileTubeBellPatch(
  prev: WorkplaneShape,
  change: Partial<WorkplaneShape>,
): Partial<WorkplaneShape> {
  const patch = uprightEndsDropped(prev, change);
  if ((prev.kind !== "tube" && prev.kind !== "ring") || prev.importedMesh || prev.groupedShapes?.length) {
    return patch;
  }
  const prevPlan = tubeBellPlan(prev);
  const merged: WorkplaneShape = { ...prev, ...patch };
  const explicitBox = patch.width !== undefined || patch.depth !== undefined;

  // Case 1: Bell was active on `prev`.
  if (prevPlan.active) {
    // A caller that already sized width/depth (panel, toggle, value patch, handle drag, explicit MCP box)
    // must not be converted twice.
    if (explicitBox) return patch;

    const pipeOD = prevPlan.pipeOuterDiameter;
    const nextWall = Math.max(MIN_TUBE_WALL, finite(merged.bevel, 4));
    const nextClearance = round4(clamp(finite(merged.bellClearance, DEFAULT_BELL_CLEARANCE), MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE));
    const expectedBellW = tubeBellOuterWidth(pipeOD, nextWall, nextClearance, true);
    const candidatePlan = tubeBellPlan({
      ...merged,
      width: expectedBellW,
      depth: expectedBellW,
      size: expectedBellW,
    });

    // 1a. Active -> Active: recompute the box from the kept pipe OD whenever wall or clearance changed,
    // and keep bellDepth / bellClearance within the resulting plan's limits.
    if (candidatePlan.active) {
      const out: Partial<WorkplaneShape> = { ...patch };
      if (Math.abs(expectedBellW - rawWidth(prev)) > 1e-6 || Math.abs(expectedBellW - rawDepth(prev)) > 1e-6) {
        out.width = expectedBellW;
        out.depth = expectedBellW;
        out.size = expectedBellW;
      }
      if (merged.bellDepth !== undefined && Math.abs(candidatePlan.depth - merged.bellDepth) > 1e-6) {
        out.bellDepth = candidatePlan.depth;
      }
      if (merged.bellClearance !== undefined && Math.abs(candidatePlan.clearance - merged.bellClearance) > 1e-6) {
        out.bellClearance = candidatePlan.clearance;
      }
      return out;
    }

    // 1b. Active -> Not Active for ANY reason (ineligible, bellEnd off, no room for height/wall, no bore):
    // convert the box back to the kept pipe OD.
    const out: Partial<WorkplaneShape> = {
      ...patch,
      width: pipeOD,
      depth: pipeOD,
      size: pipeOD,
    };
    const prevBoxW = rawWidth(prev);
    for (const key of ["taperTopWidth", "taperTopDepth", "taperBottomWidth", "taperBottomDepth"] as const) {
      const val = out[key];
      if (typeof val === "number" && Math.abs(val - prevBoxW) < 1e-3) {
        out[key] = pipeOD;
      }
    }
    return out;
  }

  // Case 2: Bell was NOT active on `prev`.
  // Check whether the edit makes the bell active (e.g. removing twist/taper/slope/oval/profile,
  // raising height or reducing wall on a stored bellEnd, or setting bellEnd directly without width/depth).
  const nextEligibility = tubeBellEligibility(merged);
  const nextBellEnd = normalizeBellEnd(merged.bellEnd);
  if (nextEligibility.eligible && nextBellEnd !== "none") {
    // If the caller explicitly set bellEnd AND sized the box (e.g. tubeBellTogglePatch or explicit MCP box),
    // the box is already the bell OD — do NOT convert it twice.
    if (explicitBox && "bellEnd" in patch) {
      return patch;
    }
    const pipeOD = patch.width !== undefined
      ? Math.max(MIN_TUBE_OUTER, patch.width)
      : prevPlan.pipeOuterDiameter;
    const nextWall = Math.max(MIN_TUBE_WALL, finite(merged.bevel, 4));
    const nextClearance = round4(clamp(finite(merged.bellClearance, DEFAULT_BELL_CLEARANCE), MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE));
    const expectedBellW = tubeBellOuterWidth(pipeOD, nextWall, nextClearance, true);
    const candidatePlan = tubeBellPlan({
      ...merged,
      width: expectedBellW,
      depth: expectedBellW,
      size: expectedBellW,
    });
    if (candidatePlan.active) {
      return {
        ...patch,
        width: expectedBellW,
        depth: expectedBellW,
        size: expectedBellW,
        bellDepth: candidatePlan.depth,
        bellClearance: candidatePlan.clearance,
      };
    }
  }

  return patch;
}

/**
 * Axial Y coordinate (in the selection frame's local space) for drawing the on-screen bore measure
 * `pinnableBoreDiameter(shape)` on a round Tube / Ring:
 * - Plain rim (no bell on the visible end): right on the visible rim (`minY` or `maxY`).
 * - Bell on the visible end: returns `null` (left out at a bell rim, because the opening there is the wider
 *   bell socket and the pipe's bore sits hidden inside the opaque body); pinning still means the pipe's bore.
 */
export function tubeBoreMarkY(
  shape: TubeLike,
  minY: number,
  maxY: number,
  seeingMin: boolean,
  minIsLocalStart = true,
): number | null {
  const defaultY = seeingMin ? minY : maxY;
  if (shape.kind !== "tube" && shape.kind !== "ring") return defaultY;
  const plan = tubeBellPlan(shape);
  if (!plan.active || plan.effectiveBellEnd === "none") return defaultY;
  const visibleIsLocalStart = seeingMin ? minIsLocalStart : !minIsLocalStart;
  const visibleHasBell =
    plan.effectiveBellEnd === "both"
    || (visibleIsLocalStart ? plan.effectiveBellEnd === "start" : plan.effectiveBellEnd === "end");
  return visibleHasBell ? null : defaultY;
}

// ---------------------------------------------------------------------------
// Bent Tube bell end planning (ZERO three.js imports)
// ---------------------------------------------------------------------------

export type BentTubeBellIneligibleReason = "profile" | "uChannel" | "lid";

export type BentTubeBellEligibility =
  | { eligible: true }
  | { eligible: false; reason: BentTubeBellIneligibleReason };

export type BentTubeBellLimits = {
  /** Contiguous straight length available from the start of the path to the first bend (or full straight path). */
  startStraightLength: number;
  /** Contiguous straight length available from the last bend to the end of the path (0 if path ends in a bend). */
  endStraightLength: number;
  /** True when the entire bent tube has no bends, so start and end bells share the same straight run. */
  sharedStraight: boolean;
  canStart: boolean;
  canEnd: boolean;
  canBoth: boolean;
  maxDepth: number;
  maxDepthStart: number;
  maxDepthEnd: number;
  maxDepthBoth: number;
  maxClearance: number;
  maxWall: number;
  /** Minimum length required for the start straight run when a start bell is active (0 otherwise). */
  minStartLength: number;
  /** Minimum length required for the end straight run when an end bell is active (0 otherwise). */
  minEndLength: number;
};

export type BentTubeBellPlan = {
  active: boolean;
  eligibility: BentTubeBellEligibility;
  bellEnd: BellEndMode;
  effectiveBellEnd: BellEndMode;
  pipeOuterDiameter: number;
  pipeInnerDiameter: number;
  wall: number;
  clearance: number;
  depth: number;
  bellInnerDiameter: number;
  bellOuterDiameter: number;
  oneBellLength: number;
  outerProfile: SocketProfilePoint[];
  innerProfile: SocketProfilePoint[];
  limits: BentTubeBellLimits;
};

export function bentTubeStraightEndLengths(segments: readonly BentTubeSegment[]): {
  startStraightLength: number;
  endStraightLength: number;
  sharedStraight: boolean;
  totalPathLength: number;
} {
  let firstBendIdx = -1;
  let lastBendIdx = -1;
  let totalPathLength = 0;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    totalPathLength += seg.length + (Math.abs(seg.bendAngle) * Math.PI / 180) * seg.bendRadius;
    if (Math.abs(seg.bendAngle) > 1e-9) {
      if (firstBendIdx < 0) firstBendIdx = i;
      lastBendIdx = i;
    }
  }
  if (firstBendIdx < 0) {
    return {
      startStraightLength: totalPathLength,
      endStraightLength: totalPathLength,
      sharedStraight: true,
      totalPathLength,
    };
  }
  let startStraightLength = 0;
  for (let i = 0; i <= firstBendIdx; i += 1) startStraightLength += segments[i].length;
  let endStraightLength = 0;
  for (let i = lastBendIdx + 1; i < segments.length; i += 1) endStraightLength += segments[i].length;
  return { startStraightLength, endStraightLength, sharedStraight: false, totalPathLength };
}

export function bentTubeBellPlanFromSettings(settings: {
  profile: string;
  innerProfile: string;
  size: number;
  wall: number;
  segments: readonly BentTubeSegment[];
  lidPlay: number | null;
  bellEnd?: BellEndMode;
  bellDepth?: number;
  bellClearance?: number;
}): BentTubeBellPlan {
  let eligibility: BentTubeBellEligibility;
  if (settings.lidPlay !== null) {
    eligibility = { eligible: false, reason: "lid" };
  } else if (settings.profile === "uChannel") {
    eligibility = { eligible: false, reason: "uChannel" };
  } else if (settings.profile !== "round" || settings.innerProfile !== "round") {
    eligibility = { eligible: false, reason: "profile" };
  } else {
    eligibility = { eligible: true };
  }

  const bellEnd = normalizeBellEnd(settings.bellEnd);
  const pipeOuterDiameter = round4(settings.size);
  const wall = round4(settings.wall);
  const pipeInnerDiameter = round4(Math.max(0.2, pipeOuterDiameter - 2 * wall));
  const clearance = round4(clamp(finite(settings.bellClearance, DEFAULT_BELL_CLEARANCE), MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE));

  const { startStraightLength, endStraightLength, sharedStraight } = bentTubeStraightEndLengths(settings.segments);
  const cone = bellConeAxialLength(wall, clearance);

  const maxDepthStart = floor2(Math.min(MAX_BELL_DEPTH, startStraightLength - MIN_BELL_STRAIGHT_RUN - cone));
  const maxDepthEnd = floor2(Math.min(MAX_BELL_DEPTH, endStraightLength - MIN_BELL_STRAIGHT_RUN - cone));
  const maxDepthBoth = sharedStraight
    ? floor2(Math.min(MAX_BELL_DEPTH, (startStraightLength - MIN_BELL_STRAIGHT_RUN) / 2 - cone))
    : Math.min(maxDepthStart, maxDepthEnd);

  const canStart = eligibility.eligible && maxDepthStart >= MIN_BELL_DEPTH;
  const canEnd = eligibility.eligible && maxDepthEnd >= MIN_BELL_DEPTH;
  const canBoth = eligibility.eligible && maxDepthBoth >= MIN_BELL_DEPTH;

  const fitsRequested =
    bellEnd === "start" ? canStart
      : bellEnd === "end" ? canEnd
        : bellEnd === "both" ? canBoth
          : false;

  const active = eligibility.eligible && fitsRequested;
  const effectiveBellEnd: BellEndMode = active ? bellEnd : "none";

  const maxDepthForChoice =
    effectiveBellEnd === "both" ? maxDepthBoth
      : effectiveBellEnd === "end" ? maxDepthEnd
        : effectiveBellEnd === "start" ? maxDepthStart
          : Math.max(maxDepthStart, maxDepthEnd);

  const fallbackDepth = defaultBellDepth(pipeOuterDiameter, Math.max(MIN_BELL_DEPTH, maxDepthForChoice));
  const depth = round4(
    active
      ? clamp(finite(settings.bellDepth, fallbackDepth), MIN_BELL_DEPTH, Math.max(MIN_BELL_DEPTH, maxDepthForChoice))
      : clamp(finite(settings.bellDepth, fallbackDepth), MIN_BELL_DEPTH, MAX_BELL_DEPTH),
  );

  // Available length per bell for wall / clearance limits
  let availPerBell = Number.POSITIVE_INFINITY;
  if (effectiveBellEnd === "start") availPerBell = startStraightLength - MIN_BELL_STRAIGHT_RUN;
  else if (effectiveBellEnd === "end") availPerBell = endStraightLength - MIN_BELL_STRAIGHT_RUN;
  else if (effectiveBellEnd === "both") {
    availPerBell = sharedStraight
      ? (startStraightLength - MIN_BELL_STRAIGHT_RUN) / 2
      : Math.min(startStraightLength, endStraightLength) - MIN_BELL_STRAIGHT_RUN;
  }

  const maxClearance = Number.isFinite(availPerBell)
    ? clamp(floor2(availPerBell - depth - wall * Math.SQRT2), MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE)
    : MAX_BELL_CLEARANCE;
  const maxWallByBore = Math.max(0.2, pipeOuterDiameter / 2 - 0.1);
  const maxWallByLength = Number.isFinite(availPerBell)
    ? floor2((availPerBell - depth - clearance) / Math.SQRT2)
    : maxWallByBore;
  const maxWall = clamp(Math.min(maxWallByBore, maxWallByLength), 0.2, maxWallByBore);

  const oneBellLen = bellTotalLength(depth, wall, clearance);
  const minStartLength = effectiveBellEnd === "start" || effectiveBellEnd === "both"
    ? ceil2((effectiveBellEnd === "both" && sharedStraight ? 2 : 1) * oneBellLen + MIN_BELL_STRAIGHT_RUN)
    : 0;
  const minEndLength = effectiveBellEnd === "end" || effectiveBellEnd === "both"
    ? ceil2((effectiveBellEnd === "both" && sharedStraight ? 2 : 1) * oneBellLen + MIN_BELL_STRAIGHT_RUN)
    : 0;

  const bellInnerDiameter = round4(socketInnerDiameter(pipeOuterDiameter, clearance));
  const bellOuterDiameter = round4(socketOuterDiameter(pipeOuterDiameter, clearance, wall));

  const bodyInnerRadius = pipeInnerDiameter / 2;
  const stopLedge = bellInnerDiameter / 2 - bodyInnerRadius;
  const socket = buildSocketProfiles({
    pipeOuterDiameter,
    depth,
    wall,
    clearance,
    bodyInnerRadius,
    stopLedge,
  });

  return {
    active,
    eligibility,
    bellEnd,
    effectiveBellEnd,
    pipeOuterDiameter,
    pipeInnerDiameter,
    wall,
    clearance,
    depth,
    bellInnerDiameter,
    bellOuterDiameter,
    oneBellLength: socket.totalEndLength,
    outerProfile: socket.outerProfile,
    innerProfile: socket.innerProfile,
    limits: {
      startStraightLength,
      endStraightLength,
      sharedStraight,
      canStart,
      canEnd,
      canBoth,
      maxDepth: Math.max(MIN_BELL_DEPTH, maxDepthForChoice),
      maxDepthStart: Math.max(0, maxDepthStart),
      maxDepthEnd: Math.max(0, maxDepthEnd),
      maxDepthBoth: Math.max(0, maxDepthBoth),
      maxClearance,
      maxWall,
      minStartLength,
      minEndLength,
    },
  };
}

/**
 * Minimum allowed length for `segments[index]` so active bell end(s) remain valid.
 * Covers every segment contributing to the start straight run (`0..firstBendIdx`) and
 * the end straight run (`lastBendIdx+1..segments.length-1`), or all segments when straight.
 */
export function bentTubeSegmentMinLength(
  segments: readonly BentTubeSegment[],
  bellPlan: Pick<BentTubeBellPlan, "active" | "effectiveBellEnd"> & {
    limits: Pick<BentTubeBellLimits, "startStraightLength" | "endStraightLength" | "minStartLength" | "minEndLength">;
  },
  index: number,
): number {
  if (!bellPlan.active || index < 0 || index >= segments.length) return 0;
  let firstBendIdx = -1;
  let lastBendIdx = -1;
  for (let i = 0; i < segments.length; i += 1) {
    if (Math.abs(segments[i].bendAngle) > 1e-9) {
      if (firstBendIdx < 0) firstBendIdx = i;
      lastBendIdx = i;
    }
  }
  const inStartRun = firstBendIdx < 0 || index <= firstBendIdx;
  const inEndRun = lastBendIdx < 0 || index > lastBendIdx;
  let minL = 0;
  if ((bellPlan.effectiveBellEnd === "start" || bellPlan.effectiveBellEnd === "both") && inStartRun) {
    const otherStart = Math.max(0, bellPlan.limits.startStraightLength - segments[index].length);
    minL = Math.max(minL, Math.max(0, bellPlan.limits.minStartLength - otherStart));
  }
  if ((bellPlan.effectiveBellEnd === "end" || bellPlan.effectiveBellEnd === "both") && inEndRun) {
    const otherEnd = Math.max(0, bellPlan.limits.endStraightLength - segments[index].length);
    minL = Math.max(minL, Math.max(0, bellPlan.limits.minEndLength - otherEnd));
  }
  return minL <= 0 ? 0 : Math.ceil(minL * 100 - 1e-9) / 100;
}

/** Builds solid outer + bore hole `BellCutProfile` pair for `splitBentTubeBore` / `cutLoosePieces`. */
export function bentTubeBellCutProfiles(plan: BentTubeBellPlan): { outerCut: BellCutProfile; boreCut: BellCutProfile } | null {
  if (!plan.active || plan.effectiveBellEnd === "none") return null;
  const wall = plan.wall;
  const depth = plan.depth;
  const rPipeOut = plan.pipeOuterDiameter / 2;
  const rPipeIn = plan.pipeInnerDiameter / 2;
  const rBellIn = plan.bellInnerDiameter / 2;
  const rBellOut = plan.bellOuterDiameter / 2;
  const outerConeStart = depth + wall * SOCKET_SQRT2_MINUS_1;
  const outerConeEnd = outerConeStart + (rBellOut - rPipeOut);
  const innerConeStart = depth;
  const innerConeEnd = depth + (rBellIn - rPipeIn);
  return {
    outerCut: {
      end: plan.effectiveBellEnd,
      pipeRadius: rPipeOut,
      bellRadius: rBellOut,
      coneStart: outerConeStart,
      coneEnd: outerConeEnd,
    },
    boreCut: {
      end: plan.effectiveBellEnd,
      pipeRadius: rPipeIn,
      bellRadius: rBellIn,
      coneStart: innerConeStart,
      coneEnd: innerConeEnd,
    },
  };
}

/** Evaluates a piecewise-linear `(s, r)` profile at axial distance `s` from the rim (clamped to endpoints). */
export function evalAxialProfileRadius(profile: readonly SocketProfilePoint[], s: number): number {
  if (profile.length === 0) return 0;
  if (s <= profile[0].s + EPS) return profile[0].r;
  for (let i = 1; i < profile.length; i += 1) {
    const a = profile[i - 1];
    const b = profile[i];
    if (s <= b.s + EPS) {
      const span = b.s - a.s;
      if (span <= EPS) return b.r;
      const t = clamp((s - a.s) / span, 0, 1);
      return a.r + (b.r - a.r) * t;
    }
  }
  return profile[profile.length - 1].r;
}

/** Validates bell end MCP parameters, refusing unknown enum names or out-of-range depth/clearance. */
export function validateBellEndMcpParams(params: Record<string, unknown>): void {
  if (params.bellEnd !== undefined && !isBellEndMode(params.bellEnd)) {
    throw new Error(`bellEnd must be one of ${BELL_END_MODES.join(", ")}`);
  }
  if (params.bellDepth !== undefined) {
    if (typeof params.bellDepth !== "number" || !Number.isFinite(params.bellDepth)
      || params.bellDepth < MIN_BELL_DEPTH || params.bellDepth > MAX_BELL_DEPTH) {
      throw new Error(`bellDepth must be between ${MIN_BELL_DEPTH} and ${MAX_BELL_DEPTH} mm`);
    }
  }
  if (params.bellClearance !== undefined) {
    if (typeof params.bellClearance !== "number" || !Number.isFinite(params.bellClearance)
      || params.bellClearance < MIN_BELL_CLEARANCE || params.bellClearance > MAX_BELL_CLEARANCE) {
      throw new Error(`bellClearance must be between ${MIN_BELL_CLEARANCE} and ${MAX_BELL_CLEARANCE} mm`);
    }
  }
}

function bellIneligibleReasonText(reason: TubeBellIneligibleReason | BentTubeBellIneligibleReason): string {
  switch (reason) {
    case "baked": return "a baked or grouped mesh";
    case "washer": return "a washer";
    case "profile": return "a non-round outer or inner profile";
    case "deform": return "taper, slope, or twist";
    case "oval": return "an oval tube (width and depth must match)";
    case "lid": return "a lid";
    case "uChannel": return "a U-channel profile";
  }
}

function mcpTubeBellRefusalMessage(
  shape: TubeLike,
  bellEnd: BellEndMode,
  pipeODHint: number,
  explicitBox: boolean,
): string {
  const eligibility = tubeBellEligibility(shape);
  if (!eligibility.eligible) {
    return `bellEnd "${bellEnd}" requires a round, hollow, undeformed tube (not compatible with ${bellIneligibleReasonText(eligibility.reason)})`;
  }
  const wall = Math.max(MIN_TUBE_WALL, finite(shape.bevel, 4));
  const clearance = round4(clamp(finite(shape.bellClearance, DEFAULT_BELL_CLEARANCE), MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE));
  const height = Math.max(0.01, finite(shape.height, 20));
  const count = bellEnd === "both" ? 2 : 1;
  const pipeOD = explicitBox ? pipeOuterDiameterFromBellWidth(rawWidth(shape), wall, clearance) : pipeODHint;
  if (pipeOD < MIN_TUBE_OUTER - 1e-4 || pipeOD - 2 * wall < MIN_TUBE_BORE - 1e-4) {
    const maxWallForBore = floor2(Math.max(MIN_TUBE_WALL, pipeOD / 2 - MIN_TUBE_BORE / 2));
    const minBoxW = ceil2(socketOuterDiameter(Math.max(MIN_TUBE_OUTER, 2 * wall + MIN_TUBE_BORE), clearance, wall));
    return `Wall thickness (${wall} mm) or diameter (${round4(rawWidth(shape))} mm) leaves no room for the pipe bore with bellEnd "${bellEnd}" (max wall ${maxWallForBore} mm for this pipe, min box width ${minBoxW} mm); reduce bevel, widen the tube, or set bellEnd to "none"`;
  }
  const minHeight = ceil2(count * bellTotalLength(MIN_BELL_DEPTH, wall, clearance) + MIN_BELL_STRAIGHT_RUN);
  const maxWallForHeight = floor2(((height - MIN_BELL_STRAIGHT_RUN) / count - MIN_BELL_DEPTH - clearance) / Math.SQRT2);
  const wallNote = maxWallForHeight >= MIN_TUBE_WALL ? `, or max wall ${maxWallForHeight} mm` : "";
  return `Height (${round4(height)} mm) leaves no room for bellEnd "${bellEnd}" with wall ${wall} mm and clearance ${clearance} mm (minimum height is ${minHeight} mm${wallNote}); increase height, reduce bevel, or set bellEnd to "none"`;
}

/**
 * Computes MCP `update_object` bell fields for a straight Tube / Ring BEFORE profile handling and reconciliation,
 * keeping the original pipe outer diameter from `target` even when `bevel`, `bellEnd`, `bellClearance` or `bellDepth`
 * are changed together in the same call.
 */
export function mcpTubeBellUpdatePatch(
  target: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  params: Record<string, unknown>,
  printerPlay: number | null = null,
): Partial<WorkplaneShape> {
  if (target.kind !== "tube" && target.kind !== "ring") return {};
  const hasBellParams = params.bellEnd !== undefined || params.bellDepth !== undefined || params.bellClearance !== undefined;
  if (!hasBellParams) return {};

  const prevPlan = tubeBellPlan(target);
  const explicitWidth = typeof params.width === "number" || typeof params.size === "number";
  const explicitDepth = typeof params.depth === "number" || typeof params.size === "number";
  const explicitBox = explicitWidth || explicitDepth;

  if (params.bellEnd === "none") {
    const out: Partial<WorkplaneShape> = {
      bellEnd: undefined,
      bellDepth: undefined,
      bellClearance: undefined,
    };
    if (!explicitBox) {
      const pipeOD = prevPlan.pipeOuterDiameter;
      out.width = pipeOD;
      out.depth = pipeOD;
      out.size = pipeOD;
    }
    return out;
  }

  const nextBellEnd: BellEndMode = params.bellEnd !== undefined
    ? (params.bellEnd as BellEndMode)
    : prevPlan.active
      ? prevPlan.effectiveBellEnd
      : normalizeBellEnd(target.bellEnd);
  if (nextBellEnd === "none") {
    const out: Partial<WorkplaneShape> = {};
    if (typeof params.bellDepth === "number") out.bellDepth = round4(clamp(params.bellDepth, MIN_BELL_DEPTH, MAX_BELL_DEPTH));
    if (typeof params.bellClearance === "number") out.bellClearance = round4(clamp(params.bellClearance, MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE));
    return out;
  }

  const nextWall = Math.max(MIN_TUBE_WALL, finite(patch.bevel ?? target.bevel, 4));
  const nextClearance = typeof params.bellClearance === "number"
    ? round4(clamp(params.bellClearance, MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE))
    : target.bellClearance !== undefined
      ? round4(clamp(target.bellClearance, MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE))
      : round4(clamp(printerPlay ?? DEFAULT_BELL_CLEARANCE, MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE));
  const pipeOD = prevPlan.pipeOuterDiameter;
  const expectedBellW = tubeBellOuterWidth(pipeOD, nextWall, nextClearance, true);
  const candidate: WorkplaneShape = {
    ...target,
    ...patch,
    bellEnd: nextBellEnd,
    bellClearance: nextClearance,
    ...(typeof params.bellDepth === "number" ? { bellDepth: params.bellDepth } : {}),
    ...(!explicitBox ? { width: expectedBellW, depth: expectedBellW, size: expectedBellW } : {}),
  };
  const plan = tubeBellPlan(candidate);
  const out: Partial<WorkplaneShape> = {
    bellEnd: nextBellEnd,
    bellClearance: plan.clearance,
    bellDepth: plan.active
      ? plan.depth
      : typeof params.bellDepth === "number"
        ? round4(clamp(params.bellDepth, MIN_BELL_DEPTH, MAX_BELL_DEPTH))
        : target.bellDepth,
  };
  if (!explicitBox && plan.active) {
    out.width = expectedBellW;
    out.depth = expectedBellW;
    out.size = expectedBellW;
  }
  return out;
}

/**
 * Ensures an MCP `create_shape` or `update_object` on a Tube / Ring never silently drops a requested or active bell
 * due to insufficient height, wall thickness, or diameter. Structural ineligibility (profile, taper, twist, slope,
 * oval, washer) on an update without an explicit `bellEnd` request still pauses the bell as designed.
 */
export function assertMcpTubeBellResult(
  prev: WorkplaneShape | null,
  next: WorkplaneShape,
  params: Record<string, unknown>,
): void {
  if (next.kind !== "tube" && next.kind !== "ring") return;
  const bellRequested = params.bellEnd !== undefined && params.bellEnd !== "none";
  const prevActive = prev ? tubeBellPlan(prev).active : false;
  const nextPlan = tubeBellPlan(next);
  const keptActiveBell = prevActive && params.bellEnd !== "none" && nextPlan.eligibility.eligible;
  if ((bellRequested || keptActiveBell) && !nextPlan.active) {
    const requestedEnd: BellEndMode = bellRequested ? (params.bellEnd as BellEndMode) : normalizeBellEnd(next.bellEnd);
    const explicitBox = typeof params.width === "number" || typeof params.depth === "number" || typeof params.size === "number";
    const pipeODHint = prev ? tubeBellPlan(prev).pipeOuterDiameter : rawWidth(next);
    throw new Error(mcpTubeBellRefusalMessage(next, requestedEnd, pipeODHint, explicitBox));
  }
}

/**
 * Ensures an MCP `create_shape` or `update_object` on a Bent Tube never silently drops a requested or active bell
 * due to a straight end being too short or wall being too thick.
 */
export function assertMcpBentTubeBellResult(
  prevPlan: BentTubeBellPlan | null,
  nextPlan: BentTubeBellPlan,
  params: Record<string, unknown>,
): void {
  const bellRequested = params.bellEnd !== undefined && params.bellEnd !== "none";
  const keptActiveBell = Boolean(prevPlan?.active) && params.bellEnd !== "none" && nextPlan.eligibility.eligible;
  if ((bellRequested || keptActiveBell) && !nextPlan.active) {
    const requestedEnd = bellRequested ? (params.bellEnd as BellEndMode) : nextPlan.bellEnd;
    if (!nextPlan.eligibility.eligible) {
      throw new Error(`bellEnd "${requestedEnd}" on bentTube requires round outer and round inner profile without a lid (not compatible with ${bellIneligibleReasonText(nextPlan.eligibility.reason)})`);
    }
    const minNeeded = ceil2(
      (requestedEnd === "both" && nextPlan.limits.sharedStraight ? 2 : 1) * bellTotalLength(MIN_BELL_DEPTH, nextPlan.wall, nextPlan.clearance) + MIN_BELL_STRAIGHT_RUN,
    );
    throw new Error(`Straight end piece leaves no room for bellEnd "${requestedEnd}" with wall ${nextPlan.wall} mm and clearance ${nextPlan.clearance} mm (needs at least ${minNeeded} mm straight run); lengthen the straight segment, reduce bentTubeWall, or set bellEnd to "none"`);
  }
}
