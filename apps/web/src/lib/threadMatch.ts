import * as THREE from "three";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { localGroupBounds } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { groupedContentScale } from "@/lib/groupScale";
import { placeRecutGroup } from "@/lib/groupThreadRecut";
import {
  normalizeThreadStartAngle,
  threadBuildPlan,
  threadLead,
  threadSettings,
  type ThreadSettings,
} from "@/lib/threadGeometry";
import { bodyLocked } from "@/lib/shapeLock";
import { mirrorSign, shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { MessageKey } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

/** Cosine threshold for two thread axes to count as parallel (~0.8 deg), matching groupThreadRecut.ts. */
const PARALLEL_AXIS_DOT = 1 - 1e-4;
/** Maximum perpendicular distance (mm) between axes to count as coaxial. */
const MAX_AXIS_OFFSET = 0.25;
/** Minimum axial overlap (mm) between external and internal threaded spans. */
const MIN_AXIAL_OVERLAP = 0.05;
/** Minimum overhang (mm) for a rod to count as sticking out on one side of an internal thread. */
const MIN_HEAD_OVERHANG = 0.05;
const STRETCH_TOLERANCE = 1e-4;

export type ThreadMatchFailureReason =
  | "selectTwo"
  | "noThread"
  | "sameRoleExternal"
  | "sameRoleInternal"
  | "tapered"
  | "notCoaxial"
  | "noOverlap"
  | "differentPitch"
  | "differentStarts"
  | "differentProfile"
  | "differentHand"
  | "differentDiameter"
  | "multiplePairs"
  | "bothLocked"
  | "rodOrScrewHole"
  | "holeGroup"
  | "threadHasEdgeTreatments"
  | "groupDistorted"
  | "groupCannotRebuild";

const FAILURE_MESSAGE_KEYS: Record<ThreadMatchFailureReason, MessageKey> = {
  selectTwo: "matchThreads.selectTwo",
  noThread: "matchThreads.noThread",
  sameRoleExternal: "matchThreads.sameRoleExternal",
  sameRoleInternal: "matchThreads.sameRoleInternal",
  tapered: "matchThreads.tapered",
  notCoaxial: "matchThreads.notCoaxial",
  noOverlap: "matchThreads.noOverlap",
  differentPitch: "matchThreads.differentPitch",
  differentStarts: "matchThreads.differentStarts",
  differentProfile: "matchThreads.differentProfile",
  differentHand: "matchThreads.differentHand",
  differentDiameter: "matchThreads.differentDiameter",
  multiplePairs: "matchThreads.multiplePairs",
  bothLocked: "matchThreads.bothLocked",
  rodOrScrewHole: "matchThreads.rodOrScrewHole",
  holeGroup: "matchThreads.holeGroup",
  threadHasEdgeTreatments: "matchThreads.threadHasEdgeTreatments",
  groupDistorted: "matchThreads.groupDistorted",
  groupCannotRebuild: "matchThreads.groupCannotRebuild",
};

export function threadMatchFailureKey(reason: ThreadMatchFailureReason): MessageKey {
  return FAILURE_MESSAGE_KEYS[reason];
}

export type ThreadMatchPlan =
  | { ok: false; reason: ThreadMatchFailureReason }
  | {
      ok: true;
      /** Index (0 or 1) of the selected top-level shape whose thread will be updated. */
      targetIndex: 0 | 1;
      /** Path of child indices from the target top-level shape to the thread leaf ([] for a plain thread). */
      targetPath: number[];
      /** The target top-level shape's id. */
      targetShapeId: string;
      /** Current start angle (degrees, 0..359.99) before matching. */
      previousAngle: number;
      /** New start angle (degrees, 0..359.99) after matching. */
      newAngle: number;
      /** True when the new angle differs from the current angle. */
      changed: boolean;
      /** True when centred meshing was used (e.g. a rod wholly inside a nut or sticking out on both sides with no group). */
      centered: boolean;
      /** Computed half axial play in mm (0 when centered or zero clearance). */
      halfAxialPlayMm: number;
      /** External thread's settings (for diagnostics/tests). */
      externalSettings: ThreadSettings;
      /** Internal thread's settings (for diagnostics/tests). */
      internalSettings: ThreadSettings;
    };

type ExtractedThread = {
  shape: WorkplaneShape;
  settings: ThreadSettings;
  plan: ReturnType<typeof threadBuildPlan>;
  topIndex: 0 | 1;
  topShape: WorkplaneShape;
  path: number[];
  /** Maps local thread coordinates (y in [0, height], x/z unscaled) to world space. */
  worldMatrix: THREE.Matrix4;
  /** World-space unit direction of local +Y. */
  axisY: THREE.Vector3;
  /** World-space unit direction of local +X. */
  axisX: THREE.Vector3;
  /** World-space unit direction of local +Z. */
  axisZ: THREE.Vector3;
  /** World-space point of local (0, 0, 0). */
  origin: THREE.Vector3;
  /** True if every enclosing group along `path` can be safely rebuilt without losing treatments or deformations. */
  canRebuild: boolean;
  /** True if an enclosing group is stretched, deformed or wrapped, so the thread drawn no longer has its set pitch and size. */
  distorted: boolean;
  /** True if the thread leaf itself has edge treatments that would be lost if its start angle changed. */
  hasEdgeTreatments: boolean;
  /** Set when a rod/screw is used as a hole or sits inside a group that is itself a hole. */
  holeInvalid: "rodOrScrewHole" | "holeGroup" | null;
};

function isInternalRole(role: ThreadSettings["role"]): boolean {
  return role === "nut" || role === "bore";
}

function shapeLocalToParentMatrix(shape: WorkplaneShape): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const translatePos = new THREE.Matrix4().makeTranslation(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const rotate = new THREE.Matrix4().makeRotationFromQuaternion(quaternionForShape(shape));
  const mirror = new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));
  const translateCenter = new THREE.Matrix4().makeTranslation(0, -shape.height / 2, 0);
  return m.multiply(translatePos).multiply(rotate).multiply(mirror).multiply(translateCenter);
}

function groupChildrenToParentMatrix(group: WorkplaneShape): { matrix: THREE.Matrix4; stretched: boolean } {
  const children = group.groupedShapes ?? [];
  const [sx, sy, sz] = groupedContentScale(group, localGroupBounds(children));
  const stretched =
    Math.abs(sx - 1) > STRETCH_TOLERANCE ||
    Math.abs(sy - 1) > STRETCH_TOLERANCE ||
    Math.abs(sz - 1) > STRETCH_TOLERANCE;
  const matrix = shapeLocalToParentMatrix(group).multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
  return { matrix, stretched };
}

function groupOwnFlagsCanRebuild(group: WorkplaneShape): boolean {
  if (!group.groupedShapes?.length) return false;
  if (group.groupOperation && group.groupOperation !== "group" && group.groupOperation !== "bundle") return false;
  if (group.edgeTreatments?.length || group.surfaceTexture || shapeHasShapeDeform(group) || group.cylinderWrap) return false;
  return true;
}

/** Whether a group can be rebuilt from its children after changing a child thread's start angle without losing anything. */
export function groupCanRebuildForThreadMatch(group: WorkplaneShape): boolean {
  if (!groupOwnFlagsCanRebuild(group)) return false;
  if (group.groupOperation === "bundle") return true;
  const [sx, sy, sz] = groupedContentScale(group, localGroupBounds(group.groupedShapes!));
  if (Math.abs(sx - 1) > STRETCH_TOLERANCE || Math.abs(sy - 1) > STRETCH_TOLERANCE || Math.abs(sz - 1) > STRETCH_TOLERANCE) {
    return false;
  }
  return true;
}

/** Cheap pre-scan with zero matrix or bounds work so selections without threads exit immediately. */
function shapeContainsThread(shape: WorkplaneShape): boolean {
  if (shape.hidden) return false;
  if (shape.kind === "thread" && !shape.groupedShapes?.length) {
    if (shapeHasShapeDeform(shape) || shape.cylinderWrap) return false;
    if ((shape.importedMesh || shape.cadBrep) && !shape.edgeTreatments?.length) return false;
    return true;
  }
  if (shape.groupedShapes?.length) {
    for (const child of shape.groupedShapes) {
      if (shapeContainsThread(child)) return true;
    }
  }
  return false;
}

function extractThreads(
  shape: WorkplaneShape,
  topIndex: 0 | 1,
  topShape: WorkplaneShape,
  parentMatrix: THREE.Matrix4,
  path: number[],
  canRebuildSoFar: boolean,
  insideHoleGroup: boolean,
  distortedSoFar: boolean,
  out: ExtractedThread[],
): void {
  if (shape.hidden) return;
  if (
    shape.kind === "thread" &&
    !shape.groupedShapes?.length &&
    ((!shape.importedMesh && !shape.cadBrep) || Boolean(shape.edgeTreatments?.length))
  ) {
    if (shapeHasShapeDeform(shape) || shape.cylinderWrap) return;
    const width = shapeWidth(shape);
    const depth = shapeDepth(shape);
    if (![width, depth, shape.height].every((v) => Number.isFinite(v) && v > 0)) return;
    const plan = threadBuildPlan({
      width,
      depth,
      height: shape.height,
      threadRole: shape.threadRole,
      threadHead: shape.threadHead,
      threadHand: shape.threadHand,
      threadProfile: shape.threadProfile,
      threadTaper: shape.threadTaper,
      threadDiameter: shape.threadDiameter,
      threadPitch: shape.threadPitch,
      threadClearance: shape.threadClearance,
      threadBoltClearance: shape.threadBoltClearance,
      threadAxialClearance: shape.threadAxialClearance,
      threadStarts: shape.threadStarts,
      threadStartAngle: shape.threadStartAngle,
      threadDepth: shape.threadDepth,
      threadFlankAngle: shape.threadFlankAngle,
      threadQuality: shape.threadQuality,
      threadQualityAuto: shape.threadQualityAuto,
      threadHeadHeight: shape.threadHeadHeight,
      threadChamfer: shape.threadChamfer,
      threadChamferBottom: shape.threadChamferBottom,
      threadHeadChamfer: shape.threadHeadChamfer,
      threadHeadDiameter: shape.threadHeadDiameter,
      threadNutSize: shape.threadNutSize,
      threadWingWidth: shape.threadWingWidth,
      threadKnobLobes: shape.threadKnobLobes,
      threadKnobNotch: shape.threadKnobNotch,
      threadDrive: shape.threadDrive,
      threadDriveSize: shape.threadDriveSize,
      threadDriveDepth: shape.threadDriveDepth,
      threadCollarHeight: shape.threadCollarHeight,
      threadCollarDiameter: shape.threadCollarDiameter,
    });
    const worldMatrix = parentMatrix.clone().multiply(shapeLocalToParentMatrix(shape));
    const origin = new THREE.Vector3(0, 0, 0).applyMatrix4(worldMatrix);
    const px = new THREE.Vector3(1, 0, 0).applyMatrix4(worldMatrix).sub(origin);
    const py = new THREE.Vector3(0, 1, 0).applyMatrix4(worldMatrix).sub(origin);
    const pz = new THREE.Vector3(0, 0, 1).applyMatrix4(worldMatrix).sub(origin);
    if (px.lengthSq() < 1e-12 || py.lengthSq() < 1e-12 || pz.lengthSq() < 1e-12) return;
    const holeInvalid: "rodOrScrewHole" | "holeGroup" | null = insideHoleGroup
      ? "holeGroup"
      : shape.hole && !isInternalRole(plan.settings.role)
        ? "rodOrScrewHole"
        : null;
    out.push({
      shape,
      settings: plan.settings,
      plan,
      topIndex,
      topShape,
      path,
      worldMatrix,
      axisX: px.normalize(),
      axisY: py.normalize(),
      axisZ: pz.normalize(),
      origin,
      canRebuild: canRebuildSoFar,
      distorted: distortedSoFar,
      hasEdgeTreatments: Boolean(shape.edgeTreatments?.length),
      holeInvalid,
    });
    return;
  }
  if (shape.groupedShapes?.length) {
    if (!shapeContainsThread(shape)) return;
    const { matrix, stretched } = groupChildrenToParentMatrix(shape);
    const nextParent = parentMatrix.clone().multiply(matrix);
    const nextRebuild = canRebuildSoFar && groupOwnFlagsCanRebuild(shape) && (shape.groupOperation === "bundle" || !stretched);
    const nextInsideHoleGroup = insideHoleGroup || Boolean(shape.hole);
    const nextDistorted = distortedSoFar || stretched || shapeHasShapeDeform(shape) || Boolean(shape.cylinderWrap);
    shape.groupedShapes.forEach((child, index) => {
      extractThreads(child, topIndex, topShape, nextParent, [...path, index], nextRebuild, nextInsideHoleGroup, nextDistorted, out);
    });
  }
}

function wrapUnit(value: number): number {
  return ((value % 1) + 1) % 1;
}

/**
 * Evaluates a piecewise-linear profile (from `threadBuildPlan`) at phase `u` (mod 1), returning radius in mm.
 */
function profileRadiusAt(
  points: ReadonlyArray<{ u: number; level: number }>,
  major: number,
  minor: number,
  u: number,
): number {
  const phase = wrapUnit(u);
  for (let index = 0; index < points.length; index += 1) {
    const start = points[index];
    const end = index + 1 < points.length ? points[index + 1] : { u: 1, level: points[0].level };
    if (phase <= end.u + 1e-12) {
      const span = end.u - start.u;
      const fraction = span > 0 ? Math.max(0, Math.min(1, (phase - start.u) / span)) : 0;
      const level = start.level + (end.level - start.level) * fraction;
      return minor + (major - minor) * level;
    }
  }
  return minor + (major - minor) * points[0].level;
}

/**
 * Symmetry center `u_crest` (in [0, 1)) of the crest (level = 1) of a thread profile.
 * Every profile in threadGeometry.ts is symmetric about `u_crest`:
 * - V: crest flat [0, 1/8] -> 1/16
 * - Trapezoidal: crest flat [0, 0.366] -> 0.183
 * - Custom: crest flat [0, flat] -> flat / 2
 * - Round & Whitworth: crest peak at 0 -> 0
 */
export function threadProfileCrestCenter(settings: Pick<ThreadSettings, "profile" | "pitch" | "depth" | "flankAngle">): number {
  if (settings.profile === "v") return 1 / 16;
  if (settings.profile === "trapezoidal") return 0.366 / 2;
  if (settings.profile === "custom") {
    const run = Math.tan((settings.flankAngle * Math.PI) / 360);
    const flank = Math.max(0.001, Math.min(0.45, (settings.depth * run) / settings.pitch));
    const flat = (1 - 2 * flank) / 2;
    return flat / 2;
  }
  return 0;
}

/**
 * Exact half axial play (mm) between an external thread and an internal thread: the maximum axial shift
 * from centred meshing before the mating flanks touch (zero overlap across the full pitch).
 * Derived directly from the real piecewise-linear profiles in `threadBuildPlan`, so diameter clearance,
 * bolt clearance, axial clearance, and all five profiles (V, Whitworth, trapezoidal, round, custom)
 * are handled without approximation.
 */
export function threadPairHalfAxialPlay(
  extPlan: Pick<ReturnType<typeof threadBuildPlan>, "major" | "minor" | "profile" | "settings">,
  intPlan: Pick<ReturnType<typeof threadBuildPlan>, "major" | "minor" | "profile" | "settings">,
): number {
  const pitch = extPlan.settings.pitch;
  const extPts = extPlan.profile.points;
  const intPts = intPlan.profile.points;
  const maxOverlapAt = (shiftUnits: number): number => {
    let worst = Number.NEGATIVE_INFINITY;
    for (const p of extPts) {
      const uInt = wrapUnit(p.u + shiftUnits);
      const rExt = extPlan.minor + (extPlan.major - extPlan.minor) * p.level;
      const rInt = profileRadiusAt(intPts, intPlan.major, intPlan.minor, uInt);
      if (rExt - rInt > worst) worst = rExt - rInt;
    }
    for (const p of intPts) {
      const uExt = wrapUnit(p.u - shiftUnits);
      const rExt = profileRadiusAt(extPts, extPlan.major, extPlan.minor, uExt);
      const rInt = intPlan.minor + (intPlan.major - intPlan.minor) * p.level;
      if (rExt - rInt > worst) worst = rExt - rInt;
    }
    return worst;
  };
  if (maxOverlapAt(0) > 1e-6) return 0;
  let lo = 0;
  let hi = 0.5;
  for (let iter = 0; iter < 48; iter += 1) {
    const mid = (lo + hi) * 0.5;
    if (maxOverlapAt(mid) <= 1e-9) lo = mid;
    else hi = mid;
  }
  return lo * pitch;
}

/**
 * Determines the head-side direction along unit axis `axisA` (+1, -1, or 0 for centred meshing).
 * - Screw: its head side (-local Y).
 * - Rod inside a group: the side where solid sibling material of its group sits relative to the overlap.
 * - Rod not in a group (or symmetric group): the end that sticks out of the internal thread; if wholly inside
 *   or sticking out on both sides, returns 0 (centred meshing).
 */
function externalHeadSign(
  ext: ExtractedThread,
  axisA: THREE.Vector3,
  originP0: THREE.Vector3,
  dirE: 1 | -1,
  sEMin: number,
  sEMax: number,
  sIMin: number,
  sIMax: number,
): 1 | -1 | 0 {
  if (ext.settings.role === "screw") {
    return dirE === 1 ? -1 : 1;
  }
  // Rod inside a group: check where solid sibling material of its top-level group lies along axisA.
  if (ext.path.length > 0) {
    let matMin = Number.POSITIVE_INFINITY;
    let matMax = Number.NEGATIVE_INFINITY;
    const visit = (shape: WorkplaneShape, parentMatrix: THREE.Matrix4, path: number[]) => {
      if (shape.hidden) return;
      if (path.length === ext.path.length && path.every((v, i) => v === ext.path[i])) return;
      if (shape.groupedShapes?.length) {
        const { matrix } = groupChildrenToParentMatrix(shape);
        const nextParent = parentMatrix.clone().multiply(matrix);
        shape.groupedShapes.forEach((child, idx) => visit(child, nextParent, [...path, idx]));
        return;
      }
      if (shape.hole) return;
      const m = parentMatrix.clone().multiply(shapeLocalToParentMatrix(shape));
      const hw = shapeWidth(shape) / 2;
      const hd = shapeDepth(shape) / 2;
      const h = shape.height;
      const corner = new THREE.Vector3();
      for (const cx of [-hw, hw]) {
        for (const cy of [0, h]) {
          for (const cz of [-hd, hd]) {
            const s = corner.set(cx, cy, cz).applyMatrix4(m).sub(originP0).dot(axisA);
            if (s < matMin) matMin = s;
            if (s > matMax) matMax = s;
          }
        }
      }
    };
    visit(ext.topShape, new THREE.Matrix4(), []);
    if (Number.isFinite(matMin) && Number.isFinite(matMax)) {
      const ovMin = Math.max(sEMin, sIMin);
      const ovMax = Math.min(sEMax, sIMax);
      const ovMid = (ovMin + ovMax) * 0.5;
      const matMid = (matMin + matMax) * 0.5;
      if (Math.abs(matMid - ovMid) > MIN_HEAD_OVERHANG) {
        return matMid < ovMid ? -1 : 1;
      }
    }
  }
  const outNeg = sEMin < sIMin - MIN_HEAD_OVERHANG;
  const outPos = sEMax > sIMax + MIN_HEAD_OVERHANG;
  if (outNeg && !outPos) return -1;
  if (outPos && !outNeg) return 1;
  return 0;
}

type PairCheckResult =
  | { ok: false; reason: ThreadMatchFailureReason; priority: number }
  | {
      ok: true;
      ext: ExtractedThread;
      int: ExtractedThread;
      axisA: THREE.Vector3;
      uAxis: THREE.Vector3;
      vAxis: THREE.Vector3;
      originP0: THREE.Vector3;
      dirE: 1 | -1;
      dirI: 1 | -1;
      azSignE: 1 | -1;
      azSignI: 1 | -1;
      sEMin: number;
      sEMax: number;
      sIMin: number;
      sIMax: number;
    };

function checkPair(a: ExtractedThread, b: ExtractedThread): PairCheckResult {
  if (a.distorted || b.distorted) {
    return { ok: false, reason: "groupDistorted", priority: 4 };
  }
  if (a.holeInvalid || b.holeInvalid) {
    return { ok: false, reason: (a.holeInvalid ?? b.holeInvalid)!, priority: 4 };
  }
  const aInt = isInternalRole(a.settings.role);
  const bInt = isInternalRole(b.settings.role);
  if (aInt === bInt) {
    return { ok: false, reason: aInt ? "sameRoleInternal" : "sameRoleExternal", priority: 1 };
  }
  const ext = aInt ? b : a;
  const int = aInt ? a : b;

  // Check coaxiality first so unrelated threads in multi-thread groups don't shadow a coaxial pair's error.
  const dot = ext.axisY.dot(int.axisY);
  if (Math.abs(dot) < PARALLEL_AXIS_DOT) {
    return { ok: false, reason: "notCoaxial", priority: 2 };
  }
  const axisA = ext.axisY.clone().normalize();
  const originP0 = ext.origin.clone();
  const diff = int.origin.clone().sub(originP0);
  const along = diff.dot(axisA);
  const perp = diff.clone().addScaledVector(axisA, -along).length();
  const axisTol = Math.min(MAX_AXIS_OFFSET, Math.min(ext.settings.diameter, int.settings.diameter) * 0.1);
  if (perp > axisTol) {
    return { ok: false, reason: "notCoaxial", priority: 2 };
  }

  const dirE: 1 | -1 = 1;
  const dirI: 1 | -1 = dot >= 0 ? 1 : -1;

  const sE0 = ext.plan.shaftBottom;
  const sE1 = ext.plan.height;
  const sEMin = Math.min(sE0, sE1);
  const sEMax = Math.max(sE0, sE1);

  const sI0 = along;
  const sI1 = along + dirI * int.plan.height;
  const sIMin = Math.min(sI0, sI1);
  const sIMax = Math.max(sI0, sI1);

  const overlap = Math.min(sEMax, sIMax) - Math.max(sEMin, sIMin);
  if (overlap < MIN_AXIAL_OVERLAP) {
    return { ok: false, reason: "noOverlap", priority: 3 };
  }

  if (ext.settings.taper || int.settings.taper) {
    return { ok: false, reason: "tapered", priority: 5 };
  }
  if (Math.abs(ext.settings.pitch - int.settings.pitch) > 1e-4) {
    return { ok: false, reason: "differentPitch", priority: 5 };
  }
  if (ext.settings.starts !== int.settings.starts) {
    return { ok: false, reason: "differentStarts", priority: 5 };
  }
  if (
    ext.settings.profile !== int.settings.profile ||
    (ext.settings.profile === "custom" &&
      (Math.abs(ext.settings.depth - int.settings.depth) > 1e-3 ||
        Math.abs(ext.settings.flankAngle - int.settings.flankAngle) > 0.1))
  ) {
    return { ok: false, reason: "differentProfile", priority: 5 };
  }

  // Right-handed basis (uAxis, vAxis, axisA) with uAxis x vAxis = axisA.
  const ref = Math.abs(axisA.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const uAxis = new THREE.Vector3().crossVectors(ref, axisA).normalize();
  const vAxis = new THREE.Vector3().crossVectors(axisA, uAxis).normalize();

  const azSignE: 1 | -1 = new THREE.Vector3().crossVectors(ext.axisX, ext.axisZ).dot(axisA) >= 0 ? 1 : -1;
  const azSignI: 1 | -1 = new THREE.Vector3().crossVectors(int.axisX, int.axisZ).dot(axisA) >= 0 ? 1 : -1;

  const worldHandE = dirE * ext.plan.handSign * azSignE;
  const worldHandI = dirI * int.plan.handSign * azSignI;
  if (worldHandE !== worldHandI) {
    return { ok: false, reason: "differentHand", priority: 5 };
  }

  // Fitting diameter: external crest must fit inside internal groove AND engage internal teeth.
  if (
    int.plan.major < ext.plan.major - 1e-4 ||
    ext.plan.major <= int.plan.minor + 1e-4 ||
    Math.abs(ext.settings.diameter - int.settings.diameter) > Math.max(0.01, ext.plan.major - ext.plan.minor)
  ) {
    return { ok: false, reason: "differentDiameter", priority: 5 };
  }

  return {
    ok: true,
    ext,
    int,
    axisA,
    uAxis,
    vAxis,
    originP0,
    dirE,
    dirI,
    azSignE,
    azSignI,
    sEMin,
    sEMax,
    sIMin,
    sIMax,
  };
}

/**
 * The selected shapes in the order they were picked: the first stays, the second changes. The button and the menu asked
 * with the scene's order, so they could be off for a pair the command takes, or on for one it refuses.
 */
export function shapesInPickedOrder(shapes: readonly WorkplaneShape[], ids: readonly string[]): WorkplaneShape[] {
  return [...new Set(ids)].map((id) => shapes.find((shape) => shape.id === id)).filter((shape): shape is WorkplaneShape => Boolean(shape));
}

/**
 * Computes the thread-matching plan for two selected shapes (plain threads or groups holding threads).
 * Pure and synchronous; does not mutate any shapes.
 */
export function planThreadMatch(shapes: readonly WorkplaneShape[]): ThreadMatchPlan {
  if (shapes.length !== 2) return { ok: false, reason: "selectTwo" };
  if (!shapeContainsThread(shapes[0]) || !shapeContainsThread(shapes[1])) {
    return { ok: false, reason: "noThread" };
  }

  const identity = new THREE.Matrix4();
  const threads0: ExtractedThread[] = [];
  const threads1: ExtractedThread[] = [];
  extractThreads(shapes[0], 0, shapes[0], identity, [], true, false, false, threads0);
  extractThreads(shapes[1], 1, shapes[1], identity, [], true, false, false, threads1);

  if (threads0.length === 0 || threads1.length === 0) {
    return { ok: false, reason: "noThread" };
  }

  const validPairs: Array<Extract<PairCheckResult, { ok: true }>> = [];
  let bestFailure: { reason: ThreadMatchFailureReason; priority: number } | null = null;

  for (const a of threads0) {
    for (const b of threads1) {
      const result = checkPair(a, b);
      if (result.ok) {
        validPairs.push(result);
      } else if (!bestFailure || result.priority > bestFailure.priority) {
        bestFailure = { reason: result.reason, priority: result.priority };
      }
    }
  }

  if (validPairs.length > 1) return { ok: false, reason: "multiplePairs" };
  if (validPairs.length === 0) return { ok: false, reason: bestFailure?.reason ?? "noThread" };

  const pair = validPairs[0];

  // Convention: a locked shape never changes, nor does one whose shape is locked or that holds such a part (Ctrl+Shift+L);
  // otherwise first selected stays and second selected changes.
  const secondLocked = bodyLocked(shapes[1]);
  if (secondLocked && bodyLocked(shapes[0])) {
    return { ok: false, reason: "bothLocked" };
  }
  const targetIndex: 0 | 1 = secondLocked ? 0 : 1;
  const targetThread = pair.ext.topIndex === targetIndex ? pair.ext : pair.int;
  if (targetThread.hasEdgeTreatments) {
    return { ok: false, reason: "threadHasEdgeTreatments" };
  }
  if (!targetThread.canRebuild) {
    return { ok: false, reason: "groupCannotRebuild" };
  }

  const pitch = pair.ext.settings.pitch;
  const starts = pair.ext.settings.starts;
  const lead = threadLead(pair.ext.settings);
  const uCrest = threadProfileCrestCenter(pair.ext.settings);

  const headSign = externalHeadSign(
    pair.ext,
    pair.axisA,
    pair.originP0,
    pair.dirE,
    pair.sEMin,
    pair.sEMax,
    pair.sIMin,
    pair.sIMax,
  );
  const halfPlay = headSign === 0 ? 0 : threadPairHalfAxialPlay(pair.ext.plan, pair.int.plan);

  const crestAtZero = (t: ExtractedThread, dir: 1 | -1, azSign: 1 | -1) => {
    const s0 = t.origin.clone().sub(pair.originP0).dot(pair.axisA);
    const phiX = Math.atan2(t.axisX.dot(pair.vAxis), t.axisX.dot(pair.uAxis));
    const alphaRad = (t.settings.startAngle * Math.PI) / 180;
    return (
      s0 +
      dir * (t.plan.shaftBottom + uCrest * pitch) +
      dir * t.plan.handSign * ((alphaRad - azSign * phiX) / (2 * Math.PI)) * lead
    );
  };

  const sCrestE = crestAtZero(pair.ext, pair.dirE, pair.azSignE);
  const sCrestI = crestAtZero(pair.int, pair.dirI, pair.azSignI);

  // Target: sCrestE - sCrestI === headSign * halfPlay (mod pitch).
  const err = sCrestE - sCrestI - headSign * halfPlay;
  const targetIsExt = targetThread === pair.ext;
  const targetDir = targetIsExt ? pair.dirE : pair.dirI;
  const targetHand = targetThread.plan.handSign;
  const rawDeltaDeg = ((targetIsExt ? -err : err) / lead) * 360 * (targetDir * targetHand);

  // Wrap into (-period/2, +period/2] for the smallest change from the present angle.
  const period = 360 / starts;
  let wrappedDelta = ((rawDeltaDeg % period) + period) % period;
  if (wrappedDelta > period * 0.5) wrappedDelta -= period;

  const previousAngle = targetThread.settings.startAngle;
  const newAngle = normalizeThreadStartAngle(previousAngle + wrappedDelta);
  const changed = Math.abs(newAngle - previousAngle) > 1e-6;

  return {
    ok: true,
    targetIndex,
    targetPath: targetThread.path,
    targetShapeId: shapes[targetIndex].id,
    previousAngle,
    newAngle,
    changed,
    centered: headSign === 0,
    halfAxialPlayMm: halfPlay,
    externalSettings: pair.ext.settings,
    internalSettings: pair.int.settings,
  };
}

/**
 * Applies a new `threadStartAngle` to a plain thread or a thread nested inside a rebuildable group,
 * rebuilding every enclosing boolean group cleanly via `placeRecutGroup`.
 */
export async function applyThreadStartAngleAtPath(
  shape: WorkplaneShape,
  path: readonly number[],
  newAngle: number,
  buildGroup: (parts: WorkplaneShape[]) => Promise<{ group: WorkplaneShape | null }>,
): Promise<WorkplaneShape | null> {
  const normalized = normalizeThreadStartAngle(newAngle);
  if (path.length === 0) {
    if (shape.kind !== "thread" || shape.edgeTreatments?.length) return null;
    return {
      ...shape,
      threadStartAngle: normalized > 0 ? normalized : undefined,
    };
  }
  if (!shape.groupedShapes?.length || !groupCanRebuildForThreadMatch(shape)) return null;
  const [childIndex, ...restPath] = path;
  if (shape.groupOperation === "bundle") {
    const child = shape.groupedShapes[childIndex];
    if (!child) return null;
    const updatedChild = await applyThreadStartAngleAtPath(child, restPath, normalized, buildGroup);
    if (!updatedChild) return null;
    const nextChildren = shape.groupedShapes.map((entry, idx) => (idx === childIndex ? updatedChild : entry));
    return { ...shape, groupedShapes: nextChildren };
  }
  // Plain boolean group: restore children in the unturned/unmirrored frame, update the child, rebuild and place back.
  const restored = restoreGroupedChildren({
    ...shape,
    hidden: false,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    mirrorX: false,
    mirrorY: false,
    mirrorZ: false,
  });
  const child = restored[childIndex];
  if (!child) return null;
  const updatedChild = await applyThreadStartAngleAtPath(child, restPath, normalized, buildGroup);
  if (!updatedChild) return null;
  restored[childIndex] = updatedChild;
  const built = await buildGroup(restored);
  if (!built.group) return null;
  return placeRecutGroup(built.group, shape);
}
