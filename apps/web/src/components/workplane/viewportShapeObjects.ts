"use client";

import * as THREE from "three";
import { canPreviewColorOnShapes, shapeWithPreviewColor, type ColorPreview } from "@/lib/colorPreviewEvents";
import { ownerCoveringTriangle } from "@/lib/partColorCover";
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree, type MeshBVH } from "three-mesh-bvh";
import { groupDisplayMergeable, groupShowsPartColors } from "@/lib/groupColors";
import { groupShowsPartPaint } from "@/lib/groupPaint";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { type ResolvedAppTheme } from "@/lib/appTheme";
import { createGearGeometry } from "@/lib/gearGeometry";
import { createHirthGeometry } from "@/lib/hirthGeometry";
import { createPattiesGeometry } from "@/lib/pattiesGeometry";
import { createBearingGeometry } from "@/lib/bearingGeometry";
import { createPulleyGeometry, pulleySizedPatch } from "@/lib/pulleyGeometry";
import { createFinishingWasherGeometry } from "@/lib/finishingWasherGeometry";
import { createStarGeometry } from "@/lib/starGeometry";
import { scaledHorizontalShapePatch } from "@/lib/scaleByPercent";
import { stringResourceSignature } from "@/lib/resourceSignature";
import { createHeartGeometry } from "@/lib/heartGeometry";
import { createCrescentGeometry } from "@/lib/crescentGeometry";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { createCoveGeometry } from "@/lib/coveGeometry";
import { createSlotGeometry } from "@/lib/slotGeometry";
import { createDovetailGeometry } from "@/lib/dovetailGeometry";
import { createSkadisGeometry, skadisNeedsKernel } from "@/lib/skadisGeometry";
import { createParaboloidGeometry } from "@/lib/roundBodyGeometry";
import { createCurvedConeGeometry } from "@/lib/curvedCone";
import { createEggGeometry } from "@/lib/eggGeometry";
import { createHeadGeometry } from "@/lib/headShape";
import { createScrewBossGeometry } from "@/lib/screwBoss";
import { createSnapFitGeometry } from "@/lib/snapFit";
import { createLatchGeometry } from "@/lib/latchShape";
import { createRibGeometry } from "@/lib/rib";
import { createLoftGeometry } from "@/lib/loftGeometry";
import { createHingeGeometry } from "@/lib/hingeGeometry";
import { createGridfinityGeometry, gridfinityLabelTextGiven } from "@/lib/gridfinityGeometry";
import { gridfinityLabelLetters } from "@/lib/gridfinityLabelText";
import { gridfinityLabelColor, gridfinityLetterGroups, gridfinityLettersInBox } from "@/lib/gridfinityLetterColor";
import { createKnurlGeometry } from "@/lib/knurlGeometry";
import { createVaseGeometry, fittedVaseMesh } from "@/lib/vaseShape";
import { vaseDraftBuild, vaseDraftBuildChangeCount, vaseSettingsKey } from "@/lib/vaseSettings";
import { createTeardropGeometry } from "@/lib/teardropGeometry";
import { createKeyholeGeometry } from "@/lib/keyholeShape";
import { createArrowGeometry } from "@/lib/arrowShape";
import { createPortGeometry } from "@/lib/portGeometry";
import { createScrewHoleGeometry } from "@/lib/screwHoleGeometry";
import { shapeDrillPointAngle, shapeDrillPointLength } from "@/lib/drillPoint";
import { createPrismGeometry } from "@/lib/prismGeometry";
import { createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { boxFrameNeedsMeshKernel, createBoxFrameWithEndsGeometry } from "@/lib/boxFrameEnds";
import { createRoundedBoxGeometry, DEFAULT_ROUNDED_BOX_QUALITY } from "@/lib/roundedBoxGeometry";
import { createCornerReliefBoxGeometry, shapeCornerReliefDiameter } from "@/lib/cornerRelief";
import { boxFrameHeightFollowerPatch, shapeBoxFrame } from "@/lib/boxFrame";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { createBentTubeGeometry, createBentTubeSegmentGeometry } from "@/lib/bentTubeGeometry";
import { createProfiledTubeGeometry, tubeProfilesOf, tubeUsesProfiledGeometry } from "@/lib/tubeProfile";
import { createThreadGeometry } from "@/lib/threadGeometry";
import { createSpringGeometry } from "@/lib/springGeometry";
import { textDisplayGeometry } from "@/lib/textFill";
import { loadedManifoldRuntime, manifoldRevision, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { createArchPartGeometry } from "@/lib/archPartShape";
import { createPictureFrameGeometry, pictureFrameKernelRevision } from "@/lib/pictureFrameShape";
import { createWindowFrameGeometry } from "@/lib/windowFrameGeometry";
import { createVesaPlateGeometry } from "@/lib/vesaPlate";
import { createPipeClampGeometry, pipeClampNeedsKernel } from "@/lib/pipeClamp";
import { createCagedLadderGeometry } from "@/lib/cagedLadderGeometry";
import { createEntryStairsGeometry } from "@/lib/entryStairsGeometry";
import { createHouseRoofGeometry } from "@/lib/houseRoofGeometry";
import { createGratingPlatformGeometry } from "@/lib/gratingPlatformGeometry";
import { createBrickGeometry } from "@/lib/brickGeometry";
import { createBrailleGeometry } from "@/lib/brailleGeometry";
import { pictureFrameSettingsKey } from "@/lib/pictureFrame/frameSettings";
import { buildGroupDisplayMesh, groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { boundsForShapesOfVertices } from "@/lib/editorMeshCore";
import { customFontRevision, fontChangeCount } from "@/lib/textFonts";
import { rulerTicks } from "@/lib/rulerDimensions";
import { horizontalPlacementWorkplane, placementWorkplaneFingerprint, placementWorkplaneIsBase, placementWorkplaneQuaternion, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { groundFootprintForFrame, rememberFrameReach, type SelectionFrame } from "@/lib/liftGeometry";
import { polygonFlatAngle, regularPolygonFootprintScale } from "@/lib/regularPolygonFootprint";
import { createRoundedPolygonGeometry } from "@/lib/roundedPolygonGeometry";
import { roundSideCount } from "@/lib/roundSideCount";
import { createPyramidGeometry } from "@/lib/pyramidGeometry";
import { createTrapezohedronGeometry } from "@/lib/trapezohedronShape";
import { bandLevels, positionsForTwist, trianglesForTwist, twistBandCount, twistEdgeLength } from "@/lib/heightSlices";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { canPaintShape } from "@/lib/paint";
import { finishLook, shapeFinish, type ShapeFinishPattern } from "@/lib/shapeFinish";
import {
  FINISH_PATTERN_FRAGMENT_DECLARATION,
  FINISH_PATTERN_VERTEX,
  FINISH_PATTERN_VERTEX_DECLARATION,
  finishEnvironmentTexture,
  finishPatternFragment,
} from "@/components/workplane/finishMaterial";
import { paintedBodyMesh } from "@/lib/paintMesh";
import { shapeHasAlongDeform, slopePositions } from "@/lib/slopeAlong";
import { DEFAULT_EDGE_LINE_COLOR } from "@/lib/workplaneGrid";
import { isNonSolidShape, staysRoundWhenSized, deformsAboutOrigin, extrudeTwistPivot, mirroredAxisCount, mirrorSign, preservesEdgeTreatmentSize, resizedImportedCoordinates, resizedImportedMeshPositions, shapeDepth, shapeExtrudeDeformAt, shapeHasExtrudeDeform, shapeHasShapeDeform, shapeHasTaper, shapeSupportsTaper, shapeTaperDimensions, shapeTaperScaleAt, shapeWidth } from "@/lib/workplaneShapes";
import { flushDepthRanks, partDepthRanks } from "@/lib/flushOrder";
import { sphereTessellation } from "@/lib/sphereTessellation";
import { torusTessellation } from "@/lib/torusTessellation";
import { torusBaseGeometry, torusSectionGeometry } from "@/lib/torusGeometry";
import { normalizeTorusAngle, torusCavityRadius, torusIsFullSolid, torusRadii, torusTubeRatio } from "@/lib/torusShape";
import type { FlushFacesMode, WorkplaneShape } from "@/types/layerling";
import { OVERHANG_PLATE_TOLERANCE, overhangDownwardLimit } from "@/lib/overhangLimits";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { cadFaceHighlightColor, cadFaceHighlightPositions, type CadFacePick } from "@/lib/cadFacePick";
import { cadFacePickMesh, disposeCadFacePickMesh } from "@/lib/cadFacePickMesh";
import { referenceImageOpacity } from "@/lib/referenceImage";
import { RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import {
  buildFlushHatchMesh,
  collectShapeSurfaceMeshes,
  computeFlushHatchBodyBounds,
  flushHatchSteps,
  updateFlushHatchMesh,
  type FlushHatchBodyInput,
  type FlushHatchMeshInput,
  type FlushHatchPlaneCache,
  type FlushHatchPreparedPlanes,
  type FlushHatchResult,
} from "@/lib/flushHatch";
import { fastCalmEdgesGeometry, fastEdgesGeometry } from "@/lib/fastEdgesGeometry";
import { createFlaredShapeGeometry } from "@/lib/flaredShapeGeometry";
import { shapeFlare } from "@/lib/shapeFlare";
import { buildImportedMeshGeometry, computeImportedBoundsTree, putGeometryOnBase, takePreparedImportedMeshGeometry } from "@/lib/importedMeshDisplay";
import { RENDER_LAYER_HELPERS, sharedOverlayLineMaterial, sharedShapeGeometryCache, sharedEdgesGeometryCache, sharedShapeMaterialCache, type ThreeState, quaternionForShape, shapeCenter, measuredShapeExtent, measuredShapesExtent, projectShapeExtent, setObjectRenderLayer, freezeStaticObjectMatrices, trimSharedShapeGeometryCache, releaseSharedShapeGeometry, trimSharedShapeMaterialCache, releaseSharedShapeMaterials, disposeMaterialResource, disposeChildren, disposeObject } from "@/components/workplane/ViewportOverlays";

export const MIN_SHAPE_SIZE = 0.01;
export const RENDER_LAYER_MODIFIERS = 3;
export const RENDER_LAYER_PREVIEWS = 4;
export const BVH_PICKING_TRIANGLE_THRESHOLD = 512;
export const importedGeometryCache = new WeakMap<
  NonNullable<WorkplaneShape["importedMesh"]>,
  { geometry: THREE.BufferGeometry; edges: Map<number, THREE.EdgesGeometry> }
>();
export const preservedImportedGeometryCache = new WeakMap<WorkplaneShape, THREE.BufferGeometry>();
// Display-only group meshes, one per group (#1029). They are deliberately kept out of WorkplaneShape and therefore
// never become part of a saved project.
type GroupDisplayMesh = NonNullable<WorkplaneShape["importedMesh"]>;
type GroupDisplayEntry = { key: string; mesh: GroupDisplayMesh | null; round: number };
const displayGroupMeshes = new Map<string, GroupDisplayEntry>();
const DISPLAY_GROUP_MESH_LIMIT = 512;
/**
 * A group is merged this long after its last change, not while it is drawn: the union took 219 ms for 40 cylinders
 * and the part colours 2.6 s more, so a group being stretched or reshaped shows its separate parts and becomes
 * one body once it rests. Moving or turning it keeps the merged body, which is built round the group's centre.
 */
const DISPLAY_GROUP_MERGE_DELAY_MS = 250;
const pendingGroupMerges = new Map<string, { key: string; shape: WorkplaneShape }>();
let groupMergeTimer: ReturnType<typeof setTimeout> | undefined;
let groupDisplayRound = 0;
/** Counts every change to displayGroupMeshes, a body put in as well as one let go: a group's signature reads it. */
let groupDisplayChanges = 0;
const groupDisplayListeners = new Set<() => void>();

/** The viewport draws again when a group has become one body. */
export function onGroupDisplayReady(listener: () => void) {
  groupDisplayListeners.add(listener);
  return () => {
    groupDisplayListeners.delete(listener);
  };
}

/** For a group's signature: changes when its merged body (or its colours) is ready, so only that group is built again. */
function groupDisplayRoundOf(shape: WorkplaneShape) {
  return displayGroupMeshes.get(shape.id)?.round ?? 0;
}

/** What the merged body depends on. The Multicolor switch is left out: it changes the colouring, not the union. */
function groupDisplayKey(shape: WorkplaneShape) {
  return JSON.stringify({
    width: shapeWidth(shape), depth: shapeDepth(shape), height: shape.height,
    children: (shape.groupedShapes ?? []).map(groupDisplayKeyPart),
  });
}

/**
 * A part as the merged body depends on it. A group among the parts is described by its own parts, not by its drawing
 * signature, which changes when it is merged itself: the outer group was merged a second time on every load (Antigravity, round 1).
 */
function groupDisplayKeyPart(child: WorkplaneShape): unknown {
  const placed = {
    id: child.id, hidden: child.hidden, width: shapeWidth(child), depth: shapeDepth(child), height: child.height,
    transform: shapeTransformSignature(child),
  };
  if (!child.groupedShapes?.length || child.importedMesh) return { ...placed, geometry: shapeGeometrySignature(child) };
  return {
    ...placed,
    group: [child.groupOperation, child.hole, child.locked, child.groupedBaseWidth, child.groupedBaseHeight, child.groupedBaseDepth, shapeHasShapeDeform(child)],
    children: child.groupedShapes.map(groupDisplayKeyPart),
  };
}

function partColorsReady(mesh: GroupDisplayMesh, parts: WorkplaneShape[] | undefined) {
  return !parts || mesh.triangleCount > PART_COLOR_TRIANGLE_LIMIT || Boolean(partColoredGeometryCache.get(mesh)?.has(partColorKey(parts)));
}

function scheduleGroupMerge(shape: WorkplaneShape, key: string) {
  pendingGroupMerges.set(shape.id, { key, shape });
  if (groupMergeTimer !== undefined) clearTimeout(groupMergeTimer);
  groupMergeTimer = setTimeout(runGroupMerges, DISPLAY_GROUP_MERGE_DELAY_MS);
}

/** One group per turn, so the page answers in between when several wait (a design just opened). */
function runGroupMerges() {
  groupMergeTimer = undefined;
  if (!mergeNextGroup()) return;
  groupDisplayListeners.forEach((listener) => listener());
  if (pendingGroupMerges.size > 0) groupMergeTimer = setTimeout(runGroupMerges, 0);
}

function mergeNextGroup() {
  const next = pendingGroupMerges.entries().next();
  if (next.done) return false;
  const [id, { key, shape }] = next.value;
  pendingGroupMerges.delete(id);
  const known = displayGroupMeshes.get(id);
  const mesh = known?.key === key ? known.mesh : buildGroupDisplayMesh(shape);
  // The part colours are the slow half: worked out here as well, not while the group is drawn.
  if (mesh && groupShowsPartColors(shape)) getPartColoredMeshGeometry({ ...shape, importedMesh: mesh });
  displayGroupMeshes.delete(id);
  displayGroupMeshes.set(id, { key, mesh, round: ++groupDisplayRound });
  groupDisplayChanges += 1;
  while (displayGroupMeshes.size > DISPLAY_GROUP_MESH_LIMIT) {
    const oldest = displayGroupMeshes.keys().next().value;
    if (oldest === undefined) break;
    displayGroupMeshes.delete(oldest);
  }
  return true;
}

/**
 * Lets go of the merged group bodies but those of the groups in `keepShapes` (the design opened now): a design that is
 * closed or left for another keeps none of its groups' meshes (each up to megabytes, and through them the cached
 * display geometry) for the rest of the session.
 */
export function forgetGroupDisplayMeshes(keepShapes: readonly WorkplaneShape[] = []) {
  const keep = new Set<string>();
  const walk = (list: readonly WorkplaneShape[]) => list.forEach((shape) => {
    keep.add(shape.id);
    if (shape.groupedShapes?.length) walk(shape.groupedShapes);
  });
  walk(keepShapes);
  for (const id of [...pendingGroupMerges.keys()]) if (!keep.has(id)) pendingGroupMerges.delete(id);
  for (const id of [...displayGroupMeshes.keys()]) if (!keep.has(id) && displayGroupMeshes.delete(id)) groupDisplayChanges += 1;
  if (pendingGroupMerges.size === 0 && groupMergeTimer !== undefined) {
    clearTimeout(groupMergeTimer);
    groupMergeTimer = undefined;
  }
}

/** Merges every group that waits, at once: for tests, which draw without waiting. */
export function flushGroupDisplayMerges() {
  if (groupMergeTimer !== undefined) clearTimeout(groupMergeTimer);
  groupMergeTimer = undefined;
  while (mergeNextGroup()) { /* next group */ }
}

function displayMeshForGroup(shape: WorkplaneShape): GroupDisplayMesh | null {
  if (!loadedManifoldRuntime()) {
    // Asking for the kernel can throw where it cannot be fetched (no window, as in a unit test): the group stays drawn
    // as separate parts, as it is until the kernel arrives.
    try { requestManifoldRuntime(); } catch { /* keep the separate-part view */ }
    return null;
  }
  if (!groupDisplayMergeable(shape)) return null;
  const key = groupDisplayKey(shape);
  const known = displayGroupMeshes.get(shape.id);
  if (known?.key !== key) {
    scheduleGroupMerge(shape, key);
    return null;
  }
  if (!known.mesh) return null;
  // Multicolor switched on after the merge: the separate parts show the colours until they are worked out.
  if (groupShowsPartColors(shape) && !partColorsReady(known.mesh, shape.groupedShapes)) {
    scheduleGroupMerge(shape, key);
    return null;
  }
  return known.mesh;
}
/**
 * Shared by every solid's material: switching overhangs on or changing the
 * angle only changes these values, no material is rebuilt.
 */
export const overhangUniforms = {
  uOverhangOn: { value: 0 },
  uOverhangLimit: { value: overhangDownwardLimit(45) },
  uOverhangPlateY: { value: OVERHANG_PLATE_TOLERANCE },
  uOverhangColor: { value: new THREE.Color("#e8322a") },
};
export const sharedLineMaterialCache = new Map<string, THREE.LineBasicMaterial>();
export const shapeResourceIds = new WeakMap<object, number>();
export let nextShapeResourceId = 1;
export const imageTextureLoader = new THREE.TextureLoader();
export const IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT = 40000;
/** Edge lines on every body leave out an imported mesh with more triangles than this; finding its edges would cost too much. */
export const ALL_EDGE_LINES_IMPORTED_TRIANGLE_LIMIT = 100_000;

/**
 * The "edge lines on all bodies" setting. Shapes are built outside React, so the
 * viewport hands the setting over here before it rebuilds them; it is part of
 * the material signature, which is how a change reaches shapes already on screen.
 */
export let edgeLineStyle = { enabled: false, color: DEFAULT_EDGE_LINE_COLOR };

/** "Show holes more clearly" (#662): darker, denser holes with a line round them, handed over like the edge lines. */
export let strongHoles = false;

/** The hole opacity slider (#1566) in percent, 10 to 90; 0 is automatic and follows strongHoles. */
export let holeOpacitySetting = 0;

/** "Flush faces" (Discussion #2902): calm (staggered depth bias), flicker (no bias, as before 1.209.0), or hatch (default: calm + diagonal hatching). */
export let flushFaces: FlushFacesMode = "hatch";

/**
 * "Show texture clearly" (Discussion #1972): the body with this id is drawn in a plain, matt grey whatever its colour,
 * so that the relief of its surface texture reads on a white body too. A look only, handed over like the edge lines.
 */
export let textureLookShapeId: string | null = null;
export const TEXTURE_LOOK_COLOR = "#8f979e";

export function setTextureLookShape(shapeId: string | null) {
  const changed = textureLookShapeId !== shapeId;
  textureLookShapeId = shapeId;
  return changed;
}

/**
 * The parts of a body looked at for its texture, as groupChildAppearance hands them out: a bundle that carries a
 * pattern (isSurfacePatternBundle) draws its parts on their own, under their own ids (Antigravity, round 31).
 */
const textureLookParts = new WeakSet<WorkplaneShape>();

/** Whether this body is drawn for a look at its texture; a hole stays a hole. */
export function drawnForTextureLook(shape: WorkplaneShape) {
  return textureLookShapeId !== null && (shape.id === textureLookShapeId || textureLookParts.has(shape)) && !shape.hole;
}

export function setEdgeLineStyle(enabled: boolean, color: string) {
  const changed = edgeLineStyle.enabled !== enabled || (enabled && edgeLineStyle.color !== color);
  edgeLineStyle = { enabled, color };
  return changed;
}

export function setStrongHoles(enabled: boolean, opacityPercent = 0) {
  const changed = strongHoles !== enabled || holeOpacitySetting !== opacityPercent;
  strongHoles = enabled;
  holeOpacitySetting = opacityPercent;
  return changed;
}

export function setFlushFaces(mode: FlushFacesMode) {
  const prev = flushFaces;
  flushFaces = mode;
  return (prev === "flicker") !== (mode === "flicker");
}
export const STRONG_HOLE_COLOR = "#5b6670";
export const STRONG_HOLE_EDGE_COLOR = "#1f262c";
// A selected body is outlined in blue: a single shape and a group, as before. A selected bundle gets
// a green outline instead, so the two can be told apart at a glance (the way Tinkercad does it).
export const SELECTION_OUTLINE_COLOR = "#00aeea";
export const BUNDLE_SELECTION_OUTLINE_COLOR = "#1fc35a";

/** The colour a selected shape is outlined in: green for a bundle, blue for everything else. */
export function selectionOutlineColorForShape(shape: Pick<WorkplaneShape, "groupOperation" | "groupedShapes">) {
  return shape.groupOperation === "bundle" && Boolean(shape.groupedShapes?.length)
    ? BUNDLE_SELECTION_OUTLINE_COLOR
    : SELECTION_OUTLINE_COLOR;
}
export const NORMAL_IMPORTED_SELECTION_EDGE_ANGLE = 60;
// "Only visible edges": an edge lies on the body's own faces, so its line is
// moved this fraction of the way toward the camera before the depth test,
// or it would flicker in and out of the faces it borders.
export const MODIFIER_EDGE_DEPTH_PULL = 0.997;

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}


export function tapeShapeTopologyKey(shape: WorkplaneShape): string {
  const positions = shape.importedMesh?.positions ?? [];
  const positionSample = positions.length > 0
    ? Array.from({ length: Math.min(12, positions.length) }, (_, index) => positions[Math.floor(index * (positions.length - 1) / Math.max(1, Math.min(12, positions.length) - 1))]?.toFixed(4) ?? "0").join(",")
    : "";
  const brep = shape.cadBrep ?? "";
  const brepSample = brep.length > 0
    ? Array.from({ length: Math.min(8, brep.length) }, (_, index) => brep.charCodeAt(Math.floor(index * (brep.length - 1) / Math.max(1, Math.min(8, brep.length) - 1)))).join(",")
    : "";
  return JSON.stringify({
    kind: shape.kind,
    radius: shape.radius,
    steps: shape.steps,
    sides: shape.sides,
    torusTubeRatio: shape.torusTubeRatio,
    torusAngle: shape.torusAngle,
    torusRingAngle: shape.torusRingAngle,
    torusHollow: shape.torusHollow,
    torusWall: shape.torusWall,
    cylinderAngle: shape.cylinderAngle,
    boxFrame: shape.boxFrame,
    boxFrameX: shape.boxFrameX,
    boxFrameY: shape.boxFrameY,
    boxFrameZ: shape.boxFrameZ,
    boxFrameInnerOwn: shape.boxFrameInnerOwn,
    boxFrameInnerRadius: shape.boxFrameInnerRadius,
    boxFrameInnerEach: shape.boxFrameInnerEach,
    boxFrameInnerTop: shape.boxFrameInnerTop,
    boxFrameInnerFront: shape.boxFrameInnerFront,
    boxFrameInnerSide: shape.boxFrameInnerSide,
    bevel: shape.bevel,
    segments: shape.segments,
    topRadius: shape.topRadius,
    baseRadius: shape.baseRadius,
    curvedConeTop: shape.curvedConeTop,
    curvedConeBend: shape.curvedConeBend,
    keyholeShank: shape.keyholeShank,
    keyholeLip: shape.keyholeLip,
    arrowStyle: shape.arrowStyle,
    arrowShaft: shape.arrowShaft,
    arrowHead: shape.arrowHead,
    arrowHeadWidth: shape.arrowHeadWidth,
    arrowAngle: shape.arrowAngle,
    arrowDouble: shape.arrowDouble,
    arrowReverse: shape.arrowReverse,
    headCrown: shape.headCrown,
    headJaw: shape.headJaw,
    headNeck: shape.headNeck,
    headTop: shape.headTop,
    headNeckStraight: shape.headNeckStraight,
    eggParts: shape.eggParts,
    eggWidth: shape.eggWidth,
    eggHeight: shape.eggHeight,
    eggWidest: shape.eggWidest,
    eggBase: shape.eggBase,
    eggHole: shape.eggHole,
    eggWall: shape.eggWall,
    eggGap: shape.eggGap,
    eggNeck: shape.eggNeck,
    eggPitch: shape.eggPitch,
    eggTeeth: shape.eggTeeth,
    eggToothHeight: shape.eggToothHeight,
    eggCrackAt: shape.eggCrackAt,
    eggCrackWidth: shape.eggCrackWidth,
    eggCrackDepth: shape.eggCrackDepth,
    screwBossFastener: shape.screwBossFastener,
    // A boss grouped as a hole is drawn as its hole alone (see screwBossCavityMesh).
    screwBossAsHole: shape.kind === "screwBoss" && shape.hole ? true : undefined,
    screwBossSize: shape.screwBossSize,
    screwBossHole: shape.screwBossHole,
    screwBossHoleDepth: shape.screwBossHoleDepth,
    screwBossDiameter: shape.screwBossDiameter,
    screwBossGussets: shape.screwBossGussets,
    screwBossGussetHeight: shape.screwBossGussetHeight,
    screwBossGussetThickness: shape.screwBossGussetThickness,
    snapFitPart: shape.snapFitPart,
    snapFitThickness: shape.snapFitThickness,
    snapFitUndercut: shape.snapFitUndercut,
    snapFitClearance: shape.snapFitClearance,
    snapFitLeadAngle: shape.snapFitLeadAngle,
    snapFitRetainAngle: shape.snapFitRetainAngle,
    snapFitFoot: shape.snapFitFoot,
    latchPart: shape.latchPart,
    latchWidth: shape.latchWidth,
    latchGrip: shape.latchGrip,
    latchSpacing: shape.latchSpacing,
    latchPinsFitBox: shape.latchPinsFitBox,
    ribStyle: shape.ribStyle,
    ribTop: shape.ribTop,
    ribFoot: shape.ribFoot,
    ribThickness: shape.ribThickness,
    ribFootThickness: shape.ribFootThickness,
    ribFootShape: shape.ribFootShape,
    topWidth: shape.topWidth,
    topDepth: shape.topDepth,
    pyramidCentred: shape.pyramidCentred ? true : undefined,
    taperTopWidth: shape.taperTopWidth,
    taperTopDepth: shape.taperTopDepth,
    taperBottomWidth: shape.taperBottomWidth,
    taperBottomDepth: shape.taperBottomDepth,
    taperTopScale: shape.taperTopScale,
    taperBottomScale: shape.taperBottomScale,
    extrudeTwist: shape.extrudeTwist,
    twistPivot: extrudeTwistPivot(shape) ? [shape.rotationPivot![0], shape.rotationPivot![2]] : undefined,
    extrudeTopOffsetX: shape.extrudeTopOffsetX,
    extrudeTopOffsetZ: shape.extrudeTopOffsetZ,
    slopeEnd: shape.slopeEnd,
    slopeSide: shape.slopeSide,
    slopeCurve: shape.slopeCurve,
    slopeFrom: shape.slopeFrom,
    sideDrop: shape.sideDrop,
    sideCurve: shape.sideCurve,
    narrowEnd: shape.narrowEnd,
    narrowSide: shape.narrowSide,
    narrowCurve: shape.narrowCurve,
    narrowStart: shape.narrowStart,
    narrowBoth: shape.narrowBoth,
    teeth: shape.teeth,
    toothSize: shape.toothSize,
    toothWidth: shape.toothWidth,
    centerHoleSize: shape.centerHoleSize,
    boreForm: shape.boreForm,
    boreFlat: shape.boreFlat,
    boreTeeth: shape.boreTeeth,
    boreClearance: shape.boreClearance,
    boreRotation: shape.boreRotation,
    hirthSteepFlank: shape.hirthSteepFlank,
    hirthReverse: shape.hirthReverse,
    patties: shape.patties,
    pulleyGroove: shape.pulleyGroove,
    pulleyDiameter: shape.pulleyDiameter,
    pulleyGrooveAngle: shape.pulleyGrooveAngle,
    pulleyGrooveDepth: shape.pulleyGrooveDepth,
    pulleyGrooveWidth: shape.pulleyGrooveWidth,
    pulleyRopeDiameter: shape.pulleyRopeDiameter,
    pulleyThrustRing: shape.pulleyThrustRing,
    pulleyThrustRingHeight: shape.pulleyThrustRingHeight,
    pulleyThrustRingDiameter: shape.pulleyThrustRingDiameter,
    pulleyBearing: shape.pulleyBearing,
    pulleyBearingCount: shape.pulleyBearingCount,
    pulleyBeltWidth: shape.pulleyBeltWidth,
    pulleyFlange: shape.pulleyFlange,
    pulleyFlangeRise: shape.pulleyFlangeRise,
    pulleyHubHeight: shape.pulleyHubHeight,
    pulleyHubDiameter: shape.pulleyHubDiameter,
    bearingBore: shape.bearingBore,
    bearingOuterDiameter: shape.bearingOuterDiameter,
    bearingWidth: shape.bearingWidth,
    bearingClearance: shape.bearingClearance,
    bearingRidgeDepth: shape.bearingRidgeDepth,
    gearType: shape.gearType,
    gearRim: shape.gearRim,
    wormStarts: shape.wormStarts,
    wormDiameterFactor: shape.wormDiameterFactor,
    wormHand: shape.wormHand,
    wormThroated: shape.wormThroated,
    ratchetToothDepth: shape.ratchetToothDepth,
    ratchetDirection: shape.ratchetDirection,
    helixAngle: shape.helixAngle,
    bevelHelixAngle: shape.bevelHelixAngle,
    ringRackHelixAngle: shape.ringRackHelixAngle,
    ringRackHerringbone: shape.ringRackHerringbone,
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
    threadDepth: shape.threadDepth,
    threadFlankAngle: shape.threadFlankAngle,
    threadQuality: shape.threadQuality,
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
    springTurns: shape.springTurns,
    springWire: shape.springWire,
    springHand: shape.springHand,
    springQuality: shape.springQuality,
    springForm: shape.springForm,
    springPattern: shape.springPattern,
    springEnds: shape.springEnds,
    springInner: shape.springInner,
    helixQuality: shape.helixQuality,
    gearProfile: shape.gearProfile,
    gearPressureAngle: shape.gearPressureAngle,
    gearBacklash: shape.gearBacklash,
    starPoints: shape.starPoints,
    starInnerSize: shape.starInnerSize,
    starOuterFillet: shape.starOuterFillet,
    starInnerFillet: shape.starInnerFillet,
    starQuality: shape.starQuality,
    heartTipFillet: shape.heartTipFillet,
    heartQuality: shape.heartQuality,
    crescentThickness: shape.crescentThickness,
    crescentTipFillet: shape.crescentTipFillet,
    crescentQuality: shape.crescentQuality,
    sectorAngle: shape.sectorAngle,
    sectorInnerDiameter: shape.sectorInnerDiameter,
    sectorEndRadius: shape.sectorEndRadius,
    honeycombCellSize: shape.honeycombCellSize,
    honeycombWallThickness: shape.honeycombWallThickness,
    honeycombFrameWidth: shape.honeycombFrameWidth,
    windowFrameColumns: shape.windowFrameColumns,
    windowFrameRows: shape.windowFrameRows,
    windowFrameBorder: shape.windowFrameBorder,
    windowFrameDivider: shape.windowFrameDivider,
    vesaSpacing: shape.vesaSpacing,
    vesaHole: shape.vesaHole,
    vesaCorner: shape.vesaCorner,
    pipeClampDiameter: shape.pipeClampDiameter,
    pipeClampPlay: shape.pipeClampPlay,
    pipeClampWall: shape.pipeClampWall,
    pipeClampGap: shape.pipeClampGap,
    pipeClampScrewSize: shape.pipeClampScrewSize,
    pipeClampSinkHead: shape.pipeClampSinkHead,
    pipeClampNutPocket: shape.pipeClampNutPocket,
    pipeClampParts: shape.pipeClampParts,
    pipeClampSingleEar: shape.pipeClampSingleEar,
    pipeClampSpacer: shape.pipeClampSpacer,
    pipeClampSpacerThickness: shape.pipeClampSpacerThickness,
    pipeClampSlots: shape.pipeClampSlots,
    pipeClampSlotWidth: shape.pipeClampSlotWidth,
    pipeClampSlotPitch: shape.pipeClampSlotPitch,
    pipeClampSlotDepth: shape.pipeClampSlotDepth,
    pipeClampDiameter2: shape.pipeClampDiameter2,
    pipeClampScrewRows: shape.pipeClampScrewRows,
    // A clamp for two pipes is cut by Manifold: until it has loaded the first ring is drawn alone (pipeClamp.ts).
    pipeClampKernel: shape.kind === "pipeClamp" && pipeClampNeedsKernel(shape) ? manifoldRevision() : undefined,
    ladderWidth: shape.ladderWidth,
    ladderRail: shape.ladderRail,
    ladderRung: shape.ladderRung,
    ladderRungSpacing: shape.ladderRungSpacing,
    ladderFirstRung: shape.ladderFirstRung,
    ladderBrackets: shape.ladderBrackets,
    ladderBracketSetback: shape.ladderBracketSetback,
    ladderBracketThickness: shape.ladderBracketThickness,
    ladderBracketBottom: shape.ladderBracketBottom,
    ladderBracketTop: shape.ladderBracketTop,
    ladderCage: shape.ladderCage,
    ladderCageStart: shape.ladderCageStart,
    ladderCageEnd: shape.ladderCageEnd,
    ladderCageWidth: shape.ladderCageWidth,
    ladderCageDepth: shape.ladderCageDepth,
    ladderHoopSpacing: shape.ladderHoopSpacing,
    ladderHoopThickness: shape.ladderHoopThickness,
    ladderCageBars: shape.ladderCageBars,
    ladderBarThickness: shape.ladderBarThickness,
    ladderKernel: shape.kind === "cagedLadder" ? manifoldRevision() : undefined,
    houseRoofType: shape.houseRoofType,
    houseRoofPitch: shape.houseRoofPitch,
    houseRoofLowerPitch: shape.houseRoofLowerPitch,
    houseRoofBreak: shape.houseRoofBreak,
    houseRoofHip: shape.houseRoofHip,
    houseRoofOverhang: shape.houseRoofOverhang,
    houseRoofEdge: shape.houseRoofEdge,
    stairsRise: shape.stairsRise,
    stairsRisers: shape.stairsRisers,
    stairsWidth: shape.stairsWidth,
    stairsTread: shape.stairsTread,
    stairsLanding: shape.stairsLanding,
    stairsStyle: shape.stairsStyle,
    stairsPlank: shape.stairsPlank,
    stairsStringer: shape.stairsStringer,
    stairsRailing: shape.stairsRailing,
    stairsRailHeight: shape.stairsRailHeight,
    stairsRailThickness: shape.stairsRailThickness,
    stairsKernel: shape.kind === "entryStairs" ? manifoldRevision() : undefined,
    platformLength: shape.platformLength,
    platformWidth: shape.platformWidth,
    platformThickness: shape.platformThickness,
    platformFrame: shape.platformFrame,
    platformGrating: shape.platformGrating,
    platformBarsAlong: shape.platformBarsAlong,
    platformBar: shape.platformBar,
    platformGap: shape.platformGap,
    platformCrossBar: shape.platformCrossBar,
    platformCrossSpacing: shape.platformCrossSpacing,
    platformReliefDepth: shape.platformReliefDepth,
    platformMinimum: shape.platformMinimum,
    platformRailFront: shape.platformRailFront,
    platformRailBack: shape.platformRailBack,
    platformRailLeft: shape.platformRailLeft,
    platformRailRight: shape.platformRailRight,
    platformRailHeight: shape.platformRailHeight,
    platformRailThickness: shape.platformRailThickness,
    platformPostSpacing: shape.platformPostSpacing,
    platformMidrail: shape.platformMidrail,
    platformToePlate: shape.platformToePlate,
    platformToeHeight: shape.platformToeHeight,
    platformOpening: shape.platformOpening,
    platformOpeningWidth: shape.platformOpeningWidth,
    platformOpeningOffset: shape.platformOpeningOffset,
    platformV2: shape.platformV2,
    platformKernel: shape.kind === "gratingPlatform" ? manifoldRevision() : undefined,
    brickType: shape.brickType,
    brickLength: shape.brickLength,
    brickWidth: shape.brickWidth,
    brickPlates: shape.brickPlates,
    brickStuds: shape.brickStuds,
    brickHollow: shape.brickHollow,
    brickScale: shape.brickScale,
    brickPlay: shape.brickPlay,
    brickArm: shape.brickArm,
    brickV2: shape.brickV2,
    brickKernel: shape.kind === "brick" ? manifoldRevision() : undefined,
    brailleText: shape.brailleText,
    brailleGrade: shape.brailleGrade,
    brailleCells: shape.brailleCells,
    brailleDotDiameter: shape.brailleDotDiameter,
    brailleDotHeight: shape.brailleDotHeight,
    brailleDotSpacing: shape.brailleDotSpacing,
    brailleCellSpacing: shape.brailleCellSpacing,
    brailleLineSpacing: shape.brailleLineSpacing,
    braillePlate: shape.braillePlate,
    braillePlateThickness: shape.braillePlateThickness,
    brailleMargin: shape.brailleMargin,
    braillePlateWidth: shape.braillePlateWidth,
    braillePlateDepth: shape.braillePlateDepth,
    brailleKernel: shape.kind === "braille" ? manifoldRevision() : undefined,
    hingeKnuckles: shape.hingeKnuckles,
    hingeKnuckleWidth: shape.hingeKnuckleWidth,
    hingeConeSize: shape.hingeConeSize,
    hingeStyle: shape.hingeStyle,
    hingeSnapGrip: shape.hingeSnapGrip,
    hingeTeardrop: shape.hingeTeardrop,
    hingePinTight: shape.hingePinTight,
    hingePinDiameter: shape.hingePinDiameter,
    hingeLeafThickness: shape.hingeLeafThickness,
    hingeClearance: shape.hingeClearance,
    hingePinless: shape.hingePinless,
    hingeAngle: shape.hingeAngle,
    hingeScrewHoles: shape.hingeScrewHoles,
    hingeScrewDiameter: shape.hingeScrewDiameter,
    hingeScrewSpacing: shape.hingeScrewSpacing,
    hingeScrewAcross: shape.hingeScrewAcross,
    hingeScrewCountersink: shape.hingeScrewCountersink,
    hingeCornerRadius: shape.hingeCornerRadius,
    hingeLeafStyle: shape.hingeLeafStyle,
    hingeScrewHead: shape.hingeScrewHead,
    hingeNutWidth: shape.hingeNutWidth,
    gridfinityType: shape.gridfinityType,
    gridfinityLip: shape.gridfinityLip,
    gridfinityMagnets: shape.gridfinityMagnets,
    gridfinityHalfGrid: shape.gridfinityHalfGrid,
    gridfinityLargePlate: shape.gridfinityLargePlate,
    gridfinitySwallowtail: shape.gridfinitySwallowtail,
    gridfinitySwallowtailCorners: shape.gridfinitySwallowtailCorners,
    gridfinityTrayRim: shape.gridfinityTrayRim,
    gridfinityClipNotches: shape.gridfinityClipNotches,
    gridfinityHalfCells: shape.gridfinityHalfCells,
    gridfinityPuzzle: shape.gridfinityPuzzle,
    gridfinityPuzzleSides: shape.gridfinityPuzzleSides,
    gridfinityPuzzleFit: shape.gridfinityPuzzleFit,
    gridfinityStrip: shape.gridfinityStrip,
    gridfinityLabelBack: shape.gridfinityLabelBack,
    gridfinityLabelFront: shape.gridfinityLabelFront,
    gridfinityLabelLeft: shape.gridfinityLabelLeft,
    gridfinityLabelRight: shape.gridfinityLabelRight,
    gridfinityLabelBackWidth: shape.gridfinityLabelBackWidth,
    gridfinityLabelBackLength: shape.gridfinityLabelBackLength,
    gridfinityLabelBackOffset: shape.gridfinityLabelBackOffset,
    gridfinityLabelFrontWidth: shape.gridfinityLabelFrontWidth,
    gridfinityLabelFrontLength: shape.gridfinityLabelFrontLength,
    gridfinityLabelFrontOffset: shape.gridfinityLabelFrontOffset,
    gridfinityLabelLeftWidth: shape.gridfinityLabelLeftWidth,
    gridfinityLabelLeftLength: shape.gridfinityLabelLeftLength,
    gridfinityLabelLeftOffset: shape.gridfinityLabelLeftOffset,
    gridfinityLabelRightWidth: shape.gridfinityLabelRightWidth,
    gridfinityLabelRightLength: shape.gridfinityLabelRightLength,
    gridfinityLabelRightOffset: shape.gridfinityLabelRightOffset,
    gridfinityLabelCorner: shape.gridfinityLabelCorner,
    gridfinityLabelCornerSize: shape.gridfinityLabelCornerSize,
    gridfinityLabelSwap: shape.gridfinityLabelSwap,
    gridfinityLabelOutsideBack: shape.gridfinityLabelOutsideBack,
    gridfinityLabelOutsideFront: shape.gridfinityLabelOutsideFront,
    gridfinityLabelOutsideLeft: shape.gridfinityLabelOutsideLeft,
    gridfinityLabelOutsideRight: shape.gridfinityLabelOutsideRight,
    gridfinityLabelWedgeAngle: shape.gridfinityLabelWedgeAngle,
    gridfinityLabelWedgePullBack: shape.gridfinityLabelWedgePullBack,
    gridfinityLabelWedgePullFront: shape.gridfinityLabelWedgePullFront,
    gridfinityLabelWedgePullLeft: shape.gridfinityLabelWedgePullLeft,
    gridfinityLabelWedgePullRight: shape.gridfinityLabelWedgePullRight,
    gridfinityLabelBackText: shape.gridfinityLabelBackText,
    gridfinityLabelFrontText: shape.gridfinityLabelFrontText,
    gridfinityLabelLeftText: shape.gridfinityLabelLeftText,
    gridfinityLabelRightText: shape.gridfinityLabelRightText,
    gridfinityLabelFont: shape.gridfinityLabelFont,
    gridfinityLabelTextSize: shape.gridfinityLabelTextSize,
    // The letters on the shelves are laid out against the mirroring, so they come out of it the right way round (#1308).
    gridfinityLabelMirror: shape.kind === "gridfinity" && gridfinityLabelTextGiven(shape) ? [shape.mirrorX, shape.mirrorY, shape.mirrorZ] : undefined,
    gridfinityScoopBack: shape.gridfinityScoopBack,
    gridfinityScoopFront: shape.gridfinityScoopFront,
    gridfinityScoopLeft: shape.gridfinityScoopLeft,
    gridfinityScoopRight: shape.gridfinityScoopRight,
    gridfinityScoopRadius: shape.gridfinityScoopRadius,
    gridfinityFloorHeight: shape.gridfinityFloorHeight,
    gridfinityOpenBack: shape.gridfinityOpenBack,
    gridfinityOpenFront: shape.gridfinityOpenFront,
    gridfinityOpenLeft: shape.gridfinityOpenLeft,
    gridfinityOpenRight: shape.gridfinityOpenRight,
    gridfinityLipChamfer: shape.gridfinityLipChamfer,
    gridfinityLipStoppers: shape.gridfinityLipStoppers,
    gridfinityWallThickness: shape.gridfinityWallThickness,
    gridfinityPaddingBack: shape.gridfinityPaddingBack,
    gridfinityPaddingFront: shape.gridfinityPaddingFront,
    gridfinityPaddingLeft: shape.gridfinityPaddingLeft,
    gridfinityPaddingRight: shape.gridfinityPaddingRight,
    gridfinityOverhangBack: shape.gridfinityOverhangBack,
    gridfinityOverhangFront: shape.gridfinityOverhangFront,
    gridfinityOverhangLeft: shape.gridfinityOverhangLeft,
    gridfinityOverhangRight: shape.gridfinityOverhangRight,
    gridfinityOverhangChamfer: shape.gridfinityOverhangChamfer,
    gridfinityOverhangSolid: shape.gridfinityOverhangSolid,
    gridfinityOverhangLipOnGrid: shape.gridfinityOverhangLipOnGrid,
    gridfinityCornerRadius: shape.gridfinityCornerRadius,
    gridfinityBinCornerRadius: shape.gridfinityBinCornerRadius,
    gridfinityCompartmentsX: shape.gridfinityCompartmentsX,
    gridfinityCompartmentsZ: shape.gridfinityCompartmentsZ,
    gridfinityDividerThickness: shape.gridfinityDividerThickness,
    gridfinityDividerHeight: shape.gridfinityDividerHeight,
    gridfinityDividerPositionsX: shape.gridfinityDividerPositionsX,
    gridfinityDividerPositionsZ: shape.gridfinityDividerPositionsZ,
    gridfinityCompartmentLabels: shape.gridfinityCompartmentLabels,
    gridfinityCompartmentSplits: shape.gridfinityCompartmentSplits,
    gridfinityOpenings: shape.gridfinityOpenings,
    gridfinityOpeningCorner: shape.gridfinityOpeningCorner,
    gridfinityOpeningCornerSize: shape.gridfinityOpeningCornerSize,
    gridfinityOutline: shape.gridfinityOutline,
    // Label shelves, finger scoops, dividers and an overhang's ring are joined by Manifold, and a side's notch, an overhang's chamfer, an outline plate's sockets, a plate's GridFlock puzzle, half cells, Swallowtail pockets and clip notches are cut by it; until it has loaded the bin is drawn without them (#455, #554, #1061).
    // Every bin is drawn again once Manifold is there: the list above missed compartment labels and splits, a tray's open
    // rim and the default ring overhang (Antigravity round 33). The revision changes once, when the kernel arrives.
    labelKernel: shape.kind === "gridfinity" || shape.gridfinityLabelBack || shape.gridfinityLabelFront || shape.gridfinityLabelLeft || shape.gridfinityLabelRight || shape.gridfinityScoopBack || shape.gridfinityScoopFront || shape.gridfinityScoopLeft || shape.gridfinityScoopRight || (shape.gridfinityCompartmentsX ?? 1) > 1 || (shape.gridfinityCompartmentsZ ?? 1) > 1 || (shape.gridfinityOpenings?.length ?? 0) > 0 || (shape.gridfinityOutline?.length ?? 0) > 0 || shape.gridfinityPuzzle === true || shape.gridfinityHalfCells === true || shape.gridfinitySwallowtail === true || shape.gridfinityClipNotches === true || shape.gridfinityOverhangSolid === true || shape.gridfinityOverhangLipOnGrid === true || (shape.gridfinityOverhangChamfer ?? 0) > 0 ? manifoldRevision() : undefined,
    knurlPattern: shape.knurlPattern,
    knurlCount: shape.knurlCount,
    knurlDepth: shape.knurlDepth,
    knurlAngle: shape.knurlAngle,
    knurlChamfer: shape.knurlChamfer,
    vase: shape.kind === "vase" ? `${vaseSettingsKey(shape.vase ?? null)}${vaseDraftBuild(shape.id) ? "~draft" : ""}` : undefined,
    dovetailNeckWidth: shape.dovetailNeckWidth,
    dovetailClearance: shape.dovetailClearance,
    skadisClearance: shape.skadisClearance,
    skadisFillet: shape.skadisFillet,
    skadisRound: shape.skadisRound,
    skadisHookStyle: shape.skadisHookStyle,
    skadisArm: shape.skadisArm,
    skadisArmThickness: shape.skadisArmThickness,
    skadisTip: shape.skadisTip,
    skadisOpening: shape.skadisOpening,
    skadisForkGap: shape.skadisForkGap,
    skadisSnapLock: shape.skadisSnapLock,
    skadisPart: shape.skadisPart,
    skadisWall: shape.skadisWall,
    skadisFloor: shape.skadisFloor,
    skadisCornerRadius: shape.skadisCornerRadius,
    skadisBoard: shape.skadisBoard,
    skadisScrewHoles: shape.skadisScrewHoles,
    skadisLabel: shape.skadisLabel,
    skadisLabelWidth: shape.skadisLabelWidth,
    skadisLabelHeight: shape.skadisLabelHeight,
    skadisLabelThickness: shape.skadisLabelThickness,
    skadisNotchLeft: shape.skadisNotchLeft,
    skadisNotchFront: shape.skadisNotchFront,
    skadisNotchRight: shape.skadisNotchRight,
    skadisHookEveryRow: shape.skadisHookEveryRow,
    skadisHookMarks: shape.skadisHookMarks,
    skadisNotchWidth: shape.skadisNotchWidth,
    skadisNotchDepth: shape.skadisNotchDepth,
    skadisSlotChamfer: shape.skadisSlotChamfer,
    skadisSplitBed: shape.skadisSplitBed,
    skadisScrewSpacing: shape.skadisScrewSpacing,
    skadisScrewSize: shape.skadisScrewSize,
    skadisDividersX: shape.skadisDividersX,
    skadisDividersZ: shape.skadisDividersZ,
    skadisDividerThickness: shape.skadisDividerThickness,
    skadisDividerHeight: shape.skadisDividerHeight,
    skadisDividerInsert: shape.skadisDividerInsert,
    skadisOpenEdges: shape.skadisOpenEdges,
    skadisRailSlot: shape.skadisRailSlot,
    skadisBoardPattern: shape.skadisBoardPattern,
    skadisPatternRib: shape.skadisPatternRib,
    // The bin, cup, board and a rounded hook are cut by Manifold: until it has loaded they are drawn plain (skadisGeometry.ts).
    skadisKernel: shape.kind === "skadis" && skadisNeedsKernel(shape.skadisPart, shape.skadisRound, shape.skadisClearance, shape.skadisHookStyle, shape.skadisSnapLock) ? manifoldRevision() : undefined,
    loftBottomOutline: shape.loftBottomOutline,
    loftTopOutline: shape.loftTopOutline,
    loftBottomWidth: shape.loftBottomWidth,
    loftBottomDepth: shape.loftBottomDepth,
    loftTopWidth: shape.loftTopWidth,
    loftTopDepth: shape.loftTopDepth,
    loftBottomCorner: shape.loftBottomCorner,
    loftTopCorner: shape.loftTopCorner,
    loftBottomSides: shape.loftBottomSides,
    loftTopSides: shape.loftTopSides,
    loftOffsetX: shape.loftOffsetX,
    loftOffsetZ: shape.loftOffsetZ,
    loftWall: shape.loftWall,
    loftTopWall: shape.loftTopWall,
    loftBottomLip: shape.loftBottomLip,
    loftTopLip: shape.loftTopLip,
    loftTwist: shape.loftTwist,
    loftSmooth: shape.loftSmooth,
    loftSegments: shape.loftSegments,
    loftSections: shape.loftSections,
    loftThrough: shape.loftThrough,
    slotEndRatio: shape.slotEndRatio,
    coveRadius: shape.coveRadius,
    coveLand: shape.coveLand,
    archPartModel: shape.archPartModel,
    archPartWidth: shape.archPartWidth,
    archPartHeight: shape.archPartHeight,
    archPartRelief: shape.archPartRelief,
    archPartScale: shape.archPartScale,
    archPartPanes: shape.archPartPanes,
    archPartArch: shape.archPartArch,
    archPartOpenPanes: shape.archPartOpenPanes,
    archPartLightHole: shape.archPartLightHole,
    archPartHollow: shape.archPartHollow,
    archPartPotUpright: shape.archPartPotUpright,
    archPartSmokeDia: shape.archPartSmokeDia,
    archPartBarWidth: shape.archPartBarWidth,
    archPartText: shape.archPartText,
    archPartTextBothSides: shape.archPartTextBothSides,
    archPartRoofAngle: shape.archPartRoofAngle,
    archPartWall: shape.archPartWall,
    archPartClearance: shape.archPartClearance,
    archPartBevel: shape.archPartBevel,
    archPartPose: shape.archPartPose,
    archPartCutout: shape.archPartCutout,
    // A building part is joined into one body once the kernel is there (archPartShape.ts).
    archPartKernel: shape.kind === "archPart" ? manifoldRevision() : undefined,
    pictureFrame: shape.kind === "pictureFrame" ? pictureFrameSettingsKey(shape.pictureFrame) : undefined,
    // A frame's keyhole hangers are cut once the kernel is there (pictureFrameShape.ts).
    pictureFrameKernel: shape.kind === "pictureFrame" ? pictureFrameKernelRevision(shape.pictureFrame) : undefined,
    loftTiltX: shape.loftTiltX,
    loftTiltZ: shape.loftTiltZ,
    screwHoleShaft: shape.screwHoleShaft,
    screwHoleHeadDepth: shape.screwHoleHeadDepth,
    screwHoleAngle: shape.screwHoleAngle,
    screwHoleSlot: shape.screwHoleSlot,
    screwHoleRecess: shape.screwHoleRecess,
    screwHoleChamfer: shape.screwHoleChamfer,
    // The drill point as built: a solid, the double countersink and a tapered body keep a flat end (drillPoint.ts).
    drillPoint: shapeDrillPointAngle(shape),
    portProfile: shape.portProfile,
    // A dovetail cut-out grows by its clearance, so body and socket differ.
    dovetailHole: shape.kind === "dovetail" ? Boolean(shape.hole) : undefined,
    cornerFillet: shape.cornerFillet,
    polygonFlat: shape.polygonFlat ? true : undefined,
    cornerFillets: shape.cornerFillets,
    topBottomFillet: shape.topBottomFillet,
        bottomFillet: shape.bottomFillet,
    roundedBoxQuality: shape.roundedBoxQuality,
    bentTubeProfile: shape.bentTubeProfile,
    bentTubeInnerProfile: shape.bentTubeInnerProfile,
    bentTubeSize: shape.bentTubeSize,
    bentTubeProfileWidth: shape.bentTubeProfileWidth,
    bentTubeWall: shape.bentTubeWall,
    bentTubeQuality: shape.bentTubeQuality,
    bentTubeSegments: shape.bentTubeSegments,
    bentTubeLid: shape.bentTubeLid,
    text: shape.text,
    font: shape.font,
    // A font of one's own can gain letters (a design's few, then the whole file): draw again then; a bin's letters (#1308) by their own font.
    fontRevision: customFontRevision(shape.kind === "gridfinity" ? shape.gridfinityLabelFont : shape.font),
    // The back text's own font, which may differ from the front's: its letters arriving draw the tag again too.
    backFontRevision: shape.textBack ? customFontRevision(shape.textBack.font) : undefined,
    textStroke: shape.textStroke,
    textSilhouette: shape.textSilhouette,
    textStretch: shape.textStretch,
    textVertical: shape.textVertical,
    textTwoLines: shape.textTwoLines,
    textPlate: shape.textPlate,
    textSpacing: shape.textSpacing,
    textKerning: shape.textKerning,
    textLetterWidth: shape.textLetterWidth,
    textFullCircle: shape.textFullCircle,
    textKeyring: shape.textKeyring,
    textKeyring2: shape.textKeyring2,
    textEdge: shape.textEdge,
    textFlush: shape.textFlush,
    textBack: shape.textBack,
    textBackFill: shape.textBackFill,
    textCable: shape.textCable,
    textLogo: shape.textLogo,
    // A fill or joined text is built by the 2D kernel; until it has loaded the text is drawn plain (#215, #916).
    fillKernel: shape.kind === "text" ? manifoldRevision() : undefined,
    textCurved: shape.textCurved,
    textRadius: shape.textRadius,
    textSize: shape.textSize,
    textInward: shape.textInward,
    textFlipped: shape.textFlipped,
    textArcTight: shape.textArcTight,
    textPath: shape.textPath,
    // A flare moves the foot/top outline outward and changes the edge topology (shapeFlare.ts).
    flare: shapeFlare(shape) ?? undefined,
    // Corner relief replaces a box hole's sharp corners with 3/4-circle cutouts (cornerRelief.ts).
    cornerRelief: shapeCornerReliefDiameter(shape) || undefined,
    mesh: [positions.length, positionSample],
    brep: [brep.length, brepSample],
    treatments: shape.edgeTreatments,
  }) + nestedSignatures(shape.groupedShapes, (child) => [child.id], tapeShapeTopologyKey);
}

/**
 * The signatures of a group's parts, appended to the group's own as they are. They used to be put into the group's
 * JSON as strings, and every level of nesting then escaped the quotes of the level below it again: a group nested
 * 19 deep (a Tinkercad import) made a signature of 346 MB and the tab ran out of memory (#683).
 */
export function nestedSignatures(children: WorkplaneShape[] | undefined, own: (child: WorkplaneShape) => unknown[], signature: (child: WorkplaneShape) => string): string {
  if (!children?.length) return "";
  return `[${children.map((child) => `${JSON.stringify(own(child))}${signature(child)}`).join(",")}]`;
}

/** Pins are display only (Discussions #2458, #2464): parts that differ in nothing else are the same parts here. */
const PART_KEY_SKIPPED_FIELDS = new Set(["pinnedSizes", "pinnedSelections"]);
/** Texts longer than this go into a parts key by their fingerprint, not in full. */
const PART_KEY_LONG_TEXT = 4096;
const partsResourceKeys = new WeakMap<object, number>();
const partsResourceKeysByContent = new Map<number, number>();

/** A 53-bit hash of a text (cyrb53): two different lists of parts all but never share one. */
function contentHash(text: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * A number for a group's parts that stays the same for parts alike in all but their pins: letting go of a size pinned
 * on a part inside a closed group hands the group a new list of parts, and its coloured mesh was built again for that.
 * A mesh of a part stands in by its own number, so the list is not written out in full.
 */
export function partsResourceKey(parts: readonly WorkplaneShape[] | null | undefined) {
  if (!parts) return 0;
  const known = partsResourceKeys.get(parts);
  if (known) return known;
  const content = JSON.stringify(parts, (key, value) => {
    if (PART_KEY_SKIPPED_FIELDS.has(key)) return undefined;
    if (key === "importedMesh" && value && typeof value === "object") return `#${shapeResourceId(value)}`;
    // A long text (an exact body's cadBrep, a picture's data URL, megabytes each) stands in by its fingerprint, which is
    // kept per text: a part left as it was is not written out and hashed again with every new list of parts. A changed
    // text has another fingerprint, so the key still changes with it.
    if (typeof value === "string" && value.length > PART_KEY_LONG_TEXT) return `$${stringResourceSignature(value).fingerprint}`;
    return value;
  });
  // Kept by a hash, so a long list of parts is not held on to after it has gone.
  const hash = contentHash(content);
  let id = partsResourceKeysByContent.get(hash);
  if (!id) {
    id = shapeResourceId({});
    partsResourceKeysByContent.set(hash, id);
  }
  partsResourceKeys.set(parts, id);
  return id;
}

export function shapeResourceId(value: object | null | undefined) {
  if (!value) return 0;
  const existing = shapeResourceIds.get(value);
  if (existing) return existing;
  const next = nextShapeResourceId;
  nextShapeResourceId += 1;
  shapeResourceIds.set(value, next);
  return next;
}

export function shapeTransformSignature(shape: WorkplaneShape) {
  return [
    shape.x,
    shape.z,
    shape.elevation ?? 0,
    shape.rotation,
    shape.rotationX ?? 0,
    shape.rotationZ ?? 0,
    Boolean(shape.mirrorX),
    Boolean(shape.mirrorY),
    Boolean(shape.mirrorZ),
  ].join("|");
}

/**
 * A picture plate holds its image as a data URL of several MB. The material signature is built
 * on every sync, also while a shape is dragged, so it carries the length and four short samples
 * instead of the whole string.
 */
export function dataUrlFingerprint(dataUrl: string | undefined): string {
  if (!dataUrl) return "";
  const length = dataUrl.length;
  const sample = (at: number) => dataUrl.slice(at, at + 24);
  return `${length}:${sample(0)}:${sample(Math.floor(length / 3))}:${sample(Math.floor((length * 2) / 3))}:${sample(Math.max(0, length - 24))}`;
}

export function shapeMaterialSignature(shape: WorkplaneShape): string {
  return JSON.stringify({
    edgeLines: edgeLineStyle.enabled ? edgeLineStyle.color : "",
    color: shape.color,
    textureLook: drawnForTextureLook(shape),
    // A bin's letters in a colour of their own (#1308) are drawn in a second material; the mesh stays as it is.
    letterColor: gridfinityLabelColor(shape),
    hole: shape.hole ? `${strongHoles ? "strong" : "plain"}:${holeOpacitySetting}` : false,
    flushFlicker: shape.hole || !keepsMaterialAcrossSelection(shape) ? flushFaces === "flicker" : false,
    transparent: Boolean(shape.transparent),
    // A material look of its own (Discussion #1529) draws the body with another material.
    finish: shapeFinish(shape) ?? "",
    multicolor: shape.groupedShapes?.length ? groupShowsPartColors(shape) : undefined,
    // A group turned into a bundle (or back) changes the colour of its selection outline.
    selectionOutline: selectionOutlineColorForShape(shape),
    imagePlate: shapeResourceId(shape.imagePlate),
    imageData: dataUrlFingerprint(shape.imagePlate?.dataUrl),
    imageOpacity: shape.imagePlate ? referenceImageOpacity(shape) : undefined,
    sourceFormat: shape.importedMesh?.sourceFormat ?? "",
    mirrored: mirroredAxisCount(shape) % 2,
    cadEdges: shapeResourceId(shape.cadDisplayEdges),
    cadEdgesVersion: shape.cadDisplayEdgesVersion ?? 0,
    cadEdgeDimensions: shape.cadDisplayEdges?.length ? [shapeWidth(shape), shapeDepth(shape), shape.height] : null,
  }) + nestedSignatures(shape.groupedShapes, (child) => [child.id, child.hidden], (child) => shapeMaterialSignature(groupChildAppearance(shape, child)));
}

/**
 * Die Seitenzahl der beiden Vielkoerper. Der Mehrkant ist eckig und bleibt bei
 * dem, was eingestellt ist; beim Zylinder waechst sie ohne eigene Angabe mit
 * dem Durchmesser mit.
 */
export function polygonSidesForShape(shape: WorkplaneShape) {
  if (shape.kind === "polygon") return shape.sides ?? 6;
  return roundSideCount(shape.sides, shapeWidth(shape), shapeDepth(shape));
}

/** The turn of a Polygon with a flat side in front (#1787); cylinder and ellipse share the build and stay unturned. */
function polygonFlatAngleForShape(shape: WorkplaneShape) {
  return shape.kind === "polygon" ? polygonFlatAngle(shape.sides, shape.polygonFlat) : 0;
}

export function shapeGeometrySignature(shape: WorkplaneShape): string {
  // A painted body is drawn from its mesh with the paint cut in, in millimetres (paintedBodyGeometry): its strokes,
  // its size and whether the kernel was there to cut them are part of it too.
  if (shapeShowsPaint(shape)) {
    return JSON.stringify({
      painted: shapeGeometrySignature({ ...shape, paint: undefined }),
      size: [shapeWidth(shape), shape.height, shapeDepth(shape)],
      strokes: shapeResourceId(shape.paint),
      kernel: manifoldRevision(),
    });
  }
  const taper = !shapeSupportsTaper(shape.kind) || !shapeHasTaper(shape)
    ? null
    : { ...shapeTaperDimensions(shape), baseWidth: shapeWidth(shape), baseDepth: shapeDepth(shape) };
  // Twist/lean reshape the mesh the same way taper does, so a change to
  // either has to bust this signature - otherwise the cached geometry from
  // before the twist stays on screen.
  // A slope along (slopeAlong.ts) rebuilds the mesh per vertex too, worked out in millimetres.
  const slope = shapeHasAlongDeform(shape)
    ? { end: shape.slopeEnd, side: shape.slopeSide, curve: shape.slopeCurve, from: shape.slopeFrom, sides: [shape.sideDrop, shape.sideCurve], narrow: [shape.narrowEnd, shape.narrowSide, shape.narrowCurve, shape.narrowStart, shape.narrowBoth], span: shape.slopeSpan }
    : null;
  const deform = shapeHasExtrudeDeform(shape) || slope
    ? { twist: shape.extrudeTwist, offsetX: shape.extrudeTopOffsetX, offsetZ: shape.extrudeTopOffsetZ, slope, pivot: extrudeTwistPivot(shape) }
    : null;
  if (shape.groupedShapes?.length && !shape.importedMesh) {
    return JSON.stringify({
      kind: "group",
      width: shapeWidth(shape),
      depth: shapeDepth(shape),
      height: shape.height,
      // A group drawn as separate parts is built again when the kernel has loaded and when its merged body is ready.
      displayMerge: groupDisplayMergeable(shape) ? [manifoldRevision(), groupDisplayRoundOf(shape)] : 0,
      // Changing Multicolor changes whether the merged mesh needs vertex colours, so the viewport object must be rebuilt.
      partColors: groupShowsPartColors(shape) ? partsResourceKey(shape.groupedShapes) : 0,
      // Without the choice made, a group shows its parts' colours but not their paint (groupChildLook).
      partPaint: groupShowsPartPaint(shape) || undefined,
      taper,
      deform,
    }) + nestedSignatures(
      shape.groupedShapes,
      (child) => [child.id, child.hidden, shapeWidth(child), shapeDepth(child), child.height, shapeTransformSignature(child)],
      shapeGeometrySignature,
    );
  }

  // A flared shape is built at its size from its outline (flaredShapeGeometry.ts).
  const flare = shapeFlare(shape);
  if (flare) {
    return JSON.stringify({
      kind: shape.kind,
      flare,
      size: [shapeWidth(shape), shapeDepth(shape), shape.height],
      outline: [shape.sides, shape.polygonFlat, shape.cornerFillet, shape.cornerFillets, shape.slotEndRatio],
    });
  }

  if (shape.importedMesh) {
    return JSON.stringify({
      kind: "mesh",
      mesh: shapeResourceId(shape.importedMesh),
      // A cut group in its parts' colours carries them in the geometry.
      partColors: !shape.hole && groupShowsPartColors(shape) ? partsResourceKey(shape.groupedShapes) : 0,
      taper,
      deform,
      preserve: preservesEdgeTreatmentSize(shape)
        ? [shapeWidth(shape), shapeDepth(shape), shape.height, shape.edgeTreatments]
        : false,
    });
  }

  // These are unit bodies stretched by the mesh; a twist or lean is worked out in millimetres
  // (taperGeometryForShape), so then the size is part of the geometry too.
  const size = deform ? [shapeWidth(shape), shapeDepth(shape), shape.height] : undefined;
  if (shape.kind === "box" && !(shape.radius && shape.radius > 0)) {
    // Corner relief (Discussion #2296) is built at its size: the circles keep their diameter when the box is resized.
    const relief = shapeCornerReliefDiameter(shape);
    if (relief > 0) return JSON.stringify({ kind: "box", relief, size: [shapeWidth(shape), shapeDepth(shape), shape.height] });
    // A frame is built at its size: its bars keep their thickness when the box is resized.
    const frame = shapeBoxFrame(shape);
    // Openings with rounded corners from the front and side are cut by the mesh kernel: built again once it has loaded.
    if (frame) return JSON.stringify({ kind: "box", frame, kernel: boxFrameNeedsMeshKernel(frame) ? manifoldRevision() : 0, size: [shapeWidth(shape), shapeDepth(shape), shape.height] });
    return JSON.stringify({ kind: "box", taper, deform, size });
  }
  if (shape.kind === "roundedBox") {
    // Made a frame, it is built at its size with its corners and the opening's corners in the frame.
    const frame = shapeBoxFrame(shape);
    // With a rounded top or bottom it is cut by the mesh kernel, so it is built again once that has loaded (boxFrameEnds.ts).
    if (frame) return JSON.stringify({ kind: "roundedBox", frame, quality: shape.roundedBoxQuality, kernel: boxFrameNeedsMeshKernel(frame) ? manifoldRevision() : 0, size: [shapeWidth(shape), shapeDepth(shape), shape.height] });
  }
  if (shape.kind === "cylinder" || shape.kind === "ellipse") {
    // A drilled hole is built at its size (Discussion #621): its tip follows the diameter, not the height.
    const drillPoint = shapeDrillPointAngle(shape);
    // A slice of a cylinder is built at its size, like the sector it is drawn as.
    const slice = shapeCylinderSlice(shape);
    if (slice !== undefined) return JSON.stringify({ kind: "cylinder", slice, taper, deform, size: [shapeWidth(shape), shapeDepth(shape), shape.height] });
    return JSON.stringify({ kind: shape.kind, sides: polygonSidesForShape(shape), segments: shape.segments, taper, deform, size: drillPoint === undefined ? size : [shapeWidth(shape), shapeDepth(shape), shape.height], drillPoint });
  }
  if (shape.kind === "polygon") {
    // Rounded corners are built in millimetres, so the size is part of the geometry.
    if ((shape.cornerFillet ?? 0) > 0) {
      return JSON.stringify({ kind: "polygon", sides: shape.sides, flat: Boolean(shape.polygonFlat), cornerFillet: shape.cornerFillet, taper, deform, size: [shapeWidth(shape), shapeDepth(shape), shape.height] });
    }
    return JSON.stringify({ kind: "polygon", sides: shape.sides, flat: Boolean(shape.polygonFlat), segments: shape.segments, taper, deform, size });
  }
  if (shape.kind === "sphere") {
    return JSON.stringify({ kind: "sphere", steps: shape.steps, taper, deform, size });
  }

  return JSON.stringify({
    kind: shape.kind,
    rulerInch: shape.kind === "ruler" ? rulerInchScale : undefined,
    geometryRevision: shape.kind === "pyramid" ? 2 : undefined,
    width: shapeWidth(shape),
    depth: shapeDepth(shape),
    height: shape.height,
    radius: shape.radius,
    steps: shape.steps,
    sides: shape.sides,
    torusTubeRatio: shape.torusTubeRatio,
    torusAngle: shape.torusAngle,
    torusRingAngle: shape.torusRingAngle,
    torusHollow: shape.torusHollow,
    torusWall: shape.torusWall,
    bevel: shape.bevel,
    segments: shape.segments,
    topRadius: shape.topRadius,
    baseRadius: shape.baseRadius,
    curvedConeTop: shape.curvedConeTop,
    curvedConeBend: shape.curvedConeBend,
    keyholeShank: shape.keyholeShank,
    keyholeLip: shape.keyholeLip,
    arrowStyle: shape.arrowStyle,
    arrowShaft: shape.arrowShaft,
    arrowHead: shape.arrowHead,
    arrowHeadWidth: shape.arrowHeadWidth,
    arrowAngle: shape.arrowAngle,
    arrowDouble: shape.arrowDouble,
    arrowReverse: shape.arrowReverse,
    headCrown: shape.headCrown,
    headJaw: shape.headJaw,
    headNeck: shape.headNeck,
    headTop: shape.headTop,
    headNeckStraight: shape.headNeckStraight,
    eggParts: shape.eggParts,
    eggWidth: shape.eggWidth,
    eggHeight: shape.eggHeight,
    eggWidest: shape.eggWidest,
    eggBase: shape.eggBase,
    eggHole: shape.eggHole,
    eggWall: shape.eggWall,
    eggGap: shape.eggGap,
    eggNeck: shape.eggNeck,
    eggPitch: shape.eggPitch,
    eggTeeth: shape.eggTeeth,
    eggToothHeight: shape.eggToothHeight,
    eggCrackAt: shape.eggCrackAt,
    eggCrackWidth: shape.eggCrackWidth,
    eggCrackDepth: shape.eggCrackDepth,
    screwBossFastener: shape.screwBossFastener,
    // A boss grouped as a hole is drawn as its hole alone (see screwBossCavityMesh).
    screwBossAsHole: shape.kind === "screwBoss" && shape.hole ? true : undefined,
    screwBossSize: shape.screwBossSize,
    screwBossHole: shape.screwBossHole,
    screwBossHoleDepth: shape.screwBossHoleDepth,
    screwBossDiameter: shape.screwBossDiameter,
    screwBossGussets: shape.screwBossGussets,
    screwBossGussetHeight: shape.screwBossGussetHeight,
    screwBossGussetThickness: shape.screwBossGussetThickness,
    snapFitPart: shape.snapFitPart,
    snapFitThickness: shape.snapFitThickness,
    snapFitUndercut: shape.snapFitUndercut,
    snapFitClearance: shape.snapFitClearance,
    snapFitLeadAngle: shape.snapFitLeadAngle,
    snapFitRetainAngle: shape.snapFitRetainAngle,
    snapFitFoot: shape.snapFitFoot,
    latchPart: shape.latchPart,
    latchWidth: shape.latchWidth,
    latchGrip: shape.latchGrip,
    latchSpacing: shape.latchSpacing,
    latchPinsFitBox: shape.latchPinsFitBox,
    ribStyle: shape.ribStyle,
    ribTop: shape.ribTop,
    ribFoot: shape.ribFoot,
    ribThickness: shape.ribThickness,
    ribFootThickness: shape.ribFootThickness,
    ribFootShape: shape.ribFootShape,
    topWidth: shape.topWidth,
    topDepth: shape.topDepth,
    pyramidCentred: shape.pyramidCentred ? true : undefined,
    taperTopWidth: shape.taperTopWidth,
    taperTopDepth: shape.taperTopDepth,
    taperBottomWidth: shape.taperBottomWidth,
    taperBottomDepth: shape.taperBottomDepth,
    taperTopScale: shape.taperTopScale,
    taperBottomScale: shape.taperBottomScale,
    extrudeTwist: shape.extrudeTwist,
    twistPivot: extrudeTwistPivot(shape),
    extrudeTopOffsetX: shape.extrudeTopOffsetX,
    extrudeTopOffsetZ: shape.extrudeTopOffsetZ,
    slopeEnd: shape.slopeEnd,
    slopeSide: shape.slopeSide,
    slopeCurve: shape.slopeCurve,
    slopeFrom: shape.slopeFrom,
    sideDrop: shape.sideDrop,
    sideCurve: shape.sideCurve,
    narrowEnd: shape.narrowEnd,
    narrowSide: shape.narrowSide,
    narrowCurve: shape.narrowCurve,
    narrowStart: shape.narrowStart,
    narrowBoth: shape.narrowBoth,
    teeth: shape.teeth,
    toothSize: shape.toothSize,
    toothWidth: shape.toothWidth,
    centerHoleSize: shape.centerHoleSize,
    boreForm: shape.boreForm,
    boreFlat: shape.boreFlat,
    boreTeeth: shape.boreTeeth,
    boreClearance: shape.boreClearance,
    boreRotation: shape.boreRotation,
    hirthSteepFlank: shape.hirthSteepFlank,
    hirthReverse: shape.hirthReverse,
    patties: shape.patties,
    pulleyGroove: shape.pulleyGroove,
    pulleyDiameter: shape.pulleyDiameter,
    pulleyGrooveAngle: shape.pulleyGrooveAngle,
    pulleyGrooveDepth: shape.pulleyGrooveDepth,
    pulleyGrooveWidth: shape.pulleyGrooveWidth,
    pulleyRopeDiameter: shape.pulleyRopeDiameter,
    pulleyThrustRing: shape.pulleyThrustRing,
    pulleyThrustRingHeight: shape.pulleyThrustRingHeight,
    pulleyThrustRingDiameter: shape.pulleyThrustRingDiameter,
    pulleyBearing: shape.pulleyBearing,
    pulleyBearingCount: shape.pulleyBearingCount,
    pulleyBeltWidth: shape.pulleyBeltWidth,
    pulleyFlange: shape.pulleyFlange,
    pulleyFlangeRise: shape.pulleyFlangeRise,
    pulleyHubHeight: shape.pulleyHubHeight,
    pulleyHubDiameter: shape.pulleyHubDiameter,
    bearingBore: shape.bearingBore,
    bearingOuterDiameter: shape.bearingOuterDiameter,
    bearingWidth: shape.bearingWidth,
    bearingClearance: shape.bearingClearance,
    bearingRidgeDepth: shape.bearingRidgeDepth,
    gearType: shape.gearType,
    gearRim: shape.gearRim,
    wormStarts: shape.wormStarts,
    wormDiameterFactor: shape.wormDiameterFactor,
    wormHand: shape.wormHand,
    wormThroated: shape.wormThroated,
    ratchetToothDepth: shape.ratchetToothDepth,
    ratchetDirection: shape.ratchetDirection,
    helixAngle: shape.helixAngle,
    bevelHelixAngle: shape.bevelHelixAngle,
    ringRackHelixAngle: shape.ringRackHelixAngle,
    ringRackHerringbone: shape.ringRackHerringbone,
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
    threadDepth: shape.threadDepth,
    threadFlankAngle: shape.threadFlankAngle,
    threadQuality: shape.threadQuality,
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
    springTurns: shape.springTurns,
    springWire: shape.springWire,
    springHand: shape.springHand,
    springQuality: shape.springQuality,
    springForm: shape.springForm,
    springPattern: shape.springPattern,
    springEnds: shape.springEnds,
    springInner: shape.springInner,
    helixQuality: shape.helixQuality,
    gearProfile: shape.gearProfile,
    gearPressureAngle: shape.gearPressureAngle,
    gearBacklash: shape.gearBacklash,
    starPoints: shape.starPoints,
    starInnerSize: shape.starInnerSize,
    starOuterFillet: shape.starOuterFillet,
    starInnerFillet: shape.starInnerFillet,
    starQuality: shape.starQuality,
    heartTipFillet: shape.heartTipFillet,
    heartQuality: shape.heartQuality,
    crescentThickness: shape.crescentThickness,
    crescentTipFillet: shape.crescentTipFillet,
    crescentQuality: shape.crescentQuality,
    sectorAngle: shape.sectorAngle,
    sectorInnerDiameter: shape.sectorInnerDiameter,
    sectorEndRadius: shape.sectorEndRadius,
    honeycombCellSize: shape.honeycombCellSize,
    honeycombWallThickness: shape.honeycombWallThickness,
    honeycombFrameWidth: shape.honeycombFrameWidth,
    windowFrameColumns: shape.windowFrameColumns,
    windowFrameRows: shape.windowFrameRows,
    windowFrameBorder: shape.windowFrameBorder,
    windowFrameDivider: shape.windowFrameDivider,
    vesaSpacing: shape.vesaSpacing,
    vesaHole: shape.vesaHole,
    vesaCorner: shape.vesaCorner,
    pipeClampDiameter: shape.pipeClampDiameter,
    pipeClampPlay: shape.pipeClampPlay,
    pipeClampWall: shape.pipeClampWall,
    pipeClampGap: shape.pipeClampGap,
    pipeClampScrewSize: shape.pipeClampScrewSize,
    pipeClampSinkHead: shape.pipeClampSinkHead,
    pipeClampNutPocket: shape.pipeClampNutPocket,
    pipeClampParts: shape.pipeClampParts,
    pipeClampSingleEar: shape.pipeClampSingleEar,
    pipeClampSpacer: shape.pipeClampSpacer,
    pipeClampSpacerThickness: shape.pipeClampSpacerThickness,
    pipeClampSlots: shape.pipeClampSlots,
    pipeClampSlotWidth: shape.pipeClampSlotWidth,
    pipeClampSlotPitch: shape.pipeClampSlotPitch,
    pipeClampSlotDepth: shape.pipeClampSlotDepth,
    pipeClampDiameter2: shape.pipeClampDiameter2,
    pipeClampScrewRows: shape.pipeClampScrewRows,
    // A clamp for two pipes is cut by Manifold: until it has loaded the first ring is drawn alone (pipeClamp.ts).
    pipeClampKernel: shape.kind === "pipeClamp" && pipeClampNeedsKernel(shape) ? manifoldRevision() : undefined,
    ladderWidth: shape.ladderWidth,
    ladderRail: shape.ladderRail,
    ladderRung: shape.ladderRung,
    ladderRungSpacing: shape.ladderRungSpacing,
    ladderFirstRung: shape.ladderFirstRung,
    ladderBrackets: shape.ladderBrackets,
    ladderBracketSetback: shape.ladderBracketSetback,
    ladderBracketThickness: shape.ladderBracketThickness,
    ladderBracketBottom: shape.ladderBracketBottom,
    ladderBracketTop: shape.ladderBracketTop,
    ladderCage: shape.ladderCage,
    ladderCageStart: shape.ladderCageStart,
    ladderCageEnd: shape.ladderCageEnd,
    ladderCageWidth: shape.ladderCageWidth,
    ladderCageDepth: shape.ladderCageDepth,
    ladderHoopSpacing: shape.ladderHoopSpacing,
    ladderHoopThickness: shape.ladderHoopThickness,
    ladderCageBars: shape.ladderCageBars,
    ladderBarThickness: shape.ladderBarThickness,
    ladderKernel: shape.kind === "cagedLadder" ? manifoldRevision() : undefined,
    houseRoofType: shape.houseRoofType,
    houseRoofPitch: shape.houseRoofPitch,
    houseRoofLowerPitch: shape.houseRoofLowerPitch,
    houseRoofBreak: shape.houseRoofBreak,
    houseRoofHip: shape.houseRoofHip,
    houseRoofOverhang: shape.houseRoofOverhang,
    houseRoofEdge: shape.houseRoofEdge,
    stairsRise: shape.stairsRise,
    stairsRisers: shape.stairsRisers,
    stairsWidth: shape.stairsWidth,
    stairsTread: shape.stairsTread,
    stairsLanding: shape.stairsLanding,
    stairsStyle: shape.stairsStyle,
    stairsPlank: shape.stairsPlank,
    stairsStringer: shape.stairsStringer,
    stairsRailing: shape.stairsRailing,
    stairsRailHeight: shape.stairsRailHeight,
    stairsRailThickness: shape.stairsRailThickness,
    stairsKernel: shape.kind === "entryStairs" ? manifoldRevision() : undefined,
    platformLength: shape.platformLength,
    platformWidth: shape.platformWidth,
    platformThickness: shape.platformThickness,
    platformFrame: shape.platformFrame,
    platformGrating: shape.platformGrating,
    platformBarsAlong: shape.platformBarsAlong,
    platformBar: shape.platformBar,
    platformGap: shape.platformGap,
    platformCrossBar: shape.platformCrossBar,
    platformCrossSpacing: shape.platformCrossSpacing,
    platformReliefDepth: shape.platformReliefDepth,
    platformMinimum: shape.platformMinimum,
    platformRailFront: shape.platformRailFront,
    platformRailBack: shape.platformRailBack,
    platformRailLeft: shape.platformRailLeft,
    platformRailRight: shape.platformRailRight,
    platformRailHeight: shape.platformRailHeight,
    platformRailThickness: shape.platformRailThickness,
    platformPostSpacing: shape.platformPostSpacing,
    platformMidrail: shape.platformMidrail,
    platformToePlate: shape.platformToePlate,
    platformToeHeight: shape.platformToeHeight,
    platformOpening: shape.platformOpening,
    platformOpeningWidth: shape.platformOpeningWidth,
    platformOpeningOffset: shape.platformOpeningOffset,
    platformV2: shape.platformV2,
    platformKernel: shape.kind === "gratingPlatform" ? manifoldRevision() : undefined,
    brickType: shape.brickType,
    brickLength: shape.brickLength,
    brickWidth: shape.brickWidth,
    brickPlates: shape.brickPlates,
    brickStuds: shape.brickStuds,
    brickHollow: shape.brickHollow,
    brickScale: shape.brickScale,
    brickPlay: shape.brickPlay,
    brickArm: shape.brickArm,
    brickV2: shape.brickV2,
    brickKernel: shape.kind === "brick" ? manifoldRevision() : undefined,
    brailleText: shape.brailleText,
    brailleGrade: shape.brailleGrade,
    brailleCells: shape.brailleCells,
    brailleDotDiameter: shape.brailleDotDiameter,
    brailleDotHeight: shape.brailleDotHeight,
    brailleDotSpacing: shape.brailleDotSpacing,
    brailleCellSpacing: shape.brailleCellSpacing,
    brailleLineSpacing: shape.brailleLineSpacing,
    braillePlate: shape.braillePlate,
    braillePlateThickness: shape.braillePlateThickness,
    brailleMargin: shape.brailleMargin,
    braillePlateWidth: shape.braillePlateWidth,
    braillePlateDepth: shape.braillePlateDepth,
    brailleKernel: shape.kind === "braille" ? manifoldRevision() : undefined,
    hingeKnuckles: shape.hingeKnuckles,
    hingeKnuckleWidth: shape.hingeKnuckleWidth,
    hingeConeSize: shape.hingeConeSize,
    hingeStyle: shape.hingeStyle,
    hingeSnapGrip: shape.hingeSnapGrip,
    hingeTeardrop: shape.hingeTeardrop,
    hingePinTight: shape.hingePinTight,
    hingePinDiameter: shape.hingePinDiameter,
    hingeLeafThickness: shape.hingeLeafThickness,
    hingeClearance: shape.hingeClearance,
    hingePinless: shape.hingePinless,
    hingeAngle: shape.hingeAngle,
    hingeScrewHoles: shape.hingeScrewHoles,
    hingeScrewDiameter: shape.hingeScrewDiameter,
    hingeScrewSpacing: shape.hingeScrewSpacing,
    hingeScrewAcross: shape.hingeScrewAcross,
    hingeScrewCountersink: shape.hingeScrewCountersink,
    hingeCornerRadius: shape.hingeCornerRadius,
    hingeLeafStyle: shape.hingeLeafStyle,
    hingeScrewHead: shape.hingeScrewHead,
    hingeNutWidth: shape.hingeNutWidth,
    gridfinityType: shape.gridfinityType,
    gridfinityLip: shape.gridfinityLip,
    gridfinityMagnets: shape.gridfinityMagnets,
    gridfinityHalfGrid: shape.gridfinityHalfGrid,
    gridfinityLargePlate: shape.gridfinityLargePlate,
    gridfinitySwallowtail: shape.gridfinitySwallowtail,
    gridfinitySwallowtailCorners: shape.gridfinitySwallowtailCorners,
    gridfinityTrayRim: shape.gridfinityTrayRim,
    gridfinityClipNotches: shape.gridfinityClipNotches,
    gridfinityHalfCells: shape.gridfinityHalfCells,
    gridfinityPuzzle: shape.gridfinityPuzzle,
    gridfinityPuzzleSides: shape.gridfinityPuzzleSides,
    gridfinityPuzzleFit: shape.gridfinityPuzzleFit,
    gridfinityStrip: shape.gridfinityStrip,
    gridfinityLabelBack: shape.gridfinityLabelBack,
    gridfinityLabelFront: shape.gridfinityLabelFront,
    gridfinityLabelLeft: shape.gridfinityLabelLeft,
    gridfinityLabelRight: shape.gridfinityLabelRight,
    gridfinityLabelBackWidth: shape.gridfinityLabelBackWidth,
    gridfinityLabelBackLength: shape.gridfinityLabelBackLength,
    gridfinityLabelBackOffset: shape.gridfinityLabelBackOffset,
    gridfinityLabelFrontWidth: shape.gridfinityLabelFrontWidth,
    gridfinityLabelFrontLength: shape.gridfinityLabelFrontLength,
    gridfinityLabelFrontOffset: shape.gridfinityLabelFrontOffset,
    gridfinityLabelLeftWidth: shape.gridfinityLabelLeftWidth,
    gridfinityLabelLeftLength: shape.gridfinityLabelLeftLength,
    gridfinityLabelLeftOffset: shape.gridfinityLabelLeftOffset,
    gridfinityLabelRightWidth: shape.gridfinityLabelRightWidth,
    gridfinityLabelRightLength: shape.gridfinityLabelRightLength,
    gridfinityLabelRightOffset: shape.gridfinityLabelRightOffset,
    gridfinityLabelCorner: shape.gridfinityLabelCorner,
    gridfinityLabelCornerSize: shape.gridfinityLabelCornerSize,
    gridfinityLabelSwap: shape.gridfinityLabelSwap,
    gridfinityLabelOutsideBack: shape.gridfinityLabelOutsideBack,
    gridfinityLabelOutsideFront: shape.gridfinityLabelOutsideFront,
    gridfinityLabelOutsideLeft: shape.gridfinityLabelOutsideLeft,
    gridfinityLabelOutsideRight: shape.gridfinityLabelOutsideRight,
    gridfinityLabelWedgeAngle: shape.gridfinityLabelWedgeAngle,
    gridfinityLabelWedgePullBack: shape.gridfinityLabelWedgePullBack,
    gridfinityLabelWedgePullFront: shape.gridfinityLabelWedgePullFront,
    gridfinityLabelWedgePullLeft: shape.gridfinityLabelWedgePullLeft,
    gridfinityLabelWedgePullRight: shape.gridfinityLabelWedgePullRight,
    gridfinityLabelBackText: shape.gridfinityLabelBackText,
    gridfinityLabelFrontText: shape.gridfinityLabelFrontText,
    gridfinityLabelLeftText: shape.gridfinityLabelLeftText,
    gridfinityLabelRightText: shape.gridfinityLabelRightText,
    gridfinityLabelFont: shape.gridfinityLabelFont,
    gridfinityLabelTextSize: shape.gridfinityLabelTextSize,
    // The letters on the shelves are laid out against the mirroring, so they come out of it the right way round (#1308).
    gridfinityLabelMirror: shape.kind === "gridfinity" && gridfinityLabelTextGiven(shape) ? [shape.mirrorX, shape.mirrorY, shape.mirrorZ] : undefined,
    // The letters' faces are sorted into a group of their own once they have a colour of their own (#1308); which colour is the material's.
    gridfinityLetterGroups: gridfinityLabelColor(shape) !== undefined,
    gridfinityScoopBack: shape.gridfinityScoopBack,
    gridfinityScoopFront: shape.gridfinityScoopFront,
    gridfinityScoopLeft: shape.gridfinityScoopLeft,
    gridfinityScoopRight: shape.gridfinityScoopRight,
    gridfinityScoopRadius: shape.gridfinityScoopRadius,
    gridfinityFloorHeight: shape.gridfinityFloorHeight,
    gridfinityOpenBack: shape.gridfinityOpenBack,
    gridfinityOpenFront: shape.gridfinityOpenFront,
    gridfinityOpenLeft: shape.gridfinityOpenLeft,
    gridfinityOpenRight: shape.gridfinityOpenRight,
    gridfinityLipChamfer: shape.gridfinityLipChamfer,
    gridfinityLipStoppers: shape.gridfinityLipStoppers,
    gridfinityWallThickness: shape.gridfinityWallThickness,
    gridfinityPaddingBack: shape.gridfinityPaddingBack,
    gridfinityPaddingFront: shape.gridfinityPaddingFront,
    gridfinityPaddingLeft: shape.gridfinityPaddingLeft,
    gridfinityPaddingRight: shape.gridfinityPaddingRight,
    gridfinityOverhangBack: shape.gridfinityOverhangBack,
    gridfinityOverhangFront: shape.gridfinityOverhangFront,
    gridfinityOverhangLeft: shape.gridfinityOverhangLeft,
    gridfinityOverhangRight: shape.gridfinityOverhangRight,
    gridfinityOverhangChamfer: shape.gridfinityOverhangChamfer,
    gridfinityOverhangSolid: shape.gridfinityOverhangSolid,
    gridfinityOverhangLipOnGrid: shape.gridfinityOverhangLipOnGrid,
    gridfinityCornerRadius: shape.gridfinityCornerRadius,
    gridfinityBinCornerRadius: shape.gridfinityBinCornerRadius,
    gridfinityCompartmentsX: shape.gridfinityCompartmentsX,
    gridfinityCompartmentsZ: shape.gridfinityCompartmentsZ,
    gridfinityDividerThickness: shape.gridfinityDividerThickness,
    gridfinityDividerHeight: shape.gridfinityDividerHeight,
    gridfinityDividerPositionsX: shape.gridfinityDividerPositionsX,
    gridfinityDividerPositionsZ: shape.gridfinityDividerPositionsZ,
    gridfinityCompartmentLabels: shape.gridfinityCompartmentLabels,
    gridfinityCompartmentSplits: shape.gridfinityCompartmentSplits,
    gridfinityOpenings: shape.gridfinityOpenings,
    gridfinityOpeningCorner: shape.gridfinityOpeningCorner,
    gridfinityOpeningCornerSize: shape.gridfinityOpeningCornerSize,
    gridfinityOutline: shape.gridfinityOutline,
    // Label shelves, finger scoops, dividers and an overhang's ring are joined by Manifold, and a side's notch, an overhang's chamfer, an outline plate's sockets, a plate's GridFlock puzzle, half cells, Swallowtail pockets and clip notches are cut by it; until it has loaded the bin is drawn without them (#455, #554, #1061).
    // Every bin is drawn again once Manifold is there: the list above missed compartment labels and splits, a tray's open
    // rim and the default ring overhang (Antigravity round 33). The revision changes once, when the kernel arrives.
    labelKernel: shape.kind === "gridfinity" || shape.gridfinityLabelBack || shape.gridfinityLabelFront || shape.gridfinityLabelLeft || shape.gridfinityLabelRight || shape.gridfinityScoopBack || shape.gridfinityScoopFront || shape.gridfinityScoopLeft || shape.gridfinityScoopRight || (shape.gridfinityCompartmentsX ?? 1) > 1 || (shape.gridfinityCompartmentsZ ?? 1) > 1 || (shape.gridfinityOpenings?.length ?? 0) > 0 || (shape.gridfinityOutline?.length ?? 0) > 0 || shape.gridfinityPuzzle === true || shape.gridfinityHalfCells === true || shape.gridfinitySwallowtail === true || shape.gridfinityClipNotches === true || shape.gridfinityOverhangSolid === true || shape.gridfinityOverhangLipOnGrid === true || (shape.gridfinityOverhangChamfer ?? 0) > 0 ? manifoldRevision() : undefined,
    knurlPattern: shape.knurlPattern,
    knurlCount: shape.knurlCount,
    knurlDepth: shape.knurlDepth,
    knurlAngle: shape.knurlAngle,
    knurlChamfer: shape.knurlChamfer,
    vase: shape.kind === "vase" ? `${vaseSettingsKey(shape.vase ?? null)}${vaseDraftBuild(shape.id) ? "~draft" : ""}` : undefined,
    dovetailNeckWidth: shape.dovetailNeckWidth,
    dovetailClearance: shape.dovetailClearance,
    skadisClearance: shape.skadisClearance,
    skadisFillet: shape.skadisFillet,
    skadisRound: shape.skadisRound,
    skadisHookStyle: shape.skadisHookStyle,
    skadisArm: shape.skadisArm,
    skadisArmThickness: shape.skadisArmThickness,
    skadisTip: shape.skadisTip,
    skadisOpening: shape.skadisOpening,
    skadisForkGap: shape.skadisForkGap,
    skadisSnapLock: shape.skadisSnapLock,
    skadisPart: shape.skadisPart,
    skadisWall: shape.skadisWall,
    skadisFloor: shape.skadisFloor,
    skadisCornerRadius: shape.skadisCornerRadius,
    skadisBoard: shape.skadisBoard,
    skadisScrewHoles: shape.skadisScrewHoles,
    skadisLabel: shape.skadisLabel,
    skadisLabelWidth: shape.skadisLabelWidth,
    skadisLabelHeight: shape.skadisLabelHeight,
    skadisLabelThickness: shape.skadisLabelThickness,
    skadisNotchLeft: shape.skadisNotchLeft,
    skadisNotchFront: shape.skadisNotchFront,
    skadisNotchRight: shape.skadisNotchRight,
    skadisHookEveryRow: shape.skadisHookEveryRow,
    skadisHookMarks: shape.skadisHookMarks,
    skadisNotchWidth: shape.skadisNotchWidth,
    skadisNotchDepth: shape.skadisNotchDepth,
    skadisSlotChamfer: shape.skadisSlotChamfer,
    skadisSplitBed: shape.skadisSplitBed,
    skadisScrewSpacing: shape.skadisScrewSpacing,
    skadisScrewSize: shape.skadisScrewSize,
    skadisDividersX: shape.skadisDividersX,
    skadisDividersZ: shape.skadisDividersZ,
    skadisDividerThickness: shape.skadisDividerThickness,
    skadisDividerHeight: shape.skadisDividerHeight,
    skadisDividerInsert: shape.skadisDividerInsert,
    skadisOpenEdges: shape.skadisOpenEdges,
    skadisRailSlot: shape.skadisRailSlot,
    skadisBoardPattern: shape.skadisBoardPattern,
    skadisPatternRib: shape.skadisPatternRib,
    // The bin, cup, board and a rounded hook are cut by Manifold: until it has loaded they are drawn plain (skadisGeometry.ts).
    skadisKernel: shape.kind === "skadis" && skadisNeedsKernel(shape.skadisPart, shape.skadisRound, shape.skadisClearance, shape.skadisHookStyle, shape.skadisSnapLock) ? manifoldRevision() : undefined,
    loftBottomOutline: shape.loftBottomOutline,
    loftTopOutline: shape.loftTopOutline,
    loftBottomWidth: shape.loftBottomWidth,
    loftBottomDepth: shape.loftBottomDepth,
    loftTopWidth: shape.loftTopWidth,
    loftTopDepth: shape.loftTopDepth,
    loftBottomCorner: shape.loftBottomCorner,
    loftTopCorner: shape.loftTopCorner,
    loftBottomSides: shape.loftBottomSides,
    loftTopSides: shape.loftTopSides,
    loftOffsetX: shape.loftOffsetX,
    loftOffsetZ: shape.loftOffsetZ,
    loftWall: shape.loftWall,
    loftTopWall: shape.loftTopWall,
    loftBottomLip: shape.loftBottomLip,
    loftTopLip: shape.loftTopLip,
    loftTwist: shape.loftTwist,
    loftSmooth: shape.loftSmooth,
    loftSegments: shape.loftSegments,
    loftSections: shape.loftSections,
    loftThrough: shape.loftThrough,
    slotEndRatio: shape.slotEndRatio,
    coveRadius: shape.coveRadius,
    coveLand: shape.coveLand,
    archPartModel: shape.archPartModel,
    archPartWidth: shape.archPartWidth,
    archPartHeight: shape.archPartHeight,
    archPartRelief: shape.archPartRelief,
    archPartScale: shape.archPartScale,
    archPartPanes: shape.archPartPanes,
    archPartArch: shape.archPartArch,
    archPartOpenPanes: shape.archPartOpenPanes,
    archPartLightHole: shape.archPartLightHole,
    archPartHollow: shape.archPartHollow,
    archPartPotUpright: shape.archPartPotUpright,
    archPartSmokeDia: shape.archPartSmokeDia,
    archPartBarWidth: shape.archPartBarWidth,
    archPartText: shape.archPartText,
    archPartTextBothSides: shape.archPartTextBothSides,
    archPartRoofAngle: shape.archPartRoofAngle,
    archPartWall: shape.archPartWall,
    archPartClearance: shape.archPartClearance,
    archPartBevel: shape.archPartBevel,
    archPartPose: shape.archPartPose,
    archPartCutout: shape.archPartCutout,
    // A building part is joined into one body once the kernel is there (archPartShape.ts).
    archPartKernel: shape.kind === "archPart" ? manifoldRevision() : undefined,
    pictureFrame: shape.kind === "pictureFrame" ? pictureFrameSettingsKey(shape.pictureFrame) : undefined,
    // A frame's keyhole hangers are cut once the kernel is there (pictureFrameShape.ts).
    pictureFrameKernel: shape.kind === "pictureFrame" ? pictureFrameKernelRevision(shape.pictureFrame) : undefined,
    loftTiltX: shape.loftTiltX,
    loftTiltZ: shape.loftTiltZ,
    screwHoleShaft: shape.screwHoleShaft,
    screwHoleHeadDepth: shape.screwHoleHeadDepth,
    screwHoleAngle: shape.screwHoleAngle,
    screwHoleSlot: shape.screwHoleSlot,
    screwHoleRecess: shape.screwHoleRecess,
    screwHoleChamfer: shape.screwHoleChamfer,
    // The drill point as built: a solid, the double countersink and a tapered body keep a flat end (drillPoint.ts).
    drillPoint: shapeDrillPointAngle(shape),
    portProfile: shape.portProfile,
    // A dovetail cut-out grows by its clearance, so body and socket differ.
    dovetailHole: shape.kind === "dovetail" ? Boolean(shape.hole) : undefined,
    cornerFillet: shape.cornerFillet,
    polygonFlat: shape.polygonFlat ? true : undefined,
    cornerFillets: shape.cornerFillets,
    topBottomFillet: shape.topBottomFillet,
        bottomFillet: shape.bottomFillet,
    roundedBoxQuality: shape.roundedBoxQuality,
    bentTubeProfile: shape.bentTubeProfile,
    bentTubeInnerProfile: shape.bentTubeInnerProfile,
    bentTubeSize: shape.bentTubeSize,
    bentTubeProfileWidth: shape.bentTubeProfileWidth,
    bentTubeWall: shape.bentTubeWall,
    bentTubeQuality: shape.bentTubeQuality,
    bentTubeSegments: shape.bentTubeSegments,
    bentTubeLid: shape.bentTubeLid,
    text: shape.text,
    font: shape.font,
    // A font of one's own can gain letters (a design's few, then the whole file): draw again then; a bin's letters (#1308) by their own font.
    fontRevision: customFontRevision(shape.kind === "gridfinity" ? shape.gridfinityLabelFont : shape.font),
    // The back text's own font, which may differ from the front's: its letters arriving draw the tag again too.
    backFontRevision: shape.textBack ? customFontRevision(shape.textBack.font) : undefined,
    textStroke: shape.textStroke,
    textSilhouette: shape.textSilhouette,
    textStretch: shape.textStretch,
    textVertical: shape.textVertical,
    textTwoLines: shape.textTwoLines,
    textPlate: shape.textPlate,
    textSpacing: shape.textSpacing,
    textKerning: shape.textKerning,
    textLetterWidth: shape.textLetterWidth,
    textFullCircle: shape.textFullCircle,
    textKeyring: shape.textKeyring,
    textKeyring2: shape.textKeyring2,
    textEdge: shape.textEdge,
    textFlush: shape.textFlush,
    textBack: shape.textBack,
    textBackFill: shape.textBackFill,
    textCable: shape.textCable,
    textLogo: shape.textLogo,
    // A fill or joined text is built by the 2D kernel; until it has loaded the text is drawn plain (#215, #916).
    fillKernel: shape.kind === "text" ? manifoldRevision() : undefined,
    textCurved: shape.textCurved,
    textRadius: shape.textRadius,
    textSize: shape.textSize,
    textInward: shape.textInward,
    textFlipped: shape.textFlipped,
    textArcTight: shape.textArcTight,
    textPath: shape.textPath,
  });
}


/**
 * How close an own side has to run to a workplane's axis for the handles to stand on that axis: under two hundredths of
 * a degree. An angle is kept to hundredths, and the normal of a tiny face of an import is off by as much again. The box
 * round a body turned further than that against the axes is larger than the body, and a pull on one size wrote the others
 * larger too (2 degrees made a 10 mm wide bar 13.5 mm wide).
 */
const ALONG_WORKPLANE = 1 - 5e-8;

/** The dimension of a box (its own width, height or depth) that runs along each axis of a frame. */
export type BoxFrameDimensions = { x: "width" | "height" | "depth"; y: "width" | "height" | "depth"; z: "width" | "height" | "depth" };

/**
 * For a plain box that stands upright (turned only about its up axis) and three axes that each run along a
 * different one of the box's own axes, say those of a workplane on one of its side faces: which of the box's own
 * dimensions runs along each. Null for anything else, where the handles keep the shape's own axes.
 */
export function boxDimensionsAlongAxes(
  shape: WorkplaneShape,
  axes: { x: PlacementWorkplane["normal"]; y: PlacementWorkplane["normal"]; z: PlacementWorkplane["normal"] },
): BoxFrameDimensions | null {
  if (shape.kind !== "box" || shape.importedMesh || shapeHasTaper(shape) || shape.rotationX || shape.rotationZ) return null;
  const quaternion = quaternionForShape(shape);
  const own = [
    { name: "width" as const, vector: new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion) },
    { name: "height" as const, vector: new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion) },
    { name: "depth" as const, vector: new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion) },
  ];
  const along = (axis: PlacementWorkplane["normal"]) => {
    const direction = new THREE.Vector3(axis.x, axis.y, axis.z).normalize();
    return own.find((entry) => Math.abs(entry.vector.dot(direction)) > ALONG_WORKPLANE)?.name ?? null;
  };
  const x = along(axes.x);
  const y = along(axes.y);
  const z = along(axes.z);
  if (!x || !y || !z || new Set([x, y, z]).size !== 3) return null;
  return { x, y, z };
}

export function boxDimensionsAlongWorkplane(shape: WorkplaneShape, workplane: PlacementWorkplane): BoxFrameDimensions | null {
  return boxDimensionsAlongAxes(shape, { x: workplane.xAxis, y: workplane.normal, z: workplane.zAxis });
}

/** How close to the workplane's normal an own axis counts as standing on it: about 0.8 degrees, as for the size fields (orientedMeasures.ts). */
const LYING_ALIGNED = 1 - 1e-4;

/**
 * A body that lies on its side on a level workplane (Discussion #1838): one of its own sideways axes, its width or
 * its length, stands upright there, as after a quarter turn about X or Z. Its handles then stand upright on the
 * workplane too, as in Tinkercad - the height handle on top still pulls up - and not along the body's own axes,
 * where the height handle pointed sideways. Returns the upright frame's axes, each along one of the body's own
 * (it may still be turned about the upright by any angle), and the own measure that runs along each; null for a
 * body that stands, hangs upside down or is tilted.
 */
export function lyingFrameAxes(shape: WorkplaneShape, workplane: PlacementWorkplane): { xAxis: THREE.Vector3; yAxis: THREE.Vector3; zAxis: THREE.Vector3; dimensions: BoxFrameDimensions } | null {
  const up = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z).normalize();
  // Only a level workplane: on one that stands on a side face the handles keep the body's own axes (#933).
  if (up.y < LYING_ALIGNED) return null;
  const quaternion = quaternionForShape(shape);
  const own = [
    { name: "width" as const, vector: new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion) },
    { name: "height" as const, vector: new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion) },
    { name: "depth" as const, vector: new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion) },
  ];
  const upright = own.find((entry) => Math.abs(entry.vector.dot(up)) > LYING_ALIGNED);
  if (!upright || upright.name === "height") return null;
  const flat = own.filter((entry) => entry !== upright);
  const along = new THREE.Vector3(workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z).normalize();
  // The frame's x is the own axis nearer the workplane's x, so a body turned by right angles gets the workplane's axes.
  const first = Math.abs(flat[1].vector.dot(along)) > Math.abs(flat[0].vector.dot(along)) + 1e-6 ? flat[1] : flat[0];
  const second = first === flat[0] ? flat[1] : flat[0];
  const xAxis = first.vector.clone().multiplyScalar(first.vector.dot(along) < 0 ? -1 : 1).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, up).normalize();
  return { xAxis, yAxis: up, zAxis, dimensions: { x: first.name, y: upright.name, z: second.name } };
}

/**
 * The shapes by id, the first of each id as `find` gives it, for lookups of a whole selection: one pass instead of
 * a pass over every shape for every selected id (Antigravity, round 31).
 */
export function firstShapeById(shapes: readonly WorkplaneShape[], keep: (shape: WorkplaneShape) => boolean = () => true) {
  const byId = new Map<string, WorkplaneShape>();
  for (const shape of shapes) if (!byId.has(shape.id) && keep(shape)) byId.set(shape.id, shape);
  return byId;
}

export function selectionFrameForShapes(
  shapes: WorkplaneShape[],
  selectedIds: string[],
  workplane?: PlacementWorkplane,
  /** The box along the workplane's own axes, however the shapes are turned: for rotation arrows that stay with the plate. */
  onWorkplaneAxes = false,
): SelectionFrame | null {
  const byId = firstShapeById(shapes);
  const selected = selectedIds.map((id) => byId.get(id)).filter((shape): shape is WorkplaneShape => Boolean(shape && !shape.hidden));
  if (selected.length === 0) {
    return null;
  }

  const singleShape = selected.length === 1 ? selected[0] : null;
  // A workplane only wins over the shape's own rotation when it's a real,
  // user-picked plane - the always-present default (no plane ever chosen)
  // must not force a single rotated shape's resize/rotate handles onto world
  // axes, or a tilted cylinder distorts when dragged.
  // A shape's handles write their sizes to its own width, depth and height, so a workplane that stands across
  // its up axis (on a side face) must not give them its axes: the sizes would land on the wrong dimensions (#933).
  // Nor one the shape is turned on (a box turned 90° on a raised face): its width would become the depth (#1163).
  const singleQuaternion = singleShape ? quaternionForShape(singleShape) : null;
  const alongWorkplane = (axis: THREE.Vector3, workplaneAxis: PlacementWorkplane["normal"]) =>
    Math.abs(axis.applyQuaternion(singleQuaternion!).dot(new THREE.Vector3(workplaneAxis.x, workplaneAxis.y, workplaneAxis.z).normalize())) > ALONG_WORKPLANE;
  // A plain box on a workplane that stands on one of its side faces (Discussion #1351): the handles follow that
  // workplane, as in Tinkercad, and write each size to the box's own dimension that runs along their axis.
  const onSideFace = Boolean(singleShape && workplane && !placementWorkplaneIsBase(workplane))
    && (() => {
      const dimensions = boxDimensionsAlongWorkplane(singleShape!, workplane!);
      return Boolean(dimensions) && dimensions!.y !== "height";
    })();
  const useWorkplane = Boolean(workplane) && (onWorkplaneAxes || !placementWorkplaneIsBase(workplane!)
    && (!singleShape || (alongWorkplane(new THREE.Vector3(0, 1, 0), workplane!.normal) && alongWorkplane(new THREE.Vector3(1, 0, 0), workplane!.xAxis)) || onSideFace));
  // A body lying on its side on a level workplane (Discussion #1838): the handles stand upright on the workplane.
  // Only where a workplane is passed, for the handles and their marks: without one the frame stays the body's own.
  const lying = singleShape && workplane && !useWorkplane ? lyingFrameAxes(singleShape, workplane) : null;
  const quaternion = useWorkplane
    ? placementWorkplaneQuaternion(workplane!)
    : lying
      ? new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(lying.xAxis, lying.yAxis, lying.zAxis)).normalize()
      : singleShape ? quaternionForShape(singleShape) : new THREE.Quaternion();
  const xAxis = useWorkplane
    ? new THREE.Vector3(workplane!.xAxis.x, workplane!.xAxis.y, workplane!.xAxis.z).normalize()
    : lying ? lying.xAxis : new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion).normalize();
  const yAxis = useWorkplane
    ? new THREE.Vector3(workplane!.normal.x, workplane!.normal.y, workplane!.normal.z).normalize()
    : lying ? lying.yAxis : new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion).normalize();
  const zAxis = useWorkplane
    ? new THREE.Vector3(workplane!.zAxis.x, workplane!.zAxis.y, workplane!.zAxis.z).normalize()
    : lying ? lying.zAxis : new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion).normalize();
  const localMin = new THREE.Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const localMax = new THREE.Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
  const origin = useWorkplane
    ? new THREE.Vector3(workplane!.origin.x, workplane!.origin.y, workplane!.origin.z)
    : singleShape ? shapeCenter(singleShape) : new THREE.Vector3();

  if (!useWorkplane && !singleShape) {
    selected.forEach((shape) => origin.add(shapeCenter(shape)));
    origin.multiplyScalar(1 / selected.length);
  }

  selected.forEach((shape) => {
    // One body's frame is its own box, whose sides its handles set. Round several bodies it lies where they really end:
    // beside a post turned 45 degrees about its own axis it stood 4 mm off, and its figures were not the selection's.
    const { min, max } = (singleShape ? projectShapeExtent : measuredShapeExtent)(shape, xAxis, yAxis, zAxis, origin);
    localMin.min(min);
    localMax.max(max);
  });

  const localCenter = localMin.clone().add(localMax).multiplyScalar(0.5);
  const center = origin.clone()
    .addScaledVector(xAxis, localCenter.x)
    .addScaledVector(yAxis, localCenter.y)
    .addScaledVector(zAxis, localCenter.z);
  const width = Math.max(MIN_SHAPE_SIZE, localMax.x - localMin.x);
  const height = Math.max(MIN_SHAPE_SIZE, localMax.y - localMin.y);
  const depth = Math.max(MIN_SHAPE_SIZE, localMax.z - localMin.z);

  const frame: SelectionFrame = {
    ids: selected.map((shape) => shape.id),
    center,
    quaternion,
    xAxis,
    yAxis,
    zAxis,
    width,
    height,
    depth,
    min: new THREE.Vector3(-width / 2, -height / 2, -depth / 2),
    max: new THREE.Vector3(width / 2, height / 2, depth / 2),
    singleShape,
    ...(lying ? { lying: lying.dimensions } : {}),
  };
  // The height over the workplane is the bodies' own, not a turned box's corner (liftGeometryForFrame).
  rememberFrameReach(frame, (axis) => {
    const { min, max } = measuredShapesExtent(selected, axis, axis, axis, new THREE.Vector3());
    return { low: min.x, high: max.x };
  });
  return frame;
}

export function refreshFrozenObjectMatrix(object: THREE.Object3D) {
  object.updateMatrix();
  object.updateMatrixWorld(true);
}
export const WORKPLANE_LABEL_FONT_STACK = '"Avenir Next", Avenir, "Helvetica Neue", Arial, sans-serif';

/**
 * Tags shown from their Back on the tag card (tagBack.ts): only the view turns them over, as a page of a book is turned,
 * about their own up-down axis and their middle; the plate, the camera and the tag itself stay as they are.
 */
const tagsShownTurned = new Set<string>();

/** Shows these tags turned over (none: every tag as it is), and places the ones that turn over or back again. */
export function turnTagsShown(state: ThreeState | null, ids: Iterable<string>) {
  const touched = showTagsTurned(ids);
  if (!state) return;
  for (const id of touched) {
    const record = state.shapeRecords.get(id);
    if (record) updateShapeObjectTransform(record.object, record.shape);
  }
  state.needsRender = true;
}

/** Shows these tags turned over (none: every tag as it is); the ids shown turned before and now, to place again. */
function showTagsTurned(ids: Iterable<string>): string[] {
  const touched = new Set(tagsShownTurned);
  tagsShownTurned.clear();
  for (const id of ids) {
    tagsShownTurned.add(id);
    touched.add(id);
  }
  return [...touched];
}

export function tagsShownTurnedNow(): string[] {
  return [...tagsShownTurned];
}

/**
 * Tools that pick a face or a point (magnet pocket, thread insert, lay flat, pivot, reference points ...) read the click
 * against the model, not against the drawing turned over: while one is open the tags are drawn as they are. What the
 * card chose stays in `tagsShownTurned`, so the tag turns over again when the tool is closed (Discussion #2335).
 */
let tagTurnSuspended = false;

export function suspendTagTurn(state: ThreeState | null, suspended: boolean) {
  if (tagTurnSuspended === suspended) return;
  tagTurnSuspended = suspended;
  if (!state) return;
  for (const id of tagsShownTurned) {
    const record = state.shapeRecords.get(id);
    if (record) updateShapeObjectTransform(record.object, record.shape);
  }
  state.needsRender = true;
}

function turnOverIfShown(object: THREE.Object3D, shapeId: string) {
  // The shape's middle is where the object stands, so turning about its own z keeps it in its place and height.
  if (!tagTurnSuspended && tagsShownTurned.has(shapeId)) object.rotateZ(Math.PI);
}

const tapeTopologyKeys = new WeakMap<WorkplaneShape, string>();

/**
 * What the tape compares to see whether a measurement still fits the body, worked out when it is asked for: at every
 * move of every body it took 60 ms of a key press with 512 of them, with no measurement in the design. The key says
 * nothing but what the shape holds, so it is the same later; the shape itself is not kept in userData, which three.js
 * writes out as text to copy an object.
 */
function attachTapeTopologyKey(object: THREE.Object3D, shape: WorkplaneShape) {
  Object.defineProperty(object.userData, "tapeTopologyKey", {
    enumerable: true,
    configurable: true,
    get() {
      let key = tapeTopologyKeys.get(shape);
      if (key === undefined) {
        key = tapeShapeTopologyKey(shape);
        tapeTopologyKeys.set(shape, key);
      }
      return key;
    },
  });
}

export function updateShapeObjectTransform(object: THREE.Group, shape: WorkplaneShape) {
  object.name = shape.name;
  object.userData.shapeId = shape.id;
  object.userData.tapeDimensions = [shapeWidth(shape), shape.height, shapeDepth(shape)] satisfies [number, number, number];
  attachTapeTopologyKey(object, shape);
  object.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  object.rotation.set(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
  );
  object.scale.set(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));
  turnOverIfShown(object, shape.id);
  refreshFrozenObjectMatrix(object);
}

export function syncShapeObjectDimensions(object: THREE.Group, shape: WorkplaneShape) {
  object.userData.tapeDimensions = [shapeWidth(shape), shape.height, shapeDepth(shape)] satisfies [number, number, number];
  attachTapeTopologyKey(object, shape);
  const surface = object.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && Boolean(child.userData.shapeSurface));
  // A painted body's mesh is built at its size (paintedBodyGeometry): it is no unit body to stretch.
  if (!surface || surface.geometry.userData.paintColors) return;
  // A flared shape's mesh is built at its size too (flaredShapeGeometry.ts): stretched like a unit body, a 12 mm post
  // was drawn twelve times too wide.
  if (shapeFlare(shape)) return;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  let scale: THREE.Vector3 | null = null;
  let offsetX = 0;
  let offsetZ = 0;
  if (shape.importedMesh && !preservesEdgeTreatmentSize(shape)) {
    scale = new THREE.Vector3(
      width / Math.max(0.001, shape.importedMesh.baseWidth),
      shape.height / Math.max(0.001, shape.importedMesh.baseHeight),
      depth / Math.max(0.001, shape.importedMesh.baseDepth),
    );
  } else if (shape.kind === "box" && !(shape.radius && shape.radius > 0) && shapeCornerReliefDiameter(shape) === 0 && !shapeBoxFrame(shape)) {
    scale = new THREE.Vector3(width, shape.height, depth);
  } else if ((shape.kind === "cylinder" && shapeDrillPointLength(shape) === 0 && shapeCylinderSlice(shape) === undefined) || shape.kind === "ellipse" || (shape.kind === "polygon" && !((shape.cornerFillet ?? 0) > 0))) {
    // A drilled hole is no unit body (Discussion #621): it was built at its size and is built again when that changes.
    const fit = regularPolygonFootprintScale(width, depth, polygonSidesForShape(shape), polygonFlatAngleForShape(shape));
    scale = new THREE.Vector3(fit.x, shape.height, fit.z);
    offsetX = fit.offsetX;
    offsetZ = fit.offsetZ;
  } else if (shape.kind === "sphere") {
    scale = new THREE.Vector3(width / 2, shape.height / 2, depth / 2);
  }
  if (!scale) return;

  object.position.y = (shape.elevation ?? 0) + shape.height / 2;
  object.updateMatrix();
  surface.scale.copy(scale);
  // A twisted unit body already holds its stretch (taperGeometryForShape, addMesh).
  const stretchedBy = surface.geometry.userData.stretchedBy as [number, number, number] | undefined;
  if (stretchedBy) surface.scale.divide(new THREE.Vector3(...stretchedBy));
  // Ein Vieleck mit ungerader Seitenzahl liegt nicht mittig in seinem Rahmen.
  surface.position.set(offsetX, -shape.height / 2, offsetZ);
  surface.updateMatrix();
  object.children.forEach((child) => {
    if (!child.userData.shapeEdge) return;
    child.position.copy(surface.position);
    child.rotation.copy(surface.rotation);
    child.scale.copy(surface.scale);
    child.updateMatrix();
  });
  object.updateMatrixWorld(true);
}

export function removeShapeDecorations(object: THREE.Group) {
  object.children
    .filter((child) => Boolean(child.userData.shapeDecoration))
    .forEach((child) => {
      object.remove(child);
      disposeObject(child);
    });
}

export function syncShapeObjectAppearance(
  object: THREE.Group,
  shape: WorkplaneShape,
  selected: boolean,
  // "selection": only the choice or unselected depth rank changed, so only the depth bias of a solid follows
  // (shapeSurfacePolygonOffset). A hole keeps its material, and a ruler or picture plate keeps its own, whose
  // scale or picture would be made anew at every click, also as a part of a group.
  updateSurfaceMaterial: boolean | "selection",
  onTextureReady?: () => void,
  // Set for the parts inside a group or bundle: they are outlined in the colour of the selected body, not their own.
  outlineColor?: string,
  depthRank = 0,
  /** True during a hover colour preview: only swaps surface materials without rebuilding edge decorations. */
  surfaceMaterialsOnly = false,
) {
  if (!surfaceMaterialsOnly) {
    object.userData.showEdges = selected;
    const selectionOutlineColor = outlineColor ?? selectionOutlineColorForShape(shape);
    object.userData.selectionOutlineColor = selectionOutlineColor;
  }
  const selectionOutlineColor = outlineColor ?? selectionOutlineColorForShape(shape);
  const groupedContent = object.children.find((child): child is THREE.Group => child instanceof THREE.Group && Boolean(child.userData.groupedShapeContent));
  if (groupedContent && shape.groupedShapes?.length && !shape.importedMesh) {
    shape.groupedShapes
      .filter((child) => !child.hidden)
      .forEach((child) => {
        const childObject = groupedContent.children.find((entry): entry is THREE.Group => entry instanceof THREE.Group && entry.userData.groupChildId === child.id);
        if (!childObject) return;
        const childShape = groupChildAppearance(shape, child);
        const childRank = childDepthRank(depthRank, shape, child.id);
        syncShapeObjectAppearance(childObject, childShape, selected, updateSurfaceMaterial, onTextureReady, selectionOutlineColor, childRank, surfaceMaterialsOnly);
      });
    if (!surfaceMaterialsOnly) {
      object.traverse((child) => {
        child.userData.shapeId = shape.id;
      });
      setObjectRenderLayer(object, RENDER_LAYER_SHAPES);
      freezeStaticObjectMatrices(object);
    }
    return;
  }

  const surface = object.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && Boolean(child.userData.shapeSurface));
  if (!surface) return;
  const displayMesh = !shape.importedMesh ? (object.userData.displayMesh as GroupDisplayMesh | undefined) : undefined;
  const drawnShape = displayMesh
    ? { ...mergedGroupLook(shape), importedMesh: displayMesh, multicolor: groupShowsPartColors(shape) }
    : shape;
  const keepsOwnMaterial = keepsMaterialAcrossSelection(drawnShape);
  if (updateSurfaceMaterial === true || (updateSurfaceMaterial === "selection" && !keepsOwnMaterial)) {
    const effectiveSelected = selected && !keepsOwnMaterial;
    const effectiveRank = keepsOwnMaterial ? 0 : depthRank;
    // A group merged into one mesh shows its parts' colours through the colours of its vertices: the
    // material has to keep reading them, or the whole group turns into one colour on the next sync.
    // When Multicolor is switched off (e.g. during a single-colour hover preview), vertex colours are
    // ignored so the mesh takes the group's colour without rebuilding its geometry.
    const useVertexColors = Boolean(surface.geometry.getAttribute("color")) && !drawnShape.hole && (!drawnShape.groupedShapes?.length || groupShowsPartColors(drawnShape));
    const material = sharedShapeMaterial(mergedGroupLook(drawnShape), useVertexColors, effectiveSelected, effectiveRank);
    // A ruler keeps its scale on top: with the plain material its ticks and numbers were gone after a change of
    // colour, see-through or the edge lines (Antigravity, round 31).
    const nextMaterial = drawnShape.kind === "box" && drawnShape.imagePlate && !drawnShape.hole
      ? createImagePlateMaterials(drawnShape, material, onTextureReady)
      : drawnShape.kind === "ruler" ? createRulerMaterials(drawnShape, material)
        : surface.geometry.userData.paintColors && shapeShowsPaint(drawnShape) ? paintMaterials(drawnShape, material, surface.geometry, effectiveSelected, effectiveRank)
          : drawnShape.kind === "gridfinity" ? gridfinityMaterials(drawnShape, material, surface.geometry, effectiveSelected, effectiveRank) : material;
    const currentMaterials = Array.isArray(surface.material) ? surface.material : null;
    const sameMaterial = Array.isArray(nextMaterial)
      ? Boolean(currentMaterials && nextMaterial.length === currentMaterials.length && nextMaterial.every((entry, index) => currentMaterials[index] === entry))
      : surface.material === nextMaterial;
    if (!sameMaterial) {
      replaceObjectMaterials(surface, nextMaterial);
    }
  }
  if (!surfaceMaterialsOnly) {
    removeShapeDecorations(object);
    addShapeEdgeDecorations(object, surface, surface.geometry, drawnShape);
    object.traverse((child) => {
      child.userData.shapeId = shape.id;
    });
    setObjectRenderLayer(object, RENDER_LAYER_SHAPES);
    freezeStaticObjectMatrices(object);
  }
}

/**
 * The size typed at a mark of the ruler (it measures along the body's own sides): the same fields a size mark on the
 * body changes, with the middle kept. A round body stays round, and what hangs on the footprint (a cone's top, a
 * pyramid's top, a star's points, a pulley's teeth) follows; the field went alone before, and a cylinder turned oval
 * though its panel still showed one diameter (Antigravity, round 31).
 */
export function rulerMarkSizePatch(shape: WorkplaneShape, field: "width" | "depth" | "height", nextValue: number): Partial<WorkplaneShape> {
  if (field === "height") return pulleySizedPatch(shape, { height: nextValue, ...boxFrameHeightFollowerPatch(shape, nextValue) });
  const round = staysRoundWhenSized(shape);
  const scaleX = field === "width" || round ? nextValue / Math.max(MIN_SHAPE_SIZE, shapeWidth(shape)) : 1;
  const scaleZ = field === "depth" || round ? nextValue / Math.max(MIN_SHAPE_SIZE, shapeDepth(shape)) : 1;
  // As the size marks on the body do it for a tapered body (dimensionSizePatchFor in WorkplaneViewport.tsx).
  return pulleySizedPatch(shape, scaledHorizontalShapePatch(shape, scaleX, scaleZ));
}

export function applySectionClipping(state: ThreeState | null, plane: THREE.Plane | null) {
  if (!state) return;
  state.sectionPlane = plane;
  // A bounds tree stops at a body's first hit; with the section view on, that hit can lie in the part cut away and
  // every ray through the cut (selecting, the tape, the protractor, placing on an inner wall) found nothing behind it.
  // So every hit is needed while the plane is on (Antigravity, round 31; pickCadFace did this on its own).
  (state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = !plane;
  const planes = plane ? [plane] : null;

  state.shapeLayer.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((mat) => {
        if (!mat) return;
        const hadPlanes = Boolean(mat.clippingPlanes && mat.clippingPlanes.length > 0);
        const willHavePlanes = Boolean(planes && planes.length > 0);
        mat.clippingPlanes = planes;
        mat.clipShadows = true;
        if (hadPlanes !== willHavePlanes) {
          mat.needsUpdate = true;
        }
      });
    }
  });

  // Moving the plane only changes its numbers, which every material reads
  // each frame; a shader rebuild is needed only when clipping starts or stops.
  const setPlanes = (mat: THREE.Material) => {
    const changed = Boolean(mat.clippingPlanes?.length) !== Boolean(planes?.length);
    mat.clippingPlanes = planes;
    mat.clipShadows = true;
    if (changed) mat.needsUpdate = true;
  };
  sharedShapeMaterialCache.forEach((entry) => setPlanes(entry.material));
  sharedLineMaterialCache.forEach(setPlanes);
  // The faces Delete face and Align faces light up are cut like the body under them.
  state.cadFaceLayer?.children.forEach((child) => setPlanes((child as THREE.Mesh).material as THREE.Material));
  state.layFlatHoverLayer?.children.forEach((child) => setPlanes((child as THREE.Mesh).material as THREE.Material));
  state.flushHatchLayer?.traverse((child) => {
    if (child instanceof THREE.Mesh && !Array.isArray(child.material)) {
      setPlanes(child.material);
    }
  });
  state.scene.getObjectByName("FaceMarks")?.children.forEach((child) => setPlanes((child as THREE.Mesh).material as THREE.Material));

  state.needsRender = true;
}

const FLUSH_HATCH_DRAG_THROTTLE_MS = 90;
const FLUSH_HATCH_DRAG_BUDGET_MS = 12;
const FLUSH_HATCH_MAX_CACHED_PLANE_TRIANGLES = 200_000;
/**
 * The hatching is worked out at once for this long; what is left then waits until the hands rest (gp33-23).
 * All of it waits when the one before took longer: one pair of bodies with much detail can take a quarter of a second.
 */
const FLUSH_HATCH_AT_ONCE_MS = 50;
/** With no more pairs of bodies than this it may take longer, so that a few parts are hatched at once on a slow machine too. */
const FLUSH_HATCH_FEW_PAIRS = 24;
const FLUSH_HATCH_FEW_PAIRS_MS = 200;
/** Without a change for this long, a hatching put off goes on, in slices short enough for a key in between. */
const FLUSH_HATCH_QUIET_MS = 200;
const FLUSH_HATCH_SLICE_MS = 10;

type FlushHatchMeshStamp = {
  geometry: THREE.BufferGeometry;
  pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
  posVersion: number;
  posCount: number;
  index: THREE.BufferAttribute | null;
  indexVersion: number;
  indexCount: number;
  matrix: Float64Array;
};

type FlushHatchCachedBody = {
  stamps: FlushHatchMeshStamp[];
  bounds: THREE.Box3;
  planes: FlushHatchPreparedPlanes | null;
  planesDistTol: number;
  planesTriangleCount: number;
};

type FlushHatchOverlayCache = {
  bodies: Map<string, FlushHatchCachedBody>;
  bodyOrder: string[];
  selectedIds: string[];
  sectionPlane: THREE.Plane | null;
  overlay: THREE.Group | null;
  totalCachedPlaneTriangles: number;
};

export const flushHatchOverlayCaches = new WeakMap<ThreeState, FlushHatchOverlayCache>();

/** A hatching put off, and what it is of. */
type FlushHatchPutOff = { timer: ReturnType<typeof setTimeout>; bodyOrder: string[]; selectedIds: string[] };
const flushHatchesPutOff = new WeakMap<ThreeState, FlushHatchPutOff>();

function dropFlushHatchPutOff(state: ThreeState) {
  const putOff = flushHatchesPutOff.get(state);
  if (!putOff) return;
  clearTimeout(putOff.timer);
  flushHatchesPutOff.delete(state);
}

function attributeVersion(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null | undefined): number {
  if (!attr) return -1;
  return "data" in attr ? attr.data.version : attr.version;
}

function meshStampsMatch(stamps: readonly FlushHatchMeshStamp[], meshes: readonly FlushHatchMeshInput[]): boolean {
  if (stamps.length !== meshes.length) return false;
  for (let i = 0; i < meshes.length; i += 1) {
    const s = stamps[i];
    const m = meshes[i];
    if (s.geometry !== m.geometry) return false;
    const pos = m.geometry.getAttribute("position");
    if (s.pos !== pos || s.posVersion !== attributeVersion(pos) || s.posCount !== (pos?.count ?? 0)) return false;
    const idx = m.geometry.getIndex();
    if (s.index !== idx || s.indexVersion !== attributeVersion(idx) || s.indexCount !== (idx?.count ?? 0)) return false;
    const e = m.matrixWorld.elements;
    const sm = s.matrix;
    for (let k = 0; k < 16; k += 1) {
      if (sm[k] !== e[k]) return false;
    }
  }
  return true;
}

function captureMeshStamps(meshes: readonly FlushHatchMeshInput[]): FlushHatchMeshStamp[] {
  const stamps = new Array<FlushHatchMeshStamp>(meshes.length);
  for (let i = 0; i < meshes.length; i += 1) {
    const { geometry, matrixWorld } = meshes[i];
    const pos = geometry.getAttribute("position");
    const idx = geometry.getIndex();
    const matrix = new Float64Array(16);
    const e = matrixWorld.elements;
    for (let k = 0; k < 16; k += 1) matrix[k] = e[k];
    stamps[i] = {
      geometry,
      pos,
      posVersion: attributeVersion(pos),
      posCount: pos?.count ?? 0,
      index: idx,
      indexVersion: attributeVersion(idx),
      indexCount: idx?.count ?? 0,
      matrix,
    };
  }
  return stamps;
}

function stringArraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Recomputes and updates the flush-face hatch overlay for the current selection (#2902).
 * Only called on selection/shape/setting changes — never every render frame.
 * When `throttled` is true (during interactive drag/transform), updates are rate-limited
 * and paused automatically if the previous computation exceeded the drag budget, then
 * refreshed immediately once the drag ends.
 * A hatching that takes long, with many parts selected, does not hold up the key or the drop: it is taken away at once,
 * as it would lie in the wrong place, and comes back when nothing has changed for a moment.
 */
export function syncFlushHatchOverlay(
  state: ThreeState | null,
  enabled: boolean,
  selectedIds: readonly string[],
  throttled = false,
) {
  if (!state?.flushHatchLayer) return;
  state.flushHatchSelectedIds = [...selectedIds];
  if (!enabled || selectedIds.length === 0 || state.officialShapeLayerActive || state.shapeRecords.size < 2) {
    dropFlushHatchPutOff(state);
    flushHatchOverlayCaches.delete(state);
    if (state.flushHatchLayer.children.length > 0) {
      disposeChildren(state.flushHatchLayer);
      state.needsRender = true;
    }
    return;
  }

  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (throttled) {
    dropFlushHatchPutOff(state);
    if ((state.flushHatchLastDurationMs ?? 0) > FLUSH_HATCH_DRAG_BUDGET_MS) {
      const prev = flushHatchOverlayCaches.get(state);
      if (prev) {
        prev.overlay = null;
        prev.bodyOrder = [];
      }
      if (state.flushHatchLayer.children.length > 0) {
        disposeChildren(state.flushHatchLayer);
        state.needsRender = true;
      }
      return;
    }
    if (now - (state.flushHatchLastSyncMs ?? 0) < FLUSH_HATCH_DRAG_THROTTLE_MS) {
      return;
    }
  }

  const start = now;
  const prevCache = flushHatchOverlayCaches.get(state);
  const nextBodies = new Map<string, FlushHatchCachedBody>();
  const nextBodyOrder: string[] = [];
  const bodies: FlushHatchBodyInput[] = [];
  const objects: THREE.Object3D[] = [];
  let anyBodyChanged = !prevCache;
  let totalCachedPlaneTriangles = 0;

  state.shapeRecords.forEach((record, id) => {
    if (record.shape.hidden || record.shape.previewOnly || isNonSolidShape(record.shape) || !record.object.visible) return;
    const meshes = collectShapeSurfaceMeshes(record.object);
    if (meshes.length === 0) return;

    const prevBody = prevCache?.bodies.get(id);
    let entry: FlushHatchCachedBody;
    if (prevBody && meshStampsMatch(prevBody.stamps, meshes)) {
      entry = prevBody;
      totalCachedPlaneTriangles += entry.planesTriangleCount;
    } else {
      anyBodyChanged = true;
      entry = {
        stamps: captureMeshStamps(meshes),
        bounds: computeFlushHatchBodyBounds(meshes),
        planes: null,
        planesDistTol: 0,
        planesTriangleCount: 0,
      };
    }
    nextBodies.set(id, entry);
    nextBodyOrder.push(id);
    bodies.push({ id, meshes, bounds: entry.bounds });
    objects.push(record.object);
  });

  const layerChildren = state.flushHatchLayer.children;
  const layerIntact = prevCache
    ? prevCache.overlay
      ? layerChildren.length === 1 && layerChildren[0] === prevCache.overlay
      : layerChildren.length === 0
    : false;

  if (
    prevCache &&
    !anyBodyChanged &&
    layerIntact &&
    stringArraysEqual(prevCache.bodyOrder, nextBodyOrder) &&
    stringArraysEqual(prevCache.selectedIds, selectedIds)
  ) {
    prevCache.bodies = nextBodies;
    prevCache.totalCachedPlaneTriangles = totalCachedPlaneTriangles;
    if (prevCache.sectionPlane !== state.sectionPlane) {
      prevCache.sectionPlane = state.sectionPlane;
      if (prevCache.overlay) {
        const planes = state.sectionPlane ? [state.sectionPlane] : null;
        let updated = false;
        prevCache.overlay.traverse((child) => {
          if (child instanceof THREE.Mesh && !Array.isArray(child.material)) {
            const mat = child.material;
            const changed = Boolean(mat.clippingPlanes?.length) !== Boolean(planes?.length);
            mat.clippingPlanes = planes;
            if (changed) mat.needsUpdate = true;
            updated = true;
          }
        });
        if (updated) state.needsRender = true;
      }
    }
    state.flushHatchLastSyncMs = start;
    // Keep the last real compute time: the drag budget predicts what a recompute costs once a body moves,
    // and a cache hit says nothing about that (resetting it let the first drag frame run a slow full pass).
    return;
  }

  const waiting = flushHatchesPutOff.get(state);
  if (waiting && !anyBodyChanged && stringArraysEqual(waiting.bodyOrder, nextBodyOrder) && stringArraysEqual(waiting.selectedIds, selectedIds)) return;
  dropFlushHatchPutOff(state);

  const planeCache: FlushHatchPlaneCache = {
    get(bodyId, distTol) {
      const entry = nextBodies.get(bodyId);
      if (entry && entry.planes && entry.planesDistTol === distTol) return entry.planes;
      return null;
    },
    set(bodyId, distTol, planes, triangleCount) {
      const entry = nextBodies.get(bodyId);
      if (!entry) return;
      totalCachedPlaneTriangles -= entry.planesTriangleCount;
      if (triangleCount > FLUSH_HATCH_MAX_CACHED_PLANE_TRIANGLES) {
        entry.planes = null;
        entry.planesDistTol = 0;
        entry.planesTriangleCount = 0;
        return;
      }
      if (totalCachedPlaneTriangles + triangleCount > FLUSH_HATCH_MAX_CACHED_PLANE_TRIANGLES) {
        for (const [otherId, other] of nextBodies) {
          if (otherId === bodyId || !other.planes) continue;
          totalCachedPlaneTriangles -= other.planesTriangleCount;
          other.planes = null;
          other.planesDistTol = 0;
          other.planesTriangleCount = 0;
          if (totalCachedPlaneTriangles + triangleCount <= FLUSH_HATCH_MAX_CACHED_PLANE_TRIANGLES) break;
        }
      }
      entry.planes = planes;
      entry.planesDistTol = distTol;
      entry.planesTriangleCount = triangleCount;
      totalCachedPlaneTriangles += triangleCount;
    },
  };

  const chosen = [...selectedIds];
  const run = flushHatchSteps(bodies, chosen, { planeCache });
  let elapsed = performance.now() - start;
  /** Goes on with it for this long, the first few pairs for that long. The result once it is through. */
  const workOut = (milliseconds: number, fewPairsMilliseconds = milliseconds): FlushHatchResult | null => {
    const from = performance.now();
    let step = run.next();
    for (let pairs = 1; !step.done && performance.now() - from < (pairs < FLUSH_HATCH_FEW_PAIRS ? fewPairsMilliseconds : milliseconds); pairs += 1) step = run.next();
    elapsed += performance.now() - from;
    return step.done ? step.value : null;
  };
  const show = (result: FlushHatchResult) => {
    state.flushHatchLastSyncMs = start;
    state.flushHatchLastDurationMs = elapsed;
    const activeOverlay = showFlushHatch(state, result);
    flushHatchOverlayCaches.set(state, {
      bodies: nextBodies,
      bodyOrder: nextBodyOrder,
      selectedIds: chosen,
      sectionPlane: state.sectionPlane,
      overlay: activeOverlay,
      totalCachedPlaneTriangles,
    });
  };

  const slowBefore = (state.flushHatchLastDurationMs ?? 0) > FLUSH_HATCH_AT_ONCE_MS;
  const result = slowBefore ? null : workOut(FLUSH_HATCH_AT_ONCE_MS, FLUSH_HATCH_FEW_PAIRS_MS);
  if (result) {
    show(result);
    return;
  }

  if (state.flushHatchLayer.children.length > 0) {
    disposeChildren(state.flushHatchLayer);
    state.needsRender = true;
  }
  state.flushHatchLastSyncMs = start;
  // A drag that begins before it is through must know that it takes long.
  state.flushHatchLastDurationMs = Math.max(state.flushHatchLastDurationMs ?? 0, elapsed);
  // Without an overlay and an order: the planes found so far stay, and nothing takes this for a hatching that is drawn.
  flushHatchOverlayCaches.set(state, {
    bodies: nextBodies, bodyOrder: [], selectedIds: chosen, sectionPlane: state.sectionPlane, overlay: null, totalCachedPlaneTriangles,
  });
  // In the middle of a drag nothing comes back while the hand rests: the drop asks for it again.
  if (throttled) return;
  const goOn = () => {
    // Moved or gone without a word: begin again with what is there now.
    const stays = ({ id, meshes }: FlushHatchBodyInput, index: number) =>
      state.shapeRecords.get(id)?.object === objects[index] && objects[index].visible && meshStampsMatch(nextBodies.get(id)!.stamps, meshes);
    if (!bodies.every(stays)) {
      dropFlushHatchPutOff(state);
      syncFlushHatchOverlay(state, enabled, chosen);
      return;
    }
    const through = workOut(FLUSH_HATCH_SLICE_MS);
    if (through) {
      flushHatchesPutOff.delete(state);
      show(through);
    } else {
      putOff.timer = setTimeout(goOn, 0);
    }
  };
  const putOff: FlushHatchPutOff = { timer: setTimeout(goOn, FLUSH_HATCH_QUIET_MS), bodyOrder: nextBodyOrder, selectedIds: chosen };
  flushHatchesPutOff.set(state, putOff);
}

/** Draws a hatching in place of the one before; null where there is nothing to hatch. */
function showFlushHatch(state: ThreeState, result: FlushHatchResult): THREE.Group | null {
  const clippingPlanes = state.sectionPlane ? [state.sectionPlane] : null;
  const layer = state.flushHatchLayer;
  if (result.triangleCount === 0) {
    if (layer.children.length > 0) {
      disposeChildren(layer);
      state.needsRender = true;
    }
    return null;
  }
  const existing = layer.children.length === 1 && layer.children[0] instanceof THREE.Group && layer.children[0].name === "FlushHatchOverlay"
    ? layer.children[0]
    : null;
  if (existing) {
    if (updateFlushHatchMesh(existing, result, clippingPlanes)) state.needsRender = true;
    return existing;
  }
  disposeChildren(layer);
  const overlay = buildFlushHatchMesh(result, clippingPlanes);
  if (overlay) {
    setObjectRenderLayer(overlay, RENDER_LAYER_PREVIEWS);
    layer.add(overlay);
  }
  state.needsRender = true;
  return overlay;
}

/** The bodies the view shows now, also while the edge tools draw them on their own (#2234). */
export function shownShapes(state: Pick<ThreeState, "shapeRecords" | "officialShapeLayerActive" | "officialShapes">): readonly WorkplaneShape[] {
  return state.officialShapeLayerActive ? state.officialShapes ?? [] : Array.from(state.shapeRecords.values(), (record) => record.shape);
}

/**
 * Everything outside a body that its signatures read (shapeMaterialSignature, shapeGeometrySignature and what they
 * call): the edge lines, the holes' look, the body shown for its texture, inch rulers, whether the mesh kernel has
 * loaded, the merged group bodies, the fonts' letters and the vases built coarse while their panel is held. Bodies drawn while it was the same need no new look at their signatures.
 */
function drawnSettingsKey() {
  return `${edgeLineStyle.enabled}|${edgeLineStyle.color}|${strongHoles}|${holeOpacitySetting}|${flushFaces === "flicker"}|${textureLookShapeId}|${rulerInchScale}|${manifoldRevision()}|${groupDisplayChanges}|${fontChangeCount()}|${vaseDraftBuildChangeCount()}`;
}

const recordDrawnWith = new WeakMap<object, string>();
const recordDepthRank = new WeakMap<object, number>();
const activeColorPreview = new WeakMap<ThreeState, ColorPreview | null>();
const previewedColorIds = new WeakMap<ThreeState, Set<string>>();

function applySectionClippingToObject(object: THREE.Object3D, plane: THREE.Plane) {
  const planes = [plane];
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.material) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      if (!mat) return;
      const hadPlanes = Boolean(mat.clippingPlanes && mat.clippingPlanes.length > 0);
      mat.clippingPlanes = planes;
      mat.clipShadows = true;
      if (!hadPlanes) mat.needsUpdate = true;
    });
  });
}

const SECTION_CAP_SHADE = 0.78;

/**
 * Updates filled/hatched section-view cut caps in `state.sectionCapGroup` so their colour matches the
 * active swatch hover preview (and restores each cap's own colour when preview ends or suspends).
 * A merged cap owned by several distinct shapes only previews when every owning shape is previewed.
 */
export function syncSectionCapColorPreview(state: ThreeState | null) {
  if (!state?.sectionCapGroup) return false;
  const preview = activeColorPreview.get(state) ?? null;
  const previewIds = previewedColorIds.get(state);
  let changed = false;
  state.sectionCapGroup.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) return;
    const baseColor = child.userData.sectionCapColor as string | undefined;
    if (!baseColor) return;
    const owners = child.userData.sectionCapOwnerIds as readonly string[] | undefined;
    const mat = child.material as THREE.MeshBasicMaterial;
    const previewed = Boolean(
      preview
      && previewIds
      && owners?.length
      && owners.every((id) => {
        if (!previewIds.has(id)) return false;
        const record = state.shapeRecords.get(id);
        return Boolean(record && !drawnForTextureLook(record.shape));
      }),
    );
    const wanted = new THREE.Color(previewed ? preview!.color : baseColor).multiplyScalar(SECTION_CAP_SHADE);
    if (!mat.color.equals(wanted)) {
      mat.color.copy(wanted);
      changed = true;
    }
  });
  if (changed) state.needsRender = true;
  return changed;
}

/**
 * Shows a hovered colour from the properties panel's colour card on the selected shape objects
 * without mutating `record.shape` or rebuilding any geometry (Discussion #2917).
 * Passing null restores every previously previewed object to its real shape appearance.
 */
export function setShapeColorPreview(state: ThreeState | null, preview: ColorPreview | null, allShapes?: readonly WorkplaneShape[]) {
  if (!state) return;
  const previous = previewedColorIds.get(state);
  const nextShown = new Map<string, WorkplaneShape>();
  const checkedShapes = allShapes ?? Array.from(state.shapeRecords.values(), (record) => record.shape);
  const canApply = Boolean(preview && !state.officialShapeLayerActive && canPreviewColorOnShapes(checkedShapes, preview.ids));
  if (canApply && preview) {
    preview.ids.forEach((id) => {
      const record = state.shapeRecords.get(id);
      if (!record) return;
      const shown = shapeWithPreviewColor(record.shape, preview.color);
      // Holes and non-solid guides (rulers, reference images) never change colour on click: leave their
      // materials and textures untouched instead of rebuilding them on every swatch hover.
      if (shown === record.shape) return;
      nextShown.set(id, shown);
    });
  }
  if (nextShown.size > 0 && preview) activeColorPreview.set(state, preview);
  else activeColorPreview.delete(state);
  let touched = false;
  if (previous) {
    previous.forEach((id) => {
      if (nextShown.has(id)) return;
      const record = state.shapeRecords.get(id);
      if (!record) return;
      syncShapeObjectAppearance(record.object, record.shape, record.selected, true, () => {
        state.needsRender = true;
      }, undefined, recordDepthRank.get(record) ?? 0, true);
      if (state.sectionPlane) applySectionClippingToObject(record.object, state.sectionPlane);
      touched = true;
    });
  }
  if (nextShown.size > 0) {
    nextShown.forEach((shown, id) => {
      const record = state.shapeRecords.get(id);
      if (!record) return;
      syncShapeObjectAppearance(record.object, shown, record.selected, true, () => {
        state.needsRender = true;
      }, undefined, recordDepthRank.get(record) ?? 0, true);
      if (state.sectionPlane) applySectionClippingToObject(record.object, state.sectionPlane);
      touched = true;
    });
    previewedColorIds.set(state, new Set(nextShown.keys()));
  } else {
    previewedColorIds.delete(state);
  }
  if (syncSectionCapColorPreview(state)) touched = true;
  if (touched) state.needsRender = true;
}

/** Temporarily restores the real appearance while capturing thumbnails, clean images or MCP views. */
export function withColorPreviewSuspended<T>(state: ThreeState | null, run: () => T): T {
  const saved = state ? activeColorPreview.get(state) ?? null : null;
  if (!state || !saved) return run();
  setShapeColorPreview(state, null);
  try {
    return run();
  } finally {
    setShapeColorPreview(state, saved);
  }
}

export function rebuildShapes(
  state: ThreeState | null,
  shapes: WorkplaneShape[],
  selectedIds: string[],
  useOfficialModifierRendering = false,
  workplane: PlacementWorkplane = horizontalPlacementWorkplane(),
) {
  if (!state) {
    return;
  }

  const selected = new Set(selectedIds);
  const visibleShapes = shapes.filter((shape) => !shape.hidden);
  const shapeRank = flushDepthRanks(shapes, selected, UNSELECTED_DEPTH_BIAS_LEVELS);
  // Measurements hang on bodies that are not drawn, too.
  state.undrawnShapes = new Map((useOfficialModifierRendering ? shapes : shapes.filter((shape) => shape.hidden)).map((shape) => [shape.id, shape]));

  if (useOfficialModifierRendering) {
    activeColorPreview.delete(state);
    previewedColorIds.delete(state);
    dropFlushHatchPutOff(state);
    flushHatchOverlayCaches.delete(state);
    disposeChildren(state.shapeLayer);
    if (state.flushHatchLayer?.children.length) {
      disposeChildren(state.flushHatchLayer);
    }
    state.shapeRecords.clear();
    state.officialShapeLayerActive = true;
    state.officialShapes = visibleShapes;
    visibleShapes.forEach((shape) => {
      const depthRank = shapeRank.get(shape.id) ?? 0;
      const object = createShapeObject(shape, selected.has(shape.id), () => {
        state.needsRender = true;
      }, false, undefined, depthRank);
      state.shapeLayer.add(object);
    });

    rebuildSelectionHelpers(state, shapes, selectedIds, workplane);
    if (state.sectionPlane) {
      applySectionClipping(state, state.sectionPlane);
    }
    state.needsRender = true;
    return;
  }

  const wasOfficial = state.officialShapeLayerActive;
  if (wasOfficial) {
    disposeChildren(state.shapeLayer);
    state.shapeRecords.clear();
    state.officialShapeLayerActive = false;
    state.officialShapes = undefined;
  }

  const drawnWith = drawnSettingsKey();
  const visibleIds = new Set(visibleShapes.map((shape) => shape.id));
  state.shapeRecords.forEach((record, id) => {
    if (visibleIds.has(id)) return;
    state.shapeLayer.remove(record.object);
    disposeObject(record.object);
    state.shapeRecords.delete(id);
  });

  visibleShapes.forEach((shape) => {
    const selectedShape = selected.has(shape.id);
    const depthRank = shapeRank.get(shape.id) ?? 0;
    // The same body, chosen or not as before, with nothing it is drawn by changed since: its signatures, place and
    // size would come out as they are (Antigravity, round 22). A body is never changed in place, only replaced.
    const known = state.shapeRecords.get(shape.id);
    if (known && known.shape === shape && recordDrawnWith.get(known) === drawnWith) {
      const rankChanged = recordDepthRank.get(known) !== depthRank;
      if (known.selected !== selectedShape || rankChanged) {
        syncShapeObjectAppearance(known.object, shape, selectedShape, "selection", () => {
          state.needsRender = true;
        }, undefined, depthRank);
        known.selected = selectedShape;
        recordDepthRank.set(known, depthRank);
      }
      return;
    }
    const transformSignature = shapeTransformSignature(shape);
    const materialSignature = shapeMaterialSignature(shape);
    const geometrySignature = shapeGeometrySignature(shape);
    let record = state.shapeRecords.get(shape.id);
    if (record && record.geometrySignature !== geometrySignature) {
      state.shapeLayer.remove(record.object);
      disposeObject(record.object);
      state.shapeRecords.delete(shape.id);
      record = undefined;
    }

    if (!record) {
      const object = createShapeObject(shape, selectedShape, () => {
        state.needsRender = true;
      }, true, undefined, depthRank);
      state.shapeLayer.add(object);
      record = {
        object,
        shape,
        transformSignature,
        materialSignature,
        geometrySignature,
        selected: selectedShape,
      };
      state.shapeRecords.set(shape.id, record);
      recordDrawnWith.set(record, drawnWith);
      recordDepthRank.set(record, depthRank);
      return;
    }

    if (record.transformSignature !== transformSignature) {
      updateShapeObjectTransform(record.object, shape);
    }
    record.object.name = shape.name;
    syncShapeObjectDimensions(record.object, shape);
    const materialChanged = record.materialSignature !== materialSignature;
    const selectionChanged = record.selected !== selectedShape;
    const rankChanged = recordDepthRank.get(record) !== depthRank;
    if (materialChanged || selectionChanged || rankChanged) {
      syncShapeObjectAppearance(record.object, shape, selectedShape, materialChanged || "selection", () => {
        state.needsRender = true;
      }, undefined, depthRank);
    }
    record.shape = shape;
    record.transformSignature = transformSignature;
    record.materialSignature = materialSignature;
    record.geometrySignature = geometrySignature;
    record.selected = selectedShape;
    recordDrawnWith.set(record, drawnWith);
    recordDepthRank.set(record, depthRank);
  });


  const colorPreview = activeColorPreview.get(state);
  if (colorPreview) {
    setShapeColorPreview(state, colorPreview, shapes);
  }

  rebuildSelectionHelpers(state, shapes, selectedIds, workplane);
  if (state.sectionPlane) {
    applySectionClipping(state, state.sectionPlane);
  }
  if (wasOfficial) {
    syncFlushHatchOverlay(state, flushFaces === "hatch", state.flushHatchSelectedIds ?? selectedIds);
  }
  state.needsRender = true;
}

export function modifierEdgeMaterialStyle(active: boolean, hovered: boolean, previewActive: boolean, belowThreshold = false, failed = false) {
  const subduedSelectedPreviewEdge = previewActive && active && !hovered;
  return {
    color: active ? (failed ? (hovered ? "#ff6b6b" : "#e5242a") : hovered ? "#ffbf45" : "#ff8a1d") : hovered ? "#84edff" : belowThreshold ? "#4d7f91" : "#17b7e5",
    opacity: subduedSelectedPreviewEdge ? 0.18 : active || hovered ? 1 : belowThreshold ? 0.35 : 0.72,
    linewidth: active || hovered ? 3 : 1,
  };
}

// Scaling a view-space point about the camera keeps it on the same pixel; in
// an orthographic view only its depth may change, towards the viewer also for
// a point behind the camera, which that view draws too.
/**
 * The thin edge lines' materials, one per look and shared (marked cached, so taking the lines
 * down leaves them): the lines are built again whenever the pointer moves onto another edge, and
 * a material per edge and per rebuild made three.js compile their shaders again each time.
 */
export const modifierEdgeMaterials = new Map<string, THREE.LineBasicMaterial>();

export function modifierEdgeMaterial(style: { color: string; opacity: number; linewidth: number }, onlyVisible: boolean) {
  const key = `${style.color}:${style.opacity}:${style.linewidth}:${onlyVisible}`;
  let material = modifierEdgeMaterials.get(key);
  if (!material) {
    material = new THREE.LineBasicMaterial({
      color: style.color,
      depthTest: onlyVisible,
      depthWrite: false,
      transparent: true,
      opacity: style.opacity,
      linewidth: style.linewidth,
    });
    if (onlyVisible) pullModifierEdgeTowardCamera(material);
    material.userData.cached = true;
    modifierEdgeMaterials.set(key, material);
  }
  return material;
}

export function pullModifierEdgeTowardCamera(material: THREE.LineBasicMaterial) {
  const pull = MODIFIER_EDGE_DEPTH_PULL.toFixed(4);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      if (isOrthographic) mvPosition.z += abs(mvPosition.z) * (1.0 - ${pull});
      else mvPosition.xyz *= ${pull};
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  material.customProgramCacheKey = () => "modifier-edge-depth-pull";
}

// Browsers draw a plain WebGL line 1px wide whatever its linewidth says, so the
// hovered edge and the edge to unselect get a screen-space wide line at twice that.
export const WIDE_MODIFIER_EDGE_PX = 2;
// The hovered edge also gets a darker, wider line under it: on the pale floor a
// light blue line alone has hardly any contrast, the outline keeps it readable
// on light and dark ground alike.
export const MODIFIER_EDGE_HALO_PX = 6;
export const MODIFIER_EDGE_HALO_COLOR = "#0a2a3a";

export function wideModifierEdgeLine(state: ThreeState, points: number[], color: string, renderOrder: number, linewidth = WIDE_MODIFIER_EDGE_PX, opacity = 1) {
  const segments: number[] = [];
  for (let index = 3; index + 2 < points.length; index += 3) {
    segments.push(points[index - 3], points[index - 2], points[index - 1], points[index], points[index + 1], points[index + 2]);
  }
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(segments);
  const line = new LineSegments2(geometry, sharedOverlayLineMaterial(state, { color, linewidth, opacity, depthTest: false }));
  line.renderOrder = renderOrder;
  line.frustumCulled = false;
  setObjectRenderLayer(line, RENDER_LAYER_MODIFIERS);
  return line;
}

export function rebuildModifierEdges(
  state: ThreeState | null,
  edges: CadModifierEdge[],
  selectedIds: number[],
  previewActive = false,
  hoverId: number | null = null,
  highlightedIds: number[] = [],
  failedIds: number[] = [],
  onlyVisible = false,
) {
  if (!state) return;
  disposeChildren(state.modifierLayer);
  const selected = new Set(selectedIds);
  const highlighted = new Set(highlightedIds);
  const failed = new Set(failedIds);
  // Drawn as if no edge were under the pointer; the one that is gets its own lines from
  // setModifierEdgeHover, so moving the pointer onto another edge leaves these thousands alone.
  edges.forEach((edge) => {
    if (edge.points.length < 6) return;
    const active = selected.has(edge.id);
    const belowThreshold = !active && !highlighted.has(edge.id);
    const style = modifierEdgeMaterialStyle(active, false, previewActive, belowThreshold, failed.has(edge.id));
    if (active && failed.has(edge.id)) {
      const wide = wideModifierEdgeLine(state, edge.points, style.color, 1002);
      wide.userData.modifierEdgeId = edge.id;
      state.modifierLayer.add(wide);
      return;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(edge.points, 3));
    const line = new THREE.Line(geometry, modifierEdgeMaterial(style, onlyVisible));
    line.userData.modifierEdgeId = edge.id;
    line.renderOrder = active ? 1002 : 1001;
    setObjectRenderLayer(line, RENDER_LAYER_MODIFIERS);
    freezeStaticObjectMatrices(line);
    state.modifierLayer.add(line);
  });
  setModifierEdgeHover(state, edges, hoverId, selectedIds, previewActive, failedIds);
  // That one asks for a frame only where the pointer is or was on an edge. The edges come from the worker, long after the
  // tool's own redraw: without a frame of their own they were not seen before the view moved.
  state.needsRender = true;
}

/**
 * The edge under the pointer: a halo and a wide line in its hovered colour, and its own line from
 * rebuildModifierEdges hidden meanwhile. Only these two lines are made again when the pointer moves.
 */
export function setModifierEdgeHover(
  state: ThreeState | null,
  edges: CadModifierEdge[],
  hoverId: number | null,
  selectedIds: number[],
  previewActive = false,
  failedIds: number[] = [],
) {
  if (!state) return;
  const layer = state.modifierLayer;
  const hadHover = layer.children.some((child) => child.userData.modifierEdgeHover);
  if (!hadHover && hoverId === null) return;
  layer.children
    .filter((child) => child.userData.modifierEdgeHover)
    .forEach((child) => {
      layer.remove(child);
      disposeObject(child);
    });
  layer.children.forEach((child) => {
    if (typeof child.userData.modifierEdgeId === "number") child.visible = child.userData.modifierEdgeId !== hoverId;
  });
  const edge = hoverId === null ? undefined : edges.find((candidate) => candidate.id === hoverId);
  if (edge && edge.points.length >= 6) {
    const style = modifierEdgeMaterialStyle(selectedIds.includes(edge.id), true, previewActive, false, failedIds.includes(edge.id));
    const halo = wideModifierEdgeLine(state, edge.points, MODIFIER_EDGE_HALO_COLOR, 1002.5, MODIFIER_EDGE_HALO_PX, 0.85);
    const core = wideModifierEdgeLine(state, edge.points, style.color, 1003);
    halo.userData.modifierEdgeHover = true;
    core.userData.modifierEdgeHover = true;
    layer.add(halo, core);
  }
  state.needsRender = true;
}

type SelectionHelperEntry = { shape: WorkplaneShape; object: THREE.Group | null };
type SelectionHelperCache = { workplaneKey: string; entries: Map<string, SelectionHelperEntry> };
const selectionHelperCache = new WeakMap<ThreeState, SelectionHelperCache>();

export function rebuildSelectionHelpers(
  state: ThreeState | null,
  shapes: WorkplaneShape[],
  selectedIds: string[],
  workplane: PlacementWorkplane,
) {
  if (!state) {
    return;
  }

  if (selectedIds.length === 0) {
    if (state.helperLayer.children.length > 0) {
      disposeChildren(state.helperLayer);
    }
    selectionHelperCache.delete(state);
    return;
  }

  // A footprint is drawn from the body's mesh: what else the mesh is drawn with (fonts, detail, kernels) keys it too.
  const workplaneKey = `${placementWorkplaneFingerprint(workplane)}|${drawnSettingsKey()}`;
  const byId = firstShapeById(shapes, (entry) => !entry.hidden);
  const cached = selectionHelperCache.get(state);

  if (!cached || cached.workplaneKey !== workplaneKey) {
    disposeChildren(state.helperLayer);
    const entries = new Map<string, SelectionHelperEntry>();
    selectedIds.forEach((id) => {
      if (entries.has(id)) return;
      const shape = byId.get(id);
      if (!shape) return;
      const shadow = createSelectedGroundFootprint(shape, workplane);
      if (shadow) {
        setObjectRenderLayer(shadow, RENDER_LAYER_HELPERS);
        freezeStaticObjectMatrices(shadow);
        state.helperLayer.add(shadow);
      }
      entries.set(id, { shape, object: shadow });
    });
    selectionHelperCache.set(state, { workplaneKey, entries });
    return;
  }

  const selected = new Set(selectedIds);
  for (const [id, entry] of cached.entries) {
    const current = selected.has(id) ? byId.get(id) : undefined;
    const stillAttached = entry.object === null || entry.object.parent === state.helperLayer;
    if (current && current === entry.shape && stillAttached) continue;
    if (entry.object && entry.object.parent === state.helperLayer) {
      state.helperLayer.remove(entry.object);
      disposeObject(entry.object);
    }
    cached.entries.delete(id);
  }

  selectedIds.forEach((id) => {
    const shape = byId.get(id);
    if (!shape) return;
    const existing = cached.entries.get(id);
    if (existing && existing.shape === shape && (existing.object === null || existing.object.parent === state.helperLayer)) {
      if (existing.object && (existing.object.position.x !== 0 || existing.object.position.y !== 0 || existing.object.position.z !== 0)) {
        existing.object.position.set(0, 0, 0);
        refreshFrozenObjectMatrix(existing.object);
      }
      return;
    }
    const shadow = createSelectedGroundFootprint(shape, workplane);
    if (shadow) {
      setObjectRenderLayer(shadow, RENDER_LAYER_HELPERS);
      freezeStaticObjectMatrices(shadow);
      state.helperLayer.add(shadow);
    }
    cached.entries.set(id, { shape, object: shadow });
  });
}

/**
 * Delete face: the prepared body's own tessellation, kept out of the scene,
 * answers which face is under the pointer. A face hidden behind another body
 * or cut away by the section view is not picked; the body itself does not
 * hide its own faces, its display mesh lies on the same surface.
 */
export function cadFacePickLayerMesh(state: ThreeState, pick: CadFacePick) {
  let layer = state.cadFaceLayer;
  if (!layer) {
    layer = new THREE.Group();
    layer.name = "CadFacePick";
    layer.layers.set(RENDER_LAYER_PREVIEWS);
    layer.visible = false;
    state.cadFaceLayer = layer;
    state.scene.add(layer);
  }
  const existing = state.cadFacePickMesh;
  if (existing && existing.userData.positions === pick.positions) return existing;
  if (existing) disposeCadFacePickMesh(existing);
  const mesh = cadFacePickMesh(pick.positions, pick.indices, RENDER_LAYER_SHAPES);
  mesh.userData.positions = pick.positions;
  state.cadFacePickMesh = mesh;
  return mesh;
}

export function syncCadFaceLayer(state: ThreeState | null, pick: CadFacePick | null, theme: ResolvedAppTheme, hoverFaceId: number | null) {
  if (!state) return;
  if (!pick) {
    if (state.cadFaceLayer) {
      disposeChildren(state.cadFaceLayer);
      state.cadFaceLayer.visible = false;
      state.needsRender = true;
    }
    if (state.cadFacePickMesh) {
      disposeCadFacePickMesh(state.cadFacePickMesh);
      state.cadFacePickMesh = undefined;
    }
    return;
  }
  cadFacePickLayerMesh(state, pick);
  const layer = state.cadFaceLayer;
  if (!layer) return;
  const { color, picked, hover } = cadFaceHighlightColor(pick.bodyColor, theme);
  // The chosen faces stay drawn as they are while only the face under the pointer changes: before, every hover change
  // took them down and went through all triangles again to put them back (Antigravity round 37).
  const selectedKey = `${color}|${picked}|${pick.selectedFaceIds.join(",")}`;
  const kept = layer.children.find((child) =>
    child.userData.cadFaceRole === "selected"
    && child.userData.cadFaceKey === selectedKey
    && child.userData.cadFacePositions === pick.positions
    && child.userData.cadFaceIndices === pick.indices
    && child.userData.cadFaceTriangles === pick.triangleFaces
    && child.userData.cadFaceSection === (state.sectionPlane ?? null));
  for (const child of [...layer.children]) {
    if (child === kept) continue;
    layer.remove(child);
    disposeObject(child);
  }
  const highlight = (faceIds: number[], opacity: number, renderOrder: number) => {
    if (faceIds.length === 0) return null;
    const corners = cadFaceHighlightPositions(pick.positions, pick.indices, pick.triangleFaces, faceIds);
    if (corners.length === 0) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(corners, 3));
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -5,
        clippingPlanes: state.sectionPlane ? [state.sectionPlane] : null,
      }),
    );
    mesh.layers.set(RENDER_LAYER_PREVIEWS);
    mesh.renderOrder = renderOrder;
    mesh.raycast = () => undefined;
    layer.add(mesh);
    return mesh;
  };
  if (!kept) {
    const selected = highlight(pick.selectedFaceIds, picked, 960);
    if (selected) {
      selected.userData.cadFaceRole = "selected";
      selected.userData.cadFaceKey = selectedKey;
      selected.userData.cadFacePositions = pick.positions;
      selected.userData.cadFaceIndices = pick.indices;
      selected.userData.cadFaceTriangles = pick.triangleFaces;
      selected.userData.cadFaceSection = state.sectionPlane ?? null;
    }
  }
  if (hoverFaceId !== null && !pick.selectedFaceIds.includes(hoverFaceId)) highlight([hoverFaceId], hover, 961);
  layer.visible = layer.children.length > 0;
  state.needsRender = true;
}

/**
 * Lights up one segment of a bent tube: a slightly wider sleeve over that
 * piece of the tube, placed like the shape itself. Drawn again whenever the
 * shape or the chosen segment changes; nothing is drawn for another shape.
 */
export function syncBentTubeSegment(state: ThreeState | null, shape: WorkplaneShape | null, segment: { shapeId: string; index: number } | null) {
  if (!state) return;
  const active = Boolean(shape && shape.kind === "bentTube" && segment && segment.shapeId === shape.id);
  let layer = state.bentTubeSegmentLayer;
  if (!layer) {
    if (!active) return;
    layer = new THREE.Group();
    layer.name = "BentTubeSegment";
    layer.layers.set(RENDER_LAYER_PREVIEWS);
    layer.visible = false;
    state.bentTubeSegmentLayer = layer;
    state.scene.add(layer);
  }
  const hadContent = layer.visible || layer.children.length > 0;
  disposeChildren(layer);
  layer.visible = false;
  if (!active || !shape || !segment) {
    if (hadContent) state.needsRender = true;
    return;
  }
  state.needsRender = true;

  const geometry = createBentTubeSegmentGeometry({
    width: shapeWidth(shape),
    depth: shapeDepth(shape),
    height: shape.height,
    bentTubeProfile: shape.bentTubeProfile,
    bentTubeInnerProfile: shape.bentTubeInnerProfile,
    bentTubeSize: shape.bentTubeSize,
    bentTubeProfileWidth: shape.bentTubeProfileWidth,
    bentTubeWall: shape.bentTubeWall,
    bentTubeQuality: shape.bentTubeQuality,
    bentTubeSegments: shape.bentTubeSegments,
    bentTubeLid: shape.bentTubeLid,
  }, segment.index);
  if (!geometry) return;

  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: "#ff9a2e",
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
  );
  mesh.layers.set(RENDER_LAYER_PREVIEWS);
  mesh.renderOrder = 955;
  mesh.raycast = () => undefined;
  mesh.position.y -= shape.height / 2;
  layer.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  layer.rotation.set(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
  );
  layer.scale.set(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));
  layer.add(mesh);
  layer.visible = true;
}

/**
 * The footprint's two materials are the same for every selection, so they are made once and
 * shared (marked cached, so taking a footprint down leaves them). A new pair for each footprint
 * was thrown away with it at every change of the selected body, and with it three.js threw away
 * their compiled shaders and compiled them again for the next footprint.
 */
export let selectedFootprintMaterials: { fill: THREE.MeshBasicMaterial; outline: THREE.LineBasicMaterial } | null = null;

export function sharedSelectedFootprintMaterials() {
  if (!selectedFootprintMaterials) {
    const fill = new THREE.MeshBasicMaterial({
      color: "#7f8f95",
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outline = new THREE.LineBasicMaterial({ color: "#00aeea", transparent: true, opacity: 0.92 });
    fill.userData.cached = true;
    outline.userData.cached = true;
    selectedFootprintMaterials = { fill, outline };
  }
  return selectedFootprintMaterials;
}

export function createSelectedGroundFootprint(shape: WorkplaneShape, workplane: PlacementWorkplane) {
  const frame = selectionFrameForShapes([shape], [shape.id], workplane);
  if (!frame) {
    return null;
  }

  const footprint = groundFootprintForFrame(frame, workplane);
  if (!footprint) {
    return null;
  }

  const group = new THREE.Group();
  group.name = "SelectedGroundFootprint";
  group.userData.shapeId = shape.id;

  // The footprint is convex, so a fan from its first corner fills it.
  const fillPositions: number[] = [];
  for (let index = 1; index < footprint.length - 1; index += 1) {
    [footprint[0], footprint[index], footprint[index + 1]].forEach((point) => fillPositions.push(point.x, point.y, point.z));
  }
  const fillGeometry = new THREE.BufferGeometry();
  fillGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(fillPositions), 3));
  fillGeometry.computeVertexNormals();
  const materials = sharedSelectedFootprintMaterials();
  const fill = new THREE.Mesh(fillGeometry, materials.fill);
  group.add(fill);

  const points = [...footprint, footprint[0].clone()];
  const outline = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), materials.outline);
  outline.userData.shapeId = shape.id;
  group.add(outline);

  return group;
}

export function sharedShapeGeometry(key: string, create: () => THREE.BufferGeometry) {
  const cached = sharedShapeGeometryCache.get(key);
  if (cached) {
    sharedShapeGeometryCache.delete(key);
    sharedShapeGeometryCache.set(key, cached);
    return cached.geometry;
  }
  const geometry = putGeometryOnBase(create());
  geometry.userData.cached = true;
  geometry.userData.sharedShapeGeometryKey = key;
  sharedShapeGeometryCache.set(key, { geometry, users: 0 });
  // Trimmed here too: a deformed body draws a copy and never takes the shared one, so nothing else trimmed after it.
  trimSharedShapeGeometryCache(key);
  return geometry;
}


export function retainSharedShapeGeometry(mesh: THREE.Mesh, geometry: THREE.BufferGeometry) {
  const key = geometry.userData.sharedShapeGeometryKey as string | undefined;
  if (!key) return;
  const entry = sharedShapeGeometryCache.get(key);
  if (!entry || entry.geometry !== geometry) return;
  entry.users += 1;
  mesh.userData.sharedShapeGeometryKey = key;
  trimSharedShapeGeometryCache();
}


/** A group hands its hole or see-through state down to every child it draws. */
export function groupChildAppearance(group: WorkplaneShape, child: WorkplaneShape): WorkplaneShape {
  const shown = groupChildLook(group, child);
  if (drawnForTextureLook(group)) textureLookParts.add(shown);
  return shown;
}

function groupChildLook(group: WorkplaneShape, child: WorkplaneShape): WorkplaneShape {
  if (group.hole) return { ...child, hole: true, color: "#b8c2cc" };
  // One colour for the whole group, nested groups included.
  // A part's paint shows in a bundle and in a group set to Multicolor, as its export has it; a group's own paint is the
  // group's (paint.ts).
  const ownPaint = groupShowsPartPaint(group) ? child.paint : undefined;
  const showsParts = groupShowsPartColors(group);
  const finish = showsParts ? child.finish ?? group.finish : group.finish;
  const tinted = showsParts
    ? { ...child, finish, paint: ownPaint }
    : { ...child, color: group.color, finish, multicolor: false, gridfinityLabelColor: undefined, paint: undefined };
  if (group.transparent) return { ...tinted, transparent: true };
  return tinted;
}

// A see-through solid keeps its colour. It writes no depth, so what lies
// behind or inside it - and the faces where it touches another body - stays
// visible from every side.
export const TRANSPARENT_SOLID_OPACITY = 0.4;

export function holeOpacity(shape: WorkplaneShape) {
  // A chosen opacity: an imported mesh a little lighter, as in the automatic values, since its inner faces add up.
  if (holeOpacitySetting > 0) return (holeOpacitySetting / 100) * (shape.importedMesh ? 0.75 : 1);
  if (strongHoles) return shape.importedMesh ? 0.6 : 0.72;
  return shape.importedMesh ? 0.34 : 0.52;
}

/** Whether a body is drawn with its paint (paint.ts): a solid body of its own with strokes; a hole shows none. */
export function shapeShowsPaint(shape: WorkplaneShape) {
  return Boolean(shape.paint?.length) && canPaintShape(shape);
}

/** The body as addMesh and the edge lines take it once its mesh already carries its taper, twist and slope. */
function shapeWithoutDeform(shape: WorkplaneShape): WorkplaneShape {
  return {
    ...shape,
    taperTopWidth: undefined,
    taperTopDepth: undefined,
    taperBottomWidth: undefined,
    taperBottomDepth: undefined,
    taperTopScale: undefined,
    taperBottomScale: undefined,
    extrudeTwist: undefined,
    extrudeTopOffsetX: undefined,
    extrudeTopOffsetZ: undefined,
    slopeEnd: undefined,
    sideDrop: undefined,
    narrowEnd: undefined,
  };
}

/** A painted body's materials: its own for the faces without paint, then one per colour of the paint, for the groups of paintedBodyGeometry. */
function paintMaterials(shape: WorkplaneShape, material: THREE.MeshStandardMaterial, geometry: THREE.BufferGeometry, selected = false, depthRank = 0) {
  const colors = geometry.userData.paintColors as string[] | undefined;
  return colors?.length ? [material, ...colors.map((color) => sharedShapeMaterial({ ...shape, color }, false, selected, depthRank))] : material;
}

/**
 * A painted body's geometry, in the frame of its object as addMesh sets it: the faces of its painted mesh
 * (paintMesh.ts) in one group per colour, the body's own colour first, its normals creased at 30° as a
 * plain body's are smooth round a cylinder and sharp at a box's edges. Null when there is nothing to draw.
 */
function paintedBodyGeometry(shape: WorkplaneShape): THREE.BufferGeometry | null {
  const painted = paintedBodyMesh(shape);
  if (!painted || painted.faces.length === 0) return null;
  const colors: string[] = [];
  painted.colors.forEach((color) => {
    if (color && !colors.includes(color)) colors.push(color);
  });
  const positions = new Float32Array(painted.vertices.length * 3);
  painted.vertices.forEach(([x, y, z], index) => positions.set([x, y, z], index * 3));
  const index: number[] = [];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  [null, ...colors].forEach((color, materialIndex) => {
    const start = index.length;
    painted.faces.forEach((face, faceIndex) => {
      if ((painted.colors[faceIndex] ?? null) === color) index.push(face[0], face[1], face[2]);
    });
    if (index.length > start) indexed.addGroup(start, index.length - start, materialIndex);
  });
  indexed.setIndex(index);
  const geometry = toCreasedNormals(indexed, Math.PI / 6);
  if (geometry !== indexed) indexed.dispose();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.paintColors = colors;
  // createShapeObject passes shapeWithoutDeform(shape) to addMesh so the already-deformed painted mesh is not
  // twisted or sloped again; mark twistBanded so addShapeEdgeDecorations still uses the 25-degree crease threshold.
  if (Math.abs(shape.extrudeTwist ?? 0) > 1e-6 || shapeHasAlongDeform(shape)) {
    geometry.userData.twistBanded = true;
  }
  geometry.userData.cached = true;
  return geometry;
}

/** A bin's material, and a second one in its letters' colour when they have one of their own (#1308), for the second group of its mesh, which holds their faces. */
function gridfinityMaterials(shape: WorkplaneShape, material: THREE.MeshStandardMaterial, geometry: THREE.BufferGeometry, selected = false, depthRank = 0) {
  const letterColor = geometry.groups.length > 1 ? gridfinityLabelColor(shape) : undefined;
  return letterColor ? [material, sharedShapeMaterial({ ...shape, color: letterColor }, false, selected, depthRank)] : material;
}

/** Holes, rulers and picture plates: one material whether chosen or not (see syncShapeObjectAppearance). */
function keepsMaterialAcrossSelection(shape: WorkplaneShape) {
  return Boolean(shape.hole) || shape.kind === "ruler" || (shape.kind === "box" && Boolean(shape.imagePlate));
}

/**
 * A group drawn as one merged mesh is see-through when all its shown parts are, unless it says otherwise. Used where
 * the mesh is made and where its material is chosen again, or a click on such a group turned it solid (Antigravity).
 */
function mergedGroupLook(shape: WorkplaneShape): WorkplaneShape {
  if (!shape.groupedShapes?.length || shape.transparent !== undefined || shape.hole) return shape;
  // A bundle, a hull, a loft and a group that already carries its own mesh (a boolean's result) are no merged mesh of
  // their parts and keep their own look (createShapeObject).
  if ((shape.groupOperation && shape.groupOperation !== "group") || shape.importedMesh) return shape;
  const visibleParts = shape.groupedShapes.filter((part) => !part.hidden);
  return visibleParts.length > 0 && visibleParts.every((part) => Boolean(mergedGroupLook(part).transparent))
    ? { ...shape, transparent: true }
    : shape;
}

/** Number of distinct positive depth-bias levels for unselected solids (units 0..3, factor 0..0.75). Kept at 4 so a 0.1 mm physical gap at typical 100 mm scene distance (~4.2 depth units) never bleeds through, while staying strictly ahead of the build plate (+1 / +16). */
export const UNSELECTED_DEPTH_BIAS_LEVELS = 4;

/**
 * The depth step of a part of a group or bundle. Of a selected body's flush parts only the front one keeps the
 * selected step, or they would flicker into each other.
 */
function childDepthRank(depthRank: number, parent: WorkplaneShape, childId: string) {
  const partRank = partDepthRanks(parent, UNSELECTED_DEPTH_BIAS_LEVELS).get(childId) ?? 0;
  const step = (depthRank + partRank) % UNSELECTED_DEPTH_BIAS_LEVELS;
  return depthRank >= UNSELECTED_DEPTH_BIAS_LEVELS || partRank > 0 ? step + UNSELECTED_DEPTH_BIAS_LEVELS : step;
}

/**
 * Hardware polygonOffset depth bias for coplanar faces: holes gently lead selected solids, selected solids gently lead
 * unselected solids, and unselected solids take distinct small positive steps (0..3, flushDepthRanks: the smaller of two
 * touching bodies in front) so two flush bodies stop Z-fighting without extra render passes or losing Early-Z. A rank of
 * 4 or more marks a selected body that stands behind another selected one: it takes its own step, not the selected one.
 * The units are whole steps: Chrome and Edge on Windows (ANGLE on Direct3D 11) cut them to whole numbers, so -0.5 was 0
 * and faces looked at square on still tied (Antigravity). Everything drawn on a face comes after them: the tints at -3
 * (the history pick, the plate's grid bands and label, the layer view), lines, section caps and marks at -4, the
 * marks on top at -5. The plate stays behind at +1 / +16.
 * When `mode` (workspace.flushFaces) is `"flicker"`, all bias is switched off to restore the pre-1.209.0 Z-fighting cue.
 */
export function shapeSurfacePolygonOffset(hole: boolean, selected: boolean, depthRank = 0, mode: FlushFacesMode = flushFaces) {
  if (mode === "flicker") return { bias: "none" as const, polygonOffset: false, polygonOffsetFactor: 0, polygonOffsetUnits: 0 };
  if (hole) return { bias: "hole" as const, polygonOffset: true, polygonOffsetFactor: -0.75, polygonOffsetUnits: -2 };
  if (selected && depthRank < UNSELECTED_DEPTH_BIAS_LEVELS) return { bias: "selected" as const, polygonOffset: true, polygonOffsetFactor: -0.4, polygonOffsetUnits: -1 };
  const normalizedRank = ((Math.trunc(depthRank) % UNSELECTED_DEPTH_BIAS_LEVELS) + UNSELECTED_DEPTH_BIAS_LEVELS) % UNSELECTED_DEPTH_BIAS_LEVELS;
  if (normalizedRank === 0) {
    return { bias: "none" as const, polygonOffset: false, polygonOffsetFactor: 0, polygonOffsetUnits: 0 };
  }
  return {
    bias: `rank:${normalizedRank}` as const,
    polygonOffset: true,
    polygonOffsetFactor: normalizedRank * 0.25,
    polygonOffsetUnits: normalizedRank,
  };
}

export function sharedShapeMaterial(shape: WorkplaneShape, vertexColors = false, selected = false, depthRank = 0) {
  // For a look at the texture the body is one plain grey: no colour of its own, no painted or part colours, not see-through.
  const look = drawnForTextureLook(shape);
  if (look) vertexColors = false;
  const seeThrough = !look && !shape.hole && Boolean(shape.transparent);
  const color = look ? TEXTURE_LOOK_COLOR : shape.hole ? (strongHoles ? STRONG_HOLE_COLOR : "#b7c0c9") : vertexColors ? "#ffffff" : shape.color;
  // A material look of its own (Discussion #1529), for a solid only and not while the texture is looked at.
  const finish = look ? finishLook(undefined) : finishLook(shapeFinish(shape));
  const roughness = look ? 0.82 : shape.hole ? 0.88 : finish.roughness;
  const metalness = shape.hole ? 0.02 : finish.metalness;
  const pattern = shape.hole ? undefined : finish.pattern;
  const reflection = shape.hole ? 0 : finish.reflection;
  const depthBias = shapeSurfacePolygonOffset(Boolean(shape.hole), selected, depthRank);
  const key = JSON.stringify({
    color,
    vertexColors,
    transparent: Boolean(shape.hole) || seeThrough,
    opacity: shape.hole ? holeOpacity(shape) : seeThrough ? TRANSPARENT_SOLID_OPACITY : 1,
    roughness,
    metalness,
    pattern,
    reflection,
    depthWrite: !seeThrough,
    depthBias: depthBias.bias,
    side: "double",
  });
  const cached = sharedShapeMaterialCache.get(key);
  if (cached) {
    sharedShapeMaterialCache.delete(key);
    sharedShapeMaterialCache.set(key, cached);
    return cached.material;
  }
  const material = new THREE.MeshStandardMaterial({
    color,
    vertexColors,
    transparent: Boolean(shape.hole) || seeThrough,
    opacity: shape.hole ? holeOpacity(shape) : seeThrough ? TRANSPARENT_SOLID_OPACITY : 1,
    roughness,
    metalness,
    depthWrite: !seeThrough,
    polygonOffset: depthBias.polygonOffset,
    polygonOffsetFactor: depthBias.polygonOffsetFactor,
    polygonOffsetUnits: depthBias.polygonOffsetUnits,
    side: THREE.DoubleSide,
  });
  if (reflection > 0) {
    material.envMap = finishEnvironmentTexture();
    material.envMapIntensity = reflection;
  }
  if (!shape.hole) addOverhangTint(material, pattern);
  material.userData.cached = true;
  material.userData.sharedShapeMaterialKey = key;
  sharedShapeMaterialCache.set(key, { material, users: 0 });
  return material;
}

/**
 * Overhangs hatched red and white, so they show on a red body too - worked out per pixel from the face's own normal in world
 * space - steeper than the limit towards the ground and not lying on the
 * plate. Same rule as overhangArea() for MCP.
 */
export function addOverhangTint(material: THREE.MeshStandardMaterial, pattern?: ShapeFinishPattern) {
  // The pattern of a material look (Discussion #1529) goes in first, so the overhang hatching still covers it.
  const patternVertex = pattern ? `\n${FINISH_PATTERN_VERTEX_DECLARATION}` : "";
  const patternPosition = pattern ? `\n${FINISH_PATTERN_VERTEX}` : "";
  const patternDeclaration = pattern ? `\n${FINISH_PATTERN_FRAGMENT_DECLARATION}` : "";
  const patternColor = pattern ? `\n${finishPatternFragment(pattern)}` : "";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, overhangUniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vOverhangNormal;\nvarying float vOverhangY;${patternVertex}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>\nvOverhangNormal = normalize( transpose( inverse( mat3( modelMatrix ) ) ) * objectNormal );\nvOverhangY = ( modelMatrix * vec4( transformed, 1.0 ) ).y;${patternPosition}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vOverhangNormal;\nvarying float vOverhangY;\nuniform float uOverhangOn;\nuniform float uOverhangLimit;\nuniform float uOverhangPlateY;\nuniform vec3 uOverhangColor;${patternDeclaration}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>${patternColor}\nif ( uOverhangOn > 0.5 && vOverhangY > uOverhangPlateY && -normalize( vOverhangNormal ).y > uOverhangLimit ) diffuseColor.rgb = mod( gl_FragCoord.x + gl_FragCoord.y, 14.0 ) < 7.0 ? uOverhangColor : vec3( 1.0, 0.86, 0.82 );`,
      );
  };
  material.customProgramCacheKey = () => (pattern ? `layerling-overhang-${pattern}` : "layerling-overhang");
}


export function retainSharedShapeMaterials(mesh: THREE.Mesh, materials: THREE.Material | THREE.Material[]) {
  const retained: string[] = [];
  (Array.isArray(materials) ? materials : [materials]).forEach((material) => {
    const key = material.userData.sharedShapeMaterialKey as string | undefined;
    if (!key || retained.includes(key)) return;
    const entry = sharedShapeMaterialCache.get(key);
    if (!entry || entry.material !== material) return;
    entry.users += 1;
    retained.push(key);
  });
  mesh.userData.sharedShapeMaterialKeys = retained;
  trimSharedShapeMaterialCache();
}


export function sharedLineMaterial(color: string, opacity: number, depthWrite = true) {
  const key = `${color}|${opacity}|${depthWrite}`;
  const cached = sharedLineMaterialCache.get(key);
  if (cached) return cached;
  const material = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite });
  material.userData.cached = true;
  sharedLineMaterialCache.set(key, material);
  return material;
}


export function replaceObjectMaterials(object: THREE.Mesh, materials: THREE.Material | THREE.Material[]) {
  const previous = Array.isArray(object.material) ? object.material : [object.material];
  releaseSharedShapeMaterials(object);
  object.material = materials;
  retainSharedShapeMaterials(object, materials);
  previous.forEach(disposeMaterialResource);
  trimSharedShapeMaterialCache();
}

function geometryTriangleCount(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  return geometry.getIndex()?.count
    ? Math.floor((geometry.getIndex()?.count ?? 0) / 3)
    : Math.floor((position?.count ?? 0) / 3);
}

/** From this size a treated body's mesh gets a picking tree: a ray then costs 0.01 ms instead of 1 ms and up (14 ms at 400,000). */
export const TREATED_BVH_TRIANGLE_THRESHOLD = 20_000;

/**
 * A body with edge treatments is rebuilt for every preview and every change, so it gets no tree up front.
 * A large one builds it the first time a ray is cast against it (the tape measure, placing a shape on it).
 */
export function enableLazyMeshPicking(mesh: THREE.Mesh, geometry: THREE.BufferGeometry) {
  if (geometryTriangleCount(geometry) < TREATED_BVH_TRIANGLE_THRESHOLD) return;
  mesh.raycast = function lazyAcceleratedRaycast(this: THREE.Mesh, raycaster, intersects) {
    if (!(geometry as THREE.BufferGeometry & { boundsTree?: unknown }).boundsTree) computeImportedBoundsTree(geometry);
    acceleratedRaycast.call(this, raycaster, intersects);
  };
}

export function enableAcceleratedMeshPicking(mesh: THREE.Mesh, geometry: THREE.BufferGeometry, force = false) {
  const triangles = geometryTriangleCount(geometry);
  mesh.raycast = acceleratedRaycast;
  const bvhGeometry = geometry as THREE.BufferGeometry & { boundsTree?: unknown };
  if ((force || triangles >= BVH_PICKING_TRIANGLE_THRESHOLD) && !bvhGeometry.boundsTree) {
    computeImportedBoundsTree(geometry);
  }
}

export function createShapeObject(
  shape: WorkplaneShape,
  showEdges = false,
  onTextureReady?: () => void,
  acceleratedPicking = true,
  // Set for the parts inside a group or bundle: they are outlined in the colour of the selected body, not their own.
  outlineColor?: string,
  depthRank = 0,
): THREE.Group {
  const selectionOutlineColor = outlineColor ?? selectionOutlineColorForShape(shape);
  const group = new THREE.Group();
  group.name = shape.name;
  group.userData.shapeId = shape.id;
  group.userData.showEdges = showEdges;
  group.userData.selectionOutlineColor = selectionOutlineColor;
  group.userData.acceleratedPicking = acceleratedPicking;
  group.userData.tapeDimensions = [shapeWidth(shape), shape.height, shapeDepth(shape)] satisfies [number, number, number];
  attachTapeTopologyKey(group, shape);
  group.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  group.rotation.set(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
  );
  group.scale.set(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));
  turnOverIfShown(group, shape.id);

  if (shape.groupedShapes?.length && !shape.importedMesh) {
    // A plain group is drawn as one derived solid when the geometry kernel is ready. The original group and its
    // children remain untouched; until then (or if merging is unsupported) the established separate-part view stays.
    if (shape.groupOperation !== "bundle" && shape.groupOperation !== "hull" && !shape.hole) {
      const visibleParts = shape.groupedShapes.filter((part) => !part.hidden);
      const displayMesh = visibleParts.length === shape.groupedShapes.length ? displayMeshForGroup(shape) : null;
      if (displayMesh) {
        const merged = createShapeObject({
          ...mergedGroupLook(shape),
          importedMesh: displayMesh,
          // Said outright: a group saved without a choice shows its parts' colours, but with a mesh it would count
          // as one colour.
          multicolor: groupShowsPartColors(shape),
        }, showEdges, onTextureReady, acceleratedPicking, selectionOutlineColor, depthRank);
        merged.userData.displayMesh = displayMesh;
        return merged;
      }
    }
    const content = new THREE.Group();
    content.userData.groupedShapeContent = true;
    shape.groupedShapes
      .filter((child) => !child.hidden)
      .forEach((child) => {
        const childShape = groupChildAppearance(shape, child);
        const childRank = childDepthRank(depthRank, shape, child.id);
        const childObject = createShapeObject(childShape, showEdges, onTextureReady, acceleratedPicking, selectionOutlineColor, childRank);
        childObject.userData.groupChildId = child.id;
        content.add(childObject);
      });
    // Measured on the real vertices: the box of a turned part's own bounding box is wider than
    // the part, which stretched the content to a smaller size (a bundle shrank, #152).
    const contentBox = new THREE.Box3().setFromObject(content, true);
    // A hidden part still counts for the group's size, as it does when the group is measured,
    // exported or aligned (meshForShape): measured without it, the parts left were stretched
    // to fill the group's box (#1323).
    const hiddenParts = shape.groupedShapes.filter((child) => child.hidden);
    if (hiddenParts.length) {
      const hidden = boundsForShapesOfVertices(hiddenParts);
      contentBox.union(new THREE.Box3(new THREE.Vector3(hidden.minX, hidden.minY, hidden.minZ), new THREE.Vector3(hidden.maxX, hidden.maxY, hidden.maxZ)));
    }
    const contentSize = contentBox.getSize(new THREE.Vector3());
    content.scale.set(
      shapeWidth(shape) / Math.max(0.001, contentSize.x),
      shape.height / Math.max(0.001, contentSize.y),
      shapeDepth(shape) / Math.max(0.001, contentSize.z),
    );
    content.position.y = -shape.height / 2;
    group.add(content);
    applyGroupedContentTaper(content, shape, contentBox);
    group.traverse((child) => {
      child.userData.shapeId = shape.id;
    });
    setObjectRenderLayer(group, RENDER_LAYER_SHAPES);
    freezeStaticObjectMatrices(group);
    return group;
  }

  // A ruler or picture plate keeps one material whether chosen or not: a change of choice alone does not draw it anew.
  const keepsOwnMaterial = keepsMaterialAcrossSelection(shape);
  const effectiveSelected = showEdges && !keepsOwnMaterial;
  const effectiveRank = keepsOwnMaterial ? 0 : depthRank;
  const material = sharedShapeMaterial(shape, false, effectiveSelected, effectiveRank);

  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const size = Math.min(width, depth);
  const height = shape.height;
  const geometryCacheKey = shapeGeometrySignature(shape);

  // A painted body (paint.ts) is drawn from its mesh with the paint cut in, already tapered and twisted and in
  // millimetres: it is not stretched by the object, nor tapered once more by addMesh.
  if (shapeShowsPaint(shape)) {
    const painted = sharedShapeGeometry(geometryCacheKey, () => paintedBodyGeometry(shape) ?? new THREE.BufferGeometry());
    if (painted.getAttribute("position")) {
      addMesh(group, painted, paintMaterials(shape, material, painted, effectiveSelected, effectiveRank), shapeWithoutDeform(shape));
      group.traverse((child) => {
        child.userData.shapeId = shape.id;
      });
      setObjectRenderLayer(group, RENDER_LAYER_SHAPES);
      freezeStaticObjectMatrices(group);
      return group;
    }
  }

  // A flared shape (shapeFlare.ts) is built at its size: the flare reaches outside the frame by millimetres, so a
  // body stretched into the frame would stretch the flare with it.
  const flared = shapeFlare(shape) ? sharedShapeGeometry(geometryCacheKey, () => createFlaredShapeGeometry(shape) ?? new THREE.BufferGeometry()) : null;
  if (flared?.getAttribute("position")) {
    addMesh(group, flared, material, shape);
  } else switch (shape.kind) {
    case "box": {
      // A box hole with corner relief (Discussion #2296) is built at its size, like the old rounded box.
      const relief = shapeCornerReliefDiameter(shape);
      const frame = shapeBoxFrame(shape);
      const sized = Boolean(shape.radius && shape.radius > 0) || relief > 0 || Boolean(frame);
      addMesh(
        group,
        sharedShapeGeometry(
          geometryCacheKey,
          () => shape.radius && shape.radius > 0
            ? new RoundedBoxGeometry(width, height, depth, Math.max(1, shape.steps ?? 10), shape.radius)
            : relief > 0
              ? createCornerReliefBoxGeometry(width, height, depth, relief)
              : frame
                ? createBoxFrameWithEndsGeometry(width, height, depth, frame)
                : new THREE.BoxGeometry(1, 1, 1),
        ),
        shape.imagePlate && !shape.hole ? createImagePlateMaterials(shape, material, onTextureReady) : material,
        shape,
        undefined,
        undefined,
        sized ? undefined : new THREE.Vector3(width, height, depth),
      );
      break;
    }
    case "ruler":
      addMesh(
        group,
        sharedShapeGeometry(geometryCacheKey, () => new THREE.BoxGeometry(1, 1, 1)),
        createRulerMaterials(shape, material),
        shape,
        undefined,
        undefined,
        new THREE.Vector3(width, height, depth),
      );
      break;
    case "cylinder":
    case "ellipse":
    case "polygon": {
      // Zylinder, Ellipse und Mehrkant sind derselbe Koerper, nur mit anderer
      // Seitenzahl bzw. Fussabdruck. Die Geometrie bleibt ein Einheitskoerper
      // und wird ueber die Maschenskalierung in den Rahmen gesetzt - so baut
      // ein Zug am Anfasser nicht jedes Mal ein neues Vieleck.
      const slice = shapeCylinderSlice(shape);
      if (slice !== undefined) {
        // A slice of a cylinder (from twelve o'clock clockwise) is the sector of that angle, built at its size.
        addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createSectorGeometry({ width, depth, height, sectorAngle: slice })), material, shape);
        break;
      }
      const sides = polygonSidesForShape(shape);
      const drillPoint = shape.kind === "cylinder" ? shapeDrillPointLength(shape) : 0;
      if (drillPoint > 0) {
        // A cylinder set as a hole may end in a drill point (Discussion #621). The tip follows the diameter, so the
        // body is built at its size: stretched along the height, the tip would grow with it.
        addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createPrismGeometry(width, height, depth, sides, shape.segments ?? 1, drillPoint)), material, shape);
        break;
      }
      if (shape.kind === "polygon" && (shape.cornerFillet ?? 0) > 0) {
        // Rounded corners: built at its size, the rounding stays round when the polygon is stretched.
        addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createRoundedPolygonGeometry(width, height, depth, sides, shape.cornerFillet ?? 0, Boolean(shape.polygonFlat))), material, shape);
        break;
      }
      const flatAngle = polygonFlatAngleForShape(shape);
      const fit = regularPolygonFootprintScale(width, depth, sides, flatAngle);
      addMesh(
        group,
        sharedShapeGeometry(geometryCacheKey, () => shape.kind === "polygon" ? flatSidedPrismGeometry(sides, shape.segments ?? 1, flatAngle) : new THREE.CylinderGeometry(1, 1, 1, sides, shape.segments ?? 1, false, flatAngle)),
        material,
        shape,
        new THREE.Vector3(fit.offsetX, 0, fit.offsetZ),
        undefined,
        new THREE.Vector3(fit.x, height, fit.z),
      );
      break;
    }
    case "counterbore":
    case "countersink":
    case "doubleCountersink":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createScrewHoleGeometry({ kind: shape.kind as "counterbore" | "countersink" | "doubleCountersink", width, depth, height, screwHoleShaft: shape.screwHoleShaft, screwHoleHeadDepth: shape.screwHoleHeadDepth, screwHoleAngle: shape.screwHoleAngle, screwHoleRecess: shape.screwHoleRecess, screwHoleChamfer: shape.screwHoleChamfer, drillPointAngle: shapeDrillPointAngle(shape), slot: shape.screwHoleSlot, sides: roundSideCount(shape.sides, width, depth) })), material, shape);
      break;
    case "finishingWasher":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createFinishingWasherGeometry({ width, depth, height, screwHoleShaft: shape.screwHoleShaft, screwHoleHeadDepth: shape.screwHoleHeadDepth, screwHoleAngle: shape.screwHoleAngle, sides: roundSideCount(shape.sides, width, depth) })), material, shape);
      break;
    case "teardrop":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createTeardropGeometry({ width, depth, height, sides: roundSideCount(shape.sides, width, depth) })), material, shape);
      break;
    case "arrow":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createArrowGeometry({ width, depth, height, arrowStyle: shape.arrowStyle, arrowShaft: shape.arrowShaft, arrowHead: shape.arrowHead, arrowHeadWidth: shape.arrowHeadWidth, arrowAngle: shape.arrowAngle, arrowDouble: shape.arrowDouble, arrowReverse: shape.arrowReverse })), material, shape);
      break;
    case "keyhole":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createKeyholeGeometry({ width, depth, height, keyholeShank: shape.keyholeShank, keyholeLip: shape.keyholeLip, sides: roundSideCount(shape.sides, width, width) })), material, shape);
      break;
    case "port":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createPortGeometry({ width, depth, height, cornerFillet: shape.cornerFillet, portProfile: shape.portProfile })), material, shape);
      break;
    case "knurl":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createKnurlGeometry({ width, height, knurlPattern: shape.knurlPattern, knurlCount: shape.knurlCount, knurlDepth: shape.knurlDepth, knurlAngle: shape.knurlAngle, knurlChamfer: shape.knurlChamfer })), material, shape);
      break;
    case "vase":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createVaseGeometry({ id: shape.id, width, depth, height, vase: shape.vase })), material, shape);
      break;
    case "hinge":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createHingeGeometry({
        width,
        depth,
        height,
        hingeKnuckles: shape.hingeKnuckles,
        hingeKnuckleWidth: shape.hingeKnuckleWidth,
        hingeConeSize: shape.hingeConeSize,
        hingeStyle: shape.hingeStyle,
        hingeSnapGrip: shape.hingeSnapGrip,
        hingeTeardrop: shape.hingeTeardrop,
        hingePinTight: shape.hingePinTight,
        hingePinDiameter: shape.hingePinDiameter,
        hingeLeafThickness: shape.hingeLeafThickness,
        hingeClearance: shape.hingeClearance,
        hingePinless: shape.hingePinless,
        hingeAngle: shape.hingeAngle,
        hingeScrewHoles: shape.hingeScrewHoles,
        hingeScrewDiameter: shape.hingeScrewDiameter,
        hingeScrewSpacing: shape.hingeScrewSpacing,
        hingeScrewAcross: shape.hingeScrewAcross,
        hingeScrewCountersink: shape.hingeScrewCountersink,
        hingeCornerRadius: shape.hingeCornerRadius,
        hingeLeafStyle: shape.hingeLeafStyle,
        hingeScrewHead: shape.hingeScrewHead,
        hingeNutWidth: shape.hingeNutWidth,
        sides: shape.sides,
      })), material, shape);
      break;
    case "gridfinity": {
      const fields = {
        width,
        depth,
        height,
        gridfinityType: shape.gridfinityType,
        gridfinityLip: shape.gridfinityLip,
        gridfinityMagnets: shape.gridfinityMagnets,
        gridfinityHalfGrid: shape.gridfinityHalfGrid,
        gridfinityLargePlate: shape.gridfinityLargePlate,
        gridfinitySwallowtail: shape.gridfinitySwallowtail,
        gridfinitySwallowtailCorners: shape.gridfinitySwallowtailCorners,
        gridfinityTrayRim: shape.gridfinityTrayRim,
        gridfinityClipNotches: shape.gridfinityClipNotches,
        gridfinityHalfCells: shape.gridfinityHalfCells,
        gridfinityPuzzle: shape.gridfinityPuzzle,
        gridfinityPuzzleSides: shape.gridfinityPuzzleSides,
        gridfinityPuzzleFit: shape.gridfinityPuzzleFit,
        gridfinityStrip: shape.gridfinityStrip,
        gridfinityLabelBack: shape.gridfinityLabelBack,
        gridfinityLabelFront: shape.gridfinityLabelFront,
        gridfinityLabelLeft: shape.gridfinityLabelLeft,
        gridfinityLabelRight: shape.gridfinityLabelRight,
        gridfinityLabelBackWidth: shape.gridfinityLabelBackWidth,
        gridfinityLabelBackLength: shape.gridfinityLabelBackLength,
        gridfinityLabelBackOffset: shape.gridfinityLabelBackOffset,
        gridfinityLabelFrontWidth: shape.gridfinityLabelFrontWidth,
        gridfinityLabelFrontLength: shape.gridfinityLabelFrontLength,
        gridfinityLabelFrontOffset: shape.gridfinityLabelFrontOffset,
        gridfinityLabelLeftWidth: shape.gridfinityLabelLeftWidth,
        gridfinityLabelLeftLength: shape.gridfinityLabelLeftLength,
        gridfinityLabelLeftOffset: shape.gridfinityLabelLeftOffset,
        gridfinityLabelRightWidth: shape.gridfinityLabelRightWidth,
        gridfinityLabelRightLength: shape.gridfinityLabelRightLength,
        gridfinityLabelRightOffset: shape.gridfinityLabelRightOffset,
        gridfinityLabelCorner: shape.gridfinityLabelCorner,
        gridfinityLabelCornerSize: shape.gridfinityLabelCornerSize,
        gridfinityLabelSwap: shape.gridfinityLabelSwap,
        gridfinityLabelOutsideBack: shape.gridfinityLabelOutsideBack,
        gridfinityLabelOutsideFront: shape.gridfinityLabelOutsideFront,
        gridfinityLabelOutsideLeft: shape.gridfinityLabelOutsideLeft,
        gridfinityLabelOutsideRight: shape.gridfinityLabelOutsideRight,
        gridfinityLabelWedgeAngle: shape.gridfinityLabelWedgeAngle,
        gridfinityLabelWedgePullBack: shape.gridfinityLabelWedgePullBack,
        gridfinityLabelWedgePullFront: shape.gridfinityLabelWedgePullFront,
        gridfinityLabelWedgePullLeft: shape.gridfinityLabelWedgePullLeft,
        gridfinityLabelWedgePullRight: shape.gridfinityLabelWedgePullRight,
        gridfinityLabelBackText: shape.gridfinityLabelBackText,
        gridfinityLabelFrontText: shape.gridfinityLabelFrontText,
        gridfinityLabelLeftText: shape.gridfinityLabelLeftText,
        gridfinityLabelRightText: shape.gridfinityLabelRightText,
        gridfinityScoopBack: shape.gridfinityScoopBack,
        gridfinityScoopFront: shape.gridfinityScoopFront,
        gridfinityScoopLeft: shape.gridfinityScoopLeft,
        gridfinityScoopRight: shape.gridfinityScoopRight,
        gridfinityScoopRadius: shape.gridfinityScoopRadius,
        gridfinityFloorHeight: shape.gridfinityFloorHeight,
        gridfinityOpenBack: shape.gridfinityOpenBack,
        gridfinityOpenFront: shape.gridfinityOpenFront,
        gridfinityOpenLeft: shape.gridfinityOpenLeft,
        gridfinityOpenRight: shape.gridfinityOpenRight,
        gridfinityLipChamfer: shape.gridfinityLipChamfer,
        gridfinityLipStoppers: shape.gridfinityLipStoppers,
        gridfinityWallThickness: shape.gridfinityWallThickness,
        gridfinityPaddingBack: shape.gridfinityPaddingBack,
        gridfinityPaddingFront: shape.gridfinityPaddingFront,
        gridfinityPaddingLeft: shape.gridfinityPaddingLeft,
        gridfinityPaddingRight: shape.gridfinityPaddingRight,
        gridfinityOverhangBack: shape.gridfinityOverhangBack,
        gridfinityOverhangFront: shape.gridfinityOverhangFront,
        gridfinityOverhangLeft: shape.gridfinityOverhangLeft,
        gridfinityOverhangRight: shape.gridfinityOverhangRight,
        gridfinityOverhangChamfer: shape.gridfinityOverhangChamfer,
        gridfinityOverhangSolid: shape.gridfinityOverhangSolid,
        gridfinityOverhangLipOnGrid: shape.gridfinityOverhangLipOnGrid,
        gridfinityCornerRadius: shape.gridfinityCornerRadius,
        gridfinityBinCornerRadius: shape.gridfinityBinCornerRadius,
        gridfinityCompartmentsX: shape.gridfinityCompartmentsX,
        gridfinityCompartmentsZ: shape.gridfinityCompartmentsZ,
        gridfinityDividerThickness: shape.gridfinityDividerThickness,
        gridfinityDividerHeight: shape.gridfinityDividerHeight,
        gridfinityDividerPositionsX: shape.gridfinityDividerPositionsX,
        gridfinityDividerPositionsZ: shape.gridfinityDividerPositionsZ,
        gridfinityCompartmentLabels: shape.gridfinityCompartmentLabels,
        gridfinityCompartmentSplits: shape.gridfinityCompartmentSplits,
        gridfinityOpenings: shape.gridfinityOpenings,
        gridfinityOpeningCorner: shape.gridfinityOpeningCorner,
        gridfinityOpeningCornerSize: shape.gridfinityOpeningCornerSize,
        gridfinityOutline: shape.gridfinityOutline,
      };
      const geometry = sharedShapeGeometry(geometryCacheKey, () => {
        const letters = gridfinityLabelLetters({ ...shape, width, depth, height });
        // Letters in a colour of their own (#1308): their faces come last, as a group drawn in that colour.
        return gridfinityLetterGroups(createGridfinityGeometry(fields, letters), gridfinityLabelColor(shape) ? gridfinityLettersInBox({ ...shape, width, depth, height }, letters) : []);
      });
      addMesh(group, geometry, gridfinityMaterials(shape, material, geometry, effectiveSelected, effectiveRank), shape);
      break;
    }
    case "loft":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createLoftGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "dovetail":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createDovetailGeometry({
        width,
        depth,
        height,
        dovetailNeckWidth: shape.dovetailNeckWidth,
        dovetailClearance: shape.dovetailClearance,
        hole: shape.hole,
      })), material, shape);
      break;
    case "skadis":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createSkadisGeometry({ width, depth, height, skadisClearance: shape.skadisClearance, skadisFillet: shape.skadisFillet, skadisRound: shape.skadisRound, skadisHookStyle: shape.skadisHookStyle, skadisArm: shape.skadisArm, skadisArmThickness: shape.skadisArmThickness, skadisTip: shape.skadisTip, skadisOpening: shape.skadisOpening, skadisForkGap: shape.skadisForkGap, skadisSnapLock: shape.skadisSnapLock, skadisPart: shape.skadisPart, skadisWall: shape.skadisWall, skadisFloor: shape.skadisFloor, skadisCornerRadius: shape.skadisCornerRadius, skadisBoard: shape.skadisBoard, skadisScrewHoles: shape.skadisScrewHoles, skadisLabel: shape.skadisLabel, skadisLabelWidth: shape.skadisLabelWidth, skadisLabelHeight: shape.skadisLabelHeight, skadisLabelThickness: shape.skadisLabelThickness, skadisNotchLeft: shape.skadisNotchLeft, skadisNotchFront: shape.skadisNotchFront, skadisNotchRight: shape.skadisNotchRight, skadisHookEveryRow: shape.skadisHookEveryRow, skadisHookMarks: shape.skadisHookMarks, skadisNotchWidth: shape.skadisNotchWidth, skadisNotchDepth: shape.skadisNotchDepth, skadisSlotChamfer: shape.skadisSlotChamfer, skadisSplitBed: shape.skadisSplitBed, skadisScrewSpacing: shape.skadisScrewSpacing, skadisScrewSize: shape.skadisScrewSize, skadisOpenEdges: shape.skadisOpenEdges, skadisRailSlot: shape.skadisRailSlot, skadisBoardPattern: shape.skadisBoardPattern, skadisPatternRib: shape.skadisPatternRib, skadisDividersX: shape.skadisDividersX, skadisDividersZ: shape.skadisDividersZ, skadisDividerThickness: shape.skadisDividerThickness, skadisDividerHeight: shape.skadisDividerHeight, skadisDividerInsert: shape.skadisDividerInsert })), material, shape);
      break;
    case "slot":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createSlotGeometry({
        width,
        depth,
        height,
        sides: shape.sides,
        slotEndRatio: shape.slotEndRatio,
      })), material, shape);
      break;
    case "sphere": {
      const { widthSegments, heightSegments } = sphereTessellation(shape.steps);
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => new THREE.SphereGeometry(1, widthSegments, heightSegments)), material, shape, undefined, undefined, new THREE.Vector3(width / 2, height / 2, depth / 2));
      break;
    }
    case "cone":
      addMesh(
        group,
        sharedShapeGeometry(geometryCacheKey, () => new THREE.CylinderGeometry(shape.topRadius ?? 0, shape.baseRadius ?? width / 2, height, roundSideCount(shape.sides, width, depth))),
        material,
        shape,
        undefined,
        undefined,
        new THREE.Vector3(1, 1, depth / Math.max(0.001, width)),
      );
      break;
    case "pyramid":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createPyramidGeometry(width, height, depth, shape.sides ?? 4, shape.topWidth, shape.topDepth, shape.pyramidCentred)), material, shape);
      break;
    case "trapezohedron":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createTrapezohedronGeometry(width, height, depth, shape.sides)), material, shape);
      break;
    case "roof":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createRoofGeometry(width, height, depth)), material, shape);
      break;
    case "roundRoof":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createRoundRoofGeometry(width, height, depth, shape.sides ?? 64)), material, shape);
      break;
    case "halfSphere":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createHalfSphereGeometry(width, height, depth, shape.steps ?? 32)), material, shape);
      break;
    case "paraboloid":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createParaboloidGeometry(width, height, depth, shape.steps ?? 32)), material, shape);
      break;
    case "curvedCone":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createCurvedConeGeometry(width, height, depth, shape.curvedConeTop, shape.curvedConeBend, roundSideCount(shape.sides, width, depth))), material, shape);
      break;
    case "screwBoss":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createScrewBossGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "snapFit":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createSnapFitGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "latch":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createLatchGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "rib":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createRibGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "egg":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createEggGeometry(shape)), material, shape);
      break;
    case "head":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createHeadGeometry(width, height, depth, shape.headCrown, shape.headJaw, shape.headNeck, shape.headTop, roundSideCount(shape.sides, width, depth), shape.headNeckStraight)), material, shape);
      break;
    case "torus":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createTorusGeometry(width, height, depth, shape)), material, shape);
      break;
    case "ring":
    case "tube":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => {
        if (tubeUsesProfiledGeometry(shape)) {
          const { profile, innerProfile } = tubeProfilesOf(shape);
          return createProfiledTubeGeometry(width, height, depth, shape.bevel ?? 4, roundSideCount(shape.sides, width, depth), profile, innerProfile);
        }
        return createHollowCylinderGeometry(width, height, depth, shape.bevel ?? 4, roundSideCount(shape.sides, width, depth));
      }), material, shape);
      break;
    case "star":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createStarGeometry({
        width,
        depth,
        height,
        starPoints: shape.starPoints,
        starInnerSize: shape.starInnerSize,
        starOuterFillet: shape.starOuterFillet,
        starInnerFillet: shape.starInnerFillet,
        starQuality: shape.starQuality,
      })), material, shape);
      break;
    case "heart":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createHeartGeometry({
        width,
        depth,
        height,
        heartTipFillet: shape.heartTipFillet,
        heartQuality: shape.heartQuality,
      })), material, shape);
      break;
    case "sector":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createSectorGeometry({
        width,
        depth,
        height,
        sectorAngle: shape.sectorAngle,
        sectorInnerDiameter: shape.sectorInnerDiameter,
        sectorEndRadius: shape.sectorEndRadius,
        sides: shape.sides,
      })), material, shape);
      break;
    case "crescent":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createCrescentGeometry({
        width,
        depth,
        height,
        crescentThickness: shape.crescentThickness,
        crescentTipFillet: shape.crescentTipFillet,
        crescentQuality: shape.crescentQuality,
      })), material, shape);
      break;
    case "gear":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createGearGeometry({
        width,
        depth,
        height,
        teeth: shape.teeth,
        toothSize: shape.toothSize,
        toothWidth: shape.toothWidth,
        centerHoleSize: shape.centerHoleSize,
        boreForm: shape.boreForm,
        boreFlat: shape.boreFlat,
        boreTeeth: shape.boreTeeth,
        boreClearance: shape.boreClearance,
        boreRotation: shape.boreRotation,
        gearType: shape.gearType,
        gearRim: shape.gearRim,
        helixAngle: shape.helixAngle,
        bevelHelixAngle: shape.bevelHelixAngle,
        ringRackHelixAngle: shape.ringRackHelixAngle,
        ringRackHerringbone: shape.ringRackHerringbone,
        helixQuality: shape.helixQuality,
        gearProfile: shape.gearProfile,
        gearPressureAngle: shape.gearPressureAngle,
        gearBacklash: shape.gearBacklash,
        wormStarts: shape.wormStarts,
        wormDiameterFactor: shape.wormDiameterFactor,
        wormHand: shape.wormHand,
        wormThroated: shape.wormThroated,
        ratchetToothDepth: shape.ratchetToothDepth,
        ratchetDirection: shape.ratchetDirection,
      })), material, shape);
      break;
    case "hirth":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createHirthGeometry(width, height, depth, shape)), material, shape);
      break;
    case "patties":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createPattiesGeometry(width, height, depth, shape)), material, shape);
      break;
    case "pulley":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createPulleyGeometry(shape)), material, shape);
      break;
    case "bearing":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createBearingGeometry(shape)), material, shape);
      break;
    case "honeycomb":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createHoneycombGeometry({
        width,
        depth,
        height,
        honeycombCellSize: shape.honeycombCellSize,
        honeycombWallThickness: shape.honeycombWallThickness,
        honeycombFrameWidth: shape.honeycombFrameWidth,
      })), material, shape);
      break;
    case "bentTube":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createBentTubeGeometry({
        width,
        depth,
        height,
        bentTubeProfile: shape.bentTubeProfile,
        bentTubeInnerProfile: shape.bentTubeInnerProfile,
        bentTubeSize: shape.bentTubeSize,
        bentTubeProfileWidth: shape.bentTubeProfileWidth,
        bentTubeWall: shape.bentTubeWall,
        bentTubeQuality: shape.bentTubeQuality,
        bentTubeSegments: shape.bentTubeSegments,
        bentTubeLid: shape.bentTubeLid,
      })), material, shape);
      break;
    case "roundedBox":
      // Made a frame: the frame's bars, its outer upright corners rounded.
      if (shapeBoxFrame(shape)) {
        addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createBoxFrameWithEndsGeometry(width, height, depth, shapeBoxFrame(shape)!, shape.roundedBoxQuality ?? DEFAULT_ROUNDED_BOX_QUALITY)), material, shape);
        break;
      }
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createRoundedBoxGeometry({
        width,
        depth,
        height,
        cornerFillet: shape.cornerFillet,
        cornerFillets: shape.cornerFillets,
        topBottomFillet: shape.topBottomFillet,
        bottomFillet: shape.bottomFillet,
        roundedBoxQuality: shape.roundedBoxQuality,
      })), material, shape);
      break;
    case "thread":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createThreadGeometry({
        width,
        depth,
        height,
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
        threadDepth: shape.threadDepth,
        threadFlankAngle: shape.threadFlankAngle,
        threadQuality: shape.threadQuality,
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
      })), material, shape);
      break;
    case "spring":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createSpringGeometry({
        width,
        depth,
        height,
        springTurns: shape.springTurns,
        springWire: shape.springWire,
        springHand: shape.springHand,
        springQuality: shape.springQuality,
        springForm: shape.springForm,
        springPattern: shape.springPattern,
        springEnds: shape.springEnds,
        springInner: shape.springInner,
      })), material, shape);
      break;
    case "wedge":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createWedgeGeometry(width, height, depth)), material, shape);
      break;
    case "cove":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createCoveGeometry(width, height, depth, shape.coveRadius, shape.coveLand)), material, shape);
      break;
    case "archPart":
      // Drawn as built until the kernel arrives to join its pieces, then built again (the key holds its revision).
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createArchPartGeometry(shape)), material, shape);
      break;
    case "pictureFrame":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createPictureFrameGeometry(shape)), material, shape);
      break;
    case "windowFrame":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createWindowFrameGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "vesaPlate":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createVesaPlateGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "pipeClamp":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createPipeClampGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "cagedLadder":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createCagedLadderGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "houseRoof":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createHouseRoofGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "entryStairs":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createEntryStairsGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "gratingPlatform":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createGratingPlatformGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "brick":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createBrickGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "braille":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => createBrailleGeometry({ ...shape, width, depth, height })), material, shape);
      break;
    case "icosahedron":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => new THREE.IcosahedronGeometry(size / 2, 1)), material, shape);
      break;
    case "text":
      addTextShape(group, material, shape, geometryCacheKey);
      break;
    case "mesh":
      if (shape.importedMesh) {
        const preserveEdgeSize = preservesEdgeTreatmentSize(shape);
        const partColored = !preserveEdgeSize && !shape.hole && groupShowsPartColors(shape) ? getPartColoredMeshGeometry(shape) : null;
        addMesh(
          group,
          partColored ?? (preserveEdgeSize ? getPreservedImportedMeshGeometry(shape) : getImportedMeshGeometry(shape.importedMesh)),
          partColored ? sharedShapeMaterial(shape, true, effectiveSelected, effectiveRank) : material,
          shape,
          undefined,
          undefined,
          preserveEdgeSize ? undefined : new THREE.Vector3(
            width / Math.max(0.001, shape.importedMesh.baseWidth),
            height / Math.max(0.001, shape.importedMesh.baseHeight),
            depth / Math.max(0.001, shape.importedMesh.baseDepth),
          ),
        );
      } else {
        addMesh(group, sharedShapeGeometry(geometryCacheKey, () => new THREE.BoxGeometry(size, Math.max(3, height * 0.35), size * 0.72)), material, shape);
      }
      break;
    case "scribble":
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => new THREE.TorusKnotGeometry(size * 0.22, size * 0.055, 120, 12)), material, shape);
      break;
    case "sketch":
    default:
      addMesh(group, sharedShapeGeometry(geometryCacheKey, () => new THREE.BoxGeometry(size, Math.max(3, height * 0.35), size * 0.72)), material, shape);
      break;
  }

  group.traverse((child) => {
    child.userData.shapeId = shape.id;
  });
  setObjectRenderLayer(group, RENDER_LAYER_SHAPES);
  freezeStaticObjectMatrices(group);

  return group;
}

export const RULER_TICK_TEXTURE_WIDTH = 2048;

/** From this width across (mm), a ruler carries both scales, millimetres and inches (#913). */
export const RULER_TWO_SCALES_MIN_WIDTH = 15;

/** Whether the rulers are scaled in inches: the workspace's unit is Imperial (#500). Read when a ruler is built, and part of its geometry key. */
export let rulerInchScale = false;

export function setRulerInchScale(inches: boolean) {
  rulerInchScale = inches;
}

/**
 * Zeichnet Teilstriche und Zehner-Zahlen auf einen deckenden Untergrund in der
 * Lineal-Farbe - anders als bei einer Bild-Deckplatte gibt es hier kein Foto,
 * das die Flaeche ohnehin fuellt, also muss die Tinte selbst fuer den
 * Untergrund sorgen, sonst waere die Deckflaeche stellenweise durchsichtig.
 */
export function createRulerTickTexture(length: number, crossWidth: number, baseColor: string, inches = false) {
  const canvas = document.createElement("canvas");
  canvas.width = RULER_TICK_TEXTURE_WIDTH;
  canvas.height = Math.max(1, Math.round((RULER_TICK_TEXTURE_WIDTH * crossWidth) / Math.max(1, length)));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = baseColor;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#1a1a1a";
  context.strokeStyle = "#1a1a1a";
  context.textAlign = "center";
  context.textBaseline = "top";
  const pxPerMm = canvas.width / length;
  // Wide enough for two rows of lines (#913): the scale of the unit goes along the top edge, the other one along the bottom edge.
  const both = crossWidth >= RULER_TWO_SCALES_MIN_WIDTH;
  const drawScale = (inchScale: boolean, fromBottom: boolean) => {
    // The numbers stand a ten millimetres or an inch apart, so they get that much room.
    const labelRoom = pxPerMm * (inchScale ? 24 : 9);
    const reach = both ? 0.5 : 1;
    rulerTicks(length, inchScale).forEach((tick) => {
      const x = tick.offset * pxPerMm;
      const end = canvas.height * tick.height * reach;
      context.lineWidth = tick.label !== undefined ? 3 : 1.6;
      context.beginPath();
      context.moveTo(x, fromBottom ? canvas.height : 0);
      context.lineTo(x, fromBottom ? canvas.height - end : end);
      context.stroke();
      if (tick.label !== undefined) {
        context.font = `600 ${Math.round(canvas.height * (both ? 0.17 : 0.24))}px ${WORKPLANE_LABEL_FONT_STACK}`;
        if (!both) context.fillText(tick.label, x, canvas.height * 0.66, labelRoom);
        else if (fromBottom) {
          context.textBaseline = "bottom";
          context.fillText(tick.label, x, canvas.height * (1 - tick.height * reach) - 2, labelRoom);
          context.textBaseline = "top";
        } else {
          context.fillText(tick.label, x, end + 2, labelRoom);
        }
      }
    });
  };
  drawScale(inches, false);
  if (both) drawScale(!inches, true);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * A copy of a side material that belongs to the object alone. clone() copies userData too, and with it the marks of
 * the shared cache (sharedShapeMaterial); a copy that kept them was never disposed of, as disposeMaterialResource
 * leaves cached materials alone.
 */
export function cloneOwnMaterial<T extends THREE.Material>(material: T): T {
  const copy = material.clone() as T;
  delete copy.userData.cached;
  delete copy.userData.sharedShapeMaterialKey;
  return copy;
}

export function createRulerMaterials(shape: WorkplaneShape, sideMaterial: THREE.MeshStandardMaterial) {
  const sideMaterials = Array.from({ length: 5 }, (_, index) => (index === 0 ? sideMaterial : cloneOwnMaterial(sideMaterial)));
  // See-through like its sides (Ctrl+T): the scale on top stayed solid before (Antigravity, round 32).
  const topMaterial = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.55,
    metalness: 0,
    transparent: sideMaterial.transparent,
    opacity: sideMaterial.opacity,
    depthWrite: sideMaterial.depthWrite,
  });
  const texture = createRulerTickTexture(shapeWidth(shape), shapeDepth(shape), shape.color, rulerInchScale);
  if (texture) topMaterial.map = texture;
  return [sideMaterials[0], sideMaterials[1], topMaterial, sideMaterials[2], sideMaterials[3], sideMaterials[4]];
}

/** The last pictures of image plates, decoded: few, as each is a whole picture in memory. */
const decodedImagePlates = new Map<string, HTMLImageElement>();
const MAX_DECODED_IMAGE_PLATES = 3;

function rememberDecodedImagePlate(dataUrl: string, image: HTMLImageElement) {
  decodedImagePlates.delete(dataUrl);
  decodedImagePlates.set(dataUrl, image);
  while (decodedImagePlates.size > MAX_DECODED_IMAGE_PLATES) {
    const oldest = decodedImagePlates.keys().next().value;
    if (oldest === undefined) break;
    decodedImagePlates.delete(oldest);
  }
}

export function createImagePlateMaterials(shape: WorkplaneShape, sideMaterial: THREE.MeshStandardMaterial, onTextureReady?: () => void) {
  const sideMaterials = Array.from({ length: 5 }, (_, index) => (index === 0 ? sideMaterial : cloneOwnMaterial(sideMaterial)));
  // A reference image (#680) is drawn as see-through as it is set; its thin sides go with it.
  const opacity = referenceImageOpacity(shape);
  const seeThrough = opacity < 0.999;
  if (seeThrough) {
    sideMaterials.forEach((side, index) => {
      const faded = index === 0 ? cloneOwnMaterial(side) : side;
      faded.transparent = true;
      faded.opacity = Math.min(faded.opacity, opacity);
      faded.depthWrite = false;
      sideMaterials[index] = faded;
    });
  }
  const topMaterial = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.64,
    metalness: 0,
    transparent: true,
    opacity,
    depthWrite: !seeThrough,
    alphaTest: 0.02,
    side: THREE.FrontSide,
  });

  if (shape.imagePlate?.dataUrl) {
    const dataUrl = shape.imagePlate.dataUrl;
    const decoded = decodedImagePlates.get(dataUrl);
    let texture: THREE.Texture;
    if (decoded) {
      // Decoded already (the plate redrawn for a new see-through value, a slider step each): the picture is taken as it is.
      decodedImagePlates.delete(dataUrl);
      decodedImagePlates.set(dataUrl, decoded);
      texture = new THREE.Texture(decoded);
      texture.needsUpdate = true;
      // Told as a loaded picture is told, once the plate is built: a view that draws only when asked draws it then.
      queueMicrotask(() => onTextureReady?.());
    } else {
      let disposed = false;
      texture = imageTextureLoader.load(dataUrl, (loaded) => {
        rememberDecodedImagePlate(dataUrl, loaded.image);
        // A plate redrawn or taken away while its picture loaded: its texture is gone, and is not to be sent again.
        if (disposed) return;
        texture.needsUpdate = true;
        topMaterial.needsUpdate = true;
        onTextureReady?.();
      });
      texture.addEventListener("dispose", () => {
        disposed = true;
      });
    }
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    topMaterial.map = texture;
  }

  return [
    sideMaterials[0],
    sideMaterials[1],
    topMaterial,
    sideMaterials[2],
    sideMaterials[3],
    sideMaterials[4],
  ];
}

export function taperGeometryForShape(geometry: THREE.BufferGeometry, shape: WorkplaneShape, meshScale?: THREE.Vector3) {
  if (!shapeHasShapeDeform(shape)) return geometry;
  let tapered = geometry.userData.cached ? geometry.clone() : geometry;
  if (tapered !== geometry) {
    tapered.userData = {};
  }
  tapered.computeBoundingBox();
  const box = tapered.boundingBox;
  if (!box || !tapered.getAttribute("position")) return tapered;
  // A twist needs vertices partway up to turn; a box or prism has none between its ends (#184).
  const bands = twistBandCount(shape.extrudeTwist ?? 0);
  // (An image plate keeps its material groups for the picture; it is left as it was.)
  if (bands > 1 && !shape.imagePlate) {
    const flat = tapered.index ? tapered.toNonIndexed() : tapered;
    const sliced = new THREE.BufferGeometry();
    // Lengths across are judged in millimetres, also for a unit body stretched afterwards.
    const mm: [number, number, number] = meshScale ? [Math.max(1e-6, meshScale.x), Math.max(1e-6, meshScale.y), Math.max(1e-6, meshScale.z)] : [1, 1, 1];
    const { positions, sources } = trianglesForTwist(flat.getAttribute("position").array, box.min.y, box.max.y, shape.extrudeTwist ?? 0, mm);
    sliced.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    // A cut group in its parts' colours (getPartColoredMeshGeometry) has one per triangle: each band keeps its triangle's.
    const colors = flat.getAttribute("color");
    if (colors) {
      const banded = new Float32Array(positions.length);
      for (let index = 0; index < banded.length; index += 1) banded[index] = colors.array[sources[Math.floor(index / 9)] * 9 + (index % 3)];
      sliced.setAttribute("color", new THREE.BufferAttribute(banded, 3));
    }
    if (flat !== tapered) flat.dispose();
    if (!tapered.userData.cached) tapered.dispose();
    tapered = sliced;
  }
  const position = tapered.getAttribute("position");
  const height = Math.max(1e-6, box.max.y - box.min.y);
  // A star (#476) or a cut-back circle/ring (#2688) deforms about its own middle, not about the middle of its box.
  const aboutOrigin = deformsAboutOrigin(shape);
  const centerX = aboutOrigin ? 0 : (box.min.x + box.max.x) / 2;
  const centerZ = aboutOrigin ? 0 : (box.min.z + box.max.z) / 2;
  const deformed = shapeHasExtrudeDeform(shape);
  // A box, cylinder, polygon or sphere is drawn as a unit body (1 or 2 across) and stretched to
  // size afterwards via meshScale; a turn and a lean belong to the stretched body, so they are worked out in
  // millimetres. A body drawn at its own size has no meshScale and is left in millimetres.
  const scaleX = meshScale ? Math.max(1e-6, meshScale.x) : 1;
  const scaleY = meshScale ? Math.max(1e-6, meshScale.y) : 1;
  const scaleZ = meshScale ? Math.max(1e-6, meshScale.z) : 1;
  const unit = Boolean(meshScale) && (Math.abs(scaleX - 1) > 1e-6 || Math.abs(scaleY - 1) > 1e-6 || Math.abs(scaleZ - 1) > 1e-6);
  // A body with a rotation pivot of its own twists about the vertical through it, not about its middle.
  // The pivot is in millimetres; the drawn body may be a unit one stretched afterwards, so it is brought back into
  // the geometry's own units, where the taper above and the turn below both work.
  const twistPivot = deformed ? extrudeTwistPivot(shape) : undefined;
  const twistX = twistPivot ? twistPivot.x / scaleX : centerX;
  const twistZ = twistPivot ? twistPivot.z / scaleZ : centerZ;
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index);
    const normalizedHeight = (y - box.min.y) / height;
    const widthScale = shapeTaperScaleAt(shape, normalizedHeight, "width");
    const depthScale = shapeTaperScaleAt(shape, normalizedHeight, "depth");
    let localX = centerX + (position.getX(index) - centerX) * widthScale;
    let localZ = centerZ + (position.getZ(index) - centerZ) * depthScale;
    if (deformed) {
      const deform = shapeExtrudeDeformAt(shape, normalizedHeight);
      const cos = Math.cos(deform.twistRadians);
      const sin = Math.sin(deform.twistRadians);
      const relativeX = (localX - twistX) * scaleX;
      const relativeZ = (localZ - twistZ) * scaleZ;
      localX = twistX + (relativeX * cos - relativeZ * sin + deform.offsetX) / scaleX;
      localZ = twistZ + (relativeX * sin + relativeZ * cos + deform.offsetZ) / scaleZ;
    }
    position.setXYZ(index, localX, y, localZ);
  }
  position.needsUpdate = true;
  // A slope along (slopeAlong.ts) lowers the top towards one end, after the taper and the twist.
  const sloped = shapeHasAlongDeform(shape) && !shape.imagePlate;
  if (sloped) {
    const flat = tapered.index ? tapered.toNonIndexed() : tapered;
    const next = new THREE.BufferGeometry();
    next.setAttribute("position", new THREE.BufferAttribute(slopePositions(flat.getAttribute("position").array, shape), 3));
    if (flat !== tapered) flat.dispose();
    if (!tapered.userData.cached) tapered.dispose();
    tapered = next;
  }
  if ((bands > 1 || sloped) && !shape.imagePlate) {
    // Smooth across the small folds between the bands, sharp at the body's own edges - judged in
    // millimetres: a unit body stretched afterwards would show its folds steeper or flatter.
    // The body stays in millimetres from here on, so its edge lines are judged there too;
    // addMesh takes the stretch it already holds out of the mesh's own.
    if (unit) tapered.scale(scaleX, scaleY, scaleZ);
    tapered = toCreasedNormals(tapered, Math.PI / 6);
    if (unit) tapered.userData.stretchedBy = [scaleX, scaleY, scaleZ];
  } else {
    tapered.computeVertexNormals();
  }
  tapered.computeBoundingBox();
  tapered.computeBoundingSphere();
  return tapered;
}

export function applyGroupedContentTaper(content: THREE.Group, shape: WorkplaneShape, baseBounds: THREE.Box3) {
  if (!shapeHasShapeDeform(shape)) return;
  const height = Math.max(1e-6, baseBounds.max.y - baseBounds.min.y);
  const centerX = (baseBounds.min.x + baseBounds.max.x) / 2;
  const centerZ = (baseBounds.min.z + baseBounds.max.z) / 2;
  const deformed = shapeHasExtrudeDeform(shape);
  // A group with a rotation pivot of its own twists about the vertical through it, not about its middle. The
  // content is stretched to the group's size (content.scale) and the twist works in its own units, so the
  // pivot, in millimetres, is brought back by that stretch.
  const twistPivot = deformed ? extrudeTwistPivot(shape) : undefined;
  const twistX = twistPivot ? twistPivot.x / Math.max(1e-6, content.scale.x) : centerX;
  const twistZ = twistPivot ? twistPivot.z / Math.max(1e-6, content.scale.z) : centerZ;
  const deformPoint = (point: THREE.Vector3) => {
    const normalizedHeight = (point.y - baseBounds.min.y) / height;
    const widthScale = shapeTaperScaleAt(shape, normalizedHeight, "width");
    const depthScale = shapeTaperScaleAt(shape, normalizedHeight, "depth");
    point.x = centerX + (point.x - centerX) * widthScale;
    point.z = centerZ + (point.z - centerZ) * depthScale;
    if (deformed) {
      const deform = shapeExtrudeDeformAt(shape, normalizedHeight);
      const cos = Math.cos(deform.twistRadians);
      const sin = Math.sin(deform.twistRadians);
      const relativeX = point.x - twistX;
      const relativeZ = point.z - twistZ;
      point.x = twistX + relativeX * cos - relativeZ * sin + deform.offsetX;
      point.z = twistZ + relativeX * sin + relativeZ * cos + deform.offsetZ;
    }
  };
  // A twist needs vertices partway up to turn, as on a single body (#184): the parts are cut into
  // the same bands as the group's mesh (meshForShape). Turned at their ends only, the legs of a
  // twisted bundle stayed straight bars, the bundle was drawn narrower than it is, and grouped
  // with plates the plates were stretched to fill its true width (#1419).
  const twist = deformed ? shape.extrudeTwist ?? 0 : 0;
  const bands = twistBandCount(twist);
  const twistBands: GroupedTwistBands | null = bands > 1
    ? {
        minY: baseBounds.min.y,
        maxY: baseBounds.max.y,
        twist,
        levels: bandLevels(baseBounds.min.y, baseBounds.max.y, bands),
        // Lengths across are judged in millimetres: the content is stretched to the group's size.
        mm: [content.scale.x, content.scale.y, content.scale.z],
        edgeLength: twistEdgeLength(twist, height * content.scale.y),
      }
    : null;
  content.updateMatrixWorld(true);
  const contentWorldInverse = content.matrixWorld.clone().invert();
  content.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.LineSegments)) return;
    if (!(object.geometry instanceof THREE.BufferGeometry)) return;
    const sourcePosition = object.geometry.getAttribute("position");
    if (!sourcePosition) return;
    object.updateMatrixWorld(true);
    const localToContent = new THREE.Matrix4().multiplyMatrices(contentWorldInverse, object.matrixWorld);
    const contentToLocal = localToContent.clone().invert();
    if (object instanceof THREE.Mesh) {
      releaseSharedShapeGeometry(object);
    }
    // A picture keeps its texture coordinates and a part-coloured body the colours of its corners,
    // which the bands do not carry; a fat line is drawn from one template quad. They are turned at
    // their own vertices as before.
    const banded = twistBands !== null
      && !(object.geometry instanceof THREE.InstancedBufferGeometry)
      && sourcePosition.itemSize === 3
      && !object.geometry.getAttribute("color")
      && !(object instanceof THREE.Mesh && object.geometry.getAttribute("uv") && materialHasMap(object.material));
    let nextGeometry: THREE.BufferGeometry;
    if (banded && object instanceof THREE.Mesh) {
      nextGeometry = bandedMeshGeometry(object.geometry, localToContent, contentToLocal, twistBands, deformPoint);
    } else if (banded && object instanceof THREE.Line) {
      nextGeometry = bandedLineGeometry(object.geometry, object, localToContent, contentToLocal, twistBands, deformPoint);
    } else {
      nextGeometry = object.geometry.clone();
      nextGeometry.userData = {};
      const position = nextGeometry.getAttribute("position");
      const point = new THREE.Vector3();
      for (let index = 0; index < position.count; index += 1) {
        point.fromBufferAttribute(position, index).applyMatrix4(localToContent);
        deformPoint(point);
        point.applyMatrix4(contentToLocal);
        position.setXYZ(index, point.x, point.y, point.z);
      }
      position.needsUpdate = true;
      if (object instanceof THREE.Mesh) {
        nextGeometry.computeVertexNormals();
      }
    }
    nextGeometry.computeBoundingBox();
    nextGeometry.computeBoundingSphere();
    object.geometry = nextGeometry;
    if (object instanceof THREE.Mesh && content.userData.acceleratedPicking !== false) {
      enableAcceleratedMeshPicking(object, nextGeometry, Boolean(shape.importedMesh));
    }
  });
}

type GroupedTwistBands = {
  minY: number;
  maxY: number;
  twist: number;
  levels: number[];
  mm: [number, number, number];
  edgeLength: number;
};

function materialHasMap(material: THREE.Material | THREE.Material[]) {
  return (Array.isArray(material) ? material : [material]).some((entry) => Boolean((entry as THREE.MeshStandardMaterial).map));
}

/** A part's mesh cut into the group's twist bands in the group's space, turned there, and handed back in the part's own space. */
function bandedMeshGeometry(
  source: THREE.BufferGeometry,
  localToContent: THREE.Matrix4,
  contentToLocal: THREE.Matrix4,
  bands: GroupedTwistBands,
  deformPoint: (point: THREE.Vector3) => void,
) {
  const flat = source.index ? source.toNonIndexed() : source;
  const position = flat.getAttribute("position");
  const point = new THREE.Vector3();
  const inContent = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index).applyMatrix4(localToContent);
    inContent[index * 3] = point.x;
    inContent[index * 3 + 1] = point.y;
    inContent[index * 3 + 2] = point.z;
  }
  // Each material group is cut on its own, so a part of several colours keeps them.
  const ranges = flat.groups.length ? flat.groups : [{ start: 0, count: position.count, materialIndex: 0 }];
  const pieces: Float32Array[] = [];
  const groups: Array<{ start: number; count: number; materialIndex: number }> = [];
  let total = 0;
  ranges.forEach((range) => {
    const end = Math.min(position.count, range.start + range.count);
    const piece = positionsForTwist(inContent.subarray(range.start * 3, end * 3), bands.minY, bands.maxY, bands.twist, bands.mm);
    pieces.push(piece);
    groups.push({ start: total, count: piece.length / 3, materialIndex: range.materialIndex ?? 0 });
    total += piece.length / 3;
  });
  const keepGroups = flat.groups.length > 0;
  if (flat !== source) flat.dispose();
  const positions = new Float32Array(total * 3);
  let offset = 0;
  pieces.forEach((piece) => {
    positions.set(piece, offset);
    offset += piece.length;
  });
  for (let index = 0; index < total; index += 1) {
    point.set(positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]);
    deformPoint(point);
    positions[index * 3] = point.x;
    positions[index * 3 + 1] = point.y;
    positions[index * 3 + 2] = point.z;
  }
  const turned = new THREE.BufferGeometry();
  turned.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  if (keepGroups) groups.forEach((group) => turned.addGroup(group.start, group.count, group.materialIndex));
  // Smooth across the small folds between the bands, sharp at the parts' own edges - judged in the
  // group's space, where a part drawn as a stretched unit body has its true proportions.
  const normals = toCreasedNormals(turned, Math.PI / 6);
  // A mirrored part's corners run the other way round in the group's space.
  if (localToContent.determinant() < 0) {
    const normal = normals.getAttribute("normal");
    for (let index = 0; index < normal.count; index += 1) normal.setXYZ(index, -normal.getX(index), -normal.getY(index), -normal.getZ(index));
  }
  normals.applyMatrix4(contentToLocal);
  // Its sides fold a little at every band: lines drawn from it later (when it is selected) take
  // only its real edges, as on a twisted body of its own.
  normals.userData.twistBanded = true;
  return normals;
}

/** A part's edge lines cut at the same bands (and as short across) as its mesh, so they follow the turned sides. */
function bandedLineGeometry(
  source: THREE.BufferGeometry,
  line: THREE.Line,
  localToContent: THREE.Matrix4,
  contentToLocal: THREE.Matrix4,
  bands: GroupedTwistBands,
  deformPoint: (point: THREE.Vector3) => void,
) {
  const flat = source.index ? source.toNonIndexed() : source;
  const position = flat.getAttribute("position");
  const points: THREE.Vector3[] = [];
  for (let index = 0; index < position.count; index += 1) points.push(new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(localToContent));
  if (flat !== source) flat.dispose();
  // The points along a-b where it crosses a band or runs too far across, a and b included.
  const along = (a: THREE.Vector3, b: THREE.Vector3) => {
    const cuts = [0, 1];
    bands.levels.forEach((level) => {
      if ((a.y - level) * (b.y - level) < 0) cuts.push((level - a.y) / (b.y - a.y));
    });
    cuts.sort((left, right) => left - right);
    const result: THREE.Vector3[] = [a.clone()];
    for (let index = 1; index < cuts.length; index += 1) {
      const from = new THREE.Vector3().lerpVectors(a, b, cuts[index - 1]);
      const to = new THREE.Vector3().lerpVectors(a, b, cuts[index]);
      const across = Math.hypot((to.x - from.x) * bands.mm[0], (to.z - from.z) * bands.mm[2]);
      const steps = Math.min(64, Math.max(1, Math.ceil(across / bands.edgeLength)));
      for (let step = 1; step <= steps; step += 1) result.push(new THREE.Vector3().lerpVectors(from, to, step / steps));
    }
    return result;
  };
  const out: THREE.Vector3[] = [];
  if (line instanceof THREE.LineSegments) {
    for (let index = 0; index + 1 < points.length; index += 2) {
      const run = along(points[index], points[index + 1]);
      for (let step = 1; step < run.length; step += 1) out.push(run[step - 1], run[step]);
    }
  } else if (points.length) {
    out.push(points[0]);
    for (let index = 1; index < points.length; index += 1) out.push(...along(points[index - 1], points[index]).slice(1));
    // A loop closes itself from its last point back to its first: that stretch is cut too.
    if (line instanceof THREE.LineLoop && points.length > 2) out.push(...along(points[points.length - 1], points[0]).slice(1, -1));
  }
  const positions = new Float32Array(out.length * 3);
  out.forEach((point, index) => {
    deformPoint(point);
    point.applyMatrix4(contentToLocal);
    positions[index * 3] = point.x;
    positions[index * 3 + 1] = point.y;
    positions[index * 3 + 2] = point.z;
  });
  const turned = new THREE.BufferGeometry();
  turned.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return turned;
}

export function addMesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  shape: WorkplaneShape,
  position?: THREE.Vector3,
  rotation?: THREE.Euler,
  scale?: THREE.Vector3,
) {
  const based = geometry.userData.cached ? geometry : putGeometryOnBase(geometry);
  const prepared = taperGeometryForShape(based, shape, scale);
  const mesh = new THREE.Mesh(prepared, material);
  mesh.userData.shapeSurface = true;
  mesh.userData.shapeKind = shape.kind;
  retainSharedShapeGeometry(mesh, prepared);
  retainSharedShapeMaterials(mesh, material);
  if (group.userData.acceleratedPicking !== false) {
    if (shape.edgeTreatments?.length) enableLazyMeshPicking(mesh, prepared);
    else enableAcceleratedMeshPicking(mesh, prepared, Boolean(shape.importedMesh));
  }
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  if (position) {
    mesh.position.copy(position);
  }
  mesh.position.y -= shape.height / 2;
  if (rotation) {
    mesh.rotation.copy(rotation);
  }
  if (scale) {
    mesh.scale.copy(scale);
    // A twisted unit body comes back already stretched to millimetres (taperGeometryForShape).
    const stretchedBy = prepared.userData.stretchedBy as [number, number, number] | undefined;
    if (stretchedBy) mesh.scale.divide(new THREE.Vector3(...stretchedBy));
  }
  group.add(mesh);
  addShapeEdgeDecorations(group, mesh, prepared, shape);
}

export function addShapeEdgeDecorations(group: THREE.Group, mesh: THREE.Mesh, prepared: THREE.BufferGeometry, shape: WorkplaneShape) {
  const complexEdges =
    shape.kind === "mesh" ||
    Boolean(shape.importedMesh) ||
    ["cone", "pyramid", "trapezohedron", "roof", "roundRoof", "halfSphere", "paraboloid", "curvedCone", "head", "egg", "torus", "tube", "ring", "star", "gear", "hirth", "pulley", "bearing", "wedge", "cove", "archPart", "pictureFrame", "windowFrame", "cagedLadder", "entryStairs", "houseRoof", "gratingPlatform", "brick", "braille", "pipeClamp", "polygon", "heart", "crescent", "sector", "slot", "dovetail", "vesaPlate", "skadis", "screwBoss", "snapFit", "latch", "rib", "hinge", "gridfinity", "knurl", "teardrop", "keyhole", "arrow", "port", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "honeycomb", "patties", "loft"].includes(shape.kind);
  const importedTriangleCount = shape.importedMesh?.triangleCount ?? 0;
  // A vase's relief has an edge at every rib: drawn like a heavy imported mesh, without the lines.
  const frameTriangleCount = shape.kind === "pictureFrame" ? (prepared.index ? prepared.index.count : (prepared.getAttribute("position")?.count ?? 0)) / 3 : 0;
  const skipHeavyImportedEdges = (Boolean(shape.importedMesh) && importedTriangleCount > IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT)
    || (shape.kind === "vase" && fittedVaseMesh(shape).triangleCount > IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT)
    // A picture frame with a pattern on its outer edge has thousands of stations: no line at each of them.
    || frameTriangleCount > IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT;
  // The setting draws a line on every body, in the colour chosen.
  // "Show holes more clearly" (#662) gives every hole that line too, darker.
  const allEdgeLines = (edgeLineStyle.enabled || (strongHoles && Boolean(shape.hole))) && importedTriangleCount <= ALL_EDGE_LINES_IMPORTED_TRIANGLE_LIMIT && frameTriangleCount <= ALL_EDGE_LINES_IMPORTED_TRIANGLE_LIMIT;
  if ((group.userData.showEdges || complexEdges || allEdgeLines) && (!skipHeavyImportedEdges || (allEdgeLines && !group.userData.showEdges))) {
    const selectedOutline = Boolean(group.userData.showEdges);
    const selectedRoundedBox = selectedOutline && shape.kind === "box" && Boolean(shape.radius && shape.radius > 0);
    const edgeColor = selectedOutline ? (group.userData.selectionOutlineColor as string | undefined) ?? selectionOutlineColorForShape(shape) : shape.hole ? (strongHoles ? STRONG_HOLE_EDGE_COLOR : "#697989") : allEdgeLines ? edgeLineStyle.color : complexEdges ? "#141b21" : darkenHex(shape.color, 0.34);
    // Edge lines on every body are a help to tell dark parts apart, not a drawing: half strength
    // keeps them readable without the hard black frame they had.
    const edgeOpacity = selectedRoundedBox ? 0 : selectedOutline ? 0.98 : shape.hole ? (strongHoles ? 0.85 : 0.44) : allEdgeLines ? 0.5 : complexEdges ? 0.38 : shape.kind === "text" ? 0.86 : 0.2;
    if (selectedOutline && shape.importedMesh && shape.cadDisplayEdgesVersion === 2 && Boolean(shape.cadDisplayEdges?.length)) {
      addCadDisplayEdges(group, shape, edgeColor, edgeOpacity);
    } else {
      // Ein Gewinde bei einem Grad Schwelle waere ein Knaeuel aus zehntausenden
      // Linien. Bei 25 Grad bleiben genau die Kanten stehen, die den Gang
      // zeichnen: Kuppe, Grund und die beiden Flanken.
      // Durch einen durchsichtigen Koerper scheinen auch die hinteren Kanten -
      // bei einem runden Koerper wird jede Facette zu einem Strich. Er zeigt
      // deshalb nur seine echten Kanten, etwa Deckel- und Bodenrand.
      // A twisted side folds a little at every band (#184): only its real edges get a line, as on a thread.
      // A slope along folds its curved top in short pieces the same way.
      // A part of a twisted group or bundle is cut into the group's bands (applyGroupedContentTaper) and folds the same way.
      const twisted = Math.abs(shape.extrudeTwist ?? 0) > 1e-6 || shapeHasAlongDeform(shape) || Boolean(prepared.userData.twistBanded);
      const selectedThreshold = shape.importedMesh ? NORMAL_IMPORTED_SELECTION_EDGE_ANGLE : shape.kind === "thread" || shape.kind === "egg" || shape.kind === "sector" || (shape.kind === "arrow" && shape.arrowStyle === "curved") || (shape.kind === "polygon" && (shape.cornerFillet ?? 0) > 0) || twisted || Boolean(shapeFlare(shape)) || (shape.transparent && !shape.hole) ? 25 : 1;
      // A part-coloured group's surface can carry extra corners for its colour boundaries; its lines follow the plain mesh.
      const edgeSource = (prepared.userData.edgesSource as THREE.BufferGeometry | undefined) ?? prepared;
      // Every kite of a trapezohedron is planar, so a 1° threshold shows all kite-to-kite creases even at 24 sides without showing diagonal splits.
      // So are a house roof's faces: the ridge of a flat pitch folds by a few degrees only.
      const sharpPolyhedronEdges = (shape.kind === "trapezohedron" || shape.kind === "houseRoof") && !twisted && !shape.importedMesh;
      const edgesGeometry = sharpPolyhedronEdges
        ? getEdgesGeometry(shape, edgeSource, 1)
        : !selectedOutline && allEdgeLines
          ? calmEdgesGeometry(shape, edgeSource)
          : getEdgesGeometry(shape, edgeSource, selectedOutline ? selectedThreshold : twisted ? 25 : complexEdges ? 14 : 25);
      const edges = new THREE.LineSegments(edgesGeometry, sharedLineMaterial(edgeColor, edgeOpacity));
      if (selectedOutline) edges.renderOrder = 2;
      edges.userData.complexEdge = complexEdges;
      edges.userData.shapeDecoration = true;
      edges.userData.shapeEdge = true;
      // Only surfaces pick and measure (every raycast of the shapes layer keeps THREE.Mesh hits only, #193);
      // without this each ray still walked every segment of the line, past its bounding sphere.
      edges.raycast = () => undefined;
      edges.position.copy(mesh.position);
      edges.rotation.copy(mesh.rotation);
      edges.scale.copy(mesh.scale);
      group.add(edges);
    }
  }
}

export function addCadDisplayEdges(group: THREE.Group, shape: WorkplaneShape, color: string, opacity: number) {
  if (!shape.cadDisplayEdges?.length) return;
  const material = sharedLineMaterial(color, opacity, false);
  shape.cadDisplayEdges.forEach((edge) => {
    if (edge.points.length < 6) return;
    const positions = resizedImportedCoordinates(shape, edge.points);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const line = new THREE.Line(geometry, material);
    line.position.y -= shape.height / 2;
    line.renderOrder = 1003;
    line.userData.complexEdge = true;
    line.userData.shapeDecoration = true;
    line.userData.cadDisplayEdge = true;
    // Drawn only: no raycast of the shapes layer reads a line hit (see addShapeEdgeDecorations).
    line.raycast = () => undefined;
    group.add(line);
  });
}

export function getImportedMeshCache(mesh: NonNullable<WorkplaneShape["importedMesh"]>) {
  const cached = importedGeometryCache.get(mesh);
  if (cached) {
    return cached;
  }

  // A mesh the geometry worker has just made comes with its geometry worked out (lib/importedMeshDisplay.ts).
  const geometry = takePreparedImportedMeshGeometry(mesh) ?? buildImportedMeshGeometry(mesh);
  geometry.userData.cached = true;
  const next = { geometry, edges: new Map<number, THREE.EdgesGeometry>() };
  importedGeometryCache.set(mesh, next);
  return next;
}

export function getImportedMeshGeometry(mesh: NonNullable<WorkplaneShape["importedMesh"]>) {
  return getImportedMeshCache(mesh).geometry;
}

export function getPreservedImportedMeshGeometry(shape: WorkplaneShape) {
  const cached = preservedImportedGeometryCache.get(shape);
  if (cached) return cached;
  const geometry = new THREE.BufferGeometry();
  const positions = resizedImportedMeshPositions(shape);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const normals = shape.importedMesh?.normals;
  const hasNormals = Boolean(normals && normals.length === positions.length);
  if (hasNormals && normals) {
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  } else {
    geometry.computeVertexNormals();
  }
  putGeometryOnBase(geometry, hasNormals);
  geometry.userData.cached = true;
  preservedImportedGeometryCache.set(shape, geometry);
  return geometry;
}

// Per mesh and per set of parts; a moved or resized group reuses the colours, and so do parts alike but for their pins.
export const partColoredGeometryCache = new WeakMap<object, Map<number | string, THREE.BufferGeometry | null>>();
/**
 * Colourings kept per mesh, the most recently used last. Each is a colour array as long as the mesh (with cut faces its
 * own points too), and every colour a part went through on the colour picker was kept for as long as the mesh lived
 * (Antigravity, round 32). One dropped from here that is still drawn stays drawn and is disposed when it leaves the
 * scene, as any cached geometry; asked for again, it is built again. Not fewer: copies of one group share its mesh, and
 * more copies in different colours than kept here build their colours anew at every rebuild of the view.
 */
export const MAX_PART_COLORINGS_PER_MESH = 8;

/** An attribute over the same array, so its graphics buffer belongs to this geometry alone. */
function ownAttributeView(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  if (!(attribute instanceof THREE.BufferAttribute)) return attribute;
  return new THREE.BufferAttribute(attribute.array, attribute.itemSize, attribute.normalized);
}

/**
 * The parts' key for the part colours: with a painted part also the kernel's revision, as its paint colours whole
 * faces until the kernel is there and is cut in afterwards (paintedBodyMesh), and the group is to show that then.
 */
function partColorKey(parts: WorkplaneShape[]): number | string {
  const key = partsResourceKey(parts);
  const painted = (list: readonly WorkplaneShape[]): boolean => list.some((part) => !part.hole && !part.hidden && (shapeShowsPaint(part) || painted(part.groupedShapes ?? [])));
  return painted(parts) ? `${key}:${manifoldRevision()}` : key;
}
export const PART_COLOR_TRIANGLE_LIMIT = 300_000;
export const PART_COLOR_PROBE_DIRECTION = new THREE.Vector3(0.5774, 0.5773, 0.5775).normalize();

/**
 * The mesh of a group drawn as one body, with each exposed triangle coloured
 * by the source part whose surface contributes that boundary. The probe checks
 * the source surfaces near the face before using a stable geometric fallback.
 */
export function getPartColoredMeshGeometry(shape: WorkplaneShape): THREE.BufferGeometry | null {
  const mesh = shape.importedMesh;
  const parts = shape.groupedShapes;
  if (!mesh || !parts?.length || mesh.triangleCount > PART_COLOR_TRIANGLE_LIMIT) return null;
  let byParts = partColoredGeometryCache.get(mesh);
  if (!byParts) {
    byParts = new Map();
    partColoredGeometryCache.set(mesh, byParts);
  }
  const key = partColorKey(parts);
  if (byParts.has(key)) {
    const kept = byParts.get(key) ?? null;
    byParts.delete(key);
    byParts.set(key, kept);
    return kept;
  }
  const geometry = buildPartColoredMeshGeometry(mesh, parts);
  byParts.set(key, geometry);
  while (byParts.size > MAX_PART_COLORINGS_PER_MESH) {
    const oldest = byParts.keys().next().value;
    if (oldest === undefined) break;
    byParts.delete(oldest);
  }
  return geometry;
}

/** Whether a group or bundle holds, at any depth, a cut group that shows its parts' colours (a name tag cut by a pocket). */
function holdsColoredCutGroup(group: WorkplaneShape): boolean {
  return (group.groupedShapes ?? []).some((child) => Boolean(child.groupedShapes?.length) && ((Boolean(child.importedMesh) && groupShowsPartColors(child)) || holdsColoredCutGroup(child)));
}

/** The volume a mesh's triangles enclose, negative when they are wound inside out; measured about its middle. */
function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  const middle = new THREE.Box3().setFromBufferAttribute(position as THREE.BufferAttribute).getCenter(new THREE.Vector3());
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let volume = 0;
  const count = index ? index.count : position.count;
  for (let offset = 0; offset + 2 < count; offset += 3) {
    a.fromBufferAttribute(position, index ? index.getX(offset) : offset).sub(middle);
    b.fromBufferAttribute(position, index ? index.getX(offset + 1) : offset + 1).sub(middle);
    c.fromBufferAttribute(position, index ? index.getX(offset + 2) : offset + 2).sub(middle);
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

export function buildPartColoredMeshGeometry(
  mesh: NonNullable<WorkplaneShape["importedMesh"]>,
  parts: WorkplaneShape[],
): THREE.BufferGeometry | null {
  // The parts in the frame of the mesh: both are stored around the group's
  // centre, standing on its lowest point.
  const solids: PartColorSolid[] = [];
  const addPart = (part: WorkplaneShape, partIndex: number) => {
      if (part.hole || part.hidden) return;
      // A part that is itself a cut group in several colours (a name tag with a magnet pocket, cut again) goes in by its
      // own closed parts, as the export has it: the faces of its mesh by colour are open shells, which cannot tell what
      // lies inside them (Discussion #2604, Antigravity round 2).
      if (part.groupedShapes?.length && (part.importedMesh || holdsColoredCutGroup(part)) && groupShowsPartColors(part) && groupOpensAsDrawn(part) && !shapeHasShapeDeform(part) && !part.edgeTreatments?.length && !part.paint?.length && !part.surfaceTexture && !part.cylinderWrap && !part.vase) {
        const inner = restoreGroupedChildren(part);
        if (inner.length) {
          inner.forEach((child) => addPart(child, partIndex));
          return;
        }
      }
      const object = createShapeObject(part, false, undefined, false);
      object.updateMatrixWorld(true);
      object.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.visible) return;
        const source = node.geometry as THREE.BufferGeometry;
        if (!source.getAttribute("position")) return;
        // A bin's letters in a colour of their own (#1308) are the faces of its mesh's second group: each colour's faces
        // are a surface of their own, so a face of the merged body matches the letters' or the bin's, never both. A
        // painted part's colours are the groups of its mesh as well (paintedBodyGeometry), its own colour first.
        const painted = shapeShowsPaint(part);
        // A part that is itself a cut group in several colours (a name tag with its first magnet pocket, cut again) is
        // drawn in vertex colours on a white material: its faces go in by colour, each colour a surface of its own, so
        // the colours of the new cut are not all white (Discussion #2604, Antigravity).
        const vertexColors = node.geometry.getAttribute("color");
        if (vertexColors && !Array.isArray(node.material) && (node.material as THREE.MeshStandardMaterial).vertexColors) {
          const flatColored = source.index ? source.toNonIndexed() : source;
          const positionArray = flatColored.getAttribute("position");
          const colorArray = flatColored.getAttribute("color");
          const byColor = new Map<string, number[]>();
          for (let triangle = 0; triangle * 3 + 2 < positionArray.count; triangle += 1) {
            const key = new THREE.Color(colorArray.getX(triangle * 3), colorArray.getY(triangle * 3), colorArray.getZ(triangle * 3)).getHexString();
            const list = byColor.get(key);
            if (list) list.push(triangle);
            else byColor.set(key, [triangle]);
          }
          byColor.forEach((list, key) => {
            const array = new Float32Array(list.length * 9);
            list.forEach((triangle, index) => {
              for (let corner = 0; corner < 3; corner += 1) {
                array[index * 9 + corner * 3] = positionArray.getX(triangle * 3 + corner);
                array[index * 9 + corner * 3 + 1] = positionArray.getY(triangle * 3 + corner);
                array[index * 9 + corner * 3 + 2] = positionArray.getZ(triangle * 3 + corner);
              }
            });
            const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(array, 3));
            geometry.applyMatrix4(node.matrixWorld);
            geometry.computeBoundingBox();
            computeBoundsTree.call(geometry, { targetLeafSize: 12 });
            const probe = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
            probe.raycast = acceleratedRaycast;
            solids.push({ probe, box: geometry.boundingBox ?? new THREE.Box3(), color: new THREE.Color(`#${key}`), partKey: `${part.id}#${key}`, order: partIndex, mirrored: node.matrixWorld.determinant() < 0 });
          });
          if (flatColored !== source) flatColored.dispose();
          return;
        }
        // A painted body inside a bundle: its paint is on its own mesh, the bundle itself has none.
        const nodePainted = painted || Boolean(source.userData.paintColors);
        const ranges = (part.kind === "gridfinity" || node.userData.shapeKind === "gridfinity" || nodePainted) && Array.isArray(node.material) && source.groups.length > 0 ? source.groups : [null];
        const flat = ranges[0] && source.index ? source.toNonIndexed() : source;
        // An import may come wound inside out: its faces then look inwards, as a mirrored part's do.
        const insideOut = Boolean(part.importedMesh && !part.groupedShapes?.length) && signedVolume(source) < 0;
        ranges.forEach((range) => {
          const material = Array.isArray(node.material) ? node.material[range?.materialIndex ?? 0] : node.material;
          const geometry = range
            ? new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(flat.getAttribute("position").array.slice(range.start * 3, (range.start + range.count) * 3), 3))
            : source.index ? source.toNonIndexed() : source.clone();
          geometry.applyMatrix4(node.matrixWorld);
          geometry.computeBoundingBox();
          computeBoundsTree.call(geometry, { targetLeafSize: 12 });
          const probe = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
          probe.raycast = acceleratedRaycast;
          const color = material instanceof THREE.MeshStandardMaterial ? material.color.clone() : new THREE.Color(part.color);
          // A paint colour's faces meet the part's own colour along an edge that changes the colour: a key of their own.
          const partKey = nodePainted && range ? `${part.id}:${part.groupedShapes?.length ? node.id : ""}#${range.materialIndex}` : part.groupedShapes?.length ? `${part.id}:${node.id}` : part.id;
          solids.push({ probe, box: geometry.boundingBox ?? new THREE.Box3(), color, partKey, order: partIndex, mirrored: (node.matrixWorld.determinant() < 0) !== insideOut });
        });
        if (flat !== source) flat.dispose();
      });
      disposeObject(object);
    };
  parts.forEach(addPart);
  if (solids.length === 0) return null;

  const base = getImportedMeshGeometry(mesh);
  const positions = base.getAttribute("position");
  const triangleCount = Math.floor(positions.count / 3);
  const colors = new Float32Array(positions.count * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const probePoint = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const size = new THREE.Box3().setFromBufferAttribute(positions as THREE.BufferAttribute).getSize(new THREE.Vector3()).length();
  const inset = Math.min(0.05, Math.max(1e-4, size * 1e-4));
  // The plate stands the mesh on y = 0; the parts were placed against the
  // stored positions, which may sit a hair higher or lower.
  const offsetY = lowestY(mesh.positions);
  // When the same ground belongs to several parts (faces lying flush on top of each other), the part higher in the
  // Objects list wins, as the 3MF export decides it (Issue #2212). Selection order is deliberately not a colour rule.
  const stablePartOrder = (left: (typeof solids)[number], right: (typeof solids)[number]) => left.order - right.order;
  // The solids are listed in part order already (a part's own pieces after one another), and a stable sort kept that
  // order: the first one that holds the point is the one sorting picked, without casting rays through the rest.
  const insideOf = (point: THREE.Vector3) => solids.find((solid) => {
    if (!solid.box.containsPoint(point)) return false;
    raycaster.set(point, PART_COLOR_PROBE_DIRECTION);
    return raycaster.intersectObject(solid.probe, false).length % 2 === 1;
  }) ?? null;
  const nearestTo = (point: THREE.Vector3) => solids.reduce((best, solid) => {
    const distance = solid.box.distanceToPoint(point);
    const bestDistance = best.box.distanceToPoint(point);
    return distance < bestDistance - 1e-8 || (Math.abs(distance - bestDistance) <= 1e-8 && stablePartOrder(solid, best) < 0) ? solid : best;
  }, solids[0]);
  const probeOffset = Math.max(1e-3, inset * 2);
  const surfaceMatch = Math.max(0.01, probeOffset * 1.5);
  // Only the nearest hit counts, and only one within the match is taken: a ray of its own that stops at the first
  // surface and goes no further than that (with room over the ties below), not one through every wall behind.
  const surfaceRay = new THREE.Raycaster();
  (surfaceRay as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;
  surfaceRay.far = probeOffset + surfaceMatch + 1e-5;
  const surfaceOrigin = new THREE.Vector3();
  const surfaceDirection = new THREE.Vector3();
  const surfaceInside = new THREE.Vector3();
  const surfaceOwnerOf = (point: THREE.Vector3, faceNormal: THREE.Vector3) => {
    surfaceOrigin.copy(point).addScaledVector(faceNormal, probeOffset);
    surfaceRay.set(surfaceOrigin, surfaceDirection.copy(faceNormal).negate());
    let best: (typeof solids)[number] | null = null;
    let bestError = Number.POSITIVE_INFINITY;
    for (const solid of solids) {
      if (!solid.box.containsPoint(point) && solid.box.distanceToPoint(point) > probeOffset * 2) continue;
      // Only faces turned the same way give a surface here: a part standing on a floor has its underside in the floor's
      // plane, and it coloured the whole long floor triangle running past it (Tournesol01 on PR #2758). Culled in the
      // search itself, so a part's back face just in front does not hide its own right face behind it.
      const material = solid.probe.material as THREE.MeshBasicMaterial;
      material.side = solid.mirrored ? THREE.BackSide : THREE.FrontSide;
      const hit = surfaceRay.intersectObject(solid.probe, false)[0];
      material.side = THREE.DoubleSide;
      if (!hit) continue;
      const error = Math.abs(hit.distance - probeOffset);
      if (error < bestError - 1e-7 || (Math.abs(error - bestError) <= 1e-7 && best && stablePartOrder(solid, best) < 0)) {
        best = solid;
        bestError = error;
      }
    }
    // A genuine contributor should have a source surface at the output triangle. If mesh tolerances
    // prevent that match, fall back to a stable geometric probe rather than source triangle IDs.
    return best && bestError <= surfaceMatch ? best : insideOf(surfaceInside.copy(point).addScaledVector(faceNormal, -inset)) ?? nearestTo(point);
  };
  // A triangle whose middle lies in several parts can still reach ground that only one of them covers: the kernel
  // joins flush faces and lays long triangles across the overlap and one part's own ground (Issue #2212). The part
  // that covers the whole triangle owns it; points spread over the triangle tell which one does.
  const coveringOwnerOf = (pa: THREE.Vector3, pb: THREE.Vector3, pc: THREE.Vector3, faceNormal: THREE.Vector3, centre: THREE.Vector3) => {
    const inner = centre.clone().addScaledVector(faceNormal, -inset);
    // Fewer than two boxes hold the point (most faces of a group): no rays are cast, the answer is no.
    let boxes = 0;
    for (const solid of solids) if (solid.box.containsPoint(inner)) boxes += 1;
    if (boxes < 2) return null;
    const candidates = solids.filter((solid) => {
      if (!solid.box.containsPoint(inner)) return false;
      raycaster.set(inner, PART_COLOR_PROBE_DIRECTION);
      return raycaster.intersectObject(solid.probe, false).length % 2 === 1;
    });
    if (candidates.length < 2) return null;
    return ownerCoveringTriangle(candidates, pa, pb, pc, faceNormal, inset, raycaster, stablePartOrder);
  };
  const planeTolerance = Math.max(1e-3, size * 2e-5);
  const baseNormals = base.getAttribute("normal");
  const aP = new THREE.Vector3();
  const bP = new THREE.Vector3();
  const cP = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const triangleBox = new THREE.Box3();
  // Triangles whose face is shared by parts of different colours, cut along the edges of those parts' own faces.
  const splitPieces = new Map<number, Array<{ corners: number[]; normals: number[]; color: THREE.Color }>>();
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const offset = triangle * 3;
    a.fromBufferAttribute(positions, offset);
    b.fromBufferAttribute(positions, offset + 1);
    c.fromBufferAttribute(positions, offset + 2);
    // Outward normal, then a step back from the face into the material.
    normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
    probePoint.addVectors(a, b).add(c).multiplyScalar(1 / 3);
    probePoint.y += offsetY;
    // Where two parts have faces in the same plane, the kernel merges them and re-triangulates the joint face, so one
    // triangle can cover ground that belongs to one part and ground that belongs to another. A single colour per
    // triangle cannot be right there: cut it along the edges of those faces first.
    aP.copy(a); aP.y += offsetY;
    bP.copy(b); bP.y += offsetY;
    cP.copy(c); cP.y += offsetY;
    let solid: PartColorSolid | null = null;
    if (solids.length > 1) {
      const pieces = splitTriangleByPartFaces(solids, aP, bP, cP, normal, planeTolerance, triangleBox, e1, e2, rel, stablePartOrder, (point) => surfaceOwnerOf(point, normal));
      if (pieces?.uniform) solid = pieces.uniform;
      else if (pieces) {
        const pieceNormals = (point: THREE.Vector3) => {
          if (!baseNormals) return [normal.x, normal.y, normal.z];
          const [la, lb, lc] = barycentricWeights(point, aP, bP, cP);
          const x = baseNormals.getX(offset) * la + baseNormals.getX(offset + 1) * lb + baseNormals.getX(offset + 2) * lc;
          const y = baseNormals.getY(offset) * la + baseNormals.getY(offset + 1) * lb + baseNormals.getY(offset + 2) * lc;
          const z = baseNormals.getZ(offset) * la + baseNormals.getZ(offset + 1) * lb + baseNormals.getZ(offset + 2) * lc;
          const length = Math.hypot(x, y, z) || 1;
          return [x / length, y / length, z / length];
        };
        splitPieces.set(triangle, pieces.cells.map((cell) => ({
          corners: cell.corners.flatMap((corner) => [corner.x, corner.y - offsetY, corner.z]),
          normals: cell.corners.flatMap((corner) => pieceNormals(corner)),
          color: cell.solid.color,
        })));
        solid = pieces.cells[0].solid;
      }
    }
    solid ??= coveringOwnerOf(aP, bP, cP, normal, probePoint) ?? surfaceOwnerOf(probePoint, normal);
    for (let corner = 0; corner < 3; corner += 1) {
      colors[(offset + corner) * 3] = solid.color.r;
      colors[(offset + corner) * 3 + 1] = solid.color.g;
      colors[(offset + corner) * 3 + 2] = solid.color.b;
    }
  }
  solids.forEach(({ probe }) => {
    disposeBoundsTree.call(probe.geometry);
    probe.geometry.dispose();
    (probe.material as THREE.Material).dispose();
  });

  const geometry = new THREE.BufferGeometry();
  const normals = base.getAttribute("normal");
  if (splitPieces.size === 0) {
    // The plain mesh's arrays, but in attributes of its own: the view's buffers are kept per attribute, and a coloured
    // copy that shared them with the plain mesh and the other colours could never be disposed while any of them was
    // drawn (cachedGeometryRelease skips a geometry whose attributes are drawn elsewhere). Its colour buffer stayed
    // and the sweep came back every few seconds for as long as the group was shown (Antigravity, round 32).
    geometry.setAttribute("position", ownAttributeView(positions));
    if (normals) geometry.setAttribute("normal", ownAttributeView(normals));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  } else {
    // Rebuilt triangle by triangle: the untouched ones are copied, the cut ones become their pieces.
    const outPositions: number[] = [];
    const outNormals: number[] = [];
    const outColors: number[] = [];
    for (let triangle = 0; triangle < triangleCount; triangle += 1) {
      const offset = triangle * 3;
      const pieces = splitPieces.get(triangle);
      if (!pieces) {
        for (let corner = 0; corner < 3; corner += 1) {
          outPositions.push(positions.getX(offset + corner), positions.getY(offset + corner), positions.getZ(offset + corner));
          if (normals) outNormals.push(normals.getX(offset + corner), normals.getY(offset + corner), normals.getZ(offset + corner));
          outColors.push(colors[(offset + corner) * 3], colors[(offset + corner) * 3 + 1], colors[(offset + corner) * 3 + 2]);
        }
        continue;
      }
      for (const piece of pieces) {
        const cornerCount = piece.corners.length / 3;
        for (let fan = 1; fan < cornerCount - 1; fan += 1) {
          for (const index of [0, fan, fan + 1]) {
            outPositions.push(piece.corners[index * 3], piece.corners[index * 3 + 1], piece.corners[index * 3 + 2]);
            outNormals.push(piece.normals[index * 3], piece.normals[index * 3 + 1], piece.normals[index * 3 + 2]);
            outColors.push(piece.color.r, piece.color.g, piece.color.b);
          }
        }
      }
    }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(outPositions, 3));
    if (normals) geometry.setAttribute("normal", new THREE.Float32BufferAttribute(outNormals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(outColors, 3));
    // The cuts only add corners along the edges of the joint face: the neighbouring triangles do not have them. The
    // edge lines keep reading the uncut mesh, or every such corner would show as a stray stroke.
    geometry.userData.edgesSource = base;
    geometry.userData.splitTriangleCount = splitPieces.size;
  }
  geometry.boundingBox = base.boundingBox?.clone() ?? null;
  geometry.boundingSphere = base.boundingSphere?.clone() ?? null;
  geometry.userData.cached = true;
  return geometry;
}

type PartColorSolid = { probe: THREE.Mesh; box: THREE.Box3; color: THREE.Color; partKey: string; order: number; mirrored: boolean };

type Point2 = [number, number];

/** Weights of a point in the plane of a triangle, for the corners a, b and c. */
function barycentricWeights(point: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): [number, number, number] {
  const triangle = new THREE.Triangle(a, b, c);
  const target = new THREE.Vector3();
  triangle.getBarycoord(point, target);
  return [target.x, target.y, target.z];
}

function polygonArea(polygon: Point2[]) {
  let area = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const [x1, y1] = polygon[index];
    const [x2, y2] = polygon[(index + 1) % polygon.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

/** A convex polygon cut by the line through (px, py) and (qx, qy). Corners on the line belong to both halves. */
function splitConvexPolygon(polygon: Point2[], px: number, py: number, qx: number, qy: number, tolerance: number): [Point2[], Point2[]] {
  const length = Math.hypot(qx - px, qy - py);
  const side = (point: Point2) => ((qx - px) * (point[1] - py) - (qy - py) * (point[0] - px)) / length;
  const left: Point2[] = [];
  const right: Point2[] = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const from = polygon[index];
    const to = polygon[(index + 1) % polygon.length];
    const fromSide = side(from);
    const toSide = side(to);
    if (fromSide >= -tolerance) left.push(from);
    if (fromSide <= tolerance) right.push(from);
    if ((fromSide > tolerance && toSide < -tolerance) || (fromSide < -tolerance && toSide > tolerance)) {
      const t = fromSide / (fromSide - toSide);
      const crossing: Point2 = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      left.push(crossing);
      right.push(crossing);
    }
  }
  return [left, right];
}

// Safety limits for one triangle. Only the outline of each part's faces cuts, and only where it crosses the triangle
// (Issue #2212: a round part has many short edges, and every inner edge of its faces used to count as well).
const PART_COLOR_CELL_LIMIT = 4096;
const PART_COLOR_LINE_LIMIT = 256;

/** Whether the segment p-q reaches into the triangle (corners t). */
function segmentReachesTriangle(p: Point2, q: Point2, t: [Point2, Point2, Point2], tolerance: number) {
  const cross = (o: Point2, u: Point2, v: Point2) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]);
  const area = cross(t[0], t[1], t[2]);
  const sign = Math.sign(area) || 1;
  const insideTriangle = (point: Point2) => [0, 1, 2].every((index) => sign * cross(t[index], t[(index + 1) % 3], point) >= -tolerance);
  if (insideTriangle(p) || insideTriangle(q)) return true;
  for (let index = 0; index < 3; index += 1) {
    const a = t[index];
    const b = t[(index + 1) % 3];
    const d1 = cross(p, q, a);
    const d2 = cross(p, q, b);
    const d3 = cross(a, b, p);
    const d4 = cross(a, b, q);
    if (((d1 > tolerance && d2 < -tolerance) || (d1 < -tolerance && d2 > tolerance)) && ((d3 > tolerance && d4 < -tolerance) || (d3 < -tolerance && d4 > tolerance))) return true;
  }
  return false;
}

/**
 * Cuts one triangle of the merged mesh along the edges of every part face lying in the same plane, facing the same
 * way. Each piece then sits wholly inside or outside each of those faces, so one colour is true for all of it.
 * Returns null when no part other than the triangle's own colour shares its plane (nothing to cut), a `uniform`
 * part when every piece comes out as the same part, and otherwise the pieces with their colours.
 */
function splitTriangleByPartFaces(
  solids: PartColorSolid[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  normal: THREE.Vector3,
  planeTolerance: number,
  triangleBox: THREE.Box3,
  e1: THREE.Vector3,
  e2: THREE.Vector3,
  rel: THREE.Vector3,
  stableOrder: (left: PartColorSolid, right: PartColorSolid) => number,
  fallbackOwner: (point: THREE.Vector3) => PartColorSolid,
): { uniform?: PartColorSolid; cells: Array<{ corners: THREE.Vector3[]; solid: PartColorSolid }> } | null {
  triangleBox.setFromPoints([a, b, c]).expandByScalar(planeTolerance);
  // Cheap exit: a triangle only one part reaches has nothing to share.
  const reaching = solids.filter((solid) => solid.box.intersectsBox(triangleBox));
  if (reaching.length < 2) return null;

  e1.subVectors(b, a).normalize();
  e2.crossVectors(normal, e1);
  const project = (point: THREE.Vector3): Point2 => {
    rel.subVectors(point, a);
    return [rel.dot(e1), rel.dot(e2)];
  };
  const lift = (point: Point2) => a.clone().addScaledVector(e1, point[0]).addScaledVector(e2, point[1]);

  const faces: Array<{ solid: PartColorSolid; corners: [Point2, Point2, Point2] }> = [];
  const corner = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  for (const solid of reaching) {
    const tree = solid.probe.geometry.boundsTree as MeshBVH | undefined;
    if (!tree) continue;
    tree.shapecast({
      intersectsBounds: (box) => box.intersectsBox(triangleBox),
      intersectsTriangle: (triangle) => {
        triangle.getNormal(faceNormal);
        if (solid.mirrored) faceNormal.negate();
        if (faceNormal.dot(normal) < 0.999) return false;
        for (const vertex of [triangle.a, triangle.b, triangle.c]) {
          corner.copy(vertex).sub(a);
          if (Math.abs(corner.dot(normal)) > planeTolerance) return false;
        }
        faces.push({ solid, corners: [project(triangle.a), project(triangle.b), project(triangle.c)] });
        return false;
      },
    });
  }
  if (new Set(faces.map((face) => face.solid)).size < 2) return null;

  const cornerA = project(a);
  const cornerB = project(b);
  const cornerC = project(c);
  let cells: Point2[][] = [[cornerA, cornerB, cornerC]];
  const cuts = new Set<string>();
  const lineTolerance = planeTolerance * 0.01;
  // An edge two faces of the same part share lies inside that part's ground and changes no colour: only the outline
  // of each part's faces cuts, and only where it reaches the triangle.
  const edgeKey = (solid: PartColorSolid, p: Point2, q: Point2) => {
    const [first, second] = p[0] < q[0] || (p[0] === q[0] && p[1] <= q[1]) ? [p, q] : [q, p];
    return `${solid.partKey}|${first[0].toFixed(5)},${first[1].toFixed(5)}|${second[0].toFixed(5)},${second[1].toFixed(5)}`;
  };
  const edgeUses = new Map<string, number>();
  for (const face of faces) {
    for (let index = 0; index < 3; index += 1) {
      const key = edgeKey(face.solid, face.corners[index], face.corners[(index + 1) % 3]);
      edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
    }
  }
  const triangle2: [Point2, Point2, Point2] = [cornerA, cornerB, cornerC];
  for (const face of faces) {
    for (let index = 0; index < 3; index += 1) {
      if ((edgeUses.get(edgeKey(face.solid, face.corners[index], face.corners[(index + 1) % 3])) ?? 0) > 1) continue;
      if (!segmentReachesTriangle(face.corners[index], face.corners[(index + 1) % 3], triangle2, lineTolerance)) continue;
      const [px, py] = face.corners[index];
      const [qx, qy] = face.corners[(index + 1) % 3];
      const length = Math.hypot(qx - px, qy - py);
      if (length < 1e-9) continue;
      // The same line comes from every face that shares the edge: cut once.
      let nx = -(qy - py) / length;
      let ny = (qx - px) / length;
      if (nx < -1e-9 || (Math.abs(nx) <= 1e-9 && ny < 0)) { nx = -nx; ny = -ny; }
      const key = `${Math.round(nx * 1e4)}:${Math.round(ny * 1e4)}:${Math.round((nx * px + ny * py) * 1e3)}`;
      if (cuts.has(key)) continue;
      cuts.add(key);
      if (cuts.size > PART_COLOR_LINE_LIMIT) return null;
      const next: Point2[][] = [];
      for (const cell of cells) {
        const [left, right] = splitConvexPolygon(cell, px, py, qx, qy, lineTolerance);
        const halves = [left, right].filter((half) => half.length >= 3 && polygonArea(half) > 1e-10);
        // A cell the line only touches stays as it was.
        if (halves.length === 2) next.push(...halves);
        else next.push(cell);
      }
      cells = next;
      if (cells.length > PART_COLOR_CELL_LIMIT) return null;
    }
  }

  const inside = (point: Point2, face: [Point2, Point2, Point2]) => {
    let sign = 0;
    for (let index = 0; index < 3; index += 1) {
      const [px, py] = face[index];
      const [qx, qy] = face[(index + 1) % 3];
      const cross = (qx - px) * (point[1] - py) - (qy - py) * (point[0] - px);
      if (Math.abs(cross) < 1e-12) continue;
      if (sign === 0) sign = Math.sign(cross);
      else if (Math.sign(cross) !== sign) return false;
    }
    return true;
  };
  const owned = cells.map((cell) => {
    const centre: Point2 = [0, 0];
    for (const point of cell) { centre[0] += point[0] / cell.length; centre[1] += point[1] / cell.length; }
    const owners = faces.filter((face) => inside(centre, face.corners)).map((face) => face.solid);
    const solid = owners.length > 0 ? owners.reduce((best, candidate) => (stableOrder(candidate, best) < 0 ? candidate : best)) : fallbackOwner(lift(centre));
    return { corners: cell.map(lift), solid };
  });
  const first = owned[0].solid;
  if (owned.every((cell) => cell.solid === first || cell.solid.color.equals(first.color))) return { uniform: first, cells: owned };
  return { cells: owned };
}

export function lowestY(positions: ArrayLike<number>) {
  let lowest = Number.POSITIVE_INFINITY;
  for (let index = 1; index < positions.length; index += 3) lowest = Math.min(lowest, positions[index]);
  return Number.isFinite(lowest) ? lowest : 0;
}

function edgesGeometryCache(shape: WorkplaneShape, geometry: THREE.BufferGeometry) {
  // A painted body is drawn from a mesh of its own, not the import's (paintedBodyGeometry): its edges are worked out from it.
  const importedCache = shape.importedMesh && !geometry.userData.paintColors && !preservesEdgeTreatmentSize(shape) && !shapeHasShapeDeform(shape)
    ? getImportedMeshCache(shape.importedMesh).edges
    : null;
  let cache = importedCache ?? sharedEdgesGeometryCache.get(geometry);
  if (!cache) {
    cache = new Map<number, THREE.EdgesGeometry>();
    sharedEdgesGeometryCache.set(geometry, cache);
  }
  return cache;
}

export function getEdgesGeometry(shape: WorkplaneShape, geometry: THREE.BufferGeometry, threshold: number) {
  const cache = edgesGeometryCache(shape, geometry);
  const cached = cache.get(threshold);
  if (cached) {
    return cached;
  }

  const edges = fastEdgesGeometry(geometry, threshold);
  edges.userData.cached = true;
  cache.set(threshold, edges);
  return edges;
}

/** Above this many line pieces a body's edges stop outlining it and start covering it. */
export const ALL_EDGE_LINES_SEGMENT_LIMIT = 1500;

/**
 * The edge lines drawn on every body: creases from 25°, but a body with a texture of small faces -
 * a thread, a knurl, a spring - would turn into a black mass of lines. For those the crease
 * angle steps up until only its real outline is left, such as the rims of the ends.
 */
export function calmEdgesGeometry(shape: WorkplaneShape, geometry: THREE.BufferGeometry) {
  const cache = edgesGeometryCache(shape, geometry);
  const calm = cache.get(CALM_EDGES_KEY);
  if (calm) return calm;
  // The thresholds already worked out are taken as they are; the first one missing and those after it are worked
  // out in one pass over the mesh (fastCalmEdgesGeometry), not one each, and only the lines chosen are kept.
  let edges: THREE.EdgesGeometry | undefined;
  for (let at = 0; at < CALM_EDGE_THRESHOLDS.length; at += 1) {
    const threshold = CALM_EDGE_THRESHOLDS[at];
    const cached = cache.get(threshold);
    if (!cached) {
      const found = fastCalmEdgesGeometry(geometry, CALM_EDGE_THRESHOLDS.slice(at), ALL_EDGE_LINES_SEGMENT_LIMIT);
      if (!found) {
        edges = getEdgesGeometry(shape, geometry, threshold);
        if (edges.getAttribute("position").count / 2 <= ALL_EDGE_LINES_SEGMENT_LIMIT) break;
        continue;
      }
      edges = cache.get(found.threshold) ?? found.edges;
      if (edges === found.edges) {
        edges.userData.cached = true;
        cache.set(found.threshold, edges);
      } else {
        found.edges.dispose();
      }
      break;
    }
    edges = cached;
    if (edges.getAttribute("position").count / 2 <= ALL_EDGE_LINES_SEGMENT_LIMIT) break;
  }
  // Kept under a key of its own too, so the next build of the same body does not work out what it passed over again;
  // the same object as under its threshold, as before.
  cache.set(CALM_EDGES_KEY, edges!);
  return edges!;
}

const CALM_EDGE_THRESHOLDS = [25, 45, 70] as const;
/** Where calmEdgesGeometry keeps its choice in a body's edge cache, beside the thresholds (all above 0). */
const CALM_EDGES_KEY = -1;

export function addTextShape(group: THREE.Group, material: THREE.MeshStandardMaterial, shape: WorkplaneShape, geometryCacheKey: string) {
  const geometry = sharedShapeGeometry(geometryCacheKey, () => textDisplayGeometry(shape));
  addMesh(group, geometry, material, shape);
}

/**
 * The unit polygon prism with each side shaded flat: a three.js cylinder shades its sides as one round
 * surface, which on a polygon (the roof's three sides, #1956) shows as a light-to-dark run across each face.
 */
export function flatSidedPrismGeometry(sides: number, segments: number, flatAngle: number) {
  const round = new THREE.CylinderGeometry(1, 1, 1, sides, segments, false, flatAngle);
  const flat = round.toNonIndexed();
  round.dispose();
  flat.computeVertexNormals();
  return flat;
}

export function createRoofGeometry(width: number, height: number, depth: number) {
  const w = width / 2;
  const d = depth / 2;
  const vertices = new Float32Array([
    -w, 0, -d, w, 0, -d, 0, height, -d,
    -w, 0, d, w, 0, d, 0, height, d,
  ]);
  const indices = [
    0, 2, 1,
    3, 4, 5,
    0, 1, 4, 0, 4, 3,
    0, 3, 5, 0, 5, 2,
    1, 2, 5, 1, 5, 4,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  return geometry.toNonIndexed();
}

export function createWedgeGeometry(width: number, height: number, depth: number) {
  const w = width / 2;
  const d = depth / 2;
  const vertices = new Float32Array([
    -w, 0, -d, w, 0, -d, w, height, -d,
    -w, 0, d, w, 0, d, w, height, d,
  ]);
  const indices = [
    0, 2, 1,
    3, 4, 5,
    0, 1, 4, 0, 4, 3,
    1, 2, 5, 1, 5, 4,
    0, 3, 5, 0, 5, 2,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  return geometry.toNonIndexed();
}

export function createTorusGeometry(width: number, height: number, depth: number, shape: Pick<WorkplaneShape, "sides" | "steps" | "torusTubeRatio" | "torusAngle" | "torusRingAngle" | "torusHollow" | "torusWall">) {
  const { tubeRadius, majorRadius, outerDiameter, verticalScale } = torusRadii(width, depth, height, torusTubeRatio({ ...shape, width, depth, height }));
  const { ringSides, tubeSteps } = torusTessellation(shape, width, depth, height);
  const angle = normalizeTorusAngle(shape.torusAngle);
  const cavity = torusCavityRadius(tubeRadius, shape.torusHollow, shape.torusWall);
  const ringAngle = normalizeTorusAngle(shape.torusRingAngle);
  const geometry = torusIsFullSolid(angle, cavity, ringAngle)
    ? torusBaseGeometry(majorRadius, tubeRadius, tubeSteps, ringSides)
    : torusSectionGeometry(majorRadius, tubeRadius, cavity, angle, tubeSteps, ringSides, ringAngle);
  geometry.scale(width / outerDiameter, verticalScale, depth / outerDiameter);
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

export function createHollowCylinderGeometry(width: number, height: number, depth: number, thickness: number, segments = 96) {
  const outerX = width / 2;
  const outerZ = depth / 2;
  const safeThickness = clamp(thickness, 0.1, Math.max(0.1, Math.min(outerX, outerZ) - 0.1));
  const innerX = Math.max(0.1, outerX - safeThickness);
  const innerZ = Math.max(0.1, outerZ - safeThickness);
  const count = Math.max(12, Math.round(segments));
  const positions: number[] = [];
  const point = (rx: number, rz: number, y: number, index: number): [number, number, number] => {
    const angle = (index / count) * Math.PI * 2;
    return [Math.cos(angle) * rx, y, Math.sin(angle) * rz];
  };
  const addTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => positions.push(...a, ...b, ...c);
  const addQuad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
    addTri(a, b, c);
    addTri(a, c, d);
  };

  for (let index = 0; index < count; index += 1) {
    const next = index + 1;
    const ob0 = point(outerX, outerZ, 0, index);
    const ob1 = point(outerX, outerZ, 0, next);
    const ot0 = point(outerX, outerZ, height, index);
    const ot1 = point(outerX, outerZ, height, next);
    const ib0 = point(innerX, innerZ, 0, index);
    const ib1 = point(innerX, innerZ, 0, next);
    const it0 = point(innerX, innerZ, height, index);
    const it1 = point(innerX, innerZ, height, next);

    addQuad(ob0, ot0, ot1, ob1);
    addQuad(ib1, it1, it0, ib0);
    addQuad(ot0, it0, it1, ot1);
    addQuad(ob0, ob1, ib1, ib0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

export function createRoundRoofGeometry(width: number, height: number, depth: number, sides = 64) {
  const radius = width / 2;
  const segments = Math.max(4, Math.round(sides));
  const shape = new THREE.Shape();
  shape.moveTo(-radius, 0);
  shape.absarc(0, 0, radius, Math.PI, 0, true);
  shape.lineTo(-radius, 0);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1, curveSegments: segments });
  geometry.translate(0, 0, -depth / 2);
  geometry.scale(1, height / Math.max(0.001, radius), 1);
  return geometry.toNonIndexed();
}

export function createHalfSphereGeometry(width: number, height: number, depth: number, steps = 32) {
  const lon = Math.max(8, Math.round(steps) * 2);
  const lat = Math.max(4, Math.round(steps / 2));
  const rx = width / 2;
  const rz = depth / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const point = (latIndex: number, lonIndex: number): [number, number, number] => {
    const theta = (latIndex / lat) * (Math.PI / 2);
    const phi = ((lonIndex % lon) / lon) * Math.PI * 2;
    const ring = Math.sin(theta);
    return [Math.cos(phi) * rx * ring, Math.cos(theta) * height, Math.sin(phi) * rz * ring];
  };
  const normal = ([x, y, z]: [number, number, number]): [number, number, number] => {
    const vector = new THREE.Vector3(x / Math.max(0.001, rx * rx), y / Math.max(0.001, height * height), z / Math.max(0.001, rz * rz)).normalize();
    return [vector.x, vector.y, vector.z];
  };
  const addTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
    normals.push(...normal(a), ...normal(b), ...normal(c));
  };
  const addCapTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
    normals.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
  };

  const top: [number, number, number] = [0, height, 0];
  for (let xStep = 0; xStep < lon; xStep += 1) {
    addTri(top, point(1, xStep + 1), point(1, xStep));
  }

  for (let yStep = 1; yStep < lat; yStep += 1) {
    for (let xStep = 0; xStep < lon; xStep += 1) {
      const next = xStep + 1;
      const a = point(yStep, xStep);
      const b = point(yStep, next);
      const c = point(yStep + 1, next);
      const d = point(yStep + 1, xStep);
      addTri(a, c, d);
      addTri(a, b, c);
    }
  }

  const capY = 0;
  const bottomCenter: [number, number, number] = [0, capY, 0];
  const capPoint = (lonIndex: number): [number, number, number] => {
    const phi = ((lonIndex % lon) / lon) * Math.PI * 2;
    return [Math.cos(phi) * rx, capY, Math.sin(phi) * rz];
  };
  for (let xStep = 0; xStep < lon; xStep += 1) {
    addCapTri(bottomCenter, capPoint(xStep), capPoint(xStep + 1));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}


export function darkenHex(hex: string, amount: number) {
  const clean = hex.replace("#", "");
  const value = Number.parseInt(clean.length === 3 ? clean.split("").map((char) => char + char).join("") : clean, 16);
  const r = Math.max(0, Math.floor(((value >> 16) & 255) * (1 - amount)));
  const g = Math.max(0, Math.floor(((value >> 8) & 255) * (1 - amount)));
  const b = Math.max(0, Math.floor((value & 255) * (1 - amount)));
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}
