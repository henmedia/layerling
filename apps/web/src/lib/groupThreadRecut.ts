import * as THREE from "three";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { groupPartAxes, restoreGroupedChildren } from "@/lib/editorBooleans";
import { localGroupBounds } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { groupLinksOf, groupMarksOf } from "@/lib/groupMarks";
import { groupedContentScale, groupKeepsPartsOnResize } from "@/lib/groupScale";
import { withListFolder } from "@/lib/listFolders";
import { canPaintShape } from "@/lib/paint";
import { withRebasedPaint } from "@/lib/paintMesh";
import { carryShapePivot } from "@/lib/rotationPivot";
import { roundSideCount } from "@/lib/roundSideCount";
import { withNameOf } from "@/lib/shapeCatalog";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { threadSettings, threadWallBounds, threadWithDiameter } from "@/lib/threadGeometry";
import { tubeInnerDiameter } from "@/lib/tubeDiameters";
import { tubeProfileInnerSize, tubeProfileIsRegular, tubeProfileSize, tubeProfilesOf } from "@/lib/tubeProfile";
import { mirrorSign, resizedShapeSize, shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** A group stretched by less than this along every axis counts as its own size. */
const STRETCH_TOLERANCE = 1e-6;

/**
 * Relative tolerance for treating a round body's cross-section or its resize across the axis as equal
 * in both directions (0.1% absorbs rounded size-field entries while rejecting any oval stretch).
 */
const UNIFORM_CROSS_SECTION_TOLERANCE = 1e-3;

/**
 * Maximum angle deviation (in cos(angle) from 1) for two parts to count as sharing an axis (~0.8 deg),
 * absorbing floating-point drift from quarter turns and composed rotations.
 */
const PARALLEL_AXIS_DOT = 1 - 1e-4;

/** Maximum perpendicular distance (mm) between a thread's axis and a coaxial companion's axis. */
const MAX_AXIS_OFFSET = 0.25;

/** Minimum axial overlap (mm) between a thread and a companion so end-to-end contact does not match. */
const MIN_AXIAL_OVERLAP = 0.05;

type CompanionWall =
  | { kind: "constant"; radius: number; scale: number }
  | { kind: "cone"; baseRadius: number; topRadius: number; scale: number };

/** A round sibling body (or outer-group companion) whose wall changed uniformly in a group resize. */
export type ThreadCompanion = {
  sourceIndex: number;
  center: THREE.Vector3;
  axis: THREE.Vector3;
  height: number;
  walls: CompanionWall[];
};

function isRoundCrossSection(width: number, depth: number): boolean {
  return Math.abs(width - depth) <= Math.max(0.05, 0.01 * Math.max(width, depth));
}

function shapeCenter(shape: WorkplaneShape): THREE.Vector3 {
  return new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
}

function shapeAxis(shape: WorkplaneShape): THREE.Vector3 {
  const [, yAxis] = groupPartAxes(shape);
  return new THREE.Vector3(yAxis[0], yAxis[1], yAxis[2]).normalize();
}

function tubeInnerRadius(shape: WorkplaneShape): number | null {
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const { profile, innerProfile } = tubeProfilesOf(shape);
  if (innerProfile !== "round") return null;
  const wall = shape.bevel ?? 4;
  if (profile === "round") {
    if (!isRoundCrossSection(width, depth)) return null;
    return tubeInnerDiameter((width + depth) / 2, wall) / 2;
  }
  if (!tubeProfileIsRegular(profile, width, depth)) return null;
  const innerSize = tubeProfileInnerSize(profile, innerProfile, tubeProfileSize(profile, width, depth), wall, roundSideCount(shape.sides, width, depth));
  return innerSize === null ? null : innerSize / 2;
}

/**
 * Extracts a round companion candidate from a sibling before (`before`) and after (`after`) resize,
 * if its cross-section is round and the resize changed a round wall's diameter equally in both
 * directions across its axis.
 */
function companionFromPart(before: WorkplaneShape, after: WorkplaneShape | undefined, sourceIndex: number): ThreadCompanion | null {
  if (!after || before.hidden || before.importedMesh || before.cadBrep || before.groupedShapes?.length) return null;
  if (shapeHasShapeDeform(before)) return null;

  const w0 = shapeWidth(before);
  const d0 = shapeDepth(before);
  const w1 = shapeWidth(after);
  const d1 = shapeDepth(after);
  if (w0 <= STRETCH_TOLERANCE || d0 <= STRETCH_TOLERANCE) return null;
  const sx = w1 / w0;
  const sz = d1 / d0;
  if (Math.abs(sx - sz) > UNIFORM_CROSS_SECTION_TOLERANCE * Math.max(1, sx, sz)) return null;
  const scale = (sx + sz) / 2;
  if (Math.abs(scale - 1) <= STRETCH_TOLERANCE) return null;

  const walls: CompanionWall[] = [];
  if (before.kind === "cylinder") {
    if (!isRoundCrossSection(w0, d0)) return null;
    walls.push({ kind: "constant", radius: (w0 + d0) / 4, scale });
  } else if (before.kind === "tube" || before.kind === "ring") {
    const { profile } = tubeProfilesOf(before);
    if (profile === "round" && isRoundCrossSection(w0, d0)) {
      walls.push({ kind: "constant", radius: (w0 + d0) / 4, scale });
    }
    const innerBefore = tubeInnerRadius(before);
    const innerAfter = tubeInnerRadius(after);
    if (innerBefore !== null && innerAfter !== null && innerBefore > STRETCH_TOLERANCE) {
      const innerScale = innerAfter / innerBefore;
      if (Math.abs(innerScale - 1) > STRETCH_TOLERANCE) {
        walls.push({ kind: "constant", radius: innerBefore, scale: innerScale });
      }
    }
  } else if (before.kind === "cone") {
    if (!isRoundCrossSection(w0, d0)) return null;
    const rawBase = before.baseRadius ?? (w0 + d0) / 4;
    const rawTop = before.topRadius ?? 0;
    const baseRadius = before.mirrorY ? rawTop : rawBase;
    const topRadius = before.mirrorY ? rawBase : rawTop;
    walls.push({ kind: "cone", baseRadius, topRadius, scale });
  } else {
    return null;
  }

  if (walls.length === 0) return null;
  return {
    sourceIndex,
    center: shapeCenter(before),
    axis: shapeAxis(before),
    height: before.height,
    walls,
  };
}

/**
 * Tests whether `thread` (before resize) sits on a wall of `companion` (Discussion #3213):
 * coaxial, overlapping along the axis, with the companion's wall radius between the thread's
 * root and crest plus a small tolerance:
 * - Above crest (`tolHigh`): at most 0.5 mm (or half a thread depth for small threads) so printing
 *   clearance passes, while a wider boss or plate (e.g. an M6 hole in an 8+ mm cylinder) does not.
 * - Below root (`tolLow`): up to 2.5 mm (at least 0.5 mm, one thread depth, or 4% of crest radius)
 *   because outer threads are routinely placed over a slightly narrower cylinder (e.g. 90 mm under
 *   a 97 mm thread) to overlap cleanly without coplanar faces, while an inner bore (e.g. 80 mm) stays excluded.
 * Returns the matched wall's diameter scale factor, or null if this companion does not match.
 */
function matchingCompanionScale(thread: WorkplaneShape, companion: ThreadCompanion): number | null {
  const bounds = threadWallBounds(thread);
  const tCenter = shapeCenter(thread);
  const tAxis = shapeAxis(thread);
  const dot = tAxis.dot(companion.axis);
  if (Math.abs(dot) < PARALLEL_AXIS_DOT) return null;

  const delta = companion.center.clone().sub(tCenter);
  const along = delta.dot(tAxis);
  const perp = delta.clone().addScaledVector(tAxis, -along).length();
  const axisTol = Math.min(MAX_AXIS_OFFSET, bounds.major * 0.1);
  if (perp > axisTol) return null;

  // For a screw, only the threaded shaft counts (not the head); mirrorY flips shaftBottom to the top.
  const halfH = bounds.height / 2;
  const tMin = thread.mirrorY ? -halfH : -halfH + bounds.shaftBottom;
  const tMax = thread.mirrorY ? halfH - bounds.shaftBottom : halfH;
  const cMin = along - companion.height / 2;
  const cMax = along + companion.height / 2;
  const overlapMin = Math.max(tMin, cMin);
  const overlapMax = Math.min(tMax, cMax);
  if (overlapMax - overlapMin <= MIN_AXIAL_OVERLAP) return null;

  const threadDepth = Math.max(0.01, bounds.major - bounds.minor);
  const tolHigh = Math.min(0.5, threadDepth * 0.5);
  const tolLow = Math.min(2.5, Math.max(0.5, threadDepth, bounds.major * 0.04));
  const taperDrop = bounds.taper ? bounds.height / 32 : 0;
  const minRadius = bounds.minor - taperDrop - tolLow;
  const maxRadius = bounds.major + tolHigh;

  const overlapMid = (overlapMin + overlapMax) / 2;
  for (const wall of companion.walls) {
    let radius: number;
    if (wall.kind === "constant") {
      radius = wall.radius;
    } else {
      const cSign = dot >= 0 ? 1 : -1;
      const u = companion.height > STRETCH_TOLERANCE
        ? Math.min(1, Math.max(0, 0.5 + ((overlapMid - along) * cSign) / companion.height))
        : 0.5;
      radius = wall.baseRadius + (wall.topRadius - wall.baseRadius) * u;
    }
    if (radius >= minRadius && radius <= maxRadius) return wall.scale;
  }
  return null;
}

function collectCompanions(
  children: readonly WorkplaneShape[],
  restored: readonly WorkplaneShape[],
  outerCompanions?: readonly ThreadCompanion[],
): ThreadCompanion[] {
  const result: ThreadCompanion[] = outerCompanions ? [...outerCompanions] : [];
  for (let index = 0; index < children.length; index += 1) {
    const candidate = companionFromPart(children[index], restored[index], index);
    if (candidate) result.push(candidate);
  }
  return result;
}

/**
 * Transforms this group's companion candidates (plus any from further out) into the local unturned
 * frame of `children[childIndex]`, so a thread inside a nested group still sees a companion in the
 * outer group (Discussion #3213).
 */
export function outerCompanionsForChild(
  children: readonly WorkplaneShape[],
  restored: readonly WorkplaneShape[],
  childIndex: number,
  outerCompanions?: readonly ThreadCompanion[],
): ThreadCompanion[] {
  const inner = children[childIndex];
  if (!inner?.groupedShapes?.length) return [];
  const all = collectCompanions(children, restored, outerCompanions).filter((entry) => entry.sourceIndex !== childIndex);
  if (all.length === 0) return [];
  // Only map into an inner group that was not already pre-stretched before being nested.
  const innerScale = groupedContentScale(inner, localGroupBounds(inner.groupedShapes));
  if (innerScale.some((value) => Math.abs(value - 1) > STRETCH_TOLERANCE)) return [];

  const innerCenter = shapeCenter(inner);
  const invQuat = quaternionForShape(inner).invert();
  const mx = mirrorSign(inner.mirrorX);
  const my = mirrorSign(inner.mirrorY);
  const mz = mirrorSign(inner.mirrorZ);

  return all.map((entry) => {
    const localCenter = entry.center.clone().sub(innerCenter).applyQuaternion(invQuat);
    localCenter.set(localCenter.x * mx, localCenter.y * my + inner.height / 2, localCenter.z * mz);
    const localAxis = entry.axis.clone().applyQuaternion(invQuat);
    localAxis.set(localAxis.x * mx, localAxis.y * my, localAxis.z * mz).normalize();
    return {
      sourceIndex: -1,
      center: localCenter,
      axis: localAxis,
      height: entry.height,
      walls: entry.walls,
    };
  });
}

/**
 * Adjusts each thread in `restored` against its `children` counterpart: a thread sitting on the wall
 * of a round companion whose diameter changed uniformly grows or shrinks in diameter with the resize
 * while keeping its pitch, profile, depth, clearances, hand, starts and chamfers as chosen (#3213);
 * any other thread keeps its chosen size as before (#1066).
 */
export function threadPartsForGroupResize(
  children: readonly WorkplaneShape[],
  restored: readonly WorkplaneShape[],
  outerCompanions?: readonly ThreadCompanion[],
): WorkplaneShape[] {
  const hasThread = children.some((child) => child.kind === "thread");
  if (!hasThread) return restored.map((part, index) => threadAsChosen(part, children[index]));
  const companions = collectCompanions(children, restored, outerCompanions);
  return restored.map((part, index) => {
    const original = children[index];
    if (part.kind !== "thread" || original?.kind !== "thread") return part;
    let matchedScale: number | null = null;
    for (const companion of companions) {
      if (companion.sourceIndex === index) continue;
      matchedScale = matchingCompanionScale(original, companion);
      if (matchedScale !== null) break;
    }
    const base = threadAsChosen(part, original);
    if (matchedScale === null) return base;
    const origDiameter = threadSettings(original).diameter;
    const partDiameter = threadSettings(part).diameter;
    const targetDiameter = Math.abs(partDiameter - origDiameter) > STRETCH_TOLERANCE * Math.max(1, origDiameter)
      ? partDiameter
      : origDiameter * matchedScale;
    const patch = threadWithDiameter(original, targetDiameter);
    return {
      ...base,
      ...patch,
      size: resizedShapeSize(patch.width, patch.depth),
    };
  });
}

function holdsThread(parts: readonly WorkplaneShape[]): boolean {
  return parts.some((part) => part.kind === "thread" || Boolean(part.groupedShapes?.length && holdsThread(part.groupedShapes)));
}

/**
 * A group with a thread in it that has been resized (Discussion #1066). A group with a hole is cut into one body when
 * it is made, and resizing only stretches that body, the thread's turns and tapped holes with it; such a group is
 * cut again from its parts, the thread round and at its chosen size (or at its resized diameter when it sits on the
 * wall of a round body that changed diameter uniformly, Discussion #3213). A locked
 * group stays as it is, and one with edges, a texture or a taper, twist or lean on it keeps them rather than losing
 * them to a new cut.
 */
export function groupNeedsThreadRecut(shape: WorkplaneShape): boolean {
  const parts = shape.groupedShapes;
  // Only a plain group is cut as Group cuts it; an intersection, a hull or a loft is made another way.
  if (!parts?.length || (shape.groupOperation && shape.groupOperation !== "group") || shape.locked) return false;
  if (shape.edgeTreatments?.length || shape.surfaceTexture || shapeHasShapeDeform(shape) || shape.cylinderWrap) return false;
  // A group that keeps its holes and small parts is built again from its parts anyway, its threads handled there (#526).
  if (groupKeepsPartsOnResize(shape)) return false;
  if (!holdsThread(parts)) return false;
  const stretch = groupedContentScale(shape, localGroupBounds(parts));
  return stretch.some((value) => Math.abs(value - 1) > STRETCH_TOLERANCE);
}

/**
 * What the group should be cut again from: its parts as Ungroup gives them, in the group's own unturned frame - except
 * that a thread keeps everything it was given, so an M6 stays an M6 (#1066), unless it sits on the wall of a round
 * companion whose diameter changed uniformly, in which case its diameter follows the resize while pitch and profile
 * stay as chosen (#3213). It moves with the stretch and its length follows it, so a tapped hole through a plate that
 * grows thicker still goes through.
 */
export function threadRecutParts(shape: WorkplaneShape, outerCompanions?: readonly ThreadCompanion[]): WorkplaneShape[] {
  const children = shape.groupedShapes ?? [];
  // Shown: a hidden group's parts would come back hidden and be left out of the cut, and the group lost its body.
  const restored = restoreGroupedChildren({ ...shape, hidden: false, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false });
  return threadPartsForGroupResize(children, restored, outerCompanions);
}

/**
 * The group cut again from its parts, a stretched group with a thread inside it first (its tapped hole would otherwise
 * go into the new cut stretched as it is), and put where the old one stood. Null when a cut could not be made.
 */
export async function threadRecutGroup(
  shape: WorkplaneShape,
  build: (parts: WorkplaneShape[]) => Promise<{ group: WorkplaneShape | null }>,
  outerCompanions?: readonly ThreadCompanion[],
): Promise<WorkplaneShape | null> {
  const children = shape.groupedShapes ?? [];
  const parts = threadRecutParts(shape, outerCompanions);
  for (let index = 0; index < parts.length; index += 1) {
    if (!groupNeedsThreadRecut(parts[index])) continue;
    const innerCompanions = outerCompanionsForChild(children, parts, index, outerCompanions);
    const inner = await threadRecutGroup(parts[index], build, innerCompanions);
    if (inner) parts[index] = inner;
  }
  const result = await build(parts);
  return result.group ? placeRecutGroup(result.group, shape) : null;
}

/**
 * A thread of a group as Ungroup gives it (`part`), with everything it was given in the group (`original`) back:
 * Ungroup also scales the thread's depth, chamfers and head with the stretch; here all of it stays as it was
 * chosen, and only its place, turn and length come from `part`. Any other part comes back as it is.
 */
export function threadAsChosen(part: WorkplaneShape, original: WorkplaneShape | undefined): WorkplaneShape {
  if (part.kind !== "thread" || original?.kind !== "thread") return part;
  return {
    ...original,
    id: part.id,
    x: part.x,
    z: part.z,
    elevation: part.elevation,
    height: part.height,
    rotation: part.rotation,
    rotationX: part.rotationX,
    rotationZ: part.rotationZ,
    mirrorX: part.mirrorX,
    mirrorY: part.mirrorY,
    mirrorZ: part.mirrorZ,
  };
}

/**
 * The group cut again, put where the old one stood: the same object (id, name, colour and its other settings), turned
 * and mirrored as it was. The parts were laid out round the old group's middle; where the new cut's middle lies off it
 * (a thread that kept its size at one side), that offset turns and mirrors with the group, so every part stays put.
 */
export function placeRecutGroup(recut: WorkplaneShape, original: WorkplaneShape): WorkplaneShape {
  const middle = new THREE.Vector3(original.x, (original.elevation ?? 0) + original.height / 2, original.z);
  const offset = new THREE.Vector3(
    (recut.x - original.x) * mirrorSign(original.mirrorX),
    ((recut.elevation ?? 0) + recut.height / 2 - middle.y) * mirrorSign(original.mirrorY),
    (recut.z - original.z) * mirrorSign(original.mirrorZ),
  ).applyQuaternion(quaternionForShape(original));
  const placed: WorkplaneShape = {
    ...withNameOf(original, recut),
    id: original.id,
    color: original.color,
    hole: original.hole,
    transparent: original.transparent,
    hidden: original.hidden,
    groupOperation: original.groupOperation,
    ...multicolorChoiceOf(original),
    groupResize: original.groupResize,
    // Pinned sizes stay on the group cut again (Discussions #2458, #2464).
    pinnedSizes: original.pinnedSizes,
    pinnedSelections: original.pinnedSelections,
    edgeResizeMode: original.edgeResizeMode,
    formulas: original.formulas,
    supportRibFor: original.supportRibFor,
    breakawayBase: original.breakawayBase,
    stencilBridge: original.stencilBridge,
    ...groupMarksOf(original),
    // A lid, an insert, a mold part, a vase or Gridfinity accessory keeps its link, and the finish its look, as Done in
    // an opened group keeps them (Antigravity round 30).
    ...groupLinksOf(original, original.groupedShapes?.length ?? 0),
    rotationPivot: undefined,
    rotation: original.rotation,
    rotationX: original.rotationX,
    rotationZ: original.rotationZ,
    mirrorX: original.mirrorX,
    mirrorY: original.mirrorY,
    mirrorZ: original.mirrorZ,
    x: middle.x + offset.x,
    z: middle.z + offset.z,
    elevation: middle.y + offset.y - recut.height / 2,
  };
  // Paint lay on the old body, where it stays in the world (as Done after opening a group carries it).
  const painted = original.paint?.length && canPaintShape(placed) ? withRebasedPaint(original, placed) : placed;
  // It stays in its folder of the object list and keeps shapeLock / texture mask / keep-shape zone flags.
  return carryShapePivot(original, withListFolder(carryPreservedShapeMetadata(original, painted), original.listFolder));
}
