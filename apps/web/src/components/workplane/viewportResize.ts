"use client";

import * as THREE from "three";
import { type ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { cadModifierPrimitiveForBakedShape, cadTransformFromMatrix, cadTransformToMatrix } from "@/lib/cadBakeMetadata";
import { starSettingsForSize } from "@/lib/starGeometry";
import { gridfinityFootprintPatch, normalizeGridfinityOutline, normalizeGridfinityType } from "@/lib/gridfinityGeometry";
import { bearingFootprint, bearingFromSize } from "@/lib/bearingGeometry";
import { MAX_EGG_SIZE, eggFootprint, eggFromSize, eggHasHalves, eggScaledPatch, eggSize, eggSizedPatch, isParametricEgg } from "@/lib/eggPlan";
import { isParametricLatch, latchFromSize } from "@/lib/latchShape";
import { isParametricShapedCylinder, shapedBulgeDragPatch } from "@/lib/shapedCylinder";
import { pulleyFootprint, pulleyFromSize, pulleySizedPatch } from "@/lib/pulleyGeometry";
import { brickResizesFreely, brickSizeAlong, brickSizedPatch } from "@/lib/brickResize";
import { brailleLayout } from "@/lib/braille";
import { brailleFromSize, brailleSizeAlong, brailleSizedPatch } from "@/lib/brailleResize";
import { pipeClampPlan } from "@/lib/pipeClamp";
import { type SelectionFrame } from "@/lib/liftGeometry";
import { type PlacementWorkplane } from "@/lib/placementWorkplane";
import { edgeSnapGuide, snapResizeEdge, type EdgeSnapTarget, type HeightSnapBox, type MoveWallSnap, type ObjectSnapGuide, type SnapBox } from "@/lib/objectSnap";
import { hingeScaledPatch } from "@/lib/hingeGeometry";
import { textShrinkPatch } from "@/lib/nameTag";
import type { ShapeUpdatePatch } from "@/lib/editorMeshCore";
import { scaledSlopePatch } from "@/lib/edgeTreatmentHistory";
import { footprintFollowerPatch, keptProportionsPatch, pipeClampScaledPatch, scaledHorizontalShapePatch, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { boxFrameHeightFollowerPatch } from "@/lib/boxFrame";
import { POSITION_TYPED_LIMIT } from "@/lib/workplaneSettings";
import { heightPatchKeepingBase, shapeIsTurned } from "@/lib/rotationPivot";
import { MIN_SKADIS_EDGE_JOINER_HEIGHT, MIN_SKADIS_EDGE_JOINER_WIDTH, MIN_SKADIS_JOINER, MIN_SKADIS_JOINER_PLATE, normalizeSkadisBoard, normalizeSkadisPart, skadisDepthForHolder, skadisEdgeJoinerDepth, skadisHasSnapLock, skadisHolderDepth, skadisHookDepth, skadisSnapLockBox } from "@/lib/skadisGeometry";
import { keepsProportionsOnAxis } from "@/lib/keepProportions";
import { canonicalizeShape, cleanNearZero, hasFixedSize, isOvalFootprint, keepsRoundFootprint, staysRoundWhenSized, mirroredAxisCount, mirrorSign, proportionalResizeScale, resizedImportedMeshPositions, resizedShapeSize, shapeDepth, shapeHasTaper, shapeWidth } from "@/lib/workplaneShapes";
import { type DimensionMark, type RotationAxis, type RotationPlaneView, type RotationWheelView, type TransformHandleKind } from "@/components/workplane/TransformOverlay";
import type { WorkplaneShape } from "@/types/layerling";
import { directionIsOwnShapeAxis } from "@/lib/geometryRotation";
import { isBakedShelfConnector, shelfConnectorScaledPatch, shelfConnectorSizedPatch } from "@/lib/shelfConnector";
import { isBakedPipeFitting, pipeFittingScaledPatch, pipeFittingSizedPatch } from "@/lib/pipeFittingPlan";
import { tubeBellSizedPatch, tubeHasActiveBell } from "@/lib/tubeBell";
import { isBakedTurningKnob, turningKnobScaledPatch, turningKnobSizedPatch } from "@/lib/turningKnob";
import { threadFootprintPatch } from "@/lib/threadGeometry";
import { measuredShapeExtent, measuredShapesExtent, projectShapeExtent, quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { MIN_SHAPE_SIZE, boxDimensionsAlongAxes, clamp, selectionFrameForShapes } from "./viewportShapeObjects";
import { framePoint, frameLocalPoint, selectionFrameCorners } from "./viewportTransformOverlays";

/** A pipe clamp built from its settings (Discussion #2523): canonicalizeShape keeps its width and depth and its least height. */
function isParametricPipeClamp(shape: WorkplaneShape) {
  return shape.kind === "pipeClamp" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/** Which of a body's own measures runs along `axis`, when one does; null for a slant. */
function isParametricJoiner(shape: WorkplaneShape) {
  if (shape.kind !== "skadis") return false;
  const part = normalizeSkadisPart(shape.skadisPart);
  return (part === "joiner" || part === "edgeJoiner") && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/**
 * The least own sizes a body is built at, where canonicalizeShape holds them: the Nordic Joiner (PR #2551) and the
 * Nordic Hook, Box and Cup with their snap lock (Discussion #2921). A handle that pulls it smaller stops there, or the middle moved for
 * a size that was put back and the joiner slid or rose off the plate (Antigravity round 33).
 */
function leastOwnSizes(shape: WorkplaneShape): { width: number; height: number; depth: number } | null {
  if (skadisHasSnapLock(shape) && isParametricClampedSkadis(shape)) {
    // The least depth is that of the box as it stands: a label holder needs more, and there is one only where it has room.
    const { width, height } = skadisSnapLockBox({ ...shape, width: 0, height: 0, depth: 0 });
    return { width, height, depth: skadisSnapLockBox({ ...shape, width: shapeWidth(shape), depth: 0 }).depth };
  }
  if (!isParametricJoiner(shape)) return null;
  if (normalizeSkadisPart(shape.skadisPart) === "edgeJoiner") {
    return { width: MIN_SKADIS_EDGE_JOINER_WIDTH, height: MIN_SKADIS_EDGE_JOINER_HEIGHT, depth: skadisEdgeJoinerDepth(MIN_SKADIS_JOINER_PLATE, shape.skadisBoard, shape.skadisClearance) };
  }
  return { width: MIN_SKADIS_JOINER, height: MIN_SKADIS_JOINER, depth: normalizeSkadisBoard(shape.skadisBoard) + MIN_SKADIS_JOINER_PLATE };
}

/** Wall-System parts whose box `canonicalizeShape` clamps or quantizes: all parametric parts, the hook only with its snap lock. */
function isParametricClampedSkadis(shape: WorkplaneShape) {
  return shape.kind === "skadis"
    && (normalizeSkadisPart(shape.skadisPart) !== "hook" || skadisHasSnapLock(shape))
    && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/** SKADIS cup or bin whose depth includes fixed hooks behind the holder (`skadisHookDepth`). */
function isParametricSkadisHolder(shape: WorkplaneShape) {
  if (shape.kind !== "skadis" || shape.importedMesh || shape.groupedShapes?.length || (shape.cadBrep && !shape.parametricSource)) return false;
  const part = normalizeSkadisPart(shape.skadisPart);
  return part === "cup" || part === "bin";
}

/** openGrid board whose depth encodes fixed Full (6.8 mm) or Lite (4.0 mm) thickness. */
function isParametricOpenGrid(shape: WorkplaneShape) {
  return shape.kind === "skadis" && normalizeSkadisPart(shape.skadisPart) === "openGrid"
    && !shape.importedMesh && !shape.groupedShapes?.length && (!shape.cadBrep || Boolean(shape.parametricSource));
}

/** Nordic Board with hooks on its back whose depth follows from its board thickness and hooks alone. */
function isParametricHookedBoard(shape: WorkplaneShape) {
  return shape.kind === "skadis" && normalizeSkadisPart(shape.skadisPart) === "board" && shape.skadisBoardHooks === true
    && !shape.importedMesh && !shape.groupedShapes?.length && (!shape.cadBrep || Boolean(shape.parametricSource));
}

/** A lithophane or its stand built from its settings: canonicalizeShape gives it the box they and its width and height ask for. */
function isParametricLithophane(shape: WorkplaneShape) {
  return (shape.kind === "lithophane" || shape.kind === "lithophaneStand") && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/** Bodies whose depth follows from their settings alone: an openGrid board, a hooked Nordic Board, and a lithophane that is a plate, flat or bent. */
function keepsOwnDepth(shape: WorkplaneShape) {
  return isParametricOpenGrid(shape) || isParametricHookedBoard(shape) || (shape.kind === "lithophane" && isParametricLithophane(shape) && !keepsRoundFootprint(shape));
}

/** A building brick built from its settings (never stretched): whole studs and plates. */
function isParametricBrick(shape: WorkplaneShape) {
  return shape.kind === "brick" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/** A building brick of the free scale (Discussion #3095): it keeps its studs and is made larger or smaller as a whole. */
function isFreeBrick(shape: WorkplaneShape) {
  return isParametricBrick(shape) && brickResizesFreely(shape);
}

/** A Braille body built from its settings (never stretched): plate dimensions clamp around ISO dots. */
function isParametricBraille(shape: WorkplaneShape) {
  return shape.kind === "braille" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

function isParametricTurningKnob(shape: WorkplaneShape) {
  return shape.kind === "turningKnob" && !isBakedTurningKnob(shape);
}

function isParametricShelfConnector(shape: WorkplaneShape) {
  return shape.kind === "shelfConnector" && !isBakedShelfConnector(shape);
}

function isParametricPipeFitting(shape: WorkplaneShape) {
  return shape.kind === "pipeFitting" && !isBakedPipeFitting(shape);
}

function isParametricThread(shape: WorkplaneShape) {
  return shape.kind === "thread" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/** Parametric shapes whose box resizes go through `pulleySizedPatch` (rounding or clamping dimensions). */
function isParametricSized(shape: WorkplaneShape) {
  return isParametricBrick(shape)
    || isParametricBraille(shape)
    || isParametricEgg(shape)
    || isParametricLatch(shape)
    || isParametricShapedCylinder(shape)
    || ((shape.kind === "bearing" || shape.kind === "pulley" || shape.kind === "turningKnob" || shape.kind === "shelfConnector" || shape.kind === "pipeFitting") && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length)
    || ((shape.kind === "tube" || shape.kind === "ring") && tubeHasActiveBell(shape));
}

/** Whether `patch` already carries own parametric settings (from Inspector/MCP) rather than a pure box-size request. */
export function hasOwnParametricSetting(shape: WorkplaneShape, patch: Partial<WorkplaneShape>) {
  const keys = Object.keys(patch);
  if (shape.kind === "brick") return keys.some((key) => key.startsWith("brick"));
  if (shape.kind === "braille") return keys.some((key) => key.startsWith("braille"));
  if (shape.kind === "egg") return keys.some((key) => key.startsWith("egg"));
  if (shape.kind === "latch") return keys.some((key) => key.startsWith("latch"));
  if (shape.kind === "shapedCylinder") return keys.some((key) => key.startsWith("shaped"));
  if (shape.kind === "bearing") return keys.some((key) => key.startsWith("bearing"));
  if (shape.kind === "pulley") return keys.some((key) => key === "teeth" || key === "centerHoleSize" || key.startsWith("pulley"));
  if (shape.kind === "turningKnob") return keys.some((key) => key.startsWith("turningKnob") || key === "centerHoleSize" || key.startsWith("bore"));
  if (shape.kind === "shelfConnector") return keys.some((key) => key.startsWith("shelfConnector"));
  if (shape.kind === "pipeFitting") return keys.some((key) => key.startsWith("pipeFitting"));
  if (shape.kind === "tube" || shape.kind === "ring") return keys.some((key) => key.startsWith("bell"));
  return false;
}

function fittedParametricBoxPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>) {
  if (isParametricLithophane(shape)) {
    if (!("width" in patch || "depth" in patch || "height" in patch) || "lithophane" in patch || "lithophaneStand" in patch) return patch;
    const { width, depth, height, size } = canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
    return { ...patch, width, depth, ...("height" in patch ? { height } : {}), size };
  }
  if (!isParametricSized(shape)) return patch;
  if (!("width" in patch || "depth" in patch || "height" in patch)) return patch;
  if (hasOwnParametricSetting(shape, patch)) return patch;
  return pulleySizedPatch(shape, patch);
}

/** Whether a brick's size along one of its own axes is fixed by its type (e.g. an axle's depth/height or a pin's collar). */
function brickAxisIsFixed(shape: WorkplaneShape, axis: "width" | "depth" | "height") {
  return Math.abs(brickSizeAlong(shape, axis, MIN_SHAPE_SIZE) - brickSizeAlong(shape, axis, 1000)) < 1e-6;
}

/**
 * The body as it will be built after a change, for measuring where it then stands: canonicalizeShape puts back a pipe
 * clamp's or a clamped Wall-System part's sizes, and pulleySizedPatch rounds/clamps building bricks, Braille plates,
 * bearings and pulleys, so a frame measured from the size asked placed it off the plate (Antigravity round 33, GP24-03, GP25-08, GP26-07).
 */
export function builtDraft(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): WorkplaneShape {
  const sizedPatch = fittedParametricBoxPatch(shape, patch);
  const draft = { ...shape, ...sizedPatch } as WorkplaneShape;
  return isParametricSized(shape) || isParametricLithophane(shape) || isParametricPipeClamp(shape) || isParametricClampedSkadis(draft) || shape.kind === "gridfinity" || shape.kind === "thread" ? canonicalizeShape(draft) : draft;
}

/** An egg's size along one of its own axes when it is asked to be `next` there. */
function eggSizeAlong(shape: WorkplaneShape, own: "width" | "height" | "depth", next: number) {
  return eggSizedPatch(shape, { [own]: next })[own] ?? next;
}

function ownMeasureAlong(shape: WorkplaneShape, axis: THREE.Vector3): "width" | "height" | "depth" | null {
  const turn = quaternionForShape(shape);
  const direction = axis.clone().normalize();
  const own = [
    { name: "width" as const, vector: new THREE.Vector3(1, 0, 0) },
    { name: "height" as const, vector: new THREE.Vector3(0, 1, 0) },
    { name: "depth" as const, vector: new THREE.Vector3(0, 0, 1) },
  ];
  return own.find((entry) => Math.abs(entry.vector.applyQuaternion(turn).dot(direction)) > 0.999)?.name ?? null;
}

export const MIN_ELEVATION = -POSITION_TYPED_LIMIT;
export const MAX_ELEVATION = POSITION_TYPED_LIMIT;
export type ResizeSigns = { x: number; z: number };
export type ResizeAnchorMemory = {
  shapeId: string;
  handleKey: string;
  signs: ResizeSigns;
  pressedY: "top" | "bottom" | null;
};
/**
 * One dragged side of a side or corner handle: it stops at the edges and middles of other bodies and at the walls it
 * runs into. `frameAxis` is the selection's own axis the side moves along, `worldAxis` the scene axis it lies on and
 * `worldDirection` the way the side moves along it as the body grows; `movingFrom`/`movingTo` its stretch across, for a
 * side handle's guide line.
 */
export type ResizeSnapSide = {
  frameAxis: "x" | "z";
  worldAxis: "x" | "z";
  worldDirection: 1 | -1;
  targets: EdgeSnapTarget[];
  movingFrom: number;
  movingTo: number;
};
export type TransformDragState = {
  id: string;
  ids: string[];
  kind: TransformHandleKind;
  handleKey: string;
  rotationAxis: RotationAxis;
  pointerId: number;
  startShape: WorkplaneShape;
  items: TransformDragItem[];
  /** The hidden bodies of the selection: moved, turned and sized along with `items`, but not measured. */
  companions?: TransformDragItem[];
  selectionFrame: SelectionFrame;
  startScreenAngle: number;
  startClientX: number;
  startClientY: number;
  scalePlaneY: number;
  scalePlane?: THREE.Plane;
  /** Set when the drag runs on a plane facing the camera (#2301): the footprint's plane its points are laid onto. */
  scaleFootPlane?: THREE.Plane;
  scaleSigns?: ResizeSigns;
  scaleAnchorPoint?: THREE.Vector3;
  scaleStartPoint?: THREE.Vector3;
  liftAxis?: THREE.Vector3;
  liftPlane?: THREE.Plane;
  liftStartPoint?: THREE.Vector3;
  liftHandlePoint?: THREE.Vector3;
  liftStartValue?: number;
  /** A lift or slide arrow along the shape's own axes (J held, or the setting): whole grid steps from the start. */
  alongShape?: boolean;
  /**
   * Alt was held when a lift or slide arrow began: the shapes stand in for a copy that is made on release (#865).
   * `last` is where the move last put the first shape; the copy goes by it, not by the editor's shapes, which may
   * not have taken that move yet (#2302).
   */
  duplicate?: {
    standIns: THREE.Object3D[];
    last?: { x: number; z: number; elevation: number };
    /** A rotate handle dragged with Alt (#2403): what the last turn made of each shape, which the copy gets. */
    rotated?: Record<string, Partial<WorkplaneShape>>;
  };
  /**
   * An X or Y arrow on the flat workplane (Discussion #1434): the footprints and walls it snaps to, as a drag does;
   * guideY: where its lines are drawn.
   */
  slideSnap?: { moving: SnapBox; targets: SnapBox[]; walls?: MoveWallSnap; guideY: number };
  /** The lift arrow on the flat workplane (forum, Kanal-Nautiker): the heights of the other bodies it snaps to; `null` once found there are none. Made on the first move. */
  liftHeightSnap?: { moving: HeightSnapBox; targets: HeightSnapBox[] } | null;
  /** The height handle on the flat workplane (forum, Kanal-Nautiker): the heights of the other bodies the dragged face snaps to; `null` once found there are none. Made on the first move. */
  heightResizeSnap?: { moving: HeightSnapBox; targets: HeightSnapBox[] } | null;
  /** A side or corner handle on the flat workplane (Discussion #1647): one side for a side handle, two for a corner; guideY: where its lines are drawn. */
  resizeSnap?: { sides: ResizeSnapSide[]; guideY: number };
  rotationAxisVector?: THREE.Vector3;
  rotationPivot?: THREE.Vector3;
  /** A pivot the user set; the shapes then move around it instead of spinning in place. */
  customPivot?: boolean;
  rotationPlaneCenter?: THREE.Vector3;
  rotationPlaneView?: RotationPlaneView;
  rotationStartPointerAngle?: number;
  rotationStartVector?: THREE.Vector3;
  rotationScreenCenter?: { x: number; y: number };
  rotationScreenSign?: number;
  rotationStartQuaternion?: THREE.Quaternion;
  rotationWheelAppliedDelta?: number;
  rotationWheelAppliedPointerAngle?: number;
  rotationWheelDeltaOffset?: number;
  rotationWheelPointerOffset?: number;
  rotationWheelSnapDegrees?: number;
  wheelCenter?: RotationWheelView;
  hasMoved?: boolean;
  /** The fields a size handle has changed of each shape so far (patchesFromDragStart). */
  sizedFields?: Map<string, Set<string>>;
  /** The height a drag on a height handle last gave the shapes (heightDragHasNewHeight). */
  lastFrameHeight?: number;
  /** Whether that height grew round the middle (Alt, or Grow from the centre): the same height then stands elsewhere. */
  lastFrameHeightCentred?: boolean;
  /** World Y of the dragged face from the last height-handle update (heightResizeLandedFaceY). */
  lastHeightLandedFace?: number | null;
  /** What the mouse wheel has added: millimetres for a size or lift, degrees for a turn; kept until the drag lets go. */
  wheelNudge?: number;
  /** Where the pointer last was, so a turn of the wheel can work the drag out again without a move. */
  lastPointer?: DragPointer;
};

/** The pointer as a drag last saw it. */
export type DragPointer = { clientX: number; clientY: number; shiftKey: boolean; altKey: boolean };

/**
 * Whether a drag on a height handle has a height to give that it did not give last time, which is then remembered.
 * The pointer moves many times within one step of the grid, and every time a tilted import was baked anew: a new mesh
 * with the same numbers, for which the viewport built its geometry and search tree again.
 */
export function heightDragHasNewHeight(transform: Pick<TransformDragState, "lastFrameHeight" | "lastFrameHeightCentred">, nextFrameHeight: number, centred = false) {
  if (transform.lastFrameHeight === nextFrameHeight && (transform.lastFrameHeightCentred ?? false) === centred) return false;
  transform.lastFrameHeight = nextFrameHeight;
  transform.lastFrameHeightCentred = centred;
  return true;
}

type TextDragAnchor = Pick<TransformDragState, "selectionFrame" | "handleKey" | "scaleSigns" | "scaleAnchorPoint">;

/**
 * A straight text made smaller takes its box along (`textShrinkPatch`), and in a drag that is asked against the text the
 * drag began with. Against the text of the move before, the same place of the pointer gave a box round the letters or a
 * loose one, by the way it had come there. A text dragged by itself keeps the side that stands still in the drag.
 */
function textShrunkInDrag(
  start: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  alone: boolean,
  drag?: Partial<TextDragAnchor>,
): Partial<WorkplaneShape> {
  const shrunk = textShrinkPatch(start, patch);
  if (shrunk === patch || !alone) return shrunk;
  const sized = { ...start, ...patch } as WorkplaneShape;
  const boxed = { ...start, ...shrunk } as WorkplaneShape;
  const dW = shapeWidth(boxed) - shapeWidth(sized);
  const dD = shapeDepth(boxed) - shapeDepth(sized);
  if (Math.abs(dW) < 1e-9 && Math.abs(dD) < 1e-9) return shrunk;
  const frame = drag?.selectionFrame;
  const signs = drag?.scaleSigns ?? (drag?.handleKey ? resizeSignsForHandle(drag.handleKey) : undefined);
  const anchor = drag?.scaleAnchorPoint ?? (frame && signs ? resizeAnchorPointForFrame(frame, signs) : undefined);
  if (frame && signs && anchor && (signs.x || signs.z)) {
    const sizedCenter = shapeCenter(sized);
    const moved = sizedCenter.clone().sub(shapeCenter(start));
    // Alt / Grow from the middle leaves the box's middle on the handle plane untouched.
    if (Math.hypot(moved.dot(frame.xAxis), moved.dot(frame.zAxis)) < 1e-6) return shrunk;
    const turn = quaternionForShape(start);
    const shift = new THREE.Vector3();
    for (const { axis, delta } of [
      { axis: new THREE.Vector3(1, 0, 0).applyQuaternion(turn), delta: dW },
      { axis: new THREE.Vector3(0, 0, 1).applyQuaternion(turn), delta: dD },
    ]) {
      if (Math.abs(delta) < 1e-9) continue;
      if ((signs.x && Math.abs(axis.dot(frame.xAxis)) > 0.999) || (signs.z && Math.abs(axis.dot(frame.zAxis)) > 0.999)) {
        const dir = Math.sign(sizedCenter.clone().sub(anchor).dot(axis));
        if (dir) shift.addScaledVector(axis, (dir * delta) / 2);
      } else if (frame.lying && Math.abs(axis.dot(frame.yAxis)) > 0.999) {
        // Standing on its edge on the plate (frame.lying): keep its foot on the plate as the vertical box size shrinks.
        shift.addScaledVector(frame.yAxis, delta / 2);
      }
    }
    if (shift.lengthSq() < 1e-18) return shrunk;
    return {
      ...shrunk,
      x: sized.x + shift.x,
      z: sized.z + shift.z,
      ...(Math.abs(shift.y) > 1e-9 ? { elevation: cleanNearZero(clamp((sized.elevation ?? 0) + shift.y, MIN_ELEVATION, MAX_ELEVATION), 0.0005) } : {}),
    };
  }
  if (start.rotationX || start.rotationZ) return shrunk;
  const turn = THREE.MathUtils.degToRad(start.rotation ?? 0);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [movedX, movedZ] = [(patch.x ?? start.x) - start.x, (patch.z ?? start.z) - start.z];
  // From the middle to the dragged side: 1 or -1, and 0 where both sides move or this measure was not dragged.
  const towards = (moved: number, before: number, after: number) => (Math.abs(after - before) < 1e-6 ? 0 : clamp((2 * moved) / (after - before), -1, 1));
  const alongX = (towards(movedX * cos - movedZ * sin, shapeWidth(start), shapeWidth(sized)) * dW) / 2;
  const alongZ = (towards(movedX * sin + movedZ * cos, shapeDepth(start), shapeDepth(sized)) * dD) / 2;
  return { ...shrunk, x: start.x + movedX + alongX * cos + alongZ * sin, z: start.z + movedZ - alongX * sin + alongZ * cos };
}

/** A number as good as the one at the start of the drag is that one: 54.64101600000001 made an undo step with nothing in it. */
function withoutRoundingNoise(start: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const noisy = (Object.keys(patch) as (keyof WorkplaneShape)[]).filter((field) => {
    const [before, after] = [start[field], patch[field]];
    return typeof before === "number" && typeof after === "number" && before !== after && Math.abs(after - before) < 1e-9;
  });
  return noisy.length ? { ...patch, ...Object.fromEntries(noisy.map((field) => [field, start[field]])) } : patch;
}

/**
 * A move of a size handle says what changes from the start of the drag, but it is laid onto the shape as the last move
 * left it. What an earlier move changed and this one leaves alone goes back to its start: with the pointer back where it
 * began, or Shift let go, the body otherwise kept the height of a moment ago.
 */
export function patchesFromDragStart(
  transform: Pick<TransformDragState, "items" | "companions" | "sizedFields"> & Partial<TextDragAnchor>,
  patches: { id: string; patch: Partial<WorkplaneShape> }[],
): { id: string; patch: ShapeUpdatePatch }[] {
  const sizedFields = (transform.sizedFields ??= new Map());
  return patches.map(({ id, patch: given }) => {
    const start = [...transform.items, ...(transform.companions ?? [])].find((item) => item.id === id)?.startShape;
    const alone = patches.length === 1 && transform.items.length === 1 && transform.items[0].id === id;
    const patch = start ? withoutRoundingNoise(start, textShrunkInDrag(start, given, alone, transform)) : given;
    const earlier = sizedFields.get(id) ?? new Set<string>();
    const left = [...earlier].filter((field) => !(field in patch));
    sizedFields.set(id, new Set([...earlier, ...Object.keys(patch)]));
    if (!start) return { id, patch };
    const back = Object.fromEntries(left.map((field) => [field, start[field as keyof WorkplaneShape]]));
    return { id, patch: { ...back, ...patch, ...(start.kind === "text" ? { textBoxDone: true } : {}) } };
  });
}

const WORLD_X_AXIS = new THREE.Vector3(1, 0, 0);
const WORLD_Y_AXIS = new THREE.Vector3(0, 1, 0);
const WORLD_Z_AXIS = new THREE.Vector3(0, 0, 1);
const WORLD_ORIGIN = new THREE.Vector3();

/**
 * World Y coordinate where the dragged face of a standing height-handle drag actually landed after applying `patches`
 * and canonicalizing each shape. Lets the viewport suppress the height-snap outline and pane when a shape's parametric
 * limits, quantization, or fixed axis prevented the face from reaching the snapped target height.
 * `upSign` is the sign of `frame.yAxis.y` (`+1` upright, `-1` upside down).
 */
export function heightResizeLandedFaceY(
  items: readonly TransformDragItem[],
  patches: readonly { id: string; patch: Partial<WorkplaneShape> }[],
  nextFrameHeight: number,
  resizingFromBottom: boolean,
  upSign = 1,
): number | null {
  if (items.length === 0) return null;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const item of items) {
    const patch = patches.find((entry) => entry.id === item.id)?.patch;
    const after = canonicalizeShape(patch ? { ...item.startShape, ...patch } : item.startShape);
    // As selectionFrameForShapes measures: one body by its box, several where they really end.
    const { min, max } = (items.length === 1 ? projectShapeExtent : measuredShapeExtent)(after, WORLD_X_AXIS, WORLD_Y_AXIS, WORLD_Z_AXIS, WORLD_ORIGIN);
    if (min.y < minY) minY = min.y;
    if (max.y > maxY) maxY = max.y;
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return null;
  const draggedBottom = resizingFromBottom === (upSign >= 0);
  const movedBottom = nextFrameHeight < 0 ? !draggedBottom : draggedBottom;
  return movedBottom ? minY : maxY;
}

export type TransformDragItem = {
  id: string;
  startShape: WorkplaneShape;
  startCenter: THREE.Vector3;
  startQuaternion: THREE.Quaternion;
};

export function snapValue(value: number, step: number) {
  return step > 0 ? Math.round(value / step) * step : value;
}

export function snapDimension(value: number, step: number, min = MIN_SHAPE_SIZE, max = 220) {
  const snapped = step > 0 ? snapValue(value, step) : value;
  const effectiveMin = step > 0 ? Math.max(min, Math.min(step, max)) : min;
  return clamp(snapped, effectiveMin, max);
}

export function frameLocalDelta(frame: SelectionFrame, start: THREE.Vector3, current: THREE.Vector3) {
  const offset = current.clone().sub(start);
  return new THREE.Vector3(offset.dot(frame.xAxis), offset.dot(frame.yAxis), offset.dot(frame.zAxis));
}

export function selectionWorldYBounds(frame: SelectionFrame) {
  const corners = selectionFrameCorners(frame);
  const min = cleanNearZero(Math.min(...corners.map((corner) => corner.y)));
  const max = cleanNearZero(Math.max(...corners.map((corner) => corner.y)));
  return { min, max, height: Math.max(MIN_SHAPE_SIZE, max - min) };
}

/** Whether a body that keeps its height while the others grow stays at its height above the plate as well (scaleSelectionItems). */
function staysAtItsOffset(shape: WorkplaneShape, axis: THREE.Vector3) {
  return !shapeIsTurned(shape) && Math.abs(axis.y) > 1 - 1e-6;
}

/** The way a workplane faces; up without one. */
function workplaneNormal(workplane?: PlacementWorkplane) {
  return workplane ? new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z).normalize() : WORLD_Y_AXIS;
}

/**
 * The way a selection's bodies stand on, which its height is held along: up, but away from the workplane where several
 * bodies are scaled on one that is not level (a wall, a slope, the underside of a part). Held by their lowest points
 * there, they slid along the wall or grew into it. One body on its own keeps to its lowest point however it lies.
 */
function heightHoldAxis(frame: SelectionFrame) {
  return frame.singleShape || frame.yAxis.y > 1 - 1e-6 ? new THREE.Vector3(0, 1, 0) : frame.yAxis.clone().normalize();
}

/** Where a selection's height is held from, measured along heightHoldAxis: the side it stands on, its middle or its far side. */
export function selectionHeightAnchor(frame: SelectionFrame, from: "low" | "middle" | "high" = "low") {
  const axis = heightHoldAxis(frame);
  if (axis.y === 1) {
    const { min, max } = selectionWorldYBounds(frame);
    return from === "middle" ? frame.center.y : from === "low" ? min : max;
  }
  return frame.center.dot(axis) + (from === "middle" ? 0 : from === "low" ? frame.min.y : frame.max.y);
}

/** Whether a frame's axes are the world's own, so a body that is not turned has its width along x and its depth along z. */
function frameOnWorldAxes(frame: SelectionFrame) {
  return frame.xAxis.x > 1 - 1e-6 && frame.yAxis.y > 1 - 1e-6 && frame.zAxis.z > 1 - 1e-6;
}

export function resizeSignsForHandle(handleKey: string): ResizeSigns {
  const key = handleKey.toLowerCase();
  return {
    x: key.includes("right") ? 1 : key.includes("left") ? -1 : 0,
    z: key.includes("near") ? 1 : key.includes("far") ? -1 : 0,
  };
}

export function resizeAnchorPointForFrame(frame: SelectionFrame, signs: ResizeSigns) {
  return framePoint(
    frame,
    signs.x ? (-signs.x * frame.width) / 2 : 0,
    frame.min.y,
    signs.z ? (-signs.z * frame.depth) / 2 : 0,
  );
}

export function resizeCenterFromAnchor(frame: SelectionFrame, anchor: THREE.Vector3, signs: ResizeSigns, width: number, depth: number) {
  return anchor
    .clone()
    .add(frame.yAxis.clone().multiplyScalar(frame.height / 2))
    .add(frame.xAxis.clone().multiplyScalar(signs.x ? (signs.x * width) / 2 : 0))
    .add(frame.zAxis.clone().multiplyScalar(signs.z ? (signs.z * depth) / 2 : 0));
}

export function resizedShapePatchFromFrame(shape: WorkplaneShape, center: THREE.Vector3, width: number, depth: number): Partial<WorkplaneShape> {
  const patch: Partial<WorkplaneShape> = {
    x: cleanNearZero(center.x, 0.0005),
    z: cleanNearZero(center.z, 0.0005),
    elevation: cleanNearZero(center.y - shape.height / 2, 0.0005),
    width,
    depth,
    size: resizedShapeSize(width, depth),
    // A cone's top radius, a pyramid's top face and a lean stretch with the footprint, as with scale by percent.
    ...footprintFollowerPatch(shape, width / Math.max(MIN_SHAPE_SIZE, shapeWidth(shape)), depth / Math.max(MIN_SHAPE_SIZE, shapeDepth(shape))),
  };
  if (shape.kind === "cone") {
    // A cone on its tip (base radius 0, from MCP or a script) stays on its tip: its top radius follows the width.
    patch.baseRadius = shape.baseRadius === 0 ? 0 : width / 2;
  }
  if (shape.kind === "star") {
    Object.assign(patch, starSettingsForSize({ ...shape, width: shapeWidth(shape), depth: shapeDepth(shape) }, width, depth));
  }
  return patch;
}

export function patchWithPreservedWorldYEdge(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, edge: "bottom" | "top") {
  const startFrame = selectionFrameForShapes([shape], [shape.id]);
  if (!startFrame) {
    return patch;
  }
  const startBounds = selectionWorldYBounds(startFrame);
  const draftShape = builtDraft(shape, patch);
  const draftFrame = selectionFrameForShapes([draftShape], [shape.id]);
  if (!draftFrame) {
    return patch;
  }
  const draftBounds = selectionWorldYBounds(draftFrame);
  const delta = edge === "bottom" ? startBounds.min - draftBounds.min : startBounds.max - draftBounds.max;
  return {
    ...patch,
    elevation: cleanNearZero(clamp((draftShape.elevation ?? 0) + delta, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
  };
}

/**
 * Alt+Enter on a size (Discussion #2000): the body grows round its middle in all three directions. Keeping only the
 * bottom edge made a hole lying on its side climb as it got wider.
 */
export function patchKeepingWorldCenter(shape: WorkplaneShape, patch: Partial<WorkplaneShape>) {
  const startFrame = selectionFrameForShapes([shape], [shape.id]);
  const fitted = !("elevation" in patch || "x" in patch || "z" in patch) ? fittedParametricBoxPatch(shape, patch) : patch;
  const draftShape = builtDraft(shape, fitted);
  const draftFrame = selectionFrameForShapes([draftShape], [shape.id]);
  if (!startFrame || !draftFrame) {
    return fitted;
  }
  const delta = startFrame.center.clone().sub(draftFrame.center);
  return {
    ...fitted,
    x: cleanNearZero(draftShape.x + delta.x, 0.0005),
    z: cleanNearZero(draftShape.z + delta.z, 0.0005),
    elevation: cleanNearZero(clamp((draftShape.elevation ?? 0) + delta.y, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
  };
}

/** `patch` with the body moved by `delta`. */
function patchMovedBy(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, delta: THREE.Vector3): Partial<WorkplaneShape> {
  const draft = builtDraft(shape, patch);
  return {
    ...patch,
    x: cleanNearZero(draft.x + delta.x, 0.0005),
    z: cleanNearZero(draft.z + delta.z, 0.0005),
    elevation: cleanNearZero(clamp((draft.elevation ?? 0) + delta.y, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
  };
}

/**
 * A height typed at a height handle of a body that lies, or stands on a tilted workplane: there it is the body's own width or
 * depth, and the face across from the handle stays, as when the handle is dragged (review of Discussion #2710).
 */
export function patchKeepingFaceAcrossHeight(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, pressedY: "top" | "bottom", workplane?: PlacementWorkplane) {
  const start = selectionFrameForShapes([shape], [shape.id], workplane);
  const draft = selectionFrameForShapes([builtDraft(shape, patch)], [shape.id], workplane);
  if (!start || !draft) return patch;
  const held = (frame: SelectionFrame) => framePoint(frame, 0, pressedY === "bottom" ? frame.max.y : frame.min.y, 0);
  return patchMovedBy(shape, patch, held(start).sub(held(draft)));
}

/** The patches of a height drag, moved so that the middle of the selection stays: Alt, or Grow from the centre. */
export function heightPatchesKeepingCenter(
  items: TransformDragItem[],
  frame: SelectionFrame,
  patches: { id: string; patch: Partial<WorkplaneShape> }[],
  workplane?: PlacementWorkplane,
) {
  const drafts = items.map((item) => builtDraft(item.startShape, patches.find((entry) => entry.id === item.id)?.patch ?? {}));
  const after = selectionFrameForShapes(drafts, frame.ids, workplane);
  if (!after) return patches;
  const delta = frame.center.clone().sub(after.center);
  return patches.map(({ id, patch }) => {
    const item = items.find((entry) => entry.id === id);
    return { id, patch: item ? patchMovedBy(item.startShape, patch, delta) : patch };
  });
}

/**
 * `patchKeepingWorldCenter` for a change of an unknown kind: only when it changes the body's extent, and not when it moves
 * the body itself. Null when the patch is to go on as it is.
 */
export function patchKeepingWorldCenterWhenResized(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> | null {
  if ("x" in patch || "z" in patch || "elevation" in patch) return null;
  // Twist and lean swing the sketch body round its own axis and base: they are not a size (Antigravity, round 2).
  if ("extrudeTwist" in patch || "extrudeTopOffsetX" in patch || "extrudeTopOffsetZ" in patch || "rotationPivot" in patch) return null;
  const startFrame = selectionFrameForShapes([shape], [shape.id]);
  const draftFrame = selectionFrameForShapes([builtDraft(shape, patch)], [shape.id]);
  if (!startFrame || !draftFrame) return null;
  const grew = Math.abs(startFrame.width - draftFrame.width) > 1e-6 || Math.abs(startFrame.depth - draftFrame.depth) > 1e-6 || Math.abs(startFrame.height - draftFrame.height) > 1e-6;
  return grew ? patchKeepingWorldCenter(shape, patch) : null;
}

/** Round bodies whose width and depth are a diameter round their own axis. */
const AXIS_ROUND_KINDS = new Set<string>(["cylinder", "tube", "cone", "ellipse", "ring"]);

/**
 * Whether a size typed for this body only changes its diameter while it lies tilted, so it should grow round its axis.
 * Only a tilted axis counts: a body standing up and turned about the vertical, or upside down, keeps the side picked
 * at the handles (Antigravity, round 1). One resting on the plate or on the level workplane stays on it rather than
 * sinking through.
 */
export function diameterKeepsAxis(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, axis: string | undefined, restHeights: readonly number[] = [0]) {
  if (axis !== "width" && axis !== "depth") return false;
  if (!AXIS_ROUND_KINDS.has(shape.kind)) return false;
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape));
  if (Math.abs(up.y) >= 1 - 1e-6) return false;
  // With the proportions kept the length changes too: that goes on from the bottom, as for any other body.
  if ("height" in patch && patch.height !== shape.height) return false;
  const frame = selectionFrameForShapes([shape], [shape.id]);
  return !frame || !restsAt(frame, restHeights);
}

/** Whether a body lies on the plate, or on a level workplane raised onto another body (Antigravity, round 2). */
function restsAt(frame: SelectionFrame, restHeights: readonly number[]) {
  const bottom = selectionWorldYBounds(frame).min;
  return restHeights.some((height) => Math.abs(bottom - height) <= 1e-3);
}

/** A turned body whose length is typed with the proportions kept: the length grows from its base, the diameter changes too, and the lowest point stays where it was (Discussion #2624, Antigravity round 1). */
export function turnedLengthKeepingBottom(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, keep: "base" | "top" = "base") {
  if (!shapeIsTurned(shape)) return patch;
  // Standing upright and only turned about the vertical: the side picked at the handles is held by patchWithResizeAnchor.
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape));
  if (Math.abs(up.y) >= 1 - 1e-6) return patch;
  const fitted = fittedParametricBoxPatch(shape, patch);
  return patchWithPreservedWorldBottom(shape, heightPatchKeepingBase(shape, fitted, keep));
}

export function patchWithPreservedWorldBottom(shape: WorkplaneShape, patch: Partial<WorkplaneShape>) {
  return patchWithPreservedWorldYEdge(shape, patch, "bottom");
}

export function resizeSignsForDimension(signs: ResizeSigns, axis: "width" | "depth") {
  return axis === "width" ? { x: signs.x, z: 0 } : { x: 0, z: signs.z };
}

export function patchWithResizeAnchor(
  shape: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  axis: ShapeInspectorUpdateOptions["resizeAxis"] | DimensionMark["axis"],
  anchor: ResizeAnchorMemory | null,
  restHeights: readonly number[] = [0],
) {
  // A pipe clamp's sizes as it will be built, before the side that stays is worked out: canonicalizeShape puts back its
  // width and depth and its least height, and the anchor was placed for the size asked (Antigravity, round 32).
  if (isParametricPipeClamp(shape) && ("width" in patch || "depth" in patch || "height" in patch)) {
    const plan = pipeClampPlan({ ...shape, ...patch });
    patch = {
      ...patch,
      ...("width" in patch ? { width: plan.width } : {}),
      ...("depth" in patch || Math.abs(plan.depth - shapeDepth(shape)) > 1e-6 ? { depth: plan.depth } : {}),
      ...("height" in patch ? { height: plan.height } : {}),
      ...("size" in patch || Math.abs(plan.depth - shapeDepth(shape)) > 1e-6 ? { size: resizedShapeSize(plan.width, plan.depth) } : {}),
    };
  }
  // Parametric bodies that quantize or clamp box sizes (brick, braille, bearing, pulley) fit typed sizes before the anchored edge/face is placed.
  if (axis !== undefined && !("elevation" in patch || "x" in patch || "z" in patch)) {
    patch = fittedParametricBoxPatch(shape, patch);
  }
  // Eine eingetippte Position ist selbst der Wunsch; die Unterkante
  // festzuhalten wuerde die neue Hoehe gleich wieder zuruecksetzen.
  if ("elevation" in patch || "x" in patch || "z" in patch) {
    return patch;
  }
  // A new name, hiding or locking leaves the body as it is; an added elevation
  // would make a locked shape refuse the change.
  if (Object.keys(patch).every((key) => key === "name" || key === "nameTyped" || key === "defaultNameOf" || key === "hidden" || key === "locked")) {
    return patch;
  }
  if (axis === "height") {
    const keep = anchor?.shapeId === shape.id && anchor.pressedY === "bottom" ? "top" : "bottom";
    // A turned body grows along its own up axis from the middle of its base, as with the handle; keeping only its
    // lowest point at the same height let the base slide along a sloped face (#808). When height also changes width
    // or depth (e.g. a 3D shelf connector) on a body resting on the plate, keep its lowest point on the plate too.
    if (shapeIsTurned(shape)) {
      const kept = heightPatchKeepingBase(shape, patch, keep === "top" ? "top" : "base");
      const draft = builtDraft(shape, kept);
      const coupledAcross = Math.abs(shapeWidth(draft) - shapeWidth(shape)) > 1e-6 || Math.abs(shapeDepth(draft) - shapeDepth(shape)) > 1e-6;
      if (coupledAcross && keep !== "top") {
        const frame = selectionFrameForShapes([shape], [shape.id]);
        if (frame && restsAt(frame, restHeights)) return patchWithPreservedWorldBottom(shape, kept);
      }
      return kept;
    }
    return patchWithPreservedWorldYEdge(shape, patch, keep);
  }

  if (axis !== "width" && axis !== "depth") {
    return patchWithPreservedWorldBottom(shape, patch);
  }
  if (!anchor || anchor.shapeId !== shape.id) {
    return patchWithPreservedWorldBottom(shape, patch);
  }

  const signs = resizeSignsForDimension(anchor.signs, axis);
  if (!signs.x && !signs.z) {
    return patchWithPreservedWorldBottom(shape, patch);
  }

  const frame = selectionFrameForShapes([shape], [shape.id]);
  if (!frame) {
    return patchWithPreservedWorldBottom(shape, patch);
  }

  const draftShape = builtDraft(shape, patch);
  const draftFrame = selectionFrameForShapes([draftShape], [shape.id]);
  const width = Math.max(MIN_SHAPE_SIZE, draftFrame?.width ?? patch.width ?? shapeWidth(shape));
  const depth = Math.max(MIN_SHAPE_SIZE, draftFrame?.depth ?? patch.depth ?? shapeDepth(shape));
  const center = resizeCenterFromAnchor(frame, resizeAnchorPointForFrame(frame, signs), signs, width, depth);
  const anchored = {
    ...patch,
    x: cleanNearZero(center.x, 0.0005),
    z: cleanNearZero(center.z, 0.0005),
    elevation: cleanNearZero(center.y - draftShape.height / 2, 0.0005),
  };
  // A turned body resized along its own width or depth from a clicked handle keeps the opposite face anchored in 3D,
  // just as dragging that handle does (and as height does above); preserving world-Y bottom would lift or drop it off
  // a sloped workplane and pull the anchored face away. One that lies on the plate stays on it: a cylinder on its side
  // would sink through as its diameter grows.
  if (shapeIsTurned(shape) && !restsAt(frame, restHeights) && Math.abs(draftShape.height - shape.height) <= 1e-6) {
    return anchored;
  }
  return patchWithPreservedWorldBottom(shape, anchored);
}

/**
 * Scales a shape's height by `scale` while the world height `anchorY` stays
 * put, so a corner drag with Shift can grow all three axes at once. `patch` is
 * what the width/depth part of the drag already decided; the height step is
 * applied on top of that result, so rotated and tapered shapes work out which
 * of their own axes is the vertical one.
 */
export function patchWithUniformHeightScale(
  shape: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  scale: number,
  anchorY: number,
  // Where the lowest point was before `patch` touched anything. Without it the patched shape is the start, which is right
  // for a drag whose patch already placed the body, but not for a size typed on a body lying on its side: its diameter is
  // its height in the world, so the patch alone had moved the lowest point (Discussion #2624).
  fromBottom?: number,
  // True for Alt / Grow from the centre on a handle drag: a non-upright body keeps its centre along its own up axis
  // instead of holding its base face.
  centred = false,
  // The workplane the body stands on: the face towards it is the one that stays.
  workplane?: PlacementWorkplane,
): Partial<WorkplaneShape> {
  if (!Number.isFinite(scale) || Math.abs(scale - 1) < 1e-6) {
    return patch;
  }
  const wantedWidth = patch.width;
  const wantedDepth = patch.depth;
  // A GT2 pulley takes a new size as teeth: without them the height step below set the old width back. A shaped cylinder
  // with an opening would take a height that keeps its wall, and the step below scaled that one: 23.85 mm instead of 20.
  // A turning knob's keptProportionsPatch (turningKnobScaledPatch) already scaled its height, collarHeight and box.
  const wantedHeight = patch.height;
  const turningKnobPreScaled = (shape.kind === "turningKnob" || shape.kind === "shelfConnector" || shape.kind === "pipeFitting") && hasOwnParametricSetting(shape, patch) && wantedHeight !== undefined;
  if (!isParametricShapedCylinder(shape) && !turningKnobPreScaled) patch = pulleySizedPatch(shape, patch);
  // A brick of the free scale (and a 3D shelf corner) took its height along with its width or depth: scaled below as well, it grew twice.
  const corner3dGrew = shape.kind === "shelfConnector" && !isBakedShelfConnector(shape) && shape.shelfConnectorType === "corner3d" && (wantedWidth !== undefined || wantedDepth !== undefined);
  const grownWhole = (isFreeBrick(shape) && (wantedWidth !== undefined || wantedDepth !== undefined)) || turningKnobPreScaled || corner3dGrew;
  // Its elevation was worked out for the old height: the middle stays where the patch put it, or a tilted brick and one
  // on a wall slid along the face they stand on.
  if (grownWhole && (wantedHeight === undefined || turningKnobPreScaled) && patch.elevation !== undefined && patch.height !== undefined) {
    patch = { ...patch, elevation: patch.elevation - (patch.height - shape.height) / 2 };
  }
  const base = { ...shape, ...patch } as WorkplaneShape;
  const frame = selectionFrameForShapes([base], [base.id]);
  if (!frame) {
    return patch;
  }
  // The lowest point of a brick that grew as a whole is the one it had before: its height moved it already where the
  // brick is tilted.
  const startFrame = grownWhole ? selectionFrameForShapes([shape], [shape.id]) : null;
  const startBottom = fromBottom ?? selectionWorldYBounds(startFrame ?? frame).min;
  let merged: Partial<WorkplaneShape> = {
    ...patch,
    ...(grownWhole ? {} : resizeShapeAlongFrameNormal(base, frame, Math.max(MIN_SHAPE_SIZE, frame.height * scale), false)),
  };
  // On a round-rope pulley, changing height (rope diameter) also changes flangeRadius; sizing width and height
  // together against the original target keeps the requested outer diameter instead of inflating it by the new rim.
  if (shape.kind === "pulley" && merged.height !== undefined && (wantedWidth !== undefined || wantedDepth !== undefined)) {
    merged = pulleySizedPatch(shape, {
      ...merged,
      ...(wantedWidth !== undefined ? { width: wantedWidth } : {}),
      ...(wantedDepth !== undefined ? { depth: wantedDepth } : {}),
      height: merged.height,
    });
  }
  if (isParametricLatch(shape) && merged.height !== undefined && wantedWidth !== undefined) {
    // latchFromSize above already raised base.height when width grew; size height against original shape.height * scale
    // so the height is not scaled twice (GP35-66).
    merged = pulleySizedPatch(shape, { ...merged, width: wantedWidth, height: Math.max(MIN_SHAPE_SIZE, shape.height * scale) });
  }
  const built = builtDraft(shape, merged);
  const scaledFrame = selectionFrameForShapes([built], [shape.id]);
  if (!scaledFrame) {
    return merged;
  }
  // A non-upright body dragged by its own handles (on a wall, underside, slope or tilted) already placed its footprint
  // along the handle axes: anchor the scaled height along frame.yAxis instead of world Y, which otherwise doubled
  // vertical shifts on walls and pushed bodies into undersides and slopes. Upside down on its workplane it stands on its
  // own top: that face stays, or the body sank into the plate by all it grew.
  const standsOnTop = frame.yAxis.dot(workplaneNormal(workplane)) < -1e-3;
  if (fromBottom === undefined && (standsOnTop || frame.yAxis.y <= 1 - 1e-6)) {
    const startFrame = selectionFrameForShapes([shape], [shape.id]);
    if (!startFrame) return merged;
    const axis = frame.yAxis.clone().normalize();
    const held = (of: SelectionFrame) => of.center.dot(axis) + (centred ? 0 : standsOnTop ? of.max.y : of.min.y);
    const center = shapeCenter(built).addScaledVector(axis, held(startFrame) - held(scaledFrame));
    return {
      ...merged,
      x: cleanNearZero(center.x, 0.0005),
      z: cleanNearZero(center.z, 0.0005),
      elevation: cleanNearZero(clamp(center.y - built.height / 2, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
    };
  }
  const wantedBottom = anchorY + (startBottom - anchorY) * scale;
  // Alt / Grow from the centre pins the centre itself, not the bottom predicted from the unquantized scale (e.g. a brick snapping to whole plates).
  const delta = centred ? anchorY - scaledFrame.center.y : wantedBottom - selectionWorldYBounds(scaledFrame).min;
  return {
    ...merged,
    elevation: cleanNearZero(clamp(((merged.elevation ?? shape.elevation) ?? 0) + delta, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
  };
}

/**
 * A sloped brick one row deep has no studs, so its height changes when its length alone is pulled. The box patch was
 * placed for the old height: the middle goes half the difference along the brick's own upright, so its base (upside
 * down its top) stays where it is. Lying on its side, the brick sank 0.9 mm under the plate or rose above it (o2gp-91).
 * A shaped cylinder with an opening is as high as its bulge reaches over the opening, so a smaller width lowers it as well.
 */
function sizedPatchKeepingBase(shape: WorkplaneShape, box: Partial<WorkplaneShape>, centred = false): Partial<WorkplaneShape> {
  const sized = pulleySizedPatch(shape, box);
  const coupledHeight = isParametricBrick(shape) || shape.kind === "shapedCylinder" || isParametricLatch(shape) || isParametricShelfConnector(shape);
  if (!coupledHeight || sized.height === undefined || box.elevation === undefined) return sized;
  if (box.height !== undefined && Math.abs(box.height - shape.height) > 1e-6) return sized;
  const grown = sized.height - shape.height;
  if (Math.abs(grown) < 1e-6) return sized;
  if (centred) {
    return {
      ...sized,
      elevation: cleanNearZero(box.elevation - grown / 2, 0.0005),
    };
  }
  const up = new THREE.Vector3(0, mirrorSign(shape.mirrorY), 0).applyQuaternion(quaternionForShape(shape));
  // Upside down the base is on top: there the face it stands on stays.
  const middle = up.multiplyScalar(((up.y < -1e-3 ? -1 : 1) * grown) / 2);
  return {
    ...sized,
    x: cleanNearZero((box.x ?? shape.x) + middle.x, 0.0005),
    z: cleanNearZero((box.z ?? shape.z) + middle.z, 0.0005),
    elevation: cleanNearZero(box.elevation + middle.y - grown / 2, 0.0005),
  };
}

export function resizeShapeFromFrameHandle(
  transform: TransformDragState,
  point: THREE.Vector3,
  handleKey: string,
  shiftKey: boolean,
  altKey: boolean,
  step: number,
  maxSize: number,
  freeAxes: readonly ("x" | "z")[] = [],
  keepOnSides = false,
  workplane?: PlacementWorkplane,
): Partial<WorkplaneShape> {
  // A brick of the free scale has one size for all directions: every handle keeps its proportions, as with Shift on a
  // corner and Keep proportions on a side.
  const whole = isFreeBrick(transform.startShape);
  // A GT2 pulley (Discussion #1319) takes the size as teeth and belt width.
  return sizedPatchKeepingBase(transform.startShape, resizeShapeFromFrameHandleBox(transform, point, handleKey, shiftKey || whole, altKey, step, maxSize, freeAxes, keepOnSides || whole, workplane), altKey);
}

function resizeShapeFromFrameHandleBox(
  transform: TransformDragState,
  point: THREE.Vector3,
  handleKey: string,
  shiftKey: boolean,
  altKey: boolean,
  step: number,
  maxSize: number,
  freeAxes: readonly ("x" | "z")[] = [],
  keepOnSides = false,
  workplane?: PlacementWorkplane,
): Partial<WorkplaneShape> {
  const shape = transform.startShape;
  const frame = transform.selectionFrame;
  const width = frame.width;
  const depth = frame.depth;
  const localDelta = transform.scaleStartPoint ? frameLocalDelta(frame, transform.scaleStartPoint, point) : new THREE.Vector3();

  const signs = transform.scaleSigns ?? resizeSignsForHandle(handleKey);
  // A handle dragged past the opposite side keeps growing there, as in Tinkercad: the size is the
  // distance from that side and the body stands on the other side of it.
  // A side that snapped to another body (Discussion #1647) keeps that size off the grid.
  // The mouse wheel's fine step goes on after the grid; Shift+corner adds it once after proportional scaling.
  const nudge = transform.wheelNudge ?? 0;
  const axisNudge = shiftKey && signs.x && signs.z ? 0 : nudge;
  const axisResize = (current: number, delta: number, sign: number, free: boolean) => {
    if (!sign) {
      return { size: current, flipped: false };
    }
    const raw = current + sign * delta * (altKey ? 2 : 1);
    return { size: clamp(snapDimension(Math.abs(raw), free ? 0 : step, MIN_SHAPE_SIZE, maxSize) + axisNudge, MIN_SHAPE_SIZE, maxSize), flipped: raw < 0 && !altKey };
  };

  const resizedX = axisResize(width, localDelta.x, signs.x, freeAxes.includes("x"));
  const resizedZ = axisResize(depth, localDelta.z, signs.z, freeAxes.includes("z"));
  let nextWidth = resizedX.size;
  let nextDepth = resizedZ.size;
  let flipX = resizedX.flipped;
  let flipZ = resizedZ.flipped;

  // A cylinder is always circular - every horizontal handle (side or corner)
  // drives the one shared diameter instead of stretching width and depth
  // independently into an ellipse.
  // A Hirth joint too: stretched, its teeth no longer interlock all round (#1016).
  // Not for a body lying on its side (Discussion #1838): its footprint is then its length and one diameter (see below).
  const lying = Boolean(frame.lying);
  // A knurl and a round gear as well: canonicalizeShape makes them round again, and the body slid off its handle.
  // A screw hole, a sector and a curved arrow too; one stored as an oval stays it until a side is really pulled, and keeps
  // its proportions where those are asked for.
  const unmoved = Math.abs(nextWidth - width) < 1e-9 && Math.abs(nextDepth - depth) < 1e-9;
  const ovalStays = isOvalFootprint(shape) && (unmoved || (signs.x && signs.z ? shiftKey : keepOnSides));
  if (!lying && (keepsRoundFootprint(shape) || (staysRoundWhenSized(shape) && !ovalStays)) && (signs.x || signs.z)) {
    const diameter = signs.x && signs.z ? (nextWidth + nextDepth) / 2 : signs.x ? nextWidth : nextDepth;
    nextWidth = diameter;
    nextDepth = diameter;
  }
  // A GT2 pulley is whole teeth: its width is rounded to them before the middle is placed.
  if (!lying && shape.kind === "pulley" && (signs.x || signs.z)) {
    nextWidth = pulleyFootprint({ ...shape, ...pulleyFromSize(shape, { width: nextWidth }) }).width;
    nextDepth = nextWidth;
  }
  // A print-in-place bearing keeps its outer diameter within [MIN, MAX] before the middle is placed.
  if (!lying && shape.kind === "bearing" && (signs.x || signs.z)) {
    nextWidth = bearingFootprint({ ...shape, ...bearingFromSize(shape, { width: nextWidth }) }).width;
    nextDepth = nextWidth;
  }
  // A thread scales width and depth together from its diameter: scale both axes to the dragged factor and clamp before placing the middle.
  if (!lying && isParametricThread(shape) && (signs.x || signs.z)) {
    const scaleX = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
    const scaleZ = nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
    const factor = signs.x && signs.z ? (scaleX + scaleZ) / 2 : signs.x ? scaleX : scaleZ;
    const fitted = threadFootprintPatch({ ...shape, width: width * factor, depth: depth * factor });
    nextWidth = fitted.width;
    nextDepth = fitted.depth;
  }

  // Shift on a corner keeps every proportion, height included.
  let uniformScale = 1;
  const draggedOwn = lying && Boolean(signs.x) !== Boolean(signs.z) ? ownMeasureAlong(shape, signs.x ? frame.xAxis : frame.zAxis) : null;
  const otherOwn = lying && Boolean(signs.x) !== Boolean(signs.z) ? ownMeasureAlong(shape, signs.x ? frame.zAxis : frame.xAxis) : null;
  const sideKeepsProportions = keepOnSides && Boolean(signs.x) !== Boolean(signs.z) && (!draggedOwn || keepsProportionsOnAxis(shape, draggedOwn));
  const uprightSkadisHolder = !lying && isParametricSkadisHolder(shape);
  const uprightOpenGrid = !lying && keepsOwnDepth(shape);
  if (shiftKey && signs.x && signs.z) {
    if (uprightOpenGrid) {
      // An openGrid board's depth is its fixed Full (6.8 mm) or Lite (4.0 mm) thickness: scale width and height only.
      const scale = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
      const minScale = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, width);
      const maxScale = maxSize / Math.max(MIN_SHAPE_SIZE, width);
      const limitedScale = clamp(scale, Math.min(minScale, maxScale), maxScale);
      nextWidth = snapDimension(width * limitedScale, step, MIN_SHAPE_SIZE, maxSize);
      if (nudge) {
        nextWidth = clamp(nextWidth + nudge, MIN_SHAPE_SIZE, maxSize);
      }
      nextDepth = depth;
      flipZ = false;
      uniformScale = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
    } else if (uprightSkadisHolder) {
      // Scale only the cup/bin's own depth so fixed hooks stay put and a round cup never turns oval (GP35-66).
      const hookDepth = skadisHookDepth(shape.skadisClearance);
      const holder = skadisHolderDepth(depth, shape.skadisClearance);
      const nextHolder = Math.max(MIN_SHAPE_SIZE, nextDepth - hookDepth);
      const scale = proportionalResizeScale(width, holder, nextWidth, nextHolder);
      const minScale = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, Math.min(width, holder));
      const maxHolderScale = Math.max(MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, holder), (maxSize - hookDepth) / Math.max(MIN_SHAPE_SIZE, holder));
      const maxScale = Math.min(maxSize / Math.max(MIN_SHAPE_SIZE, width), maxHolderScale);
      const limitedScale = clamp(scale, Math.min(minScale, maxScale), maxScale);
      nextWidth = snapDimension(width * limitedScale, step, MIN_SHAPE_SIZE, maxSize);
      if (nudge) {
        const currentHolder = Math.max(MIN_SHAPE_SIZE, holder * (nextWidth / Math.max(MIN_SHAPE_SIZE, width)));
        const minGrow = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, Math.min(nextWidth, currentHolder));
        const maxGrow = Math.min(maxSize / Math.max(MIN_SHAPE_SIZE, nextWidth), Math.max(1, (maxSize - hookDepth) / currentHolder));
        const grown = clamp((nextWidth + nudge) / Math.max(MIN_SHAPE_SIZE, nextWidth), Math.min(minGrow, maxGrow), maxGrow);
        nextWidth *= grown;
      }
      uniformScale = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
      nextDepth = clamp(skadisDepthForHolder(holder * uniformScale, shape.skadisClearance), MIN_SHAPE_SIZE, maxSize);
      flipX = flipZ = flipX || flipZ;
    } else {
      const scale = proportionalResizeScale(width, depth, nextWidth, nextDepth);
      const minScale = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, Math.min(width, depth));
      const maxScale = maxSize / Math.max(MIN_SHAPE_SIZE, width, depth);
      const limitedScale = clamp(scale, Math.min(minScale, maxScale), maxScale);
      nextWidth = snapDimension(width * limitedScale, step, MIN_SHAPE_SIZE, maxSize);
      nextDepth = snapDimension(depth * limitedScale, step, MIN_SHAPE_SIZE, maxSize);
      if (nudge) {
        // The wheel grows the width by its step and the depth in proportion, keeping both inside [MIN_SHAPE_SIZE, maxSize].
        const minGrow = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, Math.min(nextWidth, nextDepth));
        const maxGrow = maxSize / Math.max(MIN_SHAPE_SIZE, nextWidth, nextDepth);
        const grown = clamp((nextWidth + nudge) / Math.max(MIN_SHAPE_SIZE, nextWidth), Math.min(minGrow, maxGrow), maxGrow);
        nextWidth *= grown;
        nextDepth *= grown;
      }
      uniformScale = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
      // Past the opposite corner both sides cross together.
      flipX = flipZ = flipX || flipZ;
    }
  } else if (sideKeepsProportions) {
    if (uprightOpenGrid) {
      if (signs.x) {
        const scale = sideHandleScale(nextWidth / Math.max(MIN_SHAPE_SIZE, width), width, frame.height, maxSize);
        nextWidth = clamp(width * scale, MIN_SHAPE_SIZE, maxSize);
        nextDepth = depth;
        uniformScale = scale;
      } else {
        nextDepth = depth;
        flipZ = false;
      }
    } else if (uprightSkadisHolder) {
      const hookDepth = skadisHookDepth(shape.skadisClearance);
      const holder = skadisHolderDepth(depth, shape.skadisClearance);
      const rawScale = signs.x
        ? nextWidth / Math.max(MIN_SHAPE_SIZE, width)
        : Math.max(MIN_SHAPE_SIZE, nextDepth - hookDepth) / Math.max(MIN_SHAPE_SIZE, holder);
      const ownLeast = leastOwnSizes(shape);
      const minOwnScale = ownLeast
        ? Math.min(1, Math.max(ownLeast.height / shape.height, ownLeast.width / shapeWidth(shape), skadisHolderDepth(ownLeast.depth, shape.skadisClearance) / Math.max(MIN_SHAPE_SIZE, holder)))
        : 0;
      const maxHolderScale = Math.max(MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, holder), (maxSize - hookDepth) / Math.max(MIN_SHAPE_SIZE, holder));
      const maxSideScale = Math.min(maxSize / Math.max(MIN_SHAPE_SIZE, width), maxHolderScale);
      const minSideScale = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, Math.min(width, holder));
      const scale = Math.max(minOwnScale, clamp(rawScale, Math.min(minSideScale, maxSideScale), maxSideScale));
      nextWidth = clamp(width * scale, MIN_SHAPE_SIZE, maxSize);
      nextDepth = clamp(skadisDepthForHolder(holder * scale, shape.skadisClearance), MIN_SHAPE_SIZE, maxSize);
      uniformScale = scale;
    } else {
      // With Keep proportions a side handle takes the other side and the height along (Discussion #2758).
      const otherFixed = Boolean(otherOwn && !keepsProportionsOnAxis(shape, otherOwn));
      const rawScale = signs.x ? nextWidth / Math.max(MIN_SHAPE_SIZE, width) : nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
      const ownLeast = leastOwnSizes(shape);
      const minOwnScale = ownLeast ? Math.min(1, Math.max(ownLeast.height / shape.height, ownLeast.width / shapeWidth(shape), ownLeast.depth / shapeDepth(shape))) : 0;
      const scale = Math.max(
        minOwnScale,
        otherFixed
          ? sideHandleScale(rawScale, signs.x ? width : depth, frame.height, maxSize)
          : sideHandleScale(rawScale, width, depth, maxSize),
      );
      // Where the side that follows reaches a limit, the pulled one stops with it.
      if (signs.x) {
        nextWidth = clamp(width * scale, MIN_SHAPE_SIZE, maxSize);
        if (!otherFixed) nextDepth = clamp(depth * scale, MIN_SHAPE_SIZE, maxSize);
      } else {
        nextDepth = clamp(depth * scale, MIN_SHAPE_SIZE, maxSize);
        if (!otherFixed) nextWidth = clamp(width * scale, MIN_SHAPE_SIZE, maxSize);
      }
      // A text's height is the thickness of its letters, not a size of its picture (#724); when lying on its side,
      // the upright axis is the letter height, so it scales while the thickness stays fixed.
      if (keepsProportionsOnAxis(shape, "height") || otherFixed) uniformScale = scale;
    }
  } else if (uprightOpenGrid && signs.z) {
    // openGrid thickness is chosen via Full/Lite, not dragged with the depth handle.
    nextDepth = depth;
    flipZ = false;
  }
  // A Gridfinity bin or baseplate is whole grid units (a tray's size is free): the box is rounded to them before the
  // middle is placed, so the side that is not dragged stays where it is.
  if (!lying && shape.kind === "gridfinity" && (signs.x || signs.z)) {
    const footprint = gridfinityFootprintPatch({ ...shape, width: nextWidth, depth: nextDepth });
    nextWidth = footprint.width;
    nextDepth = footprint.depth;
    // From a side handle the height follows the units the footprint really took, not the way of the pointer.
    if (keepOnSides && Boolean(signs.x) !== Boolean(signs.z) && uniformScale !== 1) {
      uniformScale = signs.x ? nextWidth / Math.max(MIN_SHAPE_SIZE, width) : nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
    }
  }
  // A building brick is whole studs (it is never stretched): the sides are rounded to them before the middle is placed,
  // so the side that is not dragged stays where it is. A round one has one diameter, so a side takes the other along.
  if (!lying && isParametricBrick(shape) && (signs.x || signs.z)) {
    const fitted = brickSizedPatch(shape, {
      ...(signs.x || sideKeepsProportions ? { width: nextWidth } : {}),
      ...(signs.z || sideKeepsProportions ? { depth: nextDepth } : {}),
    });
    nextWidth = fitted.width ?? nextWidth;
    nextDepth = fitted.depth ?? nextDepth;
    if (signs.x && brickAxisIsFixed(shape, "width")) flipX = false;
    if (signs.z && brickAxisIsFixed(shape, "depth")) flipZ = false;
    if (uniformScale !== 1) {
      if (Math.abs(nextWidth - width) < 1e-6 && Math.abs(nextDepth - depth) < 1e-6) {
        uniformScale = 1;
      } else if (Boolean(signs.x) !== Boolean(signs.z)) {
        uniformScale = signs.x ? nextWidth / Math.max(MIN_SHAPE_SIZE, width) : nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
        // The pulled side stays (fixed, or not far enough for the next step): the other one stays as well, or it alone grew.
        if (Math.abs(uniformScale - 1) < 1e-9) {
          nextWidth = width;
          nextDepth = depth;
        }
      } else {
        uniformScale = proportionalResizeScale(width, depth, nextWidth, nextDepth);
      }
    }
  }
  // Braille keeps its ISO 17049 dots untouched: width/depth handles size the plate independently on each axis (or nothing when plate is off).
  if (!lying && shape.kind === "braille" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length && (signs.x || signs.z)) {
    const fitted = brailleSizedPatch(shape, { ...(signs.x ? { width: nextWidth } : {}), ...(signs.z ? { depth: nextDepth } : {}) });
    nextWidth = fitted.width ?? nextWidth;
    nextDepth = fitted.depth ?? nextDepth;
    uniformScale = 1;
  }
  // An egg's box follows from its own width and height (Discussion #3018), and two halves are twice as wide as deep and
  // a bit more: both sides are set together before the middle is placed.
  if (isParametricEgg(shape) && (signs.x || signs.z)) {
    if (lying) {
      const fitted = (axis: THREE.Vector3, next: number) => {
        const own = ownMeasureAlong(shape, axis);
        return own ? eggSizeAlong(shape, own, next) : next;
      };
      const [ownX, ownY, ownZ] = [frame.xAxis, frame.yAxis, frame.zAxis].map((axis) => ownMeasureAlong(shape, axis));
      if (uniformScale !== 1 && eggHasHalves(shape) && ownX && ownY && ownZ) {
        // The halves' box does not grow by one factor (the room between them and the neck stay): both sides are what the
        // scaled egg makes of them, before the middle is placed, or the side that stays crept along.
        const now = eggSize(shape);
        const own = signs.x && signs.z ? null : signs.x ? ownX : ownZ;
        const asked = own ? eggFromSize(shape, { [own]: signs.x ? nextWidth : nextDepth }) : null;
        const box = eggFootprint({ ...shape, ...eggScaledPatch(shape, !asked ? uniformScale : own === "height" ? asked.eggHeight / now.height : asked.eggWidth / now.width) });
        nextWidth = box[ownX];
        nextDepth = box[ownZ];
        uniformScale = box[ownY] / Math.max(MIN_SHAPE_SIZE, frame.height);
      } else {
        if (signs.x) nextWidth = fitted(frame.xAxis, nextWidth);
        if (signs.z) nextDepth = fitted(frame.zAxis, nextDepth);
      }
    } else {
      let fitted = eggSizedPatch(shape, { ...(signs.x ? { width: nextWidth } : {}), ...(signs.z ? { depth: nextDepth } : {}) });
      // Split halves include a fixed spacing in total width (and a fixed neck in height): derive the proportional
      // height scale from the egg's own width rather than the outer box so eggWidth and eggHeight scale alike.
      if (uniformScale !== 1) {
        const beforeOwn = eggSize(shape);
        const afterOwn = eggSize({ ...shape, ...fitted });
        const rawOwnScale = afterOwn.width / Math.max(MIN_SHAPE_SIZE, beforeOwn.width);
        const minOwn = eggSize({ ...shape, eggWidth: MIN_SHAPE_SIZE, eggHeight: MIN_SHAPE_SIZE });
        const maxOwn = eggSize({ ...shape, eggWidth: MAX_EGG_SIZE, eggHeight: MAX_EGG_SIZE });
        const minScale = Math.min(1, Math.max(minOwn.width / Math.max(MIN_SHAPE_SIZE, beforeOwn.width), minOwn.height / Math.max(MIN_SHAPE_SIZE, beforeOwn.height)));
        const maxScale = Math.max(1, Math.min(maxOwn.width / Math.max(MIN_SHAPE_SIZE, beforeOwn.width), maxOwn.height / Math.max(MIN_SHAPE_SIZE, beforeOwn.height)));
        const ownScale = clamp(rawOwnScale, minScale, maxScale);
        const targetBox = eggFootprint({ ...shape, eggWidth: beforeOwn.width * ownScale, eggHeight: beforeOwn.height * ownScale });
        fitted = { ...fitted, width: targetBox.width, depth: targetBox.depth };
        uniformScale = targetBox.height / Math.max(MIN_SHAPE_SIZE, frame.height);
      }
      nextWidth = fitted.width ?? nextWidth;
      nextDepth = fitted.depth ?? nextDepth;
    }
  }
  // A latch's width and height drive latchWidth and latchSpacing while depth stays fixed, so pins and sockets never turn oval.
  if (!lying && isParametricLatch(shape) && (signs.x || signs.z)) {
    const fitted = latchFromSize(shape, { ...(signs.x ? { width: nextWidth } : {}) });
    nextWidth = fitted.width;
    nextDepth = fitted.depth;
    if (signs.z) flipZ = false;
    if (uniformScale !== 1) {
      uniformScale = Math.abs(nextWidth - width) < 1e-6 ? 1 : nextWidth / Math.max(MIN_SHAPE_SIZE, width);
    }
  }
  if (lying && isParametricLatch(shape) && (signs.x || signs.z)) {
    const ownX = ownMeasureAlong(shape, frame.xAxis);
    const ownZ = ownMeasureAlong(shape, frame.zAxis);
    const wanted: { width?: number; height?: number } = {};
    if (signs.x && (ownX === "width" || ownX === "height")) wanted[ownX] = nextWidth;
    if (signs.z && (ownZ === "width" || ownZ === "height")) wanted[ownZ] = nextDepth;
    const fitted = latchFromSize(shape, wanted);
    if (ownX) {
      nextWidth = fitted[ownX];
      if (ownX === "depth") flipX = false;
    }
    if (ownZ) {
      nextDepth = fitted[ownZ];
      if (ownZ === "depth") flipZ = false;
    }
    uniformScale = 1;
  }
  // A pipe clamp's width and depth come from its pipe, wall, gap and screw settings (Discussion #2523): keep them
  // fixed before placing the middle so dragging a corner handle neither stretches the frame nor slides the clamp.
  if (!lying && shape.kind === "pipeClamp" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length && (signs.x || signs.z)) {
    const clamp = pipeClampPlan(shape);
    nextWidth = clamp.width;
    nextDepth = clamp.depth;
    flipX = false;
    flipZ = false;
    // Shift on a corner must not grow its height either (the clamp's width along the pipe), as the frame stays put.
    uniformScale = 1;
  }
  // Lying on its side (a pipe that runs across), the same: a handle along its fixed width or depth keeps the size it has,
  // one along its own height is held at the least height. Before, the middle was placed for the stretched size,
  // canonicalizeShape put the size back, and the clamp slid across the plate (Antigravity, round 32).
  if (lying && isParametricPipeClamp(shape) && (signs.x || signs.z)) {
    const fitted = (axis: THREE.Vector3, current: number, next: number) => {
      const own = ownMeasureAlong(shape, axis);
      if (own === "height") return { size: pipeClampPlan({ ...shape, height: next }).height, fixed: false };
      if (own) return { size: current, fixed: true };
      return { size: next, fixed: false };
    };
    if (signs.x) {
      const x = fitted(frame.xAxis, width, nextWidth);
      nextWidth = x.size;
      if (x.fixed) flipX = false;
    }
    if (signs.z) {
      const z = fitted(frame.zAxis, depth, nextDepth);
      nextDepth = z.size;
      if (z.fixed) flipZ = false;
    }
    uniformScale = 1;
  }
  if (lying && shape.kind === "bearing" && (signs.x || signs.z)) {
    const clampAxis = (axis: THREE.Vector3, next: number) => {
      const own = ownMeasureAlong(shape, axis);
      if (own === "height") return bearingFootprint({ ...shape, ...bearingFromSize(shape, { height: next }) }).height;
      if (own === "width" || own === "depth") return bearingFootprint({ ...shape, ...bearingFromSize(shape, { width: next }) }).width;
      return next;
    };
    if (signs.x) nextWidth = clampAxis(frame.xAxis, nextWidth);
    if (signs.z) nextDepth = clampAxis(frame.zAxis, nextDepth);
  }
  if (lying && shape.kind === "pulley" && (signs.x || signs.z)) {
    const ownX = ownMeasureAlong(shape, frame.xAxis);
    const ownZ = ownMeasureAlong(shape, frame.zAxis);
    const ownY = ownMeasureAlong(shape, frame.yAxis);
    const wanted: { width?: number; height?: number } = {};
    if (ownX && (signs.x || sideKeepsProportions)) wanted[ownX === "height" ? "height" : "width"] = nextWidth;
    if (ownZ && (signs.z || sideKeepsProportions)) wanted[ownZ === "height" ? "height" : "width"] = nextDepth;
    if (ownY && uniformScale !== 1) wanted[ownY === "height" ? "height" : "width"] = Math.max(MIN_SHAPE_SIZE, frame.height * uniformScale);
    const fitted = pulleyFootprint({ ...shape, ...pulleyFromSize(shape, wanted) });
    if (ownX && signs.x) nextWidth = ownX === "height" ? fitted.height : fitted.width;
    if (ownZ && signs.z) nextDepth = ownZ === "height" ? fitted.height : fitted.width;
  }
  if (lying && shape.kind === "gridfinity" && (signs.x || signs.z)) {
    const ownX = ownMeasureAlong(shape, frame.xAxis);
    const ownZ = ownMeasureAlong(shape, frame.zAxis);
    const wanted: Partial<WorkplaneShape> = {};
    if (ownX && (signs.x || sideKeepsProportions || uniformScale !== 1)) wanted[ownX] = nextWidth;
    if (ownZ && (signs.z || sideKeepsProportions || uniformScale !== 1)) wanted[ownZ] = nextDepth;
    const fitted = gridfinityFootprintPatch({ ...shape, ...wanted });
    const axisFixed = (own: "width" | "height" | "depth") =>
      Math.abs(gridfinityFootprintPatch({ ...shape, [own]: MIN_SHAPE_SIZE })[own] - gridfinityFootprintPatch({ ...shape, [own]: 1000 })[own]) < 1e-6;
    if (ownX && signs.x) {
      nextWidth = fitted[ownX];
      if (axisFixed(ownX)) flipX = false;
    }
    if (ownZ && signs.z) {
      nextDepth = fitted[ownZ];
      if (axisFixed(ownZ)) flipZ = false;
    }
    if (uniformScale !== 1) {
      if (Math.abs(nextWidth - width) < 1e-6 && Math.abs(nextDepth - depth) < 1e-6) {
        uniformScale = 1;
      } else if (Boolean(signs.x) !== Boolean(signs.z)) {
        uniformScale = signs.x ? nextWidth / Math.max(MIN_SHAPE_SIZE, width) : nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
        // The pulled side stays (fixed, or not far enough for the next step): the other one stays as well, or it alone grew.
        if (Math.abs(uniformScale - 1) < 1e-9) {
          nextWidth = width;
          nextDepth = depth;
        }
      } else {
        uniformScale = proportionalResizeScale(width, depth, nextWidth, nextDepth);
      }
    }
  }
  if (lying && isParametricThread(shape) && (signs.x || signs.z)) {
    const clampAxis = (axis: THREE.Vector3, next: number) => {
      const own = ownMeasureAlong(shape, axis);
      if (own !== "width" && own !== "depth") return next;
      const factor = next / Math.max(MIN_SHAPE_SIZE, ownAxisSize(shape, own));
      return threadFootprintPatch({ ...shape, width: shapeWidth(shape) * factor, depth: shapeDepth(shape) * factor })[own];
    };
    if (signs.x) nextWidth = clampAxis(frame.xAxis, nextWidth);
    if (signs.z) nextDepth = clampAxis(frame.zAxis, nextDepth);
  }
  let preScaledTurningKnob: Partial<WorkplaneShape> | null = null;
  if (isParametricTurningKnob(shape) && (signs.x || signs.z)) {
    if (!lying) {
      const fitted = uniformScale !== 1
        ? (preScaledTurningKnob = turningKnobScaledPatch(shape, nextWidth / Math.max(MIN_SHAPE_SIZE, width), nextDepth / Math.max(MIN_SHAPE_SIZE, depth), uniformScale))
        : turningKnobSizedPatch(shape, { ...(signs.x ? { width: nextWidth } : {}), ...(signs.z ? { depth: nextDepth } : {}) });
      if (typeof fitted.width === "number") nextWidth = fitted.width;
      if (typeof fitted.depth === "number") nextDepth = fitted.depth;
    } else {
      const ownX = ownMeasureAlong(shape, frame.xAxis);
      const ownZ = ownMeasureAlong(shape, frame.zAxis);
      const ownY = ownMeasureAlong(shape, frame.yAxis);
      let fitted: Partial<WorkplaneShape>;
      if (uniformScale !== 1 && ownX && ownY && ownZ) {
        const scales = { width: 1, depth: 1, height: 1 };
        scales[ownX] = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
        scales[ownZ] = nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
        scales[ownY] = uniformScale;
        fitted = preScaledTurningKnob = turningKnobScaledPatch(shape, scales.width, scales.depth, scales.height);
      } else {
        const wanted: Partial<WorkplaneShape> = {};
        if (ownX && signs.x) wanted[ownX] = nextWidth;
        if (ownZ && signs.z) wanted[ownZ] = nextDepth;
        fitted = turningKnobSizedPatch(shape, wanted);
      }
      if (ownX && typeof fitted[ownX] === "number") nextWidth = fitted[ownX] as number;
      if (ownZ && typeof fitted[ownZ] === "number") nextDepth = fitted[ownZ] as number;
    }
  }
  if (isParametricPipeFitting(shape) && (signs.x || signs.z)) {
    if (!lying) {
      const fitted = uniformScale !== 1
        ? pipeFittingScaledPatch(shape, nextWidth / Math.max(MIN_SHAPE_SIZE, width), nextDepth / Math.max(MIN_SHAPE_SIZE, depth), uniformScale)
        : pipeFittingSizedPatch(shape, { ...(signs.x ? { width: nextWidth } : {}), ...(signs.z ? { depth: nextDepth } : {}) });
      if (typeof fitted.width === "number") nextWidth = fitted.width;
      if (typeof fitted.depth === "number") nextDepth = fitted.depth;
    } else {
      const ownX = ownMeasureAlong(shape, frame.xAxis);
      const ownZ = ownMeasureAlong(shape, frame.zAxis);
      const ownY = ownMeasureAlong(shape, frame.yAxis);
      let fitted: Partial<WorkplaneShape>;
      if (uniformScale !== 1 && ownX && ownY && ownZ) {
        const scales = { width: 1, depth: 1, height: 1 };
        scales[ownX] = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
        scales[ownZ] = nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
        scales[ownY] = uniformScale;
        fitted = pipeFittingScaledPatch(shape, scales.width, scales.depth, scales.height);
      } else {
        const wanted: Partial<WorkplaneShape> = {};
        if (ownX && signs.x) wanted[ownX] = nextWidth;
        if (ownZ && signs.z) wanted[ownZ] = nextDepth;
        fitted = pipeFittingSizedPatch(shape, wanted);
      }
      if (ownX && typeof fitted[ownX] === "number") nextWidth = fitted[ownX] as number;
      if (ownZ && typeof fitted[ownZ] === "number") nextDepth = fitted[ownZ] as number;
    }
  }
  if (isParametricShelfConnector(shape) && (signs.x || signs.z)) {
    if (!lying) {
      const fitted = uniformScale !== 1
        ? shelfConnectorScaledPatch(shape, nextWidth / Math.max(MIN_SHAPE_SIZE, width), nextDepth / Math.max(MIN_SHAPE_SIZE, depth), uniformScale)
        : shelfConnectorSizedPatch(shape, { ...(signs.x ? { width: nextWidth } : {}), ...(signs.z ? { depth: nextDepth } : {}) });
      if (typeof fitted.width === "number") nextWidth = fitted.width;
      if (typeof fitted.depth === "number") nextDepth = fitted.depth;
    } else {
      const ownX = ownMeasureAlong(shape, frame.xAxis);
      const ownZ = ownMeasureAlong(shape, frame.zAxis);
      const ownY = ownMeasureAlong(shape, frame.yAxis);
      let fitted: Partial<WorkplaneShape>;
      if (uniformScale !== 1 && ownX && ownY && ownZ) {
        const scales = { width: 1, depth: 1, height: 1 };
        scales[ownX] = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
        scales[ownZ] = nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
        scales[ownY] = uniformScale;
        fitted = shelfConnectorScaledPatch(shape, scales.width, scales.depth, scales.height);
      } else {
        const wanted: Partial<WorkplaneShape> = {};
        if (ownX && signs.x) wanted[ownX] = nextWidth;
        if (ownZ && signs.z) wanted[ownZ] = nextDepth;
        fitted = shelfConnectorSizedPatch(shape, wanted);
      }
      if (ownX && typeof fitted[ownX] === "number") nextWidth = fitted[ownX] as number;
      if (ownZ && typeof fitted[ownZ] === "number") nextDepth = fitted[ownZ] as number;
    }
  }
  if (isParametricPipeFitting(shape) && (signs.x || signs.z)) {
    if (!lying) {
      const fitted = uniformScale !== 1
        ? pipeFittingScaledPatch(shape, nextWidth / Math.max(MIN_SHAPE_SIZE, width), nextDepth / Math.max(MIN_SHAPE_SIZE, depth), uniformScale)
        : pipeFittingSizedPatch(shape, { ...(signs.x ? { width: nextWidth } : {}), ...(signs.z ? { depth: nextDepth } : {}) });
      if (typeof fitted.width === "number") nextWidth = fitted.width;
      if (typeof fitted.depth === "number") nextDepth = fitted.depth;
    } else {
      const ownX = ownMeasureAlong(shape, frame.xAxis);
      const ownZ = ownMeasureAlong(shape, frame.zAxis);
      const ownY = ownMeasureAlong(shape, frame.yAxis);
      let fitted: Partial<WorkplaneShape>;
      if (uniformScale !== 1 && ownX && ownY && ownZ) {
        const scales = { width: 1, depth: 1, height: 1 };
        scales[ownX] = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
        scales[ownZ] = nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
        scales[ownY] = uniformScale;
        fitted = pipeFittingScaledPatch(shape, scales.width, scales.depth, scales.height);
      } else {
        const wanted: Partial<WorkplaneShape> = {};
        if (ownX && signs.x) wanted[ownX] = nextWidth;
        if (ownZ && signs.z) wanted[ownZ] = nextDepth;
        fitted = pipeFittingSizedPatch(shape, wanted);
      }
      if (ownX && typeof fitted[ownX] === "number") nextWidth = fitted[ownX] as number;
      if (ownZ && typeof fitted[ownZ] === "number") nextDepth = fitted[ownZ] as number;
    }
  }
  if (lying && isParametricBrick(shape) && (signs.x || signs.z)) {
    const ownX = ownMeasureAlong(shape, frame.xAxis);
    const ownZ = ownMeasureAlong(shape, frame.zAxis);
    const ownY = ownMeasureAlong(shape, frame.yAxis);
    const wanted: Partial<WorkplaneShape> = {};
    if (ownX && (signs.x || sideKeepsProportions)) wanted[ownX] = nextWidth;
    if (ownZ && (signs.z || sideKeepsProportions)) wanted[ownZ] = nextDepth;
    if (ownY && uniformScale !== 1) wanted[ownY] = Math.max(MIN_SHAPE_SIZE, frame.height * uniformScale);
    const fitted = brickSizedPatch(shape, wanted);
    if (ownX && fitted[ownX] !== undefined) nextWidth = fitted[ownX] as number;
    if (ownZ && fitted[ownZ] !== undefined) nextDepth = fitted[ownZ] as number;
    if (signs.x && ownX && brickAxisIsFixed(shape, ownX)) flipX = false;
    if (signs.z && ownZ && brickAxisIsFixed(shape, ownZ)) flipZ = false;
    if (uniformScale !== 1) {
      if (Math.abs(nextWidth - width) < 1e-6 && Math.abs(nextDepth - depth) < 1e-6) {
        uniformScale = 1;
      } else if (Boolean(signs.x) !== Boolean(signs.z)) {
        uniformScale = signs.x ? nextWidth / Math.max(MIN_SHAPE_SIZE, width) : nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
        // The pulled side stays (fixed, or not far enough for the next step): the other one stays as well, or it alone grew.
        if (Math.abs(uniformScale - 1) < 1e-9) {
          nextWidth = width;
          nextDepth = depth;
        }
      } else {
        uniformScale = proportionalResizeScale(width, depth, nextWidth, nextDepth);
      }
    }
  }
  if (lying && shape.kind === "braille" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length && (signs.x || signs.z)) {
    const clampAxis = (axis: THREE.Vector3, next: number) => {
      const own = ownMeasureAlong(shape, axis);
      return own ? brailleSizeAlong(shape, own, next) : next;
    };
    if (signs.x) nextWidth = clampAxis(frame.xAxis, nextWidth);
    if (signs.z) nextDepth = clampAxis(frame.zAxis, nextDepth);
    uniformScale = 1;
  }
  if ((isParametricClampedSkadis(shape) || isParametricLithophane(shape)) && (signs.x || signs.z)) {
    const ownX = ownMeasureAlong(shape, frame.xAxis);
    const ownZ = ownMeasureAlong(shape, frame.zAxis);
    if (lying && keepsOwnDepth(shape)) {
      if (ownX === "depth" && signs.x) { nextWidth = width; flipX = false; }
      if (ownZ === "depth" && signs.z) { nextDepth = depth; flipZ = false; }
    }
    if (lying && isParametricSkadisHolder(shape) && uniformScale !== 1) {
      const holderDepth = skadisDepthForHolder(skadisHolderDepth(shapeDepth(shape), shape.skadisClearance) * uniformScale, shape.skadisClearance);
      if (ownX === "depth" && signs.x) nextWidth = clamp(holderDepth, MIN_SHAPE_SIZE, maxSize);
      if (ownZ === "depth" && signs.z) nextDepth = clamp(holderDepth, MIN_SHAPE_SIZE, maxSize);
    }
    const asked: Partial<Record<"width" | "height" | "depth", number>> = {
      ...(ownX && (signs.x || sideKeepsProportions || uniformScale !== 1) ? { [ownX]: nextWidth } : {}),
      ...(ownZ && (signs.z || sideKeepsProportions || uniformScale !== 1) ? { [ownZ]: nextDepth } : {}),
    };
    // A lamp and its base have one size across, kept as their width.
    if (keepsRoundFootprint(shape)) asked.width ??= asked.depth;
    const fitted = canonicalizeShape({ ...shape, ...asked, ...(asked.width === undefined ? { width: shapeWidth(shape) } : {}) });
    const skadisAxisFixed = (own: "width" | "height" | "depth") =>
      (keepsOwnDepth(shape) && own === "depth")
      || Math.abs(ownAxisSize(canonicalizeShape({ ...shape, [own]: MIN_SHAPE_SIZE }), own) - ownAxisSize(canonicalizeShape({ ...shape, [own]: 1000 }), own)) < 1e-6;
    if (ownX && signs.x) {
      if (!(lying && keepsOwnDepth(shape) && ownX === "depth")) nextWidth = ownAxisSize(fitted, ownX);
      if (skadisAxisFixed(ownX)) flipX = false;
    }
    if (ownZ && signs.z) {
      if (!(lying && keepsOwnDepth(shape) && ownZ === "depth")) nextDepth = ownAxisSize(fitted, ownZ);
      if (skadisAxisFixed(ownZ)) flipZ = false;
    }
    if (!lying && keepsRoundFootprint(shape)) nextWidth = nextDepth = shapeWidth(fitted);
    if (uniformScale !== 1 && keepsOwnDepth(shape)) {
      const draggedW = Boolean(ownX && signs.x && ownX !== "depth");
      const draggedD = Boolean(ownZ && signs.z && ownZ !== "depth");
      if (draggedW && draggedD) uniformScale = proportionalResizeScale(width, depth, nextWidth, nextDepth);
      else if (draggedW) uniformScale = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
      else if (draggedD) uniformScale = nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
      else uniformScale = 1;
      // The fixed thickness was pulled, or not far enough for the next cell: the other side stays as well, or it alone grew.
      if (Boolean(signs.x) !== Boolean(signs.z) && Math.abs(uniformScale - 1) < 1e-9) {
        nextWidth = width;
        nextDepth = depth;
      }
    }
  } else {
    const least = leastOwnSizes(shape);
    if (least && (signs.x || signs.z)) {
      const held = (axis: THREE.Vector3, next: number) => {
        const own = ownMeasureAlong(shape, axis);
        return own ? Math.max(least[own], next) : next;
      };
      if (signs.x) nextWidth = held(frame.xAxis, nextWidth);
      if (signs.z) nextDepth = held(frame.zAxis, nextDepth);
    }
  }
  const heightAnchorY = altKey ? frame.center.y : selectionWorldYBounds(frame).min;

  const centerSigns = { x: flipX ? -signs.x : signs.x, z: flipZ ? -signs.z : signs.z };
  const nextCenter = altKey
    ? frame.center.clone()
    : resizeCenterFromAnchor(frame, transform.scaleAnchorPoint ?? resizeAnchorPointForFrame(frame, signs), centerSigns, nextWidth, nextDepth);
  // A box on a workplane that stands on one of its side faces (Discussion #1351): the handles run along the
  // workplane's axes, so each size goes to the box's own dimension that lies along its axis.
  const boxDimensions = boxDimensionsAlongAxes(shape, { x: frame.xAxis, y: frame.yAxis, z: frame.zAxis });
  if (boxDimensions && (boxDimensions.x !== "width" || boxDimensions.y !== "height" || boxDimensions.z !== "depth")) {
    const dims = { width: shapeWidth(shape), height: shape.height, depth: shapeDepth(shape) };
    dims[boxDimensions.x] = nextWidth;
    dims[boxDimensions.z] = nextDepth;
    const center = nextCenter.clone();
    if (uniformScale !== 1) {
      // Shift on a corner keeps every proportion: the third size grows from the face the workplane stands on.
      dims[boxDimensions.y] = Math.max(MIN_SHAPE_SIZE, frame.height * uniformScale);
      if (!altKey) center.addScaledVector(frame.yAxis, (dims[boxDimensions.y] - frame.height) / 2);
    }
    // An open box frame's openings follow the box's own sides (width, depth, height), whichever way they lie.
    const frameFollow: Partial<WorkplaneShape> = shape.kind === "box" && shape.boxFrame
      ? {
          ...(shape.boxFrameX ? { boxFrameX: shape.boxFrameX * (dims.width / Math.max(MIN_SHAPE_SIZE, shapeWidth(shape))) } : {}),
          ...(shape.boxFrameY ? { boxFrameY: shape.boxFrameY * (dims.depth / Math.max(MIN_SHAPE_SIZE, shapeDepth(shape))) } : {}),
          ...boxFrameHeightFollowerPatch(shape, dims.height),
        }
      : {};
    const slopeFollow = uniformScale !== 1
      ? scaledSlopePatch(shape, {
          x: dims.width / Math.max(MIN_SHAPE_SIZE, shapeWidth(shape)),
          z: dims.depth / Math.max(MIN_SHAPE_SIZE, shapeDepth(shape)),
          height: dims.height / Math.max(MIN_SHAPE_SIZE, shape.height),
        }) ?? {}
      : {};
    return {
      x: cleanNearZero(center.x, 0.0005),
      z: cleanNearZero(center.z, 0.0005),
      elevation: cleanNearZero(center.y - dims.height / 2, 0.0005),
      width: dims.width,
      depth: dims.depth,
      height: dims.height,
      size: resizedShapeSize(dims.width, dims.depth),
      ...frameFollow,
      ...slopeFollow,
    };
  }
  // A body lying on its side on a level workplane (Discussion #1838): its handles stand upright on the workplane,
  // so each size goes to the body's own measure that runs along the handle's axis, as for a turned body of a
  // selection (#1645). The side that is not dragged and the bottom stay where they are.
  const anchorBuiltHorizontal = (patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> => {
    if (altKey || !(isParametricTurningKnob(shape) || isParametricShelfConnector(shape)) || (!signs.x && !signs.z)) return patch;
    const sized = sizedPatchKeepingBase(shape, patch, altKey);
    const built = builtDraft(shape, sized);
    const builtFrame = selectionFrameForShapes([built], [shape.id], workplane);
    if (!builtFrame) return sized;
    const anchor = transform.scaleAnchorPoint ?? resizeAnchorPointForFrame(frame, signs);
    const wantedCenter = resizeCenterFromAnchor(frame, anchor, centerSigns, builtFrame.width, builtFrame.depth);
    const shiftX = signs.x ? wantedCenter.clone().sub(builtFrame.center).dot(frame.xAxis) : 0;
    const shiftZ = signs.z ? wantedCenter.clone().sub(builtFrame.center).dot(frame.zAxis) : 0;
    if (Math.abs(shiftX) < 1e-6 && Math.abs(shiftZ) < 1e-6) return sized;
    const shift = frame.xAxis.clone().multiplyScalar(shiftX).addScaledVector(frame.zAxis, shiftZ);
    return {
      ...sized,
      x: cleanNearZero((sized.x ?? built.x) + shift.x, 0.0005),
      z: cleanNearZero((sized.z ?? built.z) + shift.z, 0.0005),
      ...(Math.abs(shift.y) > 1e-6 ? { elevation: cleanNearZero(clamp((sized.elevation ?? built.elevation ?? 0) + shift.y, MIN_ELEVATION, MAX_ELEVATION), 0.0005) } : {}),
    };
  };
  if (lying) {
    return anchorBuiltHorizontal(turnedItemScalePatch(
      shape,
      frame,
      nextWidth / Math.max(MIN_SHAPE_SIZE, width),
      nextDepth / Math.max(MIN_SHAPE_SIZE, depth),
      uniformScale,
      nextCenter,
      heightAnchorY,
      // Rounded, for the frame is measured from the turned body and 38 came out as 37.99999999999999.
      (size) => Math.round(clamp(size, MIN_SHAPE_SIZE, maxSize) * 1e6) / 1e6,
      sideKeepsProportions && !keepsProportionsOnAxis(shape, "height"),
      staysRoundWhenSized(shape),
      uniformScale !== 1,
      altKey,
      preScaledTurningKnob,
    ));
  }
  const scaleX = nextWidth / Math.max(MIN_SHAPE_SIZE, width);
  const scaleZ = nextDepth / Math.max(MIN_SHAPE_SIZE, depth);
  const proportionalFollow = preScaledTurningKnob ?? (uniformScale !== 1 ? keptProportionsPatch(shape, scaleX, scaleZ, uniformScale) : {});
  if (shapeHasTaper(shape)) {
    const scaled = scaledHorizontalShapePatch(shape, scaleX, scaleZ);
    return anchorBuiltHorizontal(patchWithUniformHeightScale(shape, {
      ...scaled,
      ...proportionalFollow,
      x: cleanNearZero(nextCenter.x, 0.0005),
      z: cleanNearZero(nextCenter.z, 0.0005),
      elevation: cleanNearZero(nextCenter.y - shape.height / 2, 0.0005),
    }, uniformScale, heightAnchorY, undefined, altKey, workplane));
  }
  return anchorBuiltHorizontal(patchWithUniformHeightScale(shape, { ...resizedShapePatchFromFrame(shape, nextCenter, nextWidth, nextDepth), ...proportionalFollow }, uniformScale, heightAnchorY, undefined, altKey, workplane));
}

/** The factor a side handle gives with Keep proportions: the side that follows stays within the size limits. */
function sideHandleScale(scale: number, width: number, depth: number, maxSize: number) {
  const least = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, Math.min(width, depth));
  const most = maxSize / Math.max(MIN_SHAPE_SIZE, width, depth);
  return clamp(scale, Math.min(least, most), most);
}

/**
 * The height handle with Keep proportions (Discussion #2758): every body of the drag grows by one factor in all
 * directions, the face opposite the handle staying put. Null where the height is not a size of its own picture or the
 * body's sizes are fixed, so the handle changes the height alone as before.
 */
export function resizeKeepingProportionsFromHeight(
  items: TransformDragItem[],
  frame: SelectionFrame,
  nextFrameHeight: number,
  resizingFromBottom: boolean,
  maxHeight: number,
  maxAcross: number,
  /** Hidden bodies of the selection: they grow by the same factor and have no say in it. */
  companions: TransformDragItem[] = [],
  workplane?: PlacementWorkplane,
) {
  // A Gridfinity bin or baseplate is whole units; a tray's sizes are free.
  const fixed = (shape: WorkplaneShape) => shape.kind === "gridfinity" && normalizeGridfinityType(shape.gridfinityType) !== "tray";
  const fixedHeightAxis = (shape: WorkplaneShape) => {
    if (!isParametricClampedSkadis(shape) && !isParametricLithophane(shape)) return false;
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own !== "depth") return false;
    return keepsOwnDepth(shape) || normalizeSkadisPart(shape.skadisPart) === "rail";
  };
  if (items.length === 1 && hasFixedSize(items[0].startShape)) return null;
  if (items.some(({ startShape }) => !keepsProportionsOnAxis(startShape, "height") || isParametricPipeClamp(startShape) || isParametricLatch(startShape) || fixed(startShape) || fixedHeightAxis(startShape))) return null;
  const scale = Math.abs(nextFrameHeight) / Math.max(MIN_SHAPE_SIZE, frame.height);
  const smallest = Math.min(frame.width, frame.depth, frame.height);
  // The height has the arrow's limit, the other two that of the handles across the plate; a body beyond one of them
  // already is not shrunk by it.
  const largest = Math.min(maxHeight / Math.max(MIN_SHAPE_SIZE, frame.height), maxAcross / Math.max(MIN_SHAPE_SIZE, frame.width, frame.depth));
  // A pulley (its belt and fewest teeth), a tray and a Skadis joiner have least sizes: the arrow stops where the first one is reached.
  const least = Math.max(0, ...items.map(({ startShape }) => {
    const own = leastOwnSizes(startShape);
    if (own) {
      const depthRatio = isParametricSkadisHolder(startShape)
        ? skadisHolderDepth(own.depth, startShape.skadisClearance) / Math.max(MIN_SHAPE_SIZE, skadisHolderDepth(shapeDepth(startShape), startShape.skadisClearance))
        : own.depth / shapeDepth(startShape);
      return Math.max(own.height / startShape.height, own.width / shapeWidth(startShape), depthRatio);
    }
    if (isParametricClampedSkadis(startShape)) {
      const minBox = canonicalizeShape({ ...startShape, width: MIN_SHAPE_SIZE, depth: MIN_SHAPE_SIZE, height: MIN_SHAPE_SIZE });
      const part = normalizeSkadisPart(startShape.skadisPart);
      const depthRatio = keepsOwnDepth(startShape) || part === "rail"
        ? 0
        : isParametricSkadisHolder(startShape)
          ? skadisHolderDepth(shapeDepth(minBox), startShape.skadisClearance) / Math.max(MIN_SHAPE_SIZE, skadisHolderDepth(shapeDepth(startShape), startShape.skadisClearance))
          : shapeDepth(minBox) / shapeDepth(startShape);
      return Math.max(minBox.height / startShape.height, shapeWidth(minBox) / shapeWidth(startShape), depthRatio);
    }
    const braillePlate = startShape.kind === "braille" && startShape.braillePlate !== false && !startShape.importedMesh && !startShape.cadBrep && !startShape.groupedShapes?.length;
    if (isParametricEgg(startShape)) {
      const nowOwn = eggSize(startShape);
      const minOwn = eggSize({ ...startShape, eggWidth: MIN_SHAPE_SIZE, eggHeight: MIN_SHAPE_SIZE });
      return Math.max(minOwn.width / Math.max(MIN_SHAPE_SIZE, nowOwn.width), minOwn.height / Math.max(MIN_SHAPE_SIZE, nowOwn.height));
    }
    if (isParametricTurningKnob(startShape)) {
      const minKnob = turningKnobScaledPatch(startShape, 0.001, 0.001, 0.001);
      return Math.max((minKnob.height ?? startShape.height) / startShape.height, (minKnob.width ?? shapeWidth(startShape)) / shapeWidth(startShape), (minKnob.depth ?? shapeDepth(startShape)) / shapeDepth(startShape));
    }
    if (isParametricShelfConnector(startShape)) {
      const minSc = shelfConnectorSizedPatch(startShape, { width: MIN_SHAPE_SIZE, depth: MIN_SHAPE_SIZE, height: MIN_SHAPE_SIZE });
      // A straight one has a fixed depth, which holds nothing back.
      const depthRatio = startShape.shelfConnectorType === "straight" ? 0 : (minSc.depth ?? shapeDepth(startShape)) / shapeDepth(startShape);
      return Math.max((minSc.height ?? startShape.height) / startShape.height, (minSc.width ?? shapeWidth(startShape)) / shapeWidth(startShape), depthRatio);
    }
    if (isParametricPipeFitting(startShape)) {
      const minPf = pipeFittingSizedPatch(startShape, { width: MIN_SHAPE_SIZE, depth: MIN_SHAPE_SIZE, height: MIN_SHAPE_SIZE });
      // Depth is fixed (outer diameter) and holds nothing back; a coupler's width is fixed too.
      const widthRatio = startShape.pipeFittingType === "coupler" ? 0 : (minPf.width ?? shapeWidth(startShape)) / shapeWidth(startShape);
      return Math.max((minPf.height ?? startShape.height) / startShape.height, widthRatio);
    }
    if (isParametricThread(startShape)) {
      const minThread = threadFootprintPatch({ ...startShape, width: MIN_SHAPE_SIZE, depth: MIN_SHAPE_SIZE });
      return Math.max(MIN_SHAPE_SIZE / startShape.height, minThread.width / shapeWidth(startShape), minThread.depth / shapeDepth(startShape));
    }
    if (startShape.kind !== "pulley" && startShape.kind !== "bearing" && startShape.kind !== "gridfinity" && !braillePlate && !isParametricBrick(startShape)) return 0;
    const small = { width: MIN_SHAPE_SIZE, depth: MIN_SHAPE_SIZE, height: MIN_SHAPE_SIZE };
    const size = startShape.kind === "pulley"
      ? pulleyFootprint({ ...startShape, ...pulleyFromSize(startShape, small) })
      : startShape.kind === "bearing"
        ? bearingFootprint({ ...startShape, ...bearingFromSize(startShape, small) })
        : braillePlate
          ? brailleLayout({ ...startShape, ...brailleFromSize(startShape, small) })
          : isParametricBrick(startShape)
            ? brickSizedPatch(startShape, small)
            : gridfinityFootprintPatch({ ...startShape, ...small });
    return Math.max((size.height ?? startShape.height) / startShape.height, (size.width ?? shapeWidth(startShape)) / shapeWidth(startShape), (size.depth ?? shapeDepth(startShape)) / shapeDepth(startShape));
  }));
  const factor = clamp(scale, Math.min(1, Math.max(least, MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, smallest))), Math.max(1, largest));
  // The middle of the face that stays where it is: everything grows away from it. A body whose height runs along the
  // plate (a cylinder on its side) keeps its bottom instead, as with a corner handle. Several on a wall grow from it.
  const anchor = frame.center.clone().addScaledVector(frame.yAxis, (resizingFromBottom ? frame.max.y : frame.min.y));
  const up = frame.yAxis.clone().normalize();
  if (frame.singleShape && Math.abs(up.y) < 0.01) anchor.y = selectionWorldYBounds(frame).min;
  // A single axis-aligned parametric egg scales its own width and height equally from the dragged height so fixed
  // halves spacing and neck length never skew its proportions or drift off the handle.
  if (items.length === 1 && isParametricEgg(items[0].startShape)) {
    const item = items[0];
    const startShape = item.startShape;
    const own = ownMeasureAlong(startShape, frame.yAxis);
    if (own) {
      const beforeOwn = eggSize(startShape);
      const minOwn = eggSize({ ...startShape, eggWidth: MIN_SHAPE_SIZE, eggHeight: MIN_SHAPE_SIZE });
      const maxOwn = eggSize({ ...startShape, eggWidth: MAX_EGG_SIZE, eggHeight: MAX_EGG_SIZE });
      const minOwnScale = Math.min(1, Math.max(minOwn.width / Math.max(MIN_SHAPE_SIZE, beforeOwn.width), minOwn.height / Math.max(MIN_SHAPE_SIZE, beforeOwn.height)));
      const limitForAxis = (axis: "width" | "depth" | "height") => (axis === own ? maxHeight : maxAcross);
      const maxEggWByWidth = eggHasHalves(startShape)
        ? eggFromSize(startShape, { width: limitForAxis("width") }).eggWidth
        : limitForAxis("width");
      const maxEggW = Math.min(maxOwn.width, limitForAxis("depth"), maxEggWByWidth);
      const maxEggH = Math.min(maxOwn.height, eggFromSize(startShape, { height: limitForAxis("height") }).eggHeight);
      const maxOwnScale = Math.max(1, Math.min(maxEggW / Math.max(MIN_SHAPE_SIZE, beforeOwn.width), maxEggH / Math.max(MIN_SHAPE_SIZE, beforeOwn.height)));
      const absTarget = Math.max(MIN_SHAPE_SIZE, Math.abs(nextFrameHeight));
      const askedOwn = own === "height"
        ? eggFromSize(startShape, { height: absTarget }).eggHeight / Math.max(MIN_SHAPE_SIZE, beforeOwn.height)
        : own === "depth"
          ? absTarget / Math.max(MIN_SHAPE_SIZE, beforeOwn.width)
          : eggFromSize(startShape, { width: absTarget }).eggWidth / Math.max(MIN_SHAPE_SIZE, beforeOwn.width);
      const ownScale = clamp(askedOwn, minOwnScale, maxOwnScale);
      const eggPatch = eggScaledPatch(startShape, ownScale);
      const nextAxisExtent = own === "height" ? eggPatch.height! : own === "depth" ? eggPatch.depth! : eggPatch.width!;
      const axisFactor = nextAxisExtent / Math.max(MIN_SHAPE_SIZE, frame.height);
      const center = anchor.clone().add(item.startCenter.clone().sub(anchor).multiplyScalar(axisFactor));
      let patch: Partial<WorkplaneShape> = {
        ...eggPatch,
        x: cleanNearZero(center.x, 0.0005),
        z: cleanNearZero(center.z, 0.0005),
        elevation: cleanNearZero(clamp(center.y - eggPatch.height! / 2, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
      };
      if (Math.abs(up.y) < 0.01) {
        const startBottom = worldBoxOfShapes([startShape]).min.y;
        const delta = anchor.y + (startBottom - anchor.y) * axisFactor - worldBoxOfShapes([builtDraft(startShape, patch)]).min.y;
        patch.elevation = cleanNearZero(clamp((patch.elevation ?? 0) + delta, MIN_ELEVATION, MAX_ELEVATION), 0.0005);
      }
      if (nextFrameHeight < 0) {
        const across = up.clone().multiplyScalar(-2 * center.clone().sub(anchor).dot(up));
        patch = {
          ...patch,
          x: cleanNearZero((patch.x ?? startShape.x) + across.x, 0.0005),
          z: cleanNearZero((patch.z ?? startShape.z) + across.z, 0.0005),
          elevation: cleanNearZero(clamp((patch.elevation ?? 0) + across.y, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
        };
      }
      return [{ id: item.id, patch }, ...companions.map((entry) => grown(entry, axisFactor))];
    }
  }
  return [...items, ...companions].map((item) => grown(item, factor));

  function grown(item: TransformDragItem, factor: number): { id: string; patch: Partial<WorkplaneShape> } {
    const center = anchor.clone().add(item.startCenter.clone().sub(anchor).multiplyScalar(factor));
    const sized = (size: number) => Math.round(Math.max(MIN_SHAPE_SIZE, size) * 1e6) / 1e6;
    const patch = turnedItemScalePatch(item.startShape, frame, factor, factor, factor, center, anchor.dot(heightHoldAxis(frame)), sized);
    const standsOnFrame = !frame.singleShape || frame.singleShape.id === item.id || Math.abs(up.y) > 0.999 || Math.abs(up.dot(workplaneNormal(workplane))) > 0.999;
    if (isParametricBrick(item.startShape) && (Math.abs(up.y) > 0.999 || standsOnFrame)) {
      const own = ownMeasureAlong(item.startShape, frame.yAxis);
      const ownCurrent = own ? ownAxisSize(item.startShape, own) : frame.height;
      const askedOwn = Math.abs(ownCurrent - frame.height) < 1e-4 ? Math.abs(nextFrameHeight) : ownCurrent * (Math.abs(nextFrameHeight) / Math.max(MIN_SHAPE_SIZE, frame.height));
      const leastOwn = own ? brickSizeAlong(item.startShape, own, MIN_SHAPE_SIZE) : frame.height * factor;
      const flipped = nextFrameHeight < 0 && askedOwn >= leastOwn - 1e-6;
      if (Math.abs(up.y) > 0.999) {
        const startBox = worldBoxOfShapes([item.startShape]);
        const builtBox = worldBoxOfShapes([builtDraft(item.startShape, patch)]);
        const anchorIsTop = up.y > 0 ? resizingFromBottom : !resizingFromBottom;
        let deltaY = 0;
        if (anchorIsTop && !flipped) {
          const wantedTop = anchor.y + (startBox.max.y - anchor.y) * factor;
          deltaY = wantedTop - builtBox.max.y;
        } else if (!anchorIsTop && !flipped) {
          const wantedBottom = anchor.y + (startBox.min.y - anchor.y) * factor;
          deltaY = wantedBottom - builtBox.min.y;
        } else if (!anchorIsTop && flipped) {
          const wantedTop = anchor.y - (startBox.min.y - anchor.y) * factor;
          deltaY = wantedTop - builtBox.max.y;
        } else {
          const wantedBottom = anchor.y + (anchor.y - startBox.max.y) * factor;
          deltaY = wantedBottom - builtBox.min.y;
        }
        if (Math.abs(deltaY) > 1e-9) {
          patch.elevation = cleanNearZero(clamp((patch.elevation ?? 0) + deltaY, MIN_ELEVATION, MAX_ELEVATION), 0.0005);
        }
        return { id: item.id, patch };
      }
      const before = measuredShapesExtent([item.startShape], up, up, up, WORLD_ORIGIN);
      const built = measuredShapesExtent([builtDraft(item.startShape, patch)], up, up, up, WORLD_ORIGIN);
      const anchorAlong = anchor.dot(up);
      const wanted = anchorAlong + ((resizingFromBottom ? before.max.x : before.min.x) - anchorAlong) * (flipped ? -factor : factor);
      const face = resizingFromBottom !== flipped ? built.max.x : built.min.x;
      const delta = wanted - face;
      if (Math.abs(delta) > 1e-9) {
        patch.x = cleanNearZero((patch.x ?? item.startShape.x) + up.x * delta, 0.0005);
        patch.z = cleanNearZero((patch.z ?? item.startShape.z) + up.z * delta, 0.0005);
        patch.elevation = cleanNearZero(clamp((patch.elevation ?? 0) + up.y * delta, MIN_ELEVATION, MAX_ELEVATION), 0.0005);
      }
      return { id: item.id, patch };
    }
    if (nextFrameHeight < 0) {
      // Dragged past the face that stays: the body stands on the other side of it, as without the switch.
      const across = up.clone().multiplyScalar(-2 * center.clone().sub(anchor).dot(up));
      patch.x = cleanNearZero((patch.x ?? item.startShape.x) + across.x, 0.0005);
      patch.z = cleanNearZero((patch.z ?? item.startShape.z) + across.z, 0.0005);
      patch.elevation = cleanNearZero(clamp((patch.elevation ?? 0) + across.y, MIN_ELEVATION, MAX_ELEVATION), 0.0005);
    }
    // Bodies whose built extent along the frame normal differs from `factor` (egg halves with fixed neck,
    // quantized openGrid cells, lying SKADIS holders with fixed hooks, quantized pulley teeth): hold the opposite face
    // along the frame normal on the plate as on walls and slopes.
    const needsNormalFaceAnchor = (isParametricEgg(item.startShape) && eggHasHalves(item.startShape))
      || isParametricClampedSkadis(item.startShape)
      || item.startShape.kind === "pulley"
      || isParametricThread(item.startShape)
      || isParametricTurningKnob(item.startShape)
      || isParametricShelfConnector(item.startShape);
    if (needsNormalFaceAnchor && standsOnFrame) {
      const past = nextFrameHeight < 0;
      const before = measuredShapesExtent([item.startShape], up, up, up, WORLD_ORIGIN);
      const built = measuredShapesExtent([builtDraft(item.startShape, patch)], up, up, up, WORLD_ORIGIN);
      const anchorAlong = anchor.dot(up);
      const wanted = anchorAlong + ((resizingFromBottom ? before.max.x : before.min.x) - anchorAlong) * (past ? -factor : factor);
      const face = resizingFromBottom !== past ? built.max.x : built.min.x;
      const delta = wanted - face;
      if (Math.abs(delta) > 1e-9) {
        patch.x = cleanNearZero((patch.x ?? item.startShape.x) + up.x * delta, 0.0005);
        patch.z = cleanNearZero((patch.z ?? item.startShape.z) + up.z * delta, 0.0005);
        patch.elevation = cleanNearZero(clamp((patch.elevation ?? 0) + up.y * delta, MIN_ELEVATION, MAX_ELEVATION), 0.0005);
      }
    }
    return { id: item.id, patch: hingeScaledPatch(item.startShape, patch) };
  }
}

export function axisScaleMatrix(axis: THREE.Vector3, scale: number, anchor: number) {
  const normal = axis.clone().normalize();
  const factor = scale - 1;
  const translation = normal.clone().multiplyScalar((1 - scale) * anchor);
  return new THREE.Matrix4().set(
    1 + factor * normal.x * normal.x,
    factor * normal.x * normal.y,
    factor * normal.x * normal.z,
    translation.x,
    factor * normal.y * normal.x,
    1 + factor * normal.y * normal.y,
    factor * normal.y * normal.z,
    translation.y,
    factor * normal.z * normal.x,
    factor * normal.z * normal.y,
    1 + factor * normal.z * normal.z,
    translation.z,
    0, 0, 0, 1,
  );
}

export function resizeImportedShapeAlongFrameNormal(
  shape: WorkplaneShape,
  frame: SelectionFrame,
  nextFrameHeight: number,
  resizingFromBottom: boolean,
): Partial<WorkplaneShape> | null {
  if (!shape.importedMesh?.positions.length) {
    return null;
  }
  // Zieht der Griff entlang einer eigenen Achse des Koerpers, reicht das Mass
  // dieser Achse, und die Drehung bleibt. Einbacken wuerde sie auf 0 setzen -
  // ein Skizzenkoerper landete dann beim Bearbeiten auf der Grundebene
  // (Forum 617212).
  if (directionIsOwnShapeAxis(shape, frame.yAxis)) {
    return null;
  }

  const positions = resizedImportedMeshPositions(shape);
  const scale = nextFrameHeight / Math.max(MIN_SHAPE_SIZE, frame.height);
  const axis = frame.yAxis.clone().normalize();
  const anchorLocal = resizingFromBottom ? frame.max.y : frame.min.y;
  const anchorWorld = frame.center.dot(axis) + anchorLocal;
  const deformation = axisScaleMatrix(axis, scale, anchorWorld);
  const shapeCenterWorld = shapeCenter(shape);
  const quaternion = quaternionForShape(shape);
  const worldPositions: number[] = [];
  const point = new THREE.Vector3();
  const min = new THREE.Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const max = new THREE.Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);

  // The mirror is baked in with the turn (it sits between the turn and the mesh, as the view draws it); an odd
  // number of mirrored axes turns the triangles inside out, so their second and third corners swap.
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  for (let index = 0; index + 2 < positions.length; index += 3) {
    point
      .set(positions[index] * mirrorX, (positions[index + 1] - shape.height / 2) * mirrorY, positions[index + 2] * mirrorZ)
      .applyQuaternion(quaternion)
      .add(shapeCenterWorld)
      .applyMatrix4(deformation);
    worldPositions.push(point.x, point.y, point.z);
    min.min(point);
    max.max(point);
  }

  if (![min.x, min.y, min.z, max.x, max.y, max.z].every(Number.isFinite)) {
    return null;
  }
  if (mirroredAxisCount(shape) % 2 === 1) {
    for (let start = 0; start + 8 < worldPositions.length; start += 9) {
      for (let axis = 0; axis < 3; axis += 1) {
        const second = worldPositions[start + 3 + axis];
        worldPositions[start + 3 + axis] = worldPositions[start + 6 + axis];
        worldPositions[start + 6 + axis] = second;
      }
    }
  }

  const centerX = (min.x + max.x) / 2;
  const centerZ = (min.z + max.z) / 2;
  const width = Math.max(MIN_SHAPE_SIZE, max.x - min.x);
  const height = Math.max(MIN_SHAPE_SIZE, max.y - min.y);
  const depth = Math.max(MIN_SHAPE_SIZE, max.z - min.z);
  const localPositions = worldPositions.map((value, index) => {
    if (index % 3 === 0) return value - centerX;
    if (index % 3 === 1) return value - min.y;
    return value - centerZ;
  });
  const primitive = cadModifierPrimitiveForBakedShape(shape);
  const primitiveTransform = primitive
    ? deformation.clone().multiply(cadTransformToMatrix(primitive.transform))
    : null;
  const cadPrimitiveFrame = primitive && primitiveTransform
    ? {
        kind: primitive.kind,
        width: primitive.width,
        depth: primitive.depth,
        height: primitive.height,
        ...(primitive.kind === "cylinder" ? { radius: primitive.radius } : {}),
        ...(primitive.kind === "cone" ? { baseRadius: primitive.baseRadius, topRadius: primitive.topRadius } : {}),
        ...(primitive.kind === "box" && primitive.frame ? { boxFrame: primitive.frame } : {}),
        ...(primitive.kind === "torus" ? {
          majorRadius: primitive.majorRadius,
          minorRadius: primitive.minorRadius,
          ...(primitive.sectionAngle !== undefined ? { sectionAngle: primitive.sectionAngle } : {}),
          ...(primitive.ringAngle !== undefined ? { ringAngle: primitive.ringAngle } : {}),
          ...(primitive.cavityRadius !== undefined ? { cavityRadius: primitive.cavityRadius } : {}),
        } : {}),
        frame: {
          x: centerX,
          z: centerZ,
          elevation: min.y,
          width,
          depth,
          height,
          sourceTransform: cadTransformFromMatrix(primitiveTransform),
        },
      }
    : undefined;

  return {
    kind: "mesh",
    x: cleanNearZero(centerX, 0.0005),
    z: cleanNearZero(centerZ, 0.0005),
    elevation: cleanNearZero(min.y, 0.0005),
    width,
    depth,
    height,
    size: Math.max(width, depth),
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    mirrorX: undefined,
    mirrorY: undefined,
    mirrorZ: undefined,
    importedMesh: {
      positions: localPositions,
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
      triangleCount: Math.floor(localPositions.length / 9),
      sourceFormat: "json",
    },
    cadPrimitiveFrame,
    cadBrep: undefined,
    cadBrepFrame: undefined,
    cadDisplayEdges: undefined,
    cadDisplayEdgesVersion: undefined,
    edgeTreatments: undefined,
    edgeTreatmentHistory: undefined,
    edgeResizeMode: undefined,
    // Schraeg gestreckt passt die Skizze nicht mehr zum Koerper, und ihre
    // Ebene ist mit der Drehung weg: "Skizze bearbeiten" baute sonst einen
    // flach liegenden Koerper ohne die Streckung.
    sketchProfile: undefined,
    sketchOperation: undefined,
    sketchRevolve: undefined,
    // A group stretched aslant is a mesh now: its parts, unstretched, would come back on opening it.
    groupedShapes: undefined,
    groupOperation: undefined,
    groupedBaseWidth: undefined,
    groupedBaseDepth: undefined,
    groupedBaseHeight: undefined,
    groupResize: undefined,
    energyChain: undefined,
    energyChainPart: undefined,
  };
}

function ownAxisSize(shape: WorkplaneShape, axis: "width" | "height" | "depth") {
  return axis === "width" ? shapeWidth(shape) : axis === "depth" ? shapeDepth(shape) : shape.height;
}

function mappedParametricFrameHeight(
  frame: SelectionFrame,
  ownCurrent: number,
  nextFrameHeight: number,
  quantizeOwn: (askedOwn: number) => number,
  leastOwn?: () => number,
) {
  const absFrameHeight = Math.abs(nextFrameHeight);
  const isWholeFrame = Math.abs(ownCurrent - frame.height) < 1e-4;
  const askedOwn = isWholeFrame ? absFrameHeight : ownCurrent * (absFrameHeight / Math.max(MIN_SHAPE_SIZE, frame.height));
  const keptOwn = quantizeOwn(askedOwn);
  const mappedAbs = isWholeFrame ? keptOwn : keptOwn * (frame.height / Math.max(MIN_SHAPE_SIZE, ownCurrent));
  // Only flip past the opposite face once the drag reaches at least the part's least size;
  // smaller negative values stop at the least size on the original side (6cf61dfcb / GP24-03).
  if (nextFrameHeight < 0) {
    const threshold = leastOwn ? leastOwn() : quantizeOwn(MIN_SHAPE_SIZE);
    if (absFrameHeight >= threshold - 1e-6) return -mappedAbs;
  }
  return mappedAbs;
}

export function resizeShapeAlongFrameNormal(
  shape: WorkplaneShape,
  frame: SelectionFrame,
  nextFrameHeight: number,
  resizingFromBottom: boolean,
  /** The body is sized on its own, not in a selection or a group that is stretched. */
  alone = false,
): Partial<WorkplaneShape> {
  // A GT2/V/round pulley (Discussion #1319) keeps its belt/groove width and discrete teeth diameter before anchoring.
  if (shape.kind === "pulley") {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own === "height") {
      const mapped = mappedParametricFrameHeight(
        frame,
        shape.height,
        nextFrameHeight,
        (asked) => pulleyFootprint({ ...shape, ...pulleyFromSize(shape, { height: asked }) }).height,
      );
      return pulleySizedPatch(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom));
    }
    if (own === "width" || own === "depth") {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => pulleyFootprint({ ...shape, ...pulleyFromSize(shape, { width: asked }) }).width,
      );
      return pulleySizedPatch(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom));
    }
  }
  // A bearing (Discussion #2894) keeps its axial width and outer diameter within limits before anchoring.
  if (shape.kind === "bearing") {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own === "height") {
      const mapped = mappedParametricFrameHeight(
        frame,
        shape.height,
        nextFrameHeight,
        (asked) => bearingFootprint({ ...shape, ...bearingFromSize(shape, { height: asked }) }).height,
      );
      return pulleySizedPatch(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom));
    }
    if (own === "width" || own === "depth") {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => bearingFootprint({ ...shape, ...bearingFromSize(shape, { width: asked }) }).width,
      );
      return pulleySizedPatch(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom));
    }
  }
  // A latch keeps its pins and sockets round: width and height drive latchWidth/latchSpacing while depth stays fixed.
  if (isParametricLatch(shape)) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own === "depth") return {};
    if (own) {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => latchFromSize(shape, { [own]: asked })[own],
        () => latchFromSize(shape, { [own]: MIN_SHAPE_SIZE })[own],
      );
      return sizedPatchKeepingBase(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom), own !== "height");
    }
  }
  // An egg (Discussion #3018) keeps its own width and height within what its halves need before anchoring.
  if (isParametricEgg(shape)) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own) {
      const mapped = mappedParametricFrameHeight(frame, ownAxisSize(shape, own), nextFrameHeight, (asked) => eggSizeAlong(shape, own, asked));
      return pulleySizedPatch(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom));
    }
  }
  // A building brick rounds along whichever of its own axes runs along the frame normal (plates when standing or
  // upside down, studs when lying on its side), using mappedParametricFrameHeight for multi-selection scaling and
  // GP24-03 negative flip clamping.
  if (isParametricBrick(shape)) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own) {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => brickSizeAlong(shape, own, asked),
      );
      return sizedPatchKeepingBase(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom));
    }
  }
  // Braille clamps along whichever of its own axes runs along the frame normal (plate thickness when standing up, plate width/depth when mounted on a side).
  if (shape.kind === "braille" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own) {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => brailleSizeAlong(shape, own, asked),
      );
      return pulleySizedPatch(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom));
    }
  }
  // A turning knob and a shelf connector clamp/couple their dimensions along whichever axis runs along the frame normal.
  if (isParametricTurningKnob(shape)) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own) {
      let fittedPatch: Partial<WorkplaneShape> = {};
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => {
          fittedPatch = turningKnobSizedPatch(shape, { [own]: asked });
          return (fittedPatch[own] as number | undefined) ?? asked;
        },
        () => (turningKnobSizedPatch(shape, { [own]: MIN_SHAPE_SIZE })[own] as number | undefined) ?? MIN_SHAPE_SIZE,
      );
      const box = resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom);
      return { ...box, ...fittedPatch };
    }
  }
  if (isParametricShelfConnector(shape)) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own) {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => shelfConnectorSizedPatch(shape, { [own]: asked })[own] ?? asked,
      );
      return sizedPatchKeepingBase(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom), own !== "height");
    }
  }
  if (isParametricPipeFitting(shape)) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own) {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => pipeFittingSizedPatch(shape, { [own]: asked })[own] ?? asked,
      );
      return sizedPatchKeepingBase(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom), own !== "height");
    }
  }
  if ((shape.kind === "tube" || shape.kind === "ring") && tubeHasActiveBell(shape)) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own) {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => (tubeBellSizedPatch(shape, { [own]: asked })[own] as number | undefined) ?? asked,
        () => (tubeBellSizedPatch(shape, { [own]: MIN_SHAPE_SIZE })[own] as number | undefined) ?? MIN_SHAPE_SIZE,
      );
      return pulleySizedPatch(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom, alone));
    }
  }
  if (isParametricThread(shape)) {
    const own = ownMeasureAlong(shape, frame.yAxis);
    if (own === "width" || own === "depth") {
      const mapped = mappedParametricFrameHeight(
        frame,
        ownAxisSize(shape, own),
        nextFrameHeight,
        (asked) => {
          const factor = asked / Math.max(MIN_SHAPE_SIZE, ownAxisSize(shape, own));
          return threadFootprintPatch({ ...shape, width: shapeWidth(shape) * factor, depth: shapeDepth(shape) * factor })[own];
        },
      );
      return sizedPatchKeepingBase(shape, resizeShapeAlongFrameNormalBox(shape, frame, mapped, resizingFromBottom, alone));
    }
  }
  return sizedPatchKeepingBase(shape, resizeShapeAlongFrameNormalBox(shape, frame, nextFrameHeight, resizingFromBottom, alone));
}

function resizeShapeAlongFrameNormalBox(
  shape: WorkplaneShape,
  frame: SelectionFrame,
  nextFrameHeight: number,
  resizingFromBottom: boolean,
  alone = false,
): Partial<WorkplaneShape> {
  // A body made of a mesh keeps a positive height; past the other face it stops at the smallest size.
  const importedPatch = resizeImportedShapeAlongFrameNormal(shape, frame, Math.max(MIN_SHAPE_SIZE, nextFrameHeight), resizingFromBottom);
  if (importedPatch) {
    return importedPatch;
  }

  // A pipe clamp keeps its width and depth whichever way it lies: the handle along one of them changes nothing, or the
  // middle moved for a size canonicalizeShape puts back and the clamp rose off the plate (Antigravity, round 32).
  const pipeClampMeasure = isParametricPipeClamp(shape) ? ownMeasureAlong(shape, frame.yAxis) : null;
  if (pipeClampMeasure === "width" || pipeClampMeasure === "depth") return {};
  // A lithophane lying on its back is as thick as its settings say.
  if (isParametricLithophane(shape) && keepsOwnDepth(shape) && ownMeasureAlong(shape, frame.yAxis) === "depth") return {};
  // A Gridfinity bin is whole height/grid units (a tray's height is free): the size along the dragged axis is rounded
  // before the fixed face is kept, preserving negative sign when flipped past the opposite face (GP24-03).
  // A pipe clamp's height never drops below what its screw hole and pockets need (Discussion #2523), turned or not.
  // Clamped Wall-System parts (board, openGrid, bin, cup, rail, label, joiners) likewise stop at canonicalizeShape's box.
  const ownAxis = shape.kind === "gridfinity" || isParametricClampedSkadis(shape) ? ownMeasureAlong(shape, frame.yAxis) : null;
  let frameHeight = nextFrameHeight;
  if (shape.kind === "gridfinity" && ownAxis) {
    frameHeight = mappedParametricFrameHeight(
      frame,
      ownAxisSize(shape, ownAxis),
      nextFrameHeight,
      (asked) => gridfinityFootprintPatch({ ...shape, [ownAxis]: asked })[ownAxis],
    );
  } else if (pipeClampMeasure === "height") {
    let minHeight = 0;
    frameHeight = mappedParametricFrameHeight(
      frame,
      shape.height,
      nextFrameHeight,
      (asked) => {
        const plan = pipeClampPlan({ ...shape, height: asked });
        minHeight = plan.minHeight;
        return plan.height;
      },
      () => minHeight,
    );
  } else if (isParametricClampedSkadis(shape) && ownAxis) {
    frameHeight = mappedParametricFrameHeight(
      frame,
      ownAxisSize(shape, ownAxis),
      nextFrameHeight,
      (asked) => ownAxisSize(canonicalizeShape({ ...shape, [ownAxis]: asked }), ownAxis),
    );
  }
  // Negative past the other face: the centre crosses the fixed face, the sizes stay positive.
  const scale = frameHeight / Math.max(MIN_SHAPE_SIZE, frame.height);
  const currentCenter = shapeCenter(shape);
  const currentCenterLocalY = frameLocalPoint(frame, currentCenter).y;
  const anchorLocal = resizingFromBottom ? frame.max.y : frame.min.y;
  const nextCenterLocalY = anchorLocal + (currentCenterLocalY - anchorLocal) * scale;
  const nextCenter = currentCenter.clone().addScaledVector(frame.yAxis, nextCenterLocalY - currentCenterLocalY);
  const quaternion = quaternionForShape(shape);
  const localAxes = [
    { axis: "width" as const, vector: new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion) },
    { axis: "height" as const, vector: new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion) },
    { axis: "depth" as const, vector: new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion) },
  ];
  const dimensionAxis = localAxes.reduce((best, candidate) =>
    Math.abs(candidate.vector.dot(frame.yAxis)) > Math.abs(best.vector.dot(frame.yAxis)) ? candidate : best,
  );
  const patch: Partial<WorkplaneShape> = {
    x: cleanNearZero(nextCenter.x, 0.0005),
    z: cleanNearZero(nextCenter.z, 0.0005),
  };
  // A body lying on its side (Discussion #1838): the height handle pulls one of its sideways measures. A round body
  // keeps its diameter round, and a cone, a star or a tapered body the settings that follow its width and length.
  // Not only alone: in a selection with others the frame is not the lying body's own, but its axis is still sideways.
  if (dimensionAxis.axis !== "height") {
    const round = keepsRoundFootprint(shape) || (alone && staysRoundWhenSized(shape)) || isParametricThread(shape);
    let scaleX = dimensionAxis.axis === "width" || round ? Math.abs(scale) : 1;
    let scaleZ = dimensionAxis.axis === "depth" || round ? Math.abs(scale) : 1;
    // One stored as an oval becomes round at the measure that is pulled (threads keep their own aspect ratio).
    if (round && !isParametricThread(shape) && isOvalFootprint(shape) && Math.abs(Math.abs(scale) - 1) > 1e-9) [scaleX, scaleZ] = scalesToRound(shape, dimensionAxis.axis, Math.abs(scale));
    // The frame is measured from the turned body: without rounding a height of 21 came out as 20.999999999999993.
    const tidy = (value: number) => Math.round(value * 1e6) / 1e6;
    const sized = scaledHorizontalShapePatch(shape, scaleX, scaleZ);
    return {
      ...patch,
      ...sized,
      ...(typeof sized.width === "number" ? { width: tidy(sized.width) } : {}),
      ...(typeof sized.depth === "number" ? { depth: tidy(sized.depth) } : {}),
      ...(typeof sized.size === "number" ? { size: tidy(sized.size) } : {}),
      elevation: cleanNearZero(tidy(nextCenter.y - shape.height / 2), 0.0005),
    };
  }
  patch.height = Math.max(MIN_SHAPE_SIZE, shape.height * Math.abs(scale));
  Object.assign(patch, boxFrameHeightFollowerPatch(shape, patch.height));
  patch.elevation = cleanNearZero(nextCenter.y - patch.height / 2, 0.0005);
  return patch;
}

export function resizeSelectionFromHandle(
  transform: TransformDragState,
  point: THREE.Vector3,
  handleKey: string,
  shiftKey: boolean,
  altKey: boolean,
  step: number,
  maxSize: number,
  freeAxes: readonly ("x" | "z")[] = [],
  keepOnSides = false,
) {
  const frame = transform.selectionFrame;
  const localDelta = transform.scaleStartPoint ? frameLocalDelta(frame, transform.scaleStartPoint, point) : new THREE.Vector3();
  const signs = transform.scaleSigns ?? resizeSignsForHandle(handleKey);
  // Past the opposite side the selection keeps growing there, mirrored: its scale is negative then
  // and the bodies in it change sides with it. The mouse wheel's fine step goes on after the grid;
  // Shift+corner adds it once after proportional scaling.
  const nudge = transform.wheelNudge ?? 0;
  const axisNudge = shiftKey && signs.x && signs.z ? 0 : nudge;
  const axisResize = (current: number, delta: number, sign: number, free: boolean) => {
    if (!sign) {
      return { size: current, scale: 1, flipped: false };
    }
    // A side that snapped to another body (Discussion #1647) keeps that size off the grid.
    const grid = free ? 0 : step;
    if (altKey) {
      const size = clamp(snapDimension(Math.abs(current + sign * delta * 2), grid, MIN_SHAPE_SIZE, maxSize) + axisNudge, MIN_SHAPE_SIZE, maxSize);
      return { size, scale: size / Math.max(MIN_SHAPE_SIZE, current), flipped: false };
    }
    const rawSize = current + sign * delta;
    const size = clamp(snapDimension(Math.abs(rawSize), grid, MIN_SHAPE_SIZE, maxSize) + axisNudge, MIN_SHAPE_SIZE, maxSize);
    const flipped = rawSize < 0;
    return {
      size,
      scale: (flipped ? -size : size) / Math.max(MIN_SHAPE_SIZE, current),
      flipped,
    };
  };

  let nextX = axisResize(frame.width, localDelta.x, signs.x, freeAxes.includes("x"));
  let nextZ = axisResize(frame.depth, localDelta.z, signs.z, freeAxes.includes("z"));
  let uniformScale = 1;
  let heightFollows: ((shape: WorkplaneShape) => boolean) | undefined;
  if (shiftKey && signs.x && signs.z) {
    const scale = proportionalResizeScale(frame.width, frame.depth, nextX.size, nextZ.size);
    const minScale = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, Math.min(frame.width, frame.depth));
    const maxScale = maxSize / Math.max(MIN_SHAPE_SIZE, frame.width, frame.depth);
    const limitedScale = clamp(scale, Math.min(minScale, maxScale), maxScale);
    const snappedWidth = snapDimension(frame.width * limitedScale, step, MIN_SHAPE_SIZE, maxSize);
    const snappedDepth = snapDimension(frame.depth * limitedScale, step, MIN_SHAPE_SIZE, maxSize);
    // The wheel grows the width by its step and the depth in proportion, keeping both inside [MIN_SHAPE_SIZE, maxSize].
    const minGrow = MIN_SHAPE_SIZE / Math.max(MIN_SHAPE_SIZE, Math.min(snappedWidth, snappedDepth));
    const maxGrow = maxSize / Math.max(MIN_SHAPE_SIZE, snappedWidth, snappedDepth);
    const grown = nudge ? clamp((snappedWidth + nudge) / Math.max(MIN_SHAPE_SIZE, snappedWidth), Math.min(minGrow, maxGrow), maxGrow) : 1;
    const width = snappedWidth * grown;
    const depth = snappedDepth * grown;
    // Past the opposite corner both sides cross together.
    const flipped = nextX.flipped || nextZ.flipped;
    nextX = {
      size: width,
      scale: (flipped ? -width : width) / Math.max(MIN_SHAPE_SIZE, frame.width),
      flipped,
    };
    nextZ = {
      size: depth,
      scale: (flipped ? -depth : depth) / Math.max(MIN_SHAPE_SIZE, frame.depth),
      flipped,
    };
    // Shift on a corner keeps every proportion, height included.
    uniformScale = Math.abs(nextX.scale);
  } else if (keepOnSides && Boolean(signs.x) !== Boolean(signs.z)) {
    const dragged = signs.x ? nextX : nextZ;
    const scale = sideHandleScale(Math.abs(dragged.scale), frame.width, frame.depth, maxSize);
    const pulled = { size: clamp((signs.x ? frame.width : frame.depth) * scale, MIN_SHAPE_SIZE, maxSize), scale: dragged.flipped ? -scale : scale, flipped: dragged.flipped };
    if (signs.x) {
      nextX = pulled;
      nextZ = { size: clamp(frame.depth * scale, MIN_SHAPE_SIZE, maxSize), scale, flipped: false };
    } else {
      nextZ = pulled;
      nextX = { size: clamp(frame.width * scale, MIN_SHAPE_SIZE, maxSize), scale, flipped: false };
    }
    uniformScale = scale;
    // A text's letters keep their thickness and a pipe clamp its height, as on their own.
    heightFollows = (shape) => keepsProportionsOnAxis(shape, "height") && !isParametricPipeClamp(shape);
  }
  const heightAnchor = selectionHeightAnchor(frame, altKey ? "middle" : "low");

  const centerSigns = { x: nextX.flipped ? -signs.x : signs.x, z: nextZ.flipped ? -signs.z : signs.z };
  const nextCenter = altKey
    ? frame.center.clone()
    : resizeCenterFromAnchor(frame, transform.scaleAnchorPoint ?? resizeAnchorPointForFrame(frame, signs), centerSigns, nextX.size, nextZ.size);

  return [
    ...scaleSelectionItems(frame, transform.items, nextX, nextZ, uniformScale, nextCenter, heightAnchor, step, maxSize, heightFollows, false, uniformScale !== 1),
    ...scaleCompanions(frame, transform.companions, nextX, nextZ, uniformScale, nextCenter, heightAnchor, heightFollows, uniformScale !== 1),
  ];
}

/** The hidden bodies of a selection that is scaled: by its factors, off the grid and without a limit of their own. */
export function scaleCompanions(
  frame: SelectionFrame,
  companions: TransformDragItem[] | undefined,
  nextX: { size: number; scale: number },
  nextZ: { size: number; scale: number },
  uniformScale: number,
  nextCenter: THREE.Vector3,
  heightAnchor: number,
  heightFollows?: (shape: WorkplaneShape) => boolean,
  proportional?: boolean,
) {
  return companions?.length ? scaleSelectionItems(frame, companions, nextX, nextZ, uniformScale, nextCenter, heightAnchor, 0, Infinity, heightFollows, Boolean(frame.singleShape && shapeIsTurned(frame.singleShape)), proportional) : [];
}

/** The hidden bodies of a selection whose height is dragged. */
export function companionHeights(transform: TransformDragState, nextFrameHeight: number, resizingFromBottom: boolean) {
  return (transform.companions ?? []).map((item) => ({
    id: item.id,
    patch: resizeShapeAlongFrameNormal(item.startShape, transform.selectionFrame, nextFrameHeight, resizingFromBottom),
  }));
}

/**
 * The hidden bodies of a selection whose one visible body was pulled at a side or a corner: that body keeps to its own
 * rules (a round one stays round, a bin whole units), so they grow by what became of it, from the point that stayed.
 */
export function companionsOfLoneResize(transform: Pick<TransformDragState, "startShape" | "selectionFrame" | "companions" | "handleKey" | "scaleSigns">, patch: Partial<WorkplaneShape>, workplane?: PlacementWorkplane, keepsProportions?: boolean) {
  if (!transform.companions?.length) return [];
  const before = transform.selectionFrame;
  const after = selectionFrameForShapes([builtDraft(transform.startShape, patch)], [transform.startShape.id], workplane);
  if (!after) return [];
  const moved = after.center.clone().sub(before.center);
  const signs = transform.scaleSigns ?? resizeSignsForHandle(transform.handleKey);
  const along = (axis: THREE.Vector3, sign: number, from: number, to: number) => {
    // Past the opposite side the body stands beyond the edge that stays, and the spaces turn round with it.
    const flipped = sign !== 0 && sign * moved.dot(axis) < -from / 2 - 1e-6;
    return { size: to, scale: (flipped ? -to : to) / Math.max(MIN_SHAPE_SIZE, from) };
  };
  const upScale = after.height / Math.max(MIN_SHAPE_SIZE, before.height);
  const bottom = selectionWorldYBounds(before).min;
  // The height that stays put while the body grows from its bottom at `bottom` to the one it has now.
  const heightAnchorY = Math.abs(upScale - 1) < 1e-6 ? bottom : (selectionWorldYBounds(after).min - upScale * bottom) / (1 - upScale);
  const center = before.center.clone().addScaledVector(before.xAxis, moved.dot(before.xAxis)).addScaledVector(before.zAxis, moved.dot(before.zAxis));
  const nextX = along(before.xAxis, signs.x, before.width, after.width);
  const nextZ = along(before.zAxis, signs.z, before.depth, after.depth);
  // Only the caller knows: a shaped cylinder with an opening changes its height for its wall, without the proportions kept too.
  const proportional = keepsProportions === undefined ? undefined : keepsProportions && Math.abs(upScale - 1) > 1e-6;
  const heightFollows = keepsProportions && Boolean(signs.x) !== Boolean(signs.z)
    ? (shape: WorkplaneShape) => keepsProportionsOnAxis(shape, "height") && !isParametricPipeClamp(shape)
    : undefined;
  const patches = scaleCompanions(before, transform.companions, nextX, nextZ, upScale, center, heightAnchorY, heightFollows, proportional);
  const normal = workplaneNormal(workplane);
  // Upright or upside down their bottoms are held already, save on the underside of a part, where the workplane is above.
  if (Math.abs(before.yAxis.y) > 1 - 1e-6 && normal.y > -1 + 1e-6) return patches;
  // Flat on a wall, a slope or an underside each one is held by its measured foot there, so hidden text and pipe clamps
  // keep their thickness and split eggs stay flush. Leaning on its workplane the body has no such side: the others go by
  // their middles.
  const flat = Math.abs(before.yAxis.dot(normal)) > 1 - 1e-6;
  const axis = before.yAxis.clone().normalize().multiplyScalar(before.yAxis.dot(normal) < 0 ? -1 : 1);
  const beforeLow = before.center.dot(axis) + before.min.y;
  const afterLow = after.center.dot(axis) + after.min.y;
  const axisAnchor = Math.abs(upScale - 1) < 1e-6 ? beforeLow : (afterLow - upScale * beforeLow) / (1 - upScale);
  return patches.map(({ id, patch }, index) => {
    const { startShape, startCenter } = transform.companions![index];
    const at = frameLocalPoint(before, startCenter);
    const middle = after.center.clone()
      .addScaledVector(before.xAxis, at.x * nextX.scale)
      .addScaledVector(before.yAxis, at.y * upScale)
      .addScaledVector(before.zAxis, at.z * nextZ.scale);
    const height = builtDraft(startShape, patch).height;
    if (!flat) {
      return { id, patch: { ...patch, x: cleanNearZero(middle.x, 0.0005), z: cleanNearZero(middle.z, 0.0005), elevation: cleanNearZero(clamp(middle.y - height / 2, MIN_ELEVATION, MAX_ELEVATION), 0.0005) } };
    }
    const placed = builtDraft(startShape, { ...patch, x: middle.x, z: middle.z, elevation: middle.y - height / 2 });
    const ownHeightStays = Boolean(heightFollows && !heightFollows(startShape));
    const bottomScale = ownHeightStays && staysAtItsOffset(startShape, axis) ? 1 : upScale;
    const beforeFoot = measuredShapesExtent([startShape], axis, axis, axis, WORLD_ORIGIN).min.x;
    const builtFoot = measuredShapesExtent([placed], axis, axis, axis, WORLD_ORIGIN).min.x;
    const wantedFoot = axisAnchor + (beforeFoot - axisAnchor) * bottomScale;
    const finalCenter = middle.clone().addScaledVector(axis, wantedFoot - builtFoot);
    return {
      id,
      patch: {
        ...patch,
        x: cleanNearZero(finalCenter.x, 0.0005),
        z: cleanNearZero(finalCenter.z, 0.0005),
        elevation: cleanNearZero(clamp(finalCenter.y - height / 2, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
      },
    };
  });
}

/** The same where the one visible body took a typed size, which holds an edge or its middle as its own rules say. */
export function companionsOfTypedSize(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, companions: TransformDragItem[], workplane?: PlacementWorkplane, keepsProportions?: boolean) {
  const before = companions.length ? selectionFrameForShapes([shape], [shape.id], workplane) : null;
  const after = before && selectionFrameForShapes([builtDraft(shape, patch)], [shape.id], workplane);
  // The body took the number as the size it has: nothing grows.
  if (!before || !after || (["width", "height", "depth"] as const).every((side) => Math.abs(after[side] - before[side]) < 1e-6)) return [];
  const transform = { startShape: shape, selectionFrame: before, companions, handleKey: "", scaleSigns: { x: 0, z: 0 } };
  return companionsOfLoneResize(transform, patch, workplane, keepsProportions);
}

/** Every body of a selection scaled with its frame: the sizes and the spaces between them grow alike. */
export function scaleSelectionItems(
  frame: SelectionFrame,
  items: TransformDragItem[],
  nextX: { size: number; scale: number },
  nextZ: { size: number; scale: number },
  uniformScale: number,
  nextCenter: THREE.Vector3,
  /** As selectionHeightAnchor gives it. */
  heightAnchor: number,
  step: number,
  maxSize: number,
  heightFollows?: (shape: WorkplaneShape) => boolean,
  /** The frame is that of one body and may be turned: a body that is not turned lies askew to it as well. */
  ownFrame = false,
  /** The proportions are kept, though the grid may round width and depth a little apart: the measures inside a body follow. */
  proportional = isUniformStretch(Math.abs(nextX.scale), Math.abs(nextZ.scale), uniformScale),
) {
  return items.map((item) => {
    const ownHeightStays = Boolean(heightFollows && !heightFollows(item.startShape));
    const itemUniformScale = ownHeightStays ? 1 : uniformScale;
    const localCenter = frameLocalPoint(frame, item.startCenter);
    const nextItemCenter = nextCenter
      .clone()
      .add(frame.xAxis.clone().multiplyScalar(localCenter.x * nextX.scale))
      .add(frame.yAxis.clone().multiplyScalar(localCenter.y))
      .add(frame.zAxis.clone().multiplyScalar(localCenter.z * nextZ.scale));
    // Only the selection as a whole lies on the grid. A body of several is not snapped on its own: each would round
    // to a different factor and the layers of an imported drawing no longer fitted into one another (Discussion #1416).
    const sized = (size: number) => (items.length === 1 ? snapDimension(size, step, MIN_SHAPE_SIZE, maxSize) : clamp(size, MIN_SHAPE_SIZE, maxSize));
    // A turned body (a cylinder laid on its side) grows along its own axes as far as the selection grows along them,
    // or the stretch along X went to its own width while its length ran along X (#1645). So does one that is not turned
    // where the selection stands on a wall or on a workplane turned on the plate: the frame's axes are not its own there.
    if (shapeIsTurned(item.startShape) || ownFrame || !frameOnWorldAxes(frame)) {
      return {
        id: item.id,
        // Turned, a text's thickness lies along another axis than the frame's height: its own is held.
        patch: hingeScaledPatch(item.startShape, turnedItemScalePatch(item.startShape, frame, Math.abs(nextX.scale), Math.abs(nextZ.scale), uniformScale, nextItemCenter, heightAnchor, sized, ownHeightStays, undefined, proportional)),
      };
    }
    if (
      isParametricEgg(item.startShape)
      && proportional
      && !ownHeightStays
      && Math.abs(itemUniformScale - 1) > 1e-9
    ) {
      const eggScaled = eggScaledPatch(item.startShape, itemUniformScale);
      const draft: Partial<WorkplaneShape> = {
        ...eggScaled,
        x: cleanNearZero(nextItemCenter.x, 0.0005),
        z: cleanNearZero(nextItemCenter.z, 0.0005),
        elevation: cleanNearZero(nextItemCenter.y - (eggScaled.height ?? item.startShape.height) / 2, 0.0005),
      };
      const startBottom = worldBoxOfShapes([item.startShape]).min.y;
      const wantedBottom = heightAnchor + (startBottom - heightAnchor) * itemUniformScale;
      const delta = wantedBottom - worldBoxOfShapes([builtDraft(item.startShape, draft)]).min.y;
      return {
        id: item.id,
        patch: { ...draft, elevation: cleanNearZero(clamp((draft.elevation ?? 0) + delta, MIN_ELEVATION, MAX_ELEVATION), 0.0005) },
      };
    }
    if (
      isParametricPipeClamp(item.startShape)
      && proportional
      && !ownHeightStays
      && Math.abs(itemUniformScale - 1) > 1e-9
    ) {
      const clampScaled = pipeClampScaledPatch(item.startShape, itemUniformScale, sized(item.startShape.height * itemUniformScale));
      const draft: Partial<WorkplaneShape> = {
        ...clampScaled,
        x: cleanNearZero(nextItemCenter.x, 0.0005),
        z: cleanNearZero(nextItemCenter.z, 0.0005),
        elevation: cleanNearZero(nextItemCenter.y - (clampScaled.height ?? item.startShape.height) / 2, 0.0005),
      };
      const startBottom = worldBoxOfShapes([item.startShape]).min.y;
      const wantedBottom = heightAnchor + (startBottom - heightAnchor) * itemUniformScale;
      const delta = wantedBottom - worldBoxOfShapes([builtDraft(item.startShape, draft)]).min.y;
      return {
        id: item.id,
        patch: { ...draft, elevation: cleanNearZero(clamp((draft.elevation ?? 0) + delta, MIN_ELEVATION, MAX_ELEVATION), 0.0005) },
      };
    }
    const width = sized(shapeWidth(item.startShape) * Math.abs(nextX.scale));
    const depth = keepsOwnDepth(item.startShape)
      ? shapeDepth(item.startShape)
      : isParametricSkadisHolder(item.startShape) && proportional
        ? sized(skadisDepthForHolder(skadisHolderDepth(shapeDepth(item.startShape), item.startShape.skadisClearance) * Math.abs(nextZ.scale), item.startShape.skadisClearance))
        : sized(shapeDepth(item.startShape) * Math.abs(nextZ.scale));
    const actualScaleX = width / Math.max(MIN_SHAPE_SIZE, shapeWidth(item.startShape));
    const actualScaleZ = depth / Math.max(MIN_SHAPE_SIZE, shapeDepth(item.startShape));
    const box: Partial<WorkplaneShape> = {
      ...scaledHorizontalShapePatch(item.startShape, actualScaleX, actualScaleZ),
      ...(proportional && !ownHeightStays ? keptProportionsPatch(item.startShape, actualScaleX, actualScaleZ, itemUniformScale) : {}),
      x: nextItemCenter.x,
      z: nextItemCenter.z,
      elevation: cleanNearZero(nextItemCenter.y - item.startShape.height / 2, 0.0005),
    };
    // A GT2 pulley (Discussion #1319) takes its new size as teeth before a Shift scale sets its belt width from them.
    // A shaped cylinder whose height is scaled below keeps its old one until then; a turning knob scaled by keptProportionsPatch is already sized.
    const patch = ((isParametricShapedCylinder(item.startShape) && Math.abs(itemUniformScale - 1) >= 1e-6) || ((item.startShape.kind === "turningKnob" || item.startShape.kind === "shelfConnector" || item.startShape.kind === "pipeFitting") && hasOwnParametricSetting(item.startShape, box))) ? box : pulleySizedPatch(item.startShape, box);
    return {
      id: item.id,
      // From the shape the drag began with, not step by step on the shape as it is (a pin held at its least size would stay small).
      patch: hingeScaledPatch(item.startShape, patchWithUniformHeightScale(item.startShape, patch, itemUniformScale, heightAnchor)),
    };
  });
}

/**
 * Whether a body keeps both sizes a corner handle pulls its sides to: not one that keeps one diameter, a thread, a
 * Gridfinity bin or a baseplate in whole units, or a text whose box can be rebuilt round its letters (only a straight,
 * stretched one fills its box), as gridfinityFootprintPatch and textFitScale decide.
 */
export function cornerKeepsBothSides(shape: WorkplaneShape) {
  // A pipe clamp keeps its width and depth (Discussion #2523), and a building brick snaps to whole studs.
  if (staysRoundWhenSized(shape) || isParametricEgg(shape) || isParametricLatch(shape) || shape.kind === "thread" || isParametricPipeClamp(shape) || isParametricBrick(shape) || ((shape.kind === "shelfConnector" || shape.kind === "pipeFitting") && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length)) return false;
  if (shape.kind === "gridfinity") {
    const type = normalizeGridfinityType(shape.gridfinityType);
    return type === "tray" || (type === "baseplate" && Boolean(normalizeGridfinityOutline(shape.gridfinityOutline)));
  }
  if (shape.kind === "text") return Boolean(shape.textStretch) && !shape.textCurved;
  return true;
}

/**
 * Where the dragged sides of a side or corner handle snap to (Discussion #1647), each on its own along its frame axis:
 * the axes are square to each other, so pulling one side does not move the other. `pull` is the pointer's way from
 * where the drag began, `shape` the body when it is resized on its own. Gives the shift to add to the pointer, the axes
 * whose size goes off the grid, and a guide for each snapped side.
 */
export function snapResizeSides(
  snaps: readonly ResizeSnapSide[],
  frame: SelectionFrame,
  signs: ResizeSigns,
  pull: THREE.Vector3 | null,
  anchorPoint: THREE.Vector3,
  altKey: boolean,
  step: number,
  maxSize: number,
  threshold: number,
  shape?: WorkplaneShape,
) {
  const factor = altKey ? 2 : 1;
  const sides = snaps.map((side) => {
    const axisVector = side.frameAxis === "x" ? frame.xAxis : frame.zAxis;
    const sign = side.frameAxis === "x" ? signs.x : signs.z;
    const current = side.frameAxis === "x" ? frame.width : frame.depth;
    const delta = pull ? pull.dot(axisVector) : 0;
    const rawSize = current + sign * delta * factor;
    const hit = sign !== 0 && rawSize > 0
      ? snapResizeEdge({ anchor: anchorPoint[side.worldAxis], direction: side.worldDirection, size: rawSize, symmetric: altKey }, side.targets, threshold, MIN_SHAPE_SIZE)
      : null;
    // On a corner the other side's guide reaches over this side where the resize lands it: on the grid unless it snapped,
    // within the size limit, past its anchor too as the body flips, and a Gridfinity tray or outlined baseplate on its own
    // within its own limits, as resizeShapeFromFrameHandle keeps it.
    const limited = snapDimension(Math.abs(hit ? hit.size : rawSize), hit ? 0 : step, MIN_SHAPE_SIZE, maxSize);
    const dimension = side.frameAxis === "x" ? "width" : "depth";
    const kept = shape?.kind === "gridfinity" ? gridfinityFootprintPatch({ ...shape, [dimension]: limited })[dimension] : limited;
    const size = (rawSize < 0 ? -1 : 1) * kept;
    return { side, axisVector, hit, size, along: hit ? (hit.size - current) / (sign * factor) - delta : 0 };
  });
  const shift = new THREE.Vector3();
  const freeAxes: ("x" | "z")[] = [];
  const guides: ObjectSnapGuide[] = [];
  for (const { side, axisVector, hit, along } of sides) {
    if (!hit) continue;
    shift.addScaledVector(axisVector, along);
    freeAxes.push(side.frameAxis);
    const other = sides.find((candidate) => candidate.side !== side);
    let reach = [side.movingFrom, side.movingTo];
    if (other) {
      const at = anchorPoint[other.side.worldAxis];
      reach = altKey ? [at - other.size / 2, at + other.size / 2] : [at, at + other.side.worldDirection * other.size];
    }
    guides.push(edgeSnapGuide(side.worldAxis, hit.target, Math.min(...reach), Math.max(...reach)));
  }
  return { shift, freeAxes, guides };
}

/** Whether a stretch is the same in all directions and changes something. */
function isUniformStretch(scaleX: number, scaleZ: number, scaleHeight: number) {
  return Math.abs(scaleX - scaleZ) < 1e-6 && Math.abs(scaleHeight - scaleX) < 1e-6 && Math.abs(scaleX - 1) > 1e-9;
}

/** The stretch across that makes an oval round: both measures as large as the pulled one becomes. */
function scalesToRound(shape: WorkplaneShape, axis: "width" | "depth", scale: number): [number, number] {
  const diameter = (axis === "width" ? shapeWidth(shape) : shapeDepth(shape)) * scale;
  return [diameter / Math.max(MIN_SHAPE_SIZE, shapeWidth(shape)), diameter / Math.max(MIN_SHAPE_SIZE, shapeDepth(shape))];
}

/**
 * A turned body of a selection that is stretched along the selection's sideways axes (#1645). Each of its own sizes
 * grows by as much as the stretch lengthens the axis it runs along: a cylinder laid along X grows longer with the
 * handles on X and thicker with those on Z. A body turned at a slant gets the nearest it can: a slanting stretch
 * would be a shear, which no size of its own can show. It keeps its bottom where it was, so nothing sinks into the plate;
 * with Shift (`uniformScale`) the selection grows in height too and its bottom moves with it. On a wall or a slope that
 * is the side it stands on (heightHoldAxis).
 */
export function turnedItemScalePatch(
  shape: WorkplaneShape,
  frame: SelectionFrame,
  scaleX: number,
  scaleZ: number,
  uniformScale: number,
  center: THREE.Vector3,
  /** As selectionHeightAnchor gives it. */
  heightAnchor: number,
  sized: (size: number) => number,
  ownHeightStays = false,
  round = keepsRoundFootprint(shape),
  /** As for scaleSelectionItems; without it the stretch itself says so. */
  proportional?: boolean,
  /** True for Alt / Grow from the centre: keep the body's centre on heightAnchor instead of predicting bottom from uniformScale. */
  centred = false,
  /** Pre-clamped proportional patch already computed from the un-clamped drag ratios (turningKnob). */
  preScaledPatch?: Partial<WorkplaneShape> | null,
): Partial<WorkplaneShape> {
  const turn = quaternionForShape(shape);
  const stretch = (own: THREE.Vector3) => {
    const axis = own.applyQuaternion(turn);
    return Math.hypot(axis.dot(frame.xAxis) * scaleX, axis.dot(frame.yAxis) * uniformScale, axis.dot(frame.zAxis) * scaleZ);
  };
  let widthScale = stretch(new THREE.Vector3(1, 0, 0));
  const heightScale = ownHeightStays ? 1 : stretch(new THREE.Vector3(0, 1, 0));
  let depthScale = stretch(new THREE.Vector3(0, 0, 1));
  if (round || isParametricThread(shape)) {
    // The diameter takes the side that changes the most; the other one, across the stretch, keeps its size otherwise.
    const widthLeads = Math.abs(Math.log(widthScale)) >= Math.abs(Math.log(depthScale));
    // One stored as an oval becomes round at the measure that is pulled, and keeps its proportions when both change alike.
    if (round && isOvalFootprint(shape) && Math.abs(widthScale - depthScale) > 1e-9) [widthScale, depthScale] = scalesToRound(shape, widthLeads ? "width" : "depth", widthLeads ? widthScale : depthScale);
    else widthScale = depthScale = widthLeads ? widthScale : depthScale;
  }
  const width = sized(shapeWidth(shape) * widthScale);
  const evenAcross = Math.abs(widthScale - depthScale) < 1e-6 && Math.abs(widthScale - 1) > 1e-9;
  const proportionalAll = evenAcross && Math.abs(heightScale - widthScale) < 1e-6;
  const innerFollow = !ownHeightStays && (proportional ?? proportionalAll);
  const depth = keepsOwnDepth(shape)
    ? shapeDepth(shape)
    : isParametricSkadisHolder(shape) && evenAcross
      ? sized(skadisDepthForHolder(skadisHolderDepth(shapeDepth(shape), shape.skadisClearance) * depthScale, shape.skadisClearance))
      : sized(shapeDepth(shape) * depthScale);
  const height = Math.abs(heightScale - 1) < 1e-9 ? shape.height : sized(shape.height * heightScale);
  const actualScaleX = width / Math.max(MIN_SHAPE_SIZE, shapeWidth(shape));
  const actualScaleZ = depth / Math.max(MIN_SHAPE_SIZE, shapeDepth(shape));
  const actualScaleY = height / Math.max(MIN_SHAPE_SIZE, shape.height);
  // A GT2 pulley (Discussion #1319) takes the sizes as teeth and belt width; its bottom is set below from what they give.
  // A parametric egg scaled proportionally scales its own width and height equally so halves spacing/neck never skew it,
  // even when the snap grid rounds X and Z slightly apart (a single lying egg pre-computes its own box in resizeShapeFromFrameHandleBox).
  const eggScaled = isParametricEgg(shape) && (proportionalAll || (!frame.lying && innerFollow && Math.abs(uniformScale - 1) > 1e-9))
    ? eggScaledPatch(shape, proportionalAll ? widthScale : uniformScale)
    : null;
  const pipeClampScaled = isParametricPipeClamp(shape) && innerFollow && (proportionalAll || Math.abs(uniformScale - 1) > 1e-9)
    ? pipeClampScaledPatch(shape, proportionalAll ? widthScale : uniformScale, height)
    : null;
  const innerPatch = preScaledPatch ?? (innerFollow ? keptProportionsPatch(shape, actualScaleX, actualScaleZ, actualScaleY) : {});
  const rawPatch: Partial<WorkplaneShape> = {
    ...scaledHorizontalShapePatch(shape, actualScaleX, actualScaleZ),
    ...(height !== shape.height ? { height, ...boxFrameHeightFollowerPatch(shape, height) } : {}),
    ...innerPatch,
    x: center.x,
    z: center.z,
    elevation: center.y - (innerPatch.height ?? height) / 2,
  };
  const innerPreScaled = (shape.kind === "turningKnob" || shape.kind === "shelfConnector" || shape.kind === "pipeFitting" || shape.kind === "shapedCylinder")
    && hasOwnParametricSetting(shape, innerPatch);
  const patch: Partial<WorkplaneShape> = eggScaled
    ? {
        ...eggScaled,
        x: center.x,
        z: center.z,
        elevation: center.y - (eggScaled.height ?? height) / 2,
      }
    : pipeClampScaled
      ? {
          ...pipeClampScaled,
          x: center.x,
          z: center.z,
          elevation: center.y - (pipeClampScaled.height ?? height) / 2,
        }
      : innerPreScaled
        ? rawPatch
        : pulleySizedPatch(shape, rawPatch);
  const axis = heightHoldAxis(frame);
  const bottomOf = (body: WorkplaneShape) => (axis.y === 1 ? worldBoxOfShapes([body]).min.y : measuredShapesExtent([body], axis, axis, axis, new THREE.Vector3()).min.x);
  const centerOf = (body: WorkplaneShape) => {
    if (axis.y === 1) return worldBoxOfShapes([body]).getCenter(new THREE.Vector3()).y;
    const ext = measuredShapesExtent([body], axis, axis, axis, WORLD_ORIGIN);
    return (ext.min.x + ext.max.x) / 2;
  };
  const bottomScale = ownHeightStays && staysAtItsOffset(shape, axis) ? 1 : uniformScale;
  const wantedBottom = heightAnchor + (bottomOf(shape) - heightAnchor) * bottomScale;
  const built = builtDraft(shape, { ...patch, x: center.x, z: center.z });
  const delta = centred ? heightAnchor - centerOf(built) : wantedBottom - bottomOf(built);
  return {
    ...patch,
    x: cleanNearZero(center.x + axis.x * delta, 0.0005),
    z: cleanNearZero(center.z + axis.z * delta, 0.0005),
    elevation: cleanNearZero(clamp((patch.elevation ?? 0) + axis.y * delta, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
  };
}

/**
 * One face of a shaped cylinder pulled at its dot. An upright body stays standing where it stands. A turned over or tilted
 * one grows towards the dot: its other face stays in place, or the height was added about the middle and pushed the body
 * through the plate it lies on.
 */
export function bulgeHandlePatch(start: WorkplaneShape, side: "top" | "bottom", moved: number): Partial<WorkplaneShape> {
  const patch = shapedBulgeDragPatch(start, side, moved);
  if (new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(start)).y > 1 - 1e-6) return patch;
  return heightPatchKeepingBase(start, patch, (side === "top") === !start.mirrorY ? "base" : "top");
}
