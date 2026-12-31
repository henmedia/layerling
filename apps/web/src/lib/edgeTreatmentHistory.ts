import * as THREE from "three";
import { offsetCarriedSince, poseCarriedSince } from "@/lib/shellRebuildPose";
import { bentTubeSettings, normalizeBentTubeInnerProfile } from "@/lib/bentTubeGeometry";
import { bearingSizedPatch } from "@/lib/bearingGeometry";
import { eggHasHalves, eggScaledPatch, eggSizedPatch, isParametricEgg } from "@/lib/eggPlan";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { arrowScaledPatch } from "@/lib/arrowShape";
import { houseRoofScaledPatch } from "@/lib/houseRoof";
import { profileBarScaledPatch } from "@/lib/profileBar";
import { corrugatedScaledPatch } from "@/lib/corrugatedSheet";
import { gemstoneScaledPatch } from "@/lib/gemstone";
import { shapedScaledPatch } from "@/lib/shapedCylinder";
import { turningKnobScaledPatch } from "@/lib/turningKnob";
import { shelfConnectorScaledPatch } from "@/lib/shelfConnector";
import { pipeFittingScaledPatch } from "@/lib/pipeFittingPlan";
import { tubeBellSizedPatch, tubeHasActiveBell } from "@/lib/tubeBell";
import { starSettingsForSize } from "@/lib/starGeometry";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { quaternionForShape } from "@/lib/geometryRotation";
import { PRESERVED_SHAPE_METADATA_KEYS } from "@/lib/shapeMetadataCarry";
import { normalizeSlopeSide, shapeSupportsNarrow, shapeSupportsSlope, slopeAlongWidth } from "@/lib/slopeAlong";
import { canonicalizeShape, hollowStretchSincePicture, keepsRoundFootprint, shapeDepth, shapeHasTaper, shapeTaperDimensions, shapeWidth, withHoleMode } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

export function edgeTreatmentAppliedFrame(shape: WorkplaneShape): NonNullable<EdgeTreatmentHistoryEntry["appliedFrame"]> {
  return {
    x: shape.x,
    z: shape.z,
    elevation: shape.elevation ?? 0,
    width: shape.width,
    depth: shape.depth,
    height: shape.height,
    rotation: shape.rotation ?? 0,
    rotationX: shape.rotationX ?? 0,
    rotationZ: shape.rotationZ ?? 0,
    mirrorX: Boolean(shape.mirrorX),
    mirrorY: Boolean(shape.mirrorY),
    mirrorZ: Boolean(shape.mirrorZ),
  };
}

/**
 * A body built from its own settings can come out higher or lower than the box it was given (a least size, whole units).
 * What it stands on stays where that box had its lowest point: one that stands on the plate neither sinks in nor floats,
 * and one that lies on its side keeps to the plate too. `drawn` is the box given and the height of its middle.
 */
export function elevationOnLowestPoint(built: WorkplaneShape, drawn: { width: number; depth: number; height: number; centerY: number }): number {
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(quaternionForShape(built)).elements;
  const reach = (width: number, height: number, depth: number) => (Math.abs(turn[1]) * width + Math.abs(turn[5]) * height + Math.abs(turn[9]) * depth) / 2;
  return drawn.centerY - reach(drawn.width, drawn.height, drawn.depth) + reach(shapeWidth(built), built.height, shapeDepth(built)) - built.height / 2;
}

/**
 * Whether `built` needs its elevation re-anchored on the lowest point of `drawn`: always when its height differs,
 * and also when its width or depth differs while tilted or lying (for upright bodies, width/depth cannot move the bottom).
 */
export function needsLowestPointElevation(
  built: WorkplaneShape,
  drawn: { width: number; depth: number; height: number },
): boolean {
  if (Math.abs(built.height - drawn.height) > 1e-9) return true;
  if (Math.abs(shapeWidth(built) - drawn.width) <= 1e-9 && Math.abs(shapeDepth(built) - drawn.depth) <= 1e-9) return false;
  return Math.abs(built.rotationX ?? 0) > 1e-9 || Math.abs(built.rotationZ ?? 0) > 1e-9;
}

type HeavyParts = {
  importedMesh?: WorkplaneShape["importedMesh"];
  cadDisplayEdges?: WorkplaneShape["cadDisplayEdges"];
  cadBrep?: string;
  imageDataUrl?: string;
  groupedShapes?: HeavyParts[];
  before?: HeavyParts[];
};

/**
 * A shape with a stand-in where its mesh and its display edges are, all the way down, and those apart, in the
 * same layout. The stand-in keeps the place of the key, so the copy lists its fields in the order the shape does.
 */
function withoutHeavyParts(shape: WorkplaneShape): { light: WorkplaneShape; heavy: HeavyParts } {
  const light = { ...shape } as WorkplaneShape & Record<string, unknown>;
  const heavy: HeavyParts = {};
  if (shape.importedMesh) {
    heavy.importedMesh = shape.importedMesh;
    light.importedMesh = 0 as unknown as WorkplaneShape["importedMesh"];
  }
  if (shape.cadDisplayEdges) {
    heavy.cadDisplayEdges = shape.cadDisplayEdges;
    light.cadDisplayEdges = 0 as unknown as WorkplaneShape["cadDisplayEdges"];
  }
  // Text never changes either: an exact body's BREP (up to tens of MB) and a picture plate's data URL were escaped and
  // read back again for every remembered "before" at every further fillet.
  if (typeof shape.cadBrep === "string") {
    heavy.cadBrep = shape.cadBrep;
    light.cadBrep = 0 as unknown as string;
  }
  if (shape.imagePlate && typeof shape.imagePlate.dataUrl === "string") {
    heavy.imageDataUrl = shape.imagePlate.dataUrl;
    light.imagePlate = { ...shape.imagePlate, dataUrl: 0 as unknown as string };
  }
  if (shape.groupedShapes) {
    const parts = shape.groupedShapes.map(withoutHeavyParts);
    light.groupedShapes = parts.map((part) => part.light);
    heavy.groupedShapes = parts.map((part) => part.heavy);
  }
  if (shape.edgeTreatmentHistory) {
    const befores = shape.edgeTreatmentHistory.map((entry) => withoutHeavyParts(entry.before));
    light.edgeTreatmentHistory = shape.edgeTreatmentHistory.map((entry, index) => ({ ...entry, before: befores[index].light }));
    heavy.before = befores.map((before) => before.heavy);
  }
  return { light, heavy };
}

function putHeavyPartsBack(shape: WorkplaneShape, heavy: HeavyParts) {
  if (heavy.importedMesh) shape.importedMesh = heavy.importedMesh;
  if (heavy.cadDisplayEdges) shape.cadDisplayEdges = heavy.cadDisplayEdges;
  if (heavy.cadBrep !== undefined) shape.cadBrep = heavy.cadBrep;
  if (heavy.imageDataUrl !== undefined && shape.imagePlate) shape.imagePlate.dataUrl = heavy.imageDataUrl;
  heavy.groupedShapes?.forEach((part, index) => putHeavyPartsBack(shape.groupedShapes![index], part));
  heavy.before?.forEach((before, index) => putHeavyPartsBack(shape.edgeTreatmentHistory![index].before, before));
}

/**
 * A copy of a shape that shares nothing that changes with it. It used to go through JSON text whole, the mesh
 * and the display edges with it: a body of 300,000 triangles was written out as millions of numbers and read
 * back at every call, and every remembered "before" kept a mesh of its own, which the save then hashed and
 * stored again. A mesh and a list of display edges are never changed once made - every history state shares
 * them - so the copy takes those two as they are and only the rest goes through JSON.
 */
export function cloneJsonShape(shape: WorkplaneShape): WorkplaneShape {
  const { light, heavy } = withoutHeavyParts(canonicalizeShape(shape));
  const copy = JSON.parse(JSON.stringify(light)) as WorkplaneShape;
  putHeavyPartsBack(copy, heavy);
  return copy;
}

function compactSnapshotHistory(shape: WorkplaneShape, stripOwnHistory: boolean): WorkplaneShape {
  const next: WorkplaneShape = {
    ...shape,
    groupedShapes: shape.groupedShapes?.map((child) => compactSnapshotHistory(child, false)),
  };
  if (stripOwnHistory) {
    delete next.edgeTreatmentHistory;
  } else if (shape.edgeTreatmentHistory) {
    next.edgeTreatmentHistory = shape.edgeTreatmentHistory.map((entry) => ({
      ...entry,
      before: compactSnapshotHistory(entry.before, true),
    }));
  }
  return next;
}

export function cloneWorkplaneShapeSnapshot(shape: WorkplaneShape): WorkplaneShape {
  return canonicalizeShape(compactSnapshotHistory(cloneJsonShape(shape), true));
}

export function compactEdgeTreatmentHistory(history: EdgeTreatmentHistoryEntry[] | undefined): EdgeTreatmentHistoryEntry[] {
  return (history ?? []).map((entry) => ({
    ...entry,
    feature: { ...entry.feature },
    before: cloneWorkplaneShapeSnapshot(entry.before),
  }));
}

/**
 * Whether this body was a group before its fillets and chamfers (#514): a group that got an edge feature is one mesh
 * with the history of its features, and the first of them remembers the group as it was. Cheap, for the buttons.
 */
export function wasGroupBeforeEdgeTreatments(shape: WorkplaneShape) {
  return !shape.groupedShapes?.length && Boolean(shape.edgeTreatmentHistory?.[0]?.before.groupedShapes?.length);
}

/** The group such a body was before its first edge feature, with the body's own place and size; null when it was none. */
export function groupBeforeEdgeTreatments(shape: WorkplaneShape): WorkplaneShape | null {
  if (!wasGroupBeforeEdgeTreatments(shape)) return null;
  return restoreShapeBeforeEdgeTreatment(shape, shape.edgeTreatmentHistory![0]);
}

/**
 * The tube, ring or bent tube such a body was before its first fillet or chamfer, with the body's own place and size;
 * null when it was none. Its bore still cuts what the body is grouped with (#1067): the fillet made it one mesh,
 * and the mesh alone has no bore to hand on.
 */
export function tubeBeforeEdgeTreatments(shape: WorkplaneShape): WorkplaneShape | null {
  const first = shape.edgeTreatmentHistory?.[0];
  if (!shape.importedMesh || shape.groupedShapes?.length || !first) return null;
  const before = first.before;
  const hollow = ((before.kind === "tube" || before.kind === "ring") && normalizeBentTubeInnerProfile(before.bentTubeInnerProfile) !== "none") || (before.kind === "bentTube" && bentTubeSettings(before).innerProfile !== "none");
  return hollow ? restoreShapeBeforeEdgeTreatment(shape, first) : null;
}

/**
 * The shape of its own (a Hirth joint, a gear, a cylinder ...) this body was before its first edge feature, as it was
 * then; null when it was a group, an imported mesh or nothing. A fillet makes the body a fixed one with only its three
 * measures, and the panel says where the other settings went (#1689).
 */
export function shapeBeforeEdgeTreatments(shape: WorkplaneShape): WorkplaneShape | null {
  const first = shape.edgeTreatmentHistory?.[0];
  if (!first || !shape.importedMesh || shape.groupedShapes?.length) return null;
  const before = first.before;
  if (before.importedMesh || before.groupedShapes?.length || before.kind === "mesh") return null;
  return before;
}

/**
 * The frame this entry left, carried through what each later feature did to the body by itself: a fillet on the
 * points of a hexagon makes its box shallower and can move its middle. Measured against the bare frame, that read
 * as a resize, and the group came back squashed when it was ungrouped (#1760). What changed between the features
 * and since the last of them is still the user's.
 */
function appliedFrameCarriedThroughLaterFeatures(history: readonly EdgeTreatmentHistoryEntry[], entryIndex: number, applied: NonNullable<EdgeTreatmentHistoryEntry["appliedFrame"]>) {
  const later = entryIndex >= 0 ? history.slice(entryIndex + 1) : [];
  const sameTurn = (frame: NonNullable<EdgeTreatmentHistoryEntry["appliedFrame"]>, before: WorkplaneShape) => (
    Math.abs(frame.rotation - (before.rotation ?? 0)) < 1e-6
    && Math.abs(frame.rotationX - (before.rotationX ?? 0)) < 1e-6
    && Math.abs(frame.rotationZ - (before.rotationZ ?? 0)) < 1e-6
  );
  // A later entry without its frame, or one turned while it was made, says nothing reliable: as before then.
  if (!later.length || later.some((next) => !next.appliedFrame || !sameTurn(next.appliedFrame, next.before))) return applied;
  const middle = (frame: { elevation?: number; height: number }) => (frame.elevation ?? 0) + frame.height / 2;
  const ratio = (after: number, before: number) => (before > 0.001 ? after / before : 1);
  let { width, depth, height, x, z } = applied;
  let center = middle(applied);
  for (const next of later) {
    const frame = next.appliedFrame!;
    width *= ratio(frame.width, next.before.width);
    depth *= ratio(frame.depth, next.before.depth);
    height *= ratio(frame.height, next.before.height);
    x += frame.x - next.before.x;
    z += frame.z - next.before.z;
    center += middle(frame) - middle(next.before);
  }
  return { ...applied, width, depth, height, x, z, elevation: center - height / 2 };
}

/** Whether this entry was laid on a body turned or mirrored at the time: the kernel baked that into the mesh (#2190). */
export function laidTurned(entry: EdgeTreatmentHistoryEntry) {
  const frame = entry.appliedFrame;
  if (!frame) return false;
  return Math.abs(frame.rotation - (entry.before.rotation ?? 0)) > 1e-6
    || Math.abs(frame.rotationX - (entry.before.rotationX ?? 0)) > 1e-6
    || Math.abs(frame.rotationZ - (entry.before.rotationZ ?? 0)) > 1e-6
    || Boolean(frame.mirrorX) !== Boolean(entry.before.mirrorX)
    || Boolean(frame.mirrorY) !== Boolean(entry.before.mirrorY)
    || Boolean(frame.mirrorZ) !== Boolean(entry.before.mirrorZ);
}

export function scaledSlopePatch(before: WorkplaneShape, stretch: { x: number; z: number; height: number }): Partial<WorkplaneShape> | null {
  if (!shapeSupportsSlope(before)) return null;
  const patch: Partial<WorkplaneShape> = {};
  if (typeof before.slopeEnd === "number" && Number.isFinite(before.slopeEnd) && Number.isFinite(stretch.height) && stretch.height > 0) {
    patch.slopeEnd = before.slopeEnd * stretch.height;
  }
  if (typeof before.sideDrop === "number" && Number.isFinite(before.sideDrop) && Number.isFinite(stretch.height) && stretch.height > 0) {
    patch.sideDrop = before.sideDrop * stretch.height;
  }
  if (shapeSupportsNarrow(before) && typeof before.narrowEnd === "number" && Number.isFinite(before.narrowEnd)) {
    // Narrowing runs along narrowSide (left/right along width, front/back along depth), so narrowEnd is the
    // cross-section width along the perpendicular axis. A cylinder stays round under canonicalizeShape (depth = width),
    // so its effective cross-width ratio is always stretch.x.
    const across = keepsRoundFootprint(before)
      ? stretch.x
      : slopeAlongWidth(normalizeSlopeSide(before.kind, before.narrowSide)) ? stretch.z : stretch.x;
    if (Number.isFinite(across) && across > 0) {
      patch.narrowEnd = before.narrowEnd * across;
    }
  }
  return Object.keys(patch).length ? patch : null;
}

function scaledRestoredParamsPatch(before: WorkplaneShape, stretch: { x: number; z: number; height: number }): Partial<WorkplaneShape> | null {
  if (before.importedMesh || before.cadBrep || before.groupedShapes?.length) return null;
  const scaleX = Number.isFinite(stretch.x) && stretch.x > 0 ? stretch.x : 1;
  const scaleZ = keepsRoundFootprint(before) ? scaleX : (Number.isFinite(stretch.z) && stretch.z > 0 ? stretch.z : 1);
  const scaleY = Number.isFinite(stretch.height) && stretch.height > 0 ? stretch.height : 1;
  const patch: Partial<WorkplaneShape> = {};
  if (before.kind === "cone") {
    if (typeof before.baseRadius === "number" && Number.isFinite(before.baseRadius)) {
      patch.baseRadius = Math.max(0, before.baseRadius * scaleX);
    }
    if (typeof before.topRadius === "number" && Number.isFinite(before.topRadius)) {
      patch.topRadius = Math.max(0, before.topRadius * scaleX);
    }
  }
  if (before.kind === "pyramid") {
    if (typeof before.topWidth === "number" && Number.isFinite(before.topWidth) && before.topWidth > 0) {
      patch.topWidth = before.topWidth * scaleX;
    }
    if (typeof before.topDepth === "number" && Number.isFinite(before.topDepth) && before.topDepth > 0) {
      patch.topDepth = before.topDepth * scaleZ;
    }
  }
  if (shapeHasTaper(before)) {
    const taper = shapeTaperDimensions(before);
    patch.taperTopWidth = Math.max(0.01, taper.topWidth * scaleX);
    patch.taperBottomWidth = Math.max(0.01, taper.bottomWidth * scaleX);
    patch.taperTopDepth = Math.max(0.01, taper.topDepth * scaleZ);
    patch.taperBottomDepth = Math.max(0.01, taper.bottomDepth * scaleZ);
  }
  if (before.extrudeTopOffsetX) patch.extrudeTopOffsetX = before.extrudeTopOffsetX * scaleX;
  if (before.extrudeTopOffsetZ) patch.extrudeTopOffsetZ = before.extrudeTopOffsetZ * scaleZ;
  // Walls, heads, edges, bulges and points kept in millimetres stretch with the body, as in a stretched group
  // (restoreGroupedChildren): it is drawn that way.
  if (before.kind === "profileBar" && (Math.abs(scaleX - 1) > 1e-6 || Math.abs(scaleY - 1) > 1e-6)) Object.assign(patch, profileBarScaledPatch({ ...before, width: shapeWidth(before) }, scaleX, scaleY));
  if (before.kind === "corrugatedSheet" && (Math.abs(scaleX - 1) > 1e-6 || Math.abs(scaleY - 1) > 1e-6)) Object.assign(patch, corrugatedScaledPatch({ ...before, width: shapeWidth(before) }, scaleX, scaleY));
  if (before.kind === "gemstone" && Math.abs(scaleY - 1) > 1e-6) Object.assign(patch, gemstoneScaledPatch(before, scaleY));
  if (before.kind === "arrow" && (Math.abs(scaleX - 1) > 1e-6 || Math.abs(scaleZ - 1) > 1e-6)) Object.assign(patch, arrowScaledPatch({ ...before, width: shapeWidth(before), depth: shapeDepth(before) }, scaleX, scaleZ));
  if (before.kind === "houseRoof") Object.assign(patch, houseRoofScaledPatch(before, scaleX, scaleZ, scaleY));
  if (before.kind === "shapedCylinder") Object.assign(patch, shapedScaledPatch(before, scaleX, scaleZ, scaleY));
  if (before.kind === "turningKnob") Object.assign(patch, turningKnobScaledPatch(before, scaleX, scaleZ, scaleY));
  if (before.kind === "shelfConnector") Object.assign(patch, shelfConnectorScaledPatch(before, scaleX, scaleZ, scaleY));
  if (before.kind === "pipeFitting") Object.assign(patch, pipeFittingScaledPatch(before, scaleX, scaleZ, scaleY));
  if ((before.kind === "tube" || before.kind === "ring") && tubeHasActiveBell(before)) {
    const sized = tubeBellSizedPatch(before, {
      width: shapeWidth(before) * scaleX,
      depth: shapeDepth(before) * scaleZ,
      height: before.height * scaleY,
    });
    Object.assign(patch, sized);
  }
  if (before.kind === "star") {
    const [width, depth] = [shapeWidth(before), shapeDepth(before)];
    // It becomes round at its larger side, also where only its depth was pulled.
    const ownScaleZ = Number.isFinite(stretch.z) && stretch.z > 0 ? stretch.z : 1;
    Object.assign(patch, starSettingsForSize({ ...before, width, depth }, width * scaleX, depth * ownScaleZ));
  }
  if ((before.kind === "box" || before.kind === "roundedBox") && before.boxFrame) {
    const frame = shapeBoxFrame(before);
    if (frame) {
      if (Math.abs(scaleX - 1) > 1e-6) patch.boxFrameX = frame.x * scaleX;
      if (Math.abs(scaleZ - 1) > 1e-6) patch.boxFrameY = frame.y * scaleZ;
      if (Math.abs(scaleY - 1) > 1e-6) patch.boxFrameZ = frame.z * scaleY;
    }
  }
  return Object.keys(patch).length ? patch : null;
}

export function restoreShapeBeforeEdgeTreatment(shape: WorkplaneShape, entry: EdgeTreatmentHistoryEntry): WorkplaneShape {
  const history = shape.edgeTreatmentHistory ?? [];
  const entryIndex = history.findIndex((candidate) => candidate.id === entry.id);
  // A later entry laid on the turned body baked that turn into the mesh, so the frames of the older ones no longer
  // match the body: going straight back to this entry lost the turn, and the swapped measures read as a stretch -
  // a group turned and then filleted came apart unturned and squashed when it was ungrouped (#2190). Each such
  // later entry is taken back first, newest first, each against its own frame, so the turn comes back with it.
  const later = entryIndex >= 0 ? history.slice(entryIndex + 1) : [];
  if (later.length && later.every((next) => next.appliedFrame) && later.some(laidTurned)) {
    let current = shape;
    for (let index = history.length - 1; index > entryIndex; index -= 1) {
      current = restoreShapeBeforeEdgeTreatment(current, history[index]);
    }
    // `entry` may carry the last fillet's frame (`shellRebuildReference`), which these steps have just taken off again.
    return restoreShapeBeforeEdgeTreatment(current, { ...entry, appliedFrame: history[entryIndex].appliedFrame });
  }
  const before = cloneWorkplaneShapeSnapshot(entry.before);
  const earlierHistory = entryIndex > 0
    ? compactEdgeTreatmentHistory(shape.edgeTreatmentHistory?.slice(0, entryIndex))
    : undefined;
  const applied = entry.appliedFrame ? appliedFrameCarriedThroughLaterFeatures(history, entryIndex, entry.appliedFrame) : undefined;
  const stretch = hollowStretchSincePicture(shape, { ...entry, appliedFrame: applied });
  const width = applied ? before.width * stretch.x : before.width;
  const depth = applied ? before.depth * stretch.z : before.depth;
  const height = applied ? before.height * stretch.height : before.height;
  // A bearing keeps its box from its own parametric settings (bearingOuterDiameter, bearingWidth) while always
  // preserving the same two-ring revolved edge topology: without updating them on a resize, canonicalizeShape resets
  // width/depth/height back to the pre-treatment size and breaks hollow rebuilds and undo. Pulleys (tooth count can
  // change) and hinges (scaled leaf thickness can drop nut pockets) stay out so stored feature.edgeIds keep fitting.
  const resized = Boolean(applied) && (
    Math.abs(width - before.width) > 1e-6
    || Math.abs(depth - before.depth) > 1e-6
    || Math.abs(height - before.height) > 1e-6
  );
  // An egg keeps its own width and height the same way.
  const uniformStretch = Math.abs(stretch.x - stretch.z) <= 1e-6 * Math.max(1, stretch.x, stretch.z)
    && Math.abs(stretch.x - stretch.height) <= 1e-6 * Math.max(1, stretch.x, stretch.height);
  const sized = resized && before.kind === "bearing" && !before.importedMesh && !before.cadBrep
    ? bearingSizedPatch(before, { width, depth, height })
    : resized && isParametricEgg(before)
      ? (uniformStretch ? eggScaledPatch(before, stretch.x) : eggSizedPatch(before, { width, depth, height }))
      : null;
  const slopeSized = resized && shapeSupportsSlope(before)
    ? scaledSlopePatch(before, stretch)
    : null;
  const paramsSized = resized
    ? scaledRestoredParamsPatch(before, stretch)
    : null;
  const nextWidth = paramsSized?.width ?? sized?.width ?? width;
  const nextDepth = paramsSized?.depth ?? sized?.depth ?? depth;
  const nextHeight = paramsSized?.height ?? sized?.height ?? height;
  const toggleMirror = (beforeValue: boolean | undefined, currentValue: boolean | undefined, appliedValue: boolean | undefined) => (
    Boolean(beforeValue) !== (Boolean(currentValue) !== Boolean(appliedValue))
  ) || undefined;
  const offset = applied
    ? offsetCarriedSince({
      x: before.x - applied.x,
      y: (before.elevation ?? 0) + before.height / 2 - (applied.elevation + applied.height / 2),
      z: before.z - applied.z,
    }, applied, shape)
    : null;
  const restored: WorkplaneShape = {
    ...before,
    ...sized,
    ...slopeSized,
    ...paramsSized,
    id: shape.id,
    name: shape.name,
    nameTyped: shape.nameTyped,
    defaultNameOf: shape.defaultNameOf?.kind === before.kind ? undefined : shape.defaultNameOf,
    color: shape.color,
    hole: shape.hole || undefined,
    // How it is drawn and filed now, its locks, pins and links, not as they were when the step was laid: a body
    // locked or linked after its fillet lost that again when the fillet was taken back (Antigravity round 31, 38, 35).
    ...currentMetadata(shape),
    x: offset ? shape.x + offset.x : before.x,
    z: offset ? shape.z + offset.z : before.z,
    // Kept by its middle, as x and z are: a body turned before it was baked has its bottom elsewhere, and kept by
    // the bottom a teardrop stood up and hollowed sank 28 mm into the plate when it was made bigger (Discussion #1150).
    elevation: offset
      ? (shape.elevation ?? 0) + shape.height / 2 + offset.y - nextHeight / 2
      : before.elevation,
    width: nextWidth,
    depth: nextDepth,
    height: nextHeight,
    size: Math.max(nextWidth, nextDepth),
    rotation: applied ? (before.rotation ?? 0) + (shape.rotation ?? 0) - applied.rotation : before.rotation,
    rotationX: applied ? (before.rotationX ?? 0) + (shape.rotationX ?? 0) - applied.rotationX : before.rotationX,
    rotationZ: applied ? (before.rotationZ ?? 0) + (shape.rotationZ ?? 0) - applied.rotationZ : before.rotationZ,
    mirrorX: applied ? toggleMirror(before.mirrorX, shape.mirrorX, applied.mirrorX) : before.mirrorX,
    mirrorY: applied ? toggleMirror(before.mirrorY, shape.mirrorY, applied.mirrorY) : before.mirrorY,
    mirrorZ: applied ? toggleMirror(before.mirrorZ, shape.mirrorZ, applied.mirrorZ) : before.mirrorZ,
    edgeTreatmentHistory: earlierHistory?.length ? earlierHistory : undefined,
  };
  const carried = applied ? poseCarriedSince(before, applied, shape, restored) : null;
  if (carried) Object.assign(restored, carried);
  // An egg's halves keep the plane they stand on, as in a stretched group (restoreGroupedChildren): their neck keeps its
  // length, so their box is not as high as the body was, and kept by its middle they floated or sank into the plate.
  if (sized && uniformStretch && isParametricEgg(before) && eggHasHalves(before)) {
    const rise = offsetCarriedSince({ x: 0, y: (nextHeight - height) / 2, z: 0 }, { rotation: 0 }, restored);
    restored.x += rise.x;
    restored.z += rise.z;
    restored.elevation = (restored.elevation ?? 0) + rise.y;
  }
  const canonical = canonicalizeShape(Boolean(before.hole) !== Boolean(shape.hole) ? withHoleMode(restored, Boolean(shape.hole)) : restored);
  const egg = isParametricEgg(before);
  // The box the body was given, before its settings took their least sizes and whole units (except eggs, whose halves shift along their own seam).
  const drawn = {
    width: egg ? (sized?.width ?? width) : width,
    depth: egg ? (sized?.depth ?? depth) : depth,
    height: egg ? (sized?.height ?? height) : height,
    centerY: (restored.elevation ?? 0) + nextHeight / 2,
  };
  const centered = offset && resized && needsLowestPointElevation(canonical, drawn)
    ? canonicalizeShape({ ...canonical, elevation: elevationOnLowestPoint(canonical, drawn) })
    : canonical;
  // Keep the body's current rotation pivot in world space, or clear it if it was removed after the step.
  const pivot = shapePivotWorld(shape);
  if (pivot) {
    const nextPivot = shapePivotFromWorld(centered, pivot);
    if (nextPivot.every(Number.isFinite)) return canonicalizeShape({ ...centered, rotationPivot: nextPivot });
    if (centered.rotationPivot !== undefined) {
      const { rotationPivot: _removed, ...withoutPivot } = centered;
      return canonicalizeShape(withoutPivot);
    }
  } else if (centered.rotationPivot !== undefined) {
    const { rotationPivot: _removed, ...withoutPivot } = centered;
    return canonicalizeShape(withoutPivot);
  }
  return centered;
}

/**
 * The fields of PRESERVED_SHAPE_METADATA_KEYS as the body has them now, left out ones included, so an older picture
 * brings none back. The texture mask stays with the picture: it belongs to the body before it was baked.
 */
function currentMetadata(shape: WorkplaneShape): Partial<WorkplaneShape> {
  const fields: Partial<WorkplaneShape> = {};
  for (const key of PRESERVED_SHAPE_METADATA_KEYS) {
    if (key === "surfaceTextureMask" || key === "keepShapeZone") continue;
    (fields as Record<string, unknown>)[key] = shape[key];
  }
  return fields;
}

/**
 * The fillets and chamfers laid after this entry, oldest first, if every entry after it is one that can be laid again on
 * a changed body: a fillet, a chamfer or a chamfer with a fillet, with its edges noted (Discussion #175). Null when there
 * is none after it, or when one of them cannot be laid again by its edges - a hollowing, an offset, deleted faces, a
 * texture: changing this entry then takes them all back, as it always did.
 */
export function newerEdgeTreatmentsToRelay(shape: Pick<WorkplaneShape, "edgeTreatmentHistory">, entryId: string): EdgeTreatmentHistoryEntry[] | null {
  const history = shape.edgeTreatmentHistory ?? [];
  const index = history.findIndex((candidate) => candidate.id === entryId);
  if (index < 0) return null;
  const newer = history.slice(index + 1);
  if (!newer.length) return null;
  const relayable = newer.every(({ feature }) => (feature.kind === "fillet" || feature.kind === "chamfer" || feature.kind === "chamfillet") && Boolean(feature.edgeIds?.length));
  return relayable ? compactEdgeTreatmentHistory(newer) : null;
}

/**
 * Every fillet and chamfer of a body, oldest first, if all it carries can be laid again on a body built anew: each a
 * fillet, a chamfer or a chamfer with a fillet with its edges noted, and none of its treatments without an entry. Null
 * when there is none, or when something else is among them (a hollowing, an offset, deleted faces, a texture).
 */
export function edgeTreatmentsToRelay(shape: Pick<WorkplaneShape, "edgeTreatmentHistory" | "edgeTreatments">): EdgeTreatmentHistoryEntry[] | null {
  const history = shape.edgeTreatmentHistory ?? [];
  if (!history.length || (shape.edgeTreatments?.length ?? 0) !== history.length) return null;
  const relayable = history.every(({ feature }) => (feature.kind === "fillet" || feature.kind === "chamfer" || feature.kind === "chamfillet") && Boolean(feature.edgeIds?.length));
  return relayable ? compactEdgeTreatmentHistory(history) : null;
}

/**
 * Whether finishing this body's sketch again costs it something (#1804): the body is built anew from the sketch, with new
 * edges and faces, so what the edge tools did to the old ones - fillets, chamfers, hollowing, deleted faces - cannot be
 * laid on it again and goes. The editor says so when the sketch is opened and when it is finished.
 */
export function sketchRebuildDropsTreatments(shape: Pick<WorkplaneShape, "sketchProfile" | "edgeTreatments">): boolean {
  return Boolean(shape.sketchProfile && shape.edgeTreatments?.length);
}
