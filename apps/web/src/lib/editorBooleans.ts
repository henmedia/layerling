
import { pulleySizeStep } from "@/lib/pulleyBelts";
import { eggHasHalves, eggScaledPatch, isParametricEgg } from "@/lib/eggPlan";
import { archPartSteadyBodies } from "@/lib/archPartShape";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { bentTubeParameterPatch, bentTubeProfileRadii, bentTubeSettings } from "@/lib/bentTubeGeometry";
import { bentTubeBellCutProfiles, bentTubeBellPlanFromSettings, evalAxialProfileRadius, tubeBellAxialProfiles, tubeBellCutProfiles, tubeBellPlan, tubeHasActiveBell } from "@/lib/tubeBell";
import { tubeProfileFootprint, tubeProfileInnerSize, tubeProfileScale, tubeProfilesOf, tubeUsesProfiledGeometry } from "@/lib/tubeProfile";
import { BUNDLE_SCOPE_BASE, isBundleScopeKey } from "@/lib/cadModifierGroups";
import { removeLooseSplinters, type DrawnMesh } from "@/lib/meshSplinters";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { isProgramLoadError } from "@/lib/programLoadError";
import { BLEND_RADIUS, clampBlendRadius, defaultBlendRadius, widestBlendRadius } from "@/lib/blendLimits";
import { blendSolids } from "@/lib/blendShapes";
import { closeSmallMeshHoles } from "@/lib/meshHoleFill";
import { meshConvexContainsBoxCenter } from "@/lib/meshConvexity";
import type { CadPartGrowth } from "@/lib/cadModifierTypes";
import type { ManifoldToplevel } from "manifold-3d";
import { freeManifold, loadedManifoldRuntime, madeToKeep, manifoldGaveUpOn, manifoldRevision, measuresStandIns, noteManifoldFault } from "@/lib/manifoldHandle";
import { ADDITION, Brush, Evaluator, HOLLOW_INTERSECTION, HOLLOW_SUBTRACTION, INTERSECTION, SUBTRACTION, type CSGOperation } from "three-bvh-csg";
import * as THREE from "three";
import { ownerCoveringTriangle, startsInside } from "@/lib/partColorCover";
import { numberLocale, shownNumber, t, tPlural } from "@/lib/i18n";
import { localizedErrorDetail } from "@/lib/userErrors";
import { displayShapeName, keepDefaultName, withNewName } from "@/lib/shapeCatalog";
import { currentLengthUnitLabel, formatLengthMm, formatLengthWithUnit } from "@/lib/measurementUnits";
import { sphereTessellation } from "@/lib/sphereTessellation";
import { roundSideCount } from "@/lib/roundSideCount";
import { regularPolygonFootprintScale } from "@/lib/regularPolygonFootprint";
import { groupDisplayMergeable, groupShowsPartColors, groupStartsInOneColour, multicolorIsFromPaint } from "@/lib/groupColors";
import { toldOpaque, transparencySetting, withSharedSeeThrough } from "@/lib/selectionTransparency";
import { shapeFinish, type ShapeFinish } from "@/lib/shapeFinish";
import { exportColorKey } from "@/lib/exportColors";
import { groupShowsPartPaint, showsForeignPaint } from "@/lib/groupPaint";
import { coloredSolid, cutterInPartColors, partSolids, partsJoinedInColors, partsSharingGround, shavedFacesInColors } from "@/lib/colorsThroughCuts";
import { paintedSourceSolid, pieceFaceColors, recoloredSolid, runColors, withFaceColors } from "@/lib/pieceOfPaintedBody";
import { gridfinityBuiltLabelColor, gridfinityLabelColor, gridfinityLetterMeshes } from "@/lib/gridfinityLetterColor";
import { acceleratedRaycast, computeBoundsTree, MeshBVH } from "three-mesh-bvh";
import { findPatternPeriod, patternCopies, PATTERN_PERIOD_MIN, type StretchFill, type StretchOptions } from "@/lib/stretchPattern";
import { groupCanKeepParts, groupedContentScale, groupedPartSizeScale, scaleGroupedVertices, type GroupPartPlacement } from "@/lib/groupScale";
import { hasThickness } from "@/lib/manifoldSkin";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { drawnMeshVolume, meshWithShellsApart, MORE_SHAKES, sameVolume, shakenMesh, SHAKES } from "@/lib/touchingShells";
import { applySplitConnectors, dovetailSizeOf, dropSplitSlivers, lipOutlines, planSplitConnectors, splitByPlaneClearOfFaces, splitConnectorRoom, unionSplitManifoldComponents, withShellsJoined, type SplitConnectorRoom } from "@/lib/manifoldSplit";
import { cutMeshAlongPaint, knownExportFaceColors, paintedWorldMesh, paintOfExportFaces, rememberExportFaceColors } from "@/lib/paintMesh";
import { addConnectorTallies, filamentDowelLength, filamentDowels, NO_CONNECTORS, splitFramePoint, teethRibbon, tongueOutlines, snapOutlines, type SplitConnectorKind, type SplitConnectorOptions, type SplitConnectorTally, type SplitTeethRibbon, type SplitTongueOutline } from "@/lib/splitConnectors";
import { plateCount, plateOfShape, type PlateWorkspace } from "@/lib/buildPlates";
import { shapeBedFootprint, shapeVerticalExtent } from "@/lib/printBed";
import { MAX_SPLIT_FIT_PIECES, SPLIT_FIT_AXES, splitFitCell, splitFitConnectorNeedsOneDirection, splitFitDirections, splitFitDividers, splitFitPieceAcross, splitFitPieceFits, splitFitPieceName, splitFitPieceSize, type SplitFitAxisPlan, type SplitFitBed, type SplitFitDivider, type SplitFitPlan } from "@/lib/splitFit";
import { MAX_SPLIT_PIECES, splitAxisLabel, splitPlaneIntersectsPoints, splitShapeFromWorldPositions, type ModelSplitPlane } from "@/lib/modelSplit";
import { profileBarIsStretched } from "@/lib/profileBar";
import { corrugatedIsStretched } from "@/lib/corrugatedSheet";
import { gemstoneIsStretched } from "@/lib/gemstone";
import { houseRoofIsStretched } from "@/lib/houseRoof";
import { shapedIsStretched } from "@/lib/shapedCylinder";
import { cagedLadderIsStretched, cagedLadderScaledPatch, innerMeasuresScaledPatch, pipeClampScaledPatch } from "@/lib/scaleByPercent";
import { starSettingsForSize } from "@/lib/starGeometry";
import { normalizeTClipSeatWall } from "@/lib/skadisGeometry";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, cutsAsHoleInGroup, hasFixedSize, cleanRotationDegrees, isNonSolidShape, meshYawDegrees, mirrorSign, normalizeDegrees, preservesEdgeTreatmentSize, relinkCrossBodyLinks, resizedImportedCoordinates, resizedShapeSize, shapeDepth, shapeHasShapeDeform, shapeHasTaper, shapeTaperDimensions, shapeWidth, withHoleMode } from "@/lib/workplaneShapes";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { meshSurfaceAreas, type BodyVolumeAreas } from "@/lib/printEstimate";
import { createLocalId, derivedLocalId } from "@/lib/localIds";
import { boundsOverlap, exportColorGroups, meshBounds, overlappingExportClusters } from "@/lib/exportUnion";
import type { BlendDetail, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import type { HeightColourPlan } from "@/lib/threemfImport";
import { cylinderToEllipsePatch } from "@/lib/cylinderToEllipse";
import { pointInDrillPoint, shapeDrillPointAngle } from "@/lib/drillPoint";
import { shapeFlare, shapeFlareReachAt } from "@/lib/shapeFlare";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { shapeCornerReliefDiameter } from "@/lib/cornerRelief";
import { elevationOnLowestPoint, needsLowestPointElevation, scaledSlopePatch, tubeBeforeEdgeTreatments } from "@/lib/edgeTreatmentHistory";
import { carryShapePivot } from "@/lib/rotationPivot";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { customFontRevision, fontChangeCount, textFontsLoaded } from "@/lib/textFonts";
import { normalizeSketchStroke } from "@/lib/sketchStroke";
import { curvedTextMeasurable, curvedTextPatch } from "@/lib/textGeometry";
import { type Vec3, type MeshData, type Cuboid, type ShapeUpdatePatch, type ManifoldSolid, type DeformFrame, CUTTER_PADDING, CUTTER_LATERAL_PADDING, POINT_TOLERANCE, CUTTER_RESIDUAL_INSET, MIN_SHAPE_DIMENSION, IMPORTED_FALLBACK_BOOLEAN_TRIANGLE_LIMIT, COPLANAR_BOOLEAN_RESCUE_DEGREES, cleanModelDimension, getManifoldRuntime, markCutterMeshPad, transformMesh, meshForShape, archPartBodyAndPlacement, groupedContentMesh, groupedThreadAtStretch, deformFrameOf, appendMeshData, formatTriangleCount, shapeAabb, boundsForShapesOfVertices, boundsForCuboids, meshAabb, geometryFromMeshData, positionsFromGeometryDrawRange, boundsForPositions, positionsDifferFromMeshData, geometryDiffersFromMeshData, positionsBoundaryEdges, meshDataPositions, midpoint, localGroupBounds, groupIsResized } from "@/lib/editorMeshCore";

export type GroupBuildResult = {
  group: WorkplaneShape | null;
  booleanSelection: WorkplaneShape[];
  hasSolid: boolean;
  hasHole: boolean;
  hasImportedMesh: boolean;
  consumed: boolean;
  failureNotice: string;
  /**
   * The cut was made by the fallback that opens a mesh without closing the cut face, because the
   * solid's surface has gaps: how many open edges it has. 0 when the cut is closed (#346).
   */
  openGapEdges?: number;
  /** How many small openings of an open mesh were capped so the kernel took it (#791). */
  closedHoles?: number;
  /**
   * The solids were grouped by laying their meshes together, not merged into one, because they have
   * more triangles than the limit; or the cut of library shapes came from the fallback and has gaps (#1921).
   */
  mergeWarning?: string;
};

type IntersectionAttempt =
  | { status: "success"; group: WorkplaneShape }
  | { status: "empty" }
  | { status: "unsupported" }
  /** The kernel's memory gave out: no other way is tried, and the reason is told. */
  | { status: "failed"; failureNotice: string };

export type IntersectionBuildResult = {
  group: WorkplaneShape | null;
  empty: boolean;
  failureNotice: string;
};

function cutBoundaryEdgeCount(positions: number[], cutters: WorkplaneShape[]) {
  if (cutters.length === 0) {
    return 0;
  }
  return positionsBoundaryEdges(positions).filter((edge) => cutters.some((cutter) => pointInsideHoleShape(edge.midpoint, cutter))).length;
}

function introducesOpenCutBoundary(resultPositions: number[], sourceMesh: MeshData, cutters: WorkplaneShape[]) {
  const resultCutBoundaries = cutBoundaryEdgeCount(resultPositions, cutters);
  if (resultCutBoundaries === 0) {
    return false;
  }

  const sourceCutBoundaries = cutBoundaryEdgeCount(meshDataPositions(sourceMesh), cutters);
  return resultCutBoundaries > sourceCutBoundaries + Math.max(4, Math.floor(sourceCutBoundaries * 0.25));
}

/**
 * Cutters whose walls are not scaled out by paddedCutterShape (a sketch, a mesh, a group, a text): their walls are pushed
 * out along the surface instead when the solid is built (widenedCutterMesh). A copy of a body set to hole and moved back
 * flush lay its walls exactly on the body's own, and the two meshes differ in the last digits, so the cut left skins of
 * no thickness along the old walls (Discussion #2904).
 */
const wallWidenedCutters = new WeakMap<WorkplaneShape, WorkplaneShape>();

export function paddedCutterShape(shape: WorkplaneShape): WorkplaneShape {
  const padded = paddedCutterShapeBase(shape);
  if (!widensEvenlyWhenScaled(shape)) wallWidenedCutters.set(padded, shape);
  return padded;
}

function nextHashCapacity(count: number): number {
  let cap = 16;
  const target = count * 2;
  while (cap < target) cap *= 2;
  return cap;
}

/**
 * Welds vertex positions on the 1e-5 grid using a flat open-addressing hash table, matching the
 * `${Math.round(x*1e5)},${Math.round(y*1e5)},${Math.round(z*1e5)}` key order without string allocations.
 * Returns null if any quantized coordinate is non-finite so the caller can fall back to string keys.
 */
function buildWeldedSlots(verts: readonly Vec3[]): { slot: Int32Array; uniqueCount: number } | null {
  const count = verts.length;
  const slot = new Int32Array(count);
  if (count === 0) return { slot, uniqueCount: 0 };
  const cap = nextHashCapacity(count);
  const mask = cap - 1;
  const buckets = new Int32Array(cap);
  buckets.fill(-1);
  const qxArr = new Float64Array(count);
  const qyArr = new Float64Array(count);
  const qzArr = new Float64Array(count);
  let uniqueCount = 0;
  for (let i = 0; i < count; i += 1) {
    const v = verts[i];
    // `+ 0` folds -0 to +0, matching JS template stringification (`${-0}` === "0").
    const qx = Math.round(v[0] * 1e5) + 0;
    const qy = Math.round(v[1] * 1e5) + 0;
    const qz = Math.round(v[2] * 1e5) + 0;
    if (!Number.isFinite(qx) || !Number.isFinite(qy) || !Number.isFinite(qz)) return null;
    let h = (Math.imul(qx | 0, 73856093) ^ Math.imul(qy | 0, 19349663) ^ Math.imul(qz | 0, 83492791)) & mask;
    let id = -1;
    for (;;) {
      const existing = buckets[h];
      if (existing === -1) {
        id = uniqueCount;
        uniqueCount += 1;
        qxArr[id] = qx;
        qyArr[id] = qy;
        qzArr[id] = qz;
        buckets[h] = id;
        break;
      }
      if (qxArr[existing] === qx && qyArr[existing] === qy && qzArr[existing] === qz) {
        id = existing;
        break;
      }
      h = (h + 1) & mask;
    }
    slot[i] = id;
  }
  return { slot, uniqueCount };
}

function buildWeldedSlotsStringFallback(verts: readonly Vec3[]): { slot: Int32Array; uniqueCount: number } {
  const count = verts.length;
  const welded = new Map<string, number>();
  const slot = new Int32Array(count);
  for (let i = 0; i < count; i += 1) {
    const v = verts[i];
    const key = `${Math.round(v[0] * 1e5)},${Math.round(v[1] * 1e5)},${Math.round(v[2] * 1e5)}`;
    let id = welded.get(key);
    if (id === undefined) {
      id = welded.size;
      welded.set(key, id);
    }
    slot[i] = id;
  }
  return { slot, uniqueCount: welded.size };
}

function addUniqueSlotNormal(slotUniqueNormals: Map<number, Vec3[]>, slotId: number, ux: number, uy: number, uz: number) {
  let uniq = slotUniqueNormals.get(slotId);
  if (!uniq) {
    uniq = [[ux, uy, uz]];
    slotUniqueNormals.set(slotId, uniq);
    return;
  }
  for (let k = 0; k < uniq.length; k += 1) {
    const n = uniq[k];
    if (n[0] * ux + n[1] * uy + n[2] * uz > 1 - 1e-7) return;
  }
  uniq.push([ux, uy, uz]);
}

function resolveAcuteCornerNormals(slotUniqueNormals: Map<number, Vec3[]>, normals: Float64Array) {
  for (const [s, uniq] of slotUniqueNormals) {
    if (uniq.length < 2) continue;
    let dx = 0, dy = 0, dz = 0;
    for (let k = 0; k < uniq.length; k += 1) {
      const u = uniq[k];
      dx += u[0]; dy += u[1]; dz += u[2];
    }
    let dlen = Math.hypot(dx, dy, dz);
    if (dlen > 1e-12) { dx /= dlen; dy /= dlen; dz /= dlen; }
    for (let iter = 0; iter < 64; iter += 1) {
      let minDot = Number.POSITIVE_INFINITY;
      let worst = -1;
      for (let k = 0; k < uniq.length; k += 1) {
        const u = uniq[k];
        const dot = dx * u[0] + dy * u[1] + dz * u[2];
        if (dot < minDot) { minDot = dot; worst = k; }
      }
      if (minDot > 1e-4) break;
      const step = 0.5 / (1 + iter * 0.1);
      const w = uniq[worst];
      dx += step * w[0];
      dy += step * w[1];
      dz += step * w[2];
      dlen = Math.hypot(dx, dy, dz);
      if (dlen < 1e-12) break;
      dx /= dlen; dy /= dlen; dz /= dlen;
    }
    let minFinal = Number.POSITIVE_INFINITY;
    for (let k = 0; k < uniq.length; k += 1) {
      const u = uniq[k];
      const dot = dx * u[0] + dy * u[1] + dz * u[2];
      if (dot < minFinal) minFinal = dot;
    }
    const off = s * 3;
    if (minFinal > 1e-6) {
      normals[off] = dx;
      normals[off + 1] = dy;
      normals[off + 2] = dz;
    } else {
      normals[off] = 0;
      normals[off + 1] = 0;
      normals[off + 2] = 0;
    }
  }
}

/**
 * The mesh with every wall moved `distance` outward along its corner's normal (a corner by the mean of its faces'
 * normals, weighted by angle). When `weldByPosition` is false, the mesh's own vertex indices are used directly — e.g.
 * for Manifold's `getMesh()`, which already shares manifold corners while keeping separate shells at a pinch corner or
 * pinch edge distinct so opposite normals do not cancel out.
 */
export function widenedCutterMesh(data: MeshData, distance: number, weldByPosition = true): MeshData {
  const verts = data.vertices;
  const vertCount = verts.length;
  let slot: Int32Array | null = null;
  let slotCount = vertCount;
  if (weldByPosition) {
    const welded = buildWeldedSlots(verts) ?? buildWeldedSlotsStringFallback(verts);
    slot = welded.slot;
    slotCount = welded.uniqueCount;
  }
  const faces = data.faces;
  const faceCount = faces.length;
  const normals = new Float64Array(slotCount * 3);
  const faceNormals = new Float64Array(faceCount * 3);
  for (let f = 0; f < faceCount; f += 1) {
    const face = faces[f];
    const i0 = face[0];
    const i1 = face[1];
    const i2 = face[2];
    const a = verts[i0];
    const b = verts[i1];
    const c = verts[i2];
    const ax = a[0], ay = a[1], az = a[2];
    const bx = b[0], by = b[1], bz = b[2];
    const cx0 = c[0], cy0 = c[1], cz0 = c[2];
    const ab0 = bx - ax, ab1 = by - ay, ab2 = bz - az;
    const ac0 = cx0 - ax, ac1 = cy0 - ay, ac2 = cz0 - az;
    const cx = ab1 * ac2 - ab2 * ac1;
    const cy = ab2 * ac0 - ab0 * ac2;
    const cz = ab0 * ac1 - ab1 * ac0;
    const length = Math.hypot(cx, cy, cz);
    if (length < 1e-18) continue;
    const ux = cx / length, uy = cy / length, uz = cz / length;
    const fOff = f * 3;
    faceNormals[fOff] = ux;
    faceNormals[fOff + 1] = uy;
    faceNormals[fOff + 2] = uz;

    const bc0 = cx0 - bx, bc1 = cy0 - by, bc2 = cz0 - bz;
    const lab = Math.hypot(ab0, ab1, ab2);
    const lac = Math.hypot(ac0, ac1, ac2);
    const lbc = Math.hypot(bc0, bc1, bc2);

    // Corner 0 (p = a, e1 = b, e2 = c): u = ab, w = ac
    if (lab >= 1e-12 && lac >= 1e-12) {
      const angle = Math.acos(Math.max(-1, Math.min(1, (ab0 * ac0 + ab1 * ac1 + ab2 * ac2) / (lab * lac))));
      const off = (slot ? slot[i0] : i0) * 3;
      normals[off] += ux * angle;
      normals[off + 1] += uy * angle;
      normals[off + 2] += uz * angle;
    }
    // Corner 1 (p = b, e1 = c, e2 = a): u = c - b, w = a - b
    if (lbc >= 1e-12 && lab >= 1e-12) {
      const angle = Math.acos(Math.max(-1, Math.min(1, (bc0 * (ax - bx) + bc1 * (ay - by) + bc2 * (az - bz)) / (lbc * lab))));
      const off = (slot ? slot[i1] : i1) * 3;
      normals[off] += ux * angle;
      normals[off + 1] += uy * angle;
      normals[off + 2] += uz * angle;
    }
    // Corner 2 (p = c, e1 = a, e2 = b): u = a - c, w = b - c
    if (lac >= 1e-12 && lbc >= 1e-12) {
      const angle = Math.acos(Math.max(-1, Math.min(1, ((ax - cx0) * (bx - cx0) + (ay - cy0) * (by - cy0) + (az - cz0) * (bz - cz0)) / (lac * lbc))));
      const off = (slot ? slot[i2] : i2) * 3;
      normals[off] += ux * angle;
      normals[off + 1] += uy * angle;
      normals[off + 2] += uz * angle;
    }
  }
  for (let s = 0; s < slotCount; s += 1) {
    const off = s * 3;
    const nx = normals[off], ny = normals[off + 1], nz = normals[off + 2];
    const length = Math.hypot(nx, ny, nz);
    // A corner whose faces cancel out (a knife edge) stays where it is.
    if (length < 1e-9) {
      normals[off] = 0;
      normals[off + 1] = 0;
      normals[off + 2] = 0;
    } else {
      normals[off] = nx / length;
      normals[off + 1] = ny / length;
      normals[off + 2] = nz / length;
    }
  }
  // At an acute corner where one wall spans much more angle than its neighbour (e.g. a 270 deg wall meeting a 45 deg
  // mullion), the angle-weighted mean can point inwards on the smaller face (dot <= 0) and leave a skin. Only for
  // those rare slots, find a unit direction in the positive cone of its unique incident face normals (or leave the
  // vertex fixed if opposite faces make an outward direction impossible). Normal slots stay bit-identical.
  let badSlots: Uint8Array | null = null;
  if (slot) {
    for (let f = 0; f < faceCount; f += 1) {
      const fOff = f * 3;
      const ux = faceNormals[fOff], uy = faceNormals[fOff + 1], uz = faceNormals[fOff + 2];
      if (ux === 0 && uy === 0 && uz === 0) continue;
      const face = faces[f];
      const s0 = slot[face[0]];
      const o0 = s0 * 3;
      const d0x = normals[o0], d0y = normals[o0 + 1], d0z = normals[o0 + 2];
      if ((d0x !== 0 || d0y !== 0 || d0z !== 0) && d0x * ux + d0y * uy + d0z * uz <= 0) {
        if (!badSlots) badSlots = new Uint8Array(slotCount);
        badSlots[s0] = 1;
      }
      const s1 = slot[face[1]];
      const o1 = s1 * 3;
      const d1x = normals[o1], d1y = normals[o1 + 1], d1z = normals[o1 + 2];
      if ((d1x !== 0 || d1y !== 0 || d1z !== 0) && d1x * ux + d1y * uy + d1z * uz <= 0) {
        if (!badSlots) badSlots = new Uint8Array(slotCount);
        badSlots[s1] = 1;
      }
      const s2 = slot[face[2]];
      const o2 = s2 * 3;
      const d2x = normals[o2], d2y = normals[o2 + 1], d2z = normals[o2 + 2];
      if ((d2x !== 0 || d2y !== 0 || d2z !== 0) && d2x * ux + d2y * uy + d2z * uz <= 0) {
        if (!badSlots) badSlots = new Uint8Array(slotCount);
        badSlots[s2] = 1;
      }
    }
  } else {
    for (let f = 0; f < faceCount; f += 1) {
      const fOff = f * 3;
      const ux = faceNormals[fOff], uy = faceNormals[fOff + 1], uz = faceNormals[fOff + 2];
      if (ux === 0 && uy === 0 && uz === 0) continue;
      const face = faces[f];
      const s0 = face[0];
      const o0 = s0 * 3;
      const d0x = normals[o0], d0y = normals[o0 + 1], d0z = normals[o0 + 2];
      if ((d0x !== 0 || d0y !== 0 || d0z !== 0) && d0x * ux + d0y * uy + d0z * uz <= 0) {
        if (!badSlots) badSlots = new Uint8Array(slotCount);
        badSlots[s0] = 1;
      }
      const s1 = face[1];
      const o1 = s1 * 3;
      const d1x = normals[o1], d1y = normals[o1 + 1], d1z = normals[o1 + 2];
      if ((d1x !== 0 || d1y !== 0 || d1z !== 0) && d1x * ux + d1y * uy + d1z * uz <= 0) {
        if (!badSlots) badSlots = new Uint8Array(slotCount);
        badSlots[s1] = 1;
      }
      const s2 = face[2];
      const o2 = s2 * 3;
      const d2x = normals[o2], d2y = normals[o2 + 1], d2z = normals[o2 + 2];
      if ((d2x !== 0 || d2y !== 0 || d2z !== 0) && d2x * ux + d2y * uy + d2z * uz <= 0) {
        if (!badSlots) badSlots = new Uint8Array(slotCount);
        badSlots[s2] = 1;
      }
    }
  }
  if (badSlots) {
    const slotUniqueNormals = new Map<number, Vec3[]>();
    for (let f = 0; f < faceCount; f += 1) {
      const fOff = f * 3;
      const ux = faceNormals[fOff], uy = faceNormals[fOff + 1], uz = faceNormals[fOff + 2];
      if (ux === 0 && uy === 0 && uz === 0) continue;
      const face = faces[f];
      const s0 = slot ? slot[face[0]] : face[0];
      if (badSlots[s0]) addUniqueSlotNormal(slotUniqueNormals, s0, ux, uy, uz);
      const s1 = slot ? slot[face[1]] : face[1];
      if (badSlots[s1]) addUniqueSlotNormal(slotUniqueNormals, s1, ux, uy, uz);
      const s2 = slot ? slot[face[2]] : face[2];
      if (badSlots[s2]) addUniqueSlotNormal(slotUniqueNormals, s2, ux, uy, uz);
    }
    resolveAcuteCornerNormals(slotUniqueNormals, normals);
  }
  const vertices: Vec3[] = new Array(vertCount);
  if (slot) {
    for (let index = 0; index < vertCount; index += 1) {
      const v = verts[index];
      const off = slot[index] * 3;
      const dx = normals[off], dy = normals[off + 1], dz = normals[off + 2];
      vertices[index] = dx === 0 && dy === 0 && dz === 0
        ? v
        : [v[0] + dx * distance, v[1] + dy * distance, v[2] + dz * distance];
    }
  } else {
    for (let index = 0; index < vertCount; index += 1) {
      const v = verts[index];
      const off = index * 3;
      const dx = normals[off], dy = normals[off + 1], dz = normals[off + 2];
      vertices[index] = dx === 0 && dy === 0 && dz === 0
        ? v
        : [v[0] + dx * distance, v[1] + dy * distance, v[2] + dz * distance];
    }
  }
  return { ...data, vertices };
}

/**
 * A cutter whose walls were not scaled out (see wallWidenedCutters), built as a solid and pushed out along its walls. It
 * is built as a solid first, which joins the corners the mesh shares, and widened on that: joining by position would tear
 * a mesh whose corners differ in the last digits. It is the shape as it was, without the vertical padding, that is
 * widened: the walls moving out already do that at its ends, and both together would stand a hair too far proud for the
 * kernel to fold the step away again (#1133). Null where it does not apply or the kernel refuses the widened mesh; the
 * caller owns the solid.
 */
function widenedCutter(runtime: ManifoldToplevel | null, padded: WorkplaneShape): { data: MeshData; solid: ManifoldSolid } | null {
  const original = wallWidenedCutters.get(padded);
  if (!runtime || !original) return null;
  const created: ManifoldSolid[] = [];
  try {
    const data = meshForShape(original);
    // A building part from the body the kernel joined, as the part itself is cut (archPartManifold), so both agree.
    const joined = original.kind === "archPart" ? archPartManifold(runtime, original, created) : null;
    const plain = joined ?? manifoldFromMeshData(runtime, data);
    if (!joined) created.push(plain);
    if (plain.status() !== "NoError" || plain.numTri() < 1) return null;
    const mesh = plain.getMesh();
    let wide: MeshData;
    try {
      const vertices: Vec3[] = [];
      for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) vertices.push([mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]]);
      const faces: [number, number, number][] = [];
      for (let i = 0; i + 2 < mesh.triVerts.length; i += 3) faces.push([mesh.triVerts[i], mesh.triVerts[i + 1], mesh.triVerts[i + 2]]);
      wide = widenedCutterMesh({ ...data, vertices, faces }, CUTTER_LATERAL_PADDING, false);
    } finally {
      disposeManifold(mesh);
    }
    const solid = manifoldFromMeshData(runtime, wide);
    if (solid.status() !== "NoError" || solid.numTri() < 1) {
      disposeManifold(solid);
      return null;
    }
    // Widening multi-shell cutters that touch or overlap (pinch corners/edges, touching faces, overlapping group parts)
    // makes their shells interpenetrate slightly; join them only when shells actually touch/overlap so disjoint multi-shell
    // cutters (such as multi-letter text holes or disjoint cylinder groups) keep their un-unioned widened mesh and exact
    // triangle order, while keeping inverted loose shells intact (#1781).
    try {
      const parts = solid.decompose();
      for (const part of parts) {
        if (part !== solid) created.push(part);
      }
      if (parts.length > 1) {
        const bodies = parts.filter((part) => hasThickness(part) && part.volume() > 0);
        if (bodies.length > 1) {
          const boxes = bodies.map((body) => body.boundingBox()).sort((a, b) => a.min[0] - b.min[0]);
          let anyBoxOverlaps = false;
          for (let i = 0; i < boxes.length && !anyBoxOverlaps; i += 1) {
            const a = boxes[i];
            for (let j = i + 1; j < boxes.length; j += 1) {
              const b = boxes[j];
              if (b.min[0] > a.max[0] + 1e-5) break;
              if (a.min[1] <= b.max[1] + 1e-5 && b.min[1] <= a.max[1] + 1e-5
                && a.min[2] <= b.max[2] + 1e-5 && b.min[2] <= a.max[2] + 1e-5) {
                anyBoxOverlaps = true;
                break;
              }
            }
          }
          if (anyBoxOverlaps) {
            const normalized = unionSplitManifoldComponents(runtime, solid);
            const joined = normalized.solid;
            for (const item of normalized.created) {
              if (item !== joined) created.push(item);
            }
            if (joined && joined !== solid) {
              try {
                let takeJoined = false;
                if (joined.status() === "NoError" && joined.numTri() > 0) {
                  const solidVol = solid.volume();
                  const joinedVol = joined.volume();
                  if (joinedVol <= solidVol + 1e-9) {
                    takeJoined = solidVol - joinedVol > Math.abs(solidVol) * 1e-9;
                    if (!takeJoined) {
                      const joinedParts = joined.decompose();
                      for (const part of joinedParts) {
                        if (part !== joined) created.push(part);
                      }
                      const joinedBodies = joinedParts.filter((part) => hasThickness(part) && part.volume() > 0).length;
                      takeJoined = joinedBodies < bodies.length;
                    }
                  }
                }
                if (takeJoined) {
                  const joinedMesh = joined.getMesh();
                  let joinedData: MeshData;
                  try {
                    joinedData = manifoldMeshToMeshData(joinedMesh, data.name);
                  } finally {
                    disposeManifold(joinedMesh);
                  }
                  created.push(solid);
                  return { data: joinedData, solid: joined };
                }
                created.push(joined);
              } catch (error) {
                created.push(joined);
                throw error;
              }
            }
          }
        }
      }
      return { data: wide, solid };
    } catch (error) {
      if (!created.includes(solid)) created.push(solid);
      throw error;
    }
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return null;
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

/** The mesh of a padded cutter: widened where widenedCutter applies, else as the padded shape gives it. */
function cutterMeshData(runtime: ManifoldToplevel | null, padded: WorkplaneShape): MeshData {
  const wide = widenedCutter(runtime, padded);
  if (!wide) return meshForShape(padded);
  disposeManifold(wide.solid);
  return wide.data;
}

/**
 * Parametric shapes whose geometry ignores or snaps `width`/`depth`/`height` (bearing, pulley, Gridfinity, fixed-height
 * SKÅDIS parts) or crosses discrete split/slot thresholds on +0.002 mm (SKÅDIS boards/parts). Mutating their box
 * dimensions before mesh generation either shifts a fixed-height mesh down by -CUTTER_PADDING without growing it
 * (leaving a 0.001 mm top skin on flush cuts) or flips split piece counts. They are built at their drawn dimensions and
 * padded symmetrically on their built local mesh instead.
 */
function padsByMeshExtent(shape: WorkplaneShape): boolean {
  return shape.kind === "bearing"
    || shape.kind === "egg"
    || shape.kind === "pulley"
    || shape.kind === "gridfinity"
    || shape.kind === "skadis"
    || shape.kind === "braille";
}

/** Round from above, as a cylinder is; an egg in halves is two bodies side by side. */
function isWholeEgg(shape: WorkplaneShape) {
  return shape.kind === "egg" && !eggHasHalves(shape);
}

function paddedCutterShapeBase(shape: WorkplaneShape): WorkplaneShape {
  if (padsByMeshExtent(shape)) {
    const padZ = shape.kind === "skadis" && (!shape.skadisPart || shape.skadisPart === "board") ? CUTTER_PADDING : 0;
    return markCutterMeshPad({ ...shape }, CUTTER_PADDING, padZ);
  }
  // The hole sticks out a hair at both ends, so one that ends flush with a face leaves no skin.
  const height = shape.height + CUTTER_PADDING * 2;
  // Its width and depth stay as typed but for a thousandth of a millimetre: padding them by 0.05 cut a
  // 7.9 mm hole at 8.0 (#254), none at all left a hole that touches a wall along a line cutting a slab
  // out of it. A thousandth keeps the size and breaks that touch.
  // It is a scale round the middle, which only widens a simple shape all round. An imported, sketched or grouped
  // cutter is scaled as a whole, so both walls of a strip far from its middle move the same way: a copy set to hole
  // then left a thin wall of the part standing (#607). Those keep their width and depth exactly.
  const lateral = widensEvenlyWhenScaled(shape) ? CUTTER_LATERAL_PADDING : 0;
  const baseWidth = shapeWidth(shape);
  const baseDepth = shapeDepth(shape);
  const width = baseWidth + lateral * 2;
  const depth = baseDepth + lateral * 2;
  const safeHeight = Math.max(MIN_SHAPE_DIMENSION, shape.height);
  const coneBase = shape.baseRadius ?? baseWidth / 2;
  const coneTopRadius = shape.kind === "cone" && lateral > 0 && (shape.topRadius ?? 0) > coneBase
    ? (() => {
      // Extending `height` by +/-CUTTER_PADDING shifts an inverted cone's top rim inward along its slope unless
      // `topRadius` also grows by `slope * CUTTER_PADDING + lateral` (and preserves Z clearance on oval cones).
      const paddedTop = shape.topRadius! + lateral + ((shape.topRadius! - coneBase) / safeHeight) * CUTTER_PADDING;
      const zScale = baseDepth / Math.max(0.001, baseWidth);
      const paddedTopZ = shape.topRadius! * zScale + lateral + (((shape.topRadius! - coneBase) * zScale) / safeHeight) * CUTTER_PADDING;
      return Math.max(paddedTop, paddedTopZ * (width / Math.max(0.001, depth)));
    })()
    : shape.topRadius;
  const pyramidTopWidth = shape.kind === "pyramid" && lateral > 0 && (shape.topWidth ?? 0) > baseWidth
    ? shape.topWidth! + lateral * 2 + ((shape.topWidth! - baseWidth) / safeHeight) * CUTTER_PADDING
    : shape.topWidth;
  const pyramidTopDepth = shape.kind === "pyramid" && lateral > 0 && (shape.topDepth ?? 0) > baseDepth
    ? shape.topDepth! + lateral * 2 + ((shape.topDepth! - baseDepth) / safeHeight) * CUTTER_PADDING
    : shape.topDepth;
  return {
    ...shape,
    width,
    depth,
    height,
    size: Math.max(width, depth),
    elevation: (shape.elevation ?? 0) - CUTTER_PADDING,
    baseRadius: shape.baseRadius ? shape.baseRadius + lateral : shape.baseRadius,
    ...(shape.kind === "cone" && coneTopRadius !== shape.topRadius ? { topRadius: coneTopRadius } : {}),
    ...(shape.kind === "pyramid" && pyramidTopWidth !== shape.topWidth ? { topWidth: pyramidTopWidth } : {}),
    ...(shape.kind === "pyramid" && pyramidTopDepth !== shape.topDepth ? { topDepth: pyramidTopDepth } : {}),
  };
}

/**
 * Hollow or concave parametric kinds whose inner walls shift inwards under box-scaling around the origin,
 * leaving flush-copy skins unless widened along their surface normals (GP26-04 / GP27-03 / GP28-01).
 */
const WALL_WIDENED_PARAMETRIC_KINDS: ReadonlySet<WorkplaneShape["kind"]> = new Set([
  "tube",
  "ring",
  "counterbore",
  "doubleCountersink",
  "pictureFrame",
  "lithophane",
  "lithophaneStand",
  "windowFrame",
  "gratingPlatform",
  "cove",
  "profileBar",
  "corrugatedSheet",
  "gemstone",
  "crescent",
  "arrow",
  "torus",
  "bentTube",
  "brick",
  "archPart",
  "hinge",
  "patties",
  "cagedLadder",
  "entryStairs",
  "marbleTrack",
  "latticeTower",
  "panelScale",
  "tyre",
  "rim",
  "vase",
  "spring",
  "snapFit",
  "latch",
  "curvedCone",
  "shapedCylinder",
  "thread",
  "pipeClamp",
  "pipeFitting",
]);

/**
 * A shape of its own outline - not an imported mesh, a sketch body, a text, a group of parts, a hollow or concave
 * parametric kind, or a tapered/flared parametric shape - or a convex imported mesh whose AABB centre lies strictly
 * inside it, such as a box with a fillet. A filleted hole flush with a wall got no widening and left a skin of no
 * thickness on that wall (#928).
 */
function widensEvenlyWhenScaled(shape: WorkplaneShape) {
  if (shape.groupedShapes?.length || shape.kind === "text") return false;
  if (!shape.importedMesh && !shape.sketchProfile) {
    if (WALL_WIDENED_PARAMETRIC_KINDS.has(shape.kind)) return false;
    if (shapeHasTaper(shape) || Boolean(shapeFlare(shape))) return false;
    return true;
  }
  return !!shape.importedMesh && meshConvexContainsBoxCenter(shape.importedMesh.positions);
}

function brushFromShape(shape: WorkplaneShape, cutter = false) {
  const brush = new Brush(geometryFromMeshData(cutter ? cutterMeshData(loadedManifoldRuntime(), paddedCutterShape(shape)) : meshForShape(shape)));
  brush.updateMatrixWorld(true);
  return brush;
}

function positiveCuboid(cuboid: Cuboid) {
  return cuboid.maxX - cuboid.minX > 0.01 && cuboid.maxY - cuboid.minY > 0.01 && cuboid.maxZ - cuboid.minZ > 0.01;
}

function subtractCuboid(source: Cuboid, cutter: Cuboid): Cuboid[] {
  const overlap = {
    minX: Math.max(source.minX, cutter.minX),
    maxX: Math.min(source.maxX, cutter.maxX),
    minY: Math.max(source.minY, cutter.minY),
    maxY: Math.min(source.maxY, cutter.maxY),
    minZ: Math.max(source.minZ, cutter.minZ),
    maxZ: Math.min(source.maxZ, cutter.maxZ),
  };

  if (!positiveCuboid(overlap)) {
    return [source];
  }

  return [
    { ...source, maxX: overlap.minX },
    { ...source, minX: overlap.maxX },
    { minX: overlap.minX, maxX: overlap.maxX, minY: source.minY, maxY: source.maxY, minZ: source.minZ, maxZ: overlap.minZ },
    { minX: overlap.minX, maxX: overlap.maxX, minY: source.minY, maxY: source.maxY, minZ: overlap.maxZ, maxZ: source.maxZ },
    { minX: overlap.minX, maxX: overlap.maxX, minY: source.minY, maxY: overlap.minY, minZ: overlap.minZ, maxZ: overlap.maxZ },
    { minX: overlap.minX, maxX: overlap.maxX, minY: overlap.maxY, maxY: source.maxY, minZ: overlap.minZ, maxZ: overlap.maxZ },
  ].filter(positiveCuboid);
}

function cuboidsOverlap(a: Cuboid, b: Cuboid) {
  return (
    Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 0.01 &&
    Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) > 0.01 &&
    Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 0.01
  );
}

function shapeHasMesh(shape: WorkplaneShape): boolean {
  return shape.importedMesh ? shape.importedMesh.positions.length >= 9 : meshForShape(shape).faces.length > 0;
}

/**
 * Whether the box round a cutter reaches into the box round a body: a quick no for bodies that stand apart or only touch.
 * Unlike hasSolidHoleOverlap it lets a layer thinner than 0.01 mm count, which a cut does take away.
 */
export function cutterReachesBody(body: WorkplaneShape, cutter: WorkplaneShape) {
  if (!shapeHasMesh(body) || !shapeHasMesh(cutter)) return false;
  // A body wrapped round a cylinder has the whole cylinder's box, unturned: a part behind an arc counted, one at a turned oval did not.
  const boxOf = (shape: WorkplaneShape) => (shape.cylinderWrap ? boundsForShapesOfVertices([shape]) : meshAabb(shape));
  const a = boxOf(body);
  const b = boxOf(cutter);
  const reach = 1e-4;
  return Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > reach
    && Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) > reach
    && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > reach;
}

function hasSolidHoleOverlap(solids: WorkplaneShape[], holes: WorkplaneShape[]) {
  const solidBounds = solids.filter((solid) => meshForShape(solid).faces.length > 0).map(meshAabb);
  const holeBounds = holes.filter((hole) => meshForShape(hole).faces.length > 0).map((hole) => meshAabb(paddedCutterShape(hole)));
  return solidBounds.some((solid) => holeBounds.some((hole) => cuboidsOverlap(solid, hole)));
}

function pointInsideCuboid(point: Vec3, cuboid: Cuboid, inset = -POINT_TOLERANCE) {
  const minX = cuboid.minX + inset;
  const maxX = cuboid.maxX - inset;
  const minY = cuboid.minY + inset;
  const maxY = cuboid.maxY - inset;
  const minZ = cuboid.minZ + inset;
  const maxZ = cuboid.maxZ - inset;
  return (
    minX <= maxX &&
    minY <= maxY &&
    minZ <= maxZ &&
    point[0] >= minX &&
    point[0] <= maxX &&
    point[1] >= minY &&
    point[1] <= maxY &&
    point[2] >= minZ &&
    point[2] <= maxZ
  );
}

/*

 * The box round a mesh or group cutter, kept per shape object. The checks below ask
 * for it once per sampled point, and for a group the mesh is rebuilt from its
 * children on every ask - three grouped threads against a 15,000-triangle import
 * meant minutes on the main thread, the page "unresponsive" (#214). Shapes are
 * never changed in place, so the box stays right for as long as the object lives.
 */
const holeShapeBoundsCache = new WeakMap<WorkplaneShape, Cuboid>();

function holeShapeBounds(shape: WorkplaneShape): Cuboid {
  const cached = holeShapeBoundsCache.get(shape);
  if (cached) return cached;
  const bounds = meshAabb(shape);
  holeShapeBoundsCache.set(shape, bounds);
  return bounds;
}

/**
 * The turn that takes a point back into a cutter's own axes, kept per shape object like the box above: the check
 * below asks once per triangle of the body and per cutter, and built the same matrix each time.
 */
const holeShapeInverseRotationCache = new WeakMap<WorkplaneShape, THREE.Matrix4>();

function holeShapeInverseRotation(shape: WorkplaneShape) {
  const cached = holeShapeInverseRotationCache.get(shape);
  if (cached) return cached;
  const inverse = new THREE.Matrix4()
    .makeRotationFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(shape.rotationX ?? 0),
        THREE.MathUtils.degToRad(shape.rotation),
        THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
        "XYZ",
      ),
    )
    .invert();
  holeShapeInverseRotationCache.set(shape, inverse);
  return inverse;
}

/** One vector for every ask: nothing below keeps it or asks again while it is in use. */
const holeShapeLocalPoint = new THREE.Vector3();

/**
 * A point of a box frame's bars or of a cylinder's slice, in the shape's own frame (`local` about its middle, `localY` up
 * from its bottom): the frame is solid where at most one of the three coordinates is inside the opening, the slice where
 * the point is inside the cylinder and its angle, from twelve o'clock (-z) clockwise, is within the slice.
 */
function pointInsidePartialHole(shape: WorkplaneShape, local: THREE.Vector3, localY: number, strictInterior: boolean) {
  const inset = strictInterior ? CUTTER_RESIDUAL_INSET : -POINT_TOLERANCE;
  const halfWidth = shapeWidth(shape) / 2;
  const halfDepth = shapeDepth(shape) / 2;
  const yInset = strictInterior ? Math.min(inset, shape.height * 0.25) : inset;
  if (localY <= yInset || localY >= shape.height - yInset) return false;
  const frame = shapeBoxFrame(shape);
  if (frame) {
    const xInset = strictInterior ? Math.min(inset, halfWidth * 0.25) : inset;
    const zInset = strictInterior ? Math.min(inset, halfDepth * 0.25) : inset;
    if (Math.abs(local.x) >= halfWidth - xInset || Math.abs(local.z) >= halfDepth - zInset) return false;
    // A Rounded box's corners: outside the arc there is nothing.
    const corner = [{ sx: -1, sz: -1 }, { sx: 1, sz: -1 }, { sx: 1, sz: 1 }, { sx: -1, sz: 1 }].findIndex(({ sx, sz }) => Math.sign(local.x) === sx && Math.sign(local.z) === sz);
    const radius = corner >= 0 ? frame.radii?.[corner] ?? 0 : 0;
    if (radius > 0) {
      const dx = Math.abs(local.x) - (halfWidth - radius);
      const dz = Math.abs(local.z) - (halfDepth - radius);
      if (dx > 0 && dz > 0 && Math.hypot(dx, dz) >= radius - Math.min(xInset, zInset)) return false;
    }
    const inX = Math.abs(local.x) < frame.x / 2;
    const inUp = Math.abs(localY - shape.height / 2) < frame.z / 2;
    const inZ = Math.abs(local.z) < frame.y / 2;
    // The opening from above leaves a sliver in a corner it rounds.
    const innerRadius = corner >= 0 ? frame.innerRadii?.[corner] ?? 0 : 0;
    const sliver = innerRadius > 0 && Math.hypot(Math.max(0, Math.abs(local.x) - (frame.x / 2 - innerRadius)), Math.max(0, Math.abs(local.z) - (frame.y / 2 - innerRadius))) > innerRadius;
    return !((inX && inZ && !sliver) || (inX && inUp) || (inZ && inUp));
  }
  const slice = shapeCylinderSlice(shape);
  const nx = local.x / Math.max(POINT_TOLERANCE, halfWidth - (strictInterior ? Math.min(inset, halfWidth * 0.25) : inset));
  const nz = local.z / Math.max(POINT_TOLERANCE, halfDepth - (strictInterior ? Math.min(inset, halfDepth * 0.25) : inset));
  if (nx * nx + nz * nz > 1) return false;
  const angle = ((Math.atan2(local.x, -local.z) + 2 * Math.PI) % (2 * Math.PI)) * (180 / Math.PI);
  return angle <= (slice ?? 360) + (strictInterior ? -0.5 : 0.5);
}

function pointInsideHoleShape(point: Vec3, shape: WorkplaneShape, strictInterior = false) {
  if (shape.importedMesh || shape.groupedShapes?.length) {
    return pointInsideCuboid(point, holeShapeBounds(shape), strictInterior ? CUTTER_RESIDUAL_INSET : -POINT_TOLERANCE);
  }

  const centerY = shape.height / 2;
  const local = holeShapeLocalPoint
    .set(point[0] - shape.x, point[1] - (shape.elevation ?? 0) - centerY, point[2] - shape.z)
    .applyMatrix4(holeShapeInverseRotation(shape));
  // The shape is built turned, then mirrored (primitiveTransformMatrix), so the point is mirrored back after the turn.
  local.x *= mirrorSign(shape.mirrorX);
  local.y *= mirrorSign(shape.mirrorY);
  local.z *= mirrorSign(shape.mirrorZ);
  const localY = local.y + centerY;
  if (shapeBoxFrame(shape) || shapeCylinderSlice(shape) !== undefined) return pointInsidePartialHole(shape, local, localY, strictInterior);
  // A flare (shapeFlare.ts) widens the hole near its foot and top: as far out as it reaches at this height.
  const flareReach = shapeFlareReachAt(shape, localY);
  let halfWidth = shapeWidth(shape) / 2 + flareReach;
  let halfDepth = shapeDepth(shape) / 2 + flareReach;
  if ((shape.kind === "tube" || shape.kind === "ring") && (shape.bellCut || tubeHasActiveBell(shape))) {
    const profile = shape.bellCut
      ? tubeBellAxialProfiles(shape.height, { kind: "cut", cut: shape.bellCut }).outer
      : tubeBellAxialProfiles(shape.height, { kind: "bell", plan: tubeBellPlan(shape) }).outer;
    const r = evalAxialProfileRadius(profile, localY);
    halfWidth = r;
    halfDepth = r;
  }
  if (strictInterior) {
    const yInset = Math.min(CUTTER_RESIDUAL_INSET, shape.height * 0.25);
    const xInset = Math.min(CUTTER_RESIDUAL_INSET, halfWidth * 0.25);
    const zInset = Math.min(CUTTER_RESIDUAL_INSET, halfDepth * 0.25);
    const innerHalfWidth = halfWidth - xInset;
    const innerHalfDepth = halfDepth - zInset;
    if (innerHalfWidth <= 0 || innerHalfDepth <= 0 || localY <= yInset || localY >= shape.height - yInset) {
      return false;
    }

    const isRoundTube = isWholeEgg(shape) || (shape.kind === "tube" || shape.kind === "ring") && tubeProfilesOf(shape).profile === "round";
    if (shape.kind === "cylinder" || shape.kind === "ellipse" || shape.kind === "sphere" || shape.kind === "halfSphere" || shape.kind === "paraboloid" || shape.kind === "curvedCone" || shape.kind === "head" || shape.kind === "cone" || shape.kind === "torus" || isRoundTube) {
      const nx = local.x / Math.max(POINT_TOLERANCE, innerHalfWidth);
      const nz = local.z / Math.max(POINT_TOLERANCE, innerHalfDepth);
      return nx * nx + nz * nz < 1;
    }

    return Math.abs(local.x) < innerHalfWidth && Math.abs(local.z) < innerHalfDepth;
  }

  const insideHeight = localY >= -POINT_TOLERANCE && localY <= shape.height + POINT_TOLERANCE;
  if (!insideHeight) {
    // A drill point reaches below the bottom (Discussion #621). The strict test above leaves it out, so a face on
    // its cone is never counted as a piece left inside the hole.
    return localY < 0 && pointInDrillPoint(shape, local.x, localY, local.z, POINT_TOLERANCE);
  }

  const isRoundTube = isWholeEgg(shape) || (shape.kind === "tube" || shape.kind === "ring") && tubeProfilesOf(shape).profile === "round";
  if (shape.kind === "cylinder" || shape.kind === "ellipse" || shape.kind === "sphere" || shape.kind === "halfSphere" || shape.kind === "paraboloid" || shape.kind === "curvedCone" || shape.kind === "head" || shape.kind === "cone" || shape.kind === "torus" || isRoundTube) {
    const nx = local.x / Math.max(POINT_TOLERANCE, halfWidth);
    const nz = local.z / Math.max(POINT_TOLERANCE, halfDepth);
    return nx * nx + nz * nz <= 1.0001;
  }

  return Math.abs(local.x) <= halfWidth + POINT_TOLERANCE && Math.abs(local.z) <= halfDepth + POINT_TOLERANCE;
}

function triangleCentroid([a, b, c]: Vec3[]): Vec3 {
  return [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
}

function triangleAabb([a, b, c]: Vec3[]): Cuboid {
  return {
    minX: Math.min(a[0], b[0], c[0]),
    maxX: Math.max(a[0], b[0], c[0]),
    minY: Math.min(a[1], b[1], c[1]),
    maxY: Math.max(a[1], b[1], c[1]),
    minZ: Math.min(a[2], b[2], c[2]),
    maxZ: Math.max(a[2], b[2], c[2]),
  };
}

function cuboidsTouch(a: Cuboid, b: Cuboid, tolerance = 0.0001) {
  return (
    Math.min(a.maxX, b.maxX) + tolerance >= Math.max(a.minX, b.minX) &&
    Math.min(a.maxY, b.maxY) + tolerance >= Math.max(a.minY, b.minY) &&
    Math.min(a.maxZ, b.maxZ) + tolerance >= Math.max(a.minZ, b.minZ)
  );
}

function triangleTouchesHoleShape(triangle: Vec3[], hole: WorkplaneShape, holeBounds: Cuboid) {
  const bounds = triangleAabb(triangle);
  if (!cuboidsTouch(bounds, holeBounds)) {
    return false;
  }

  const [a, b, c] = triangle;
  const samples = [a, b, c, triangleCentroid(triangle), midpoint(a, b), midpoint(b, c), midpoint(c, a)];
  if (samples.some((point) => pointInsideHoleShape(point, hole))) {
    return true;
  }

  // Imported STLs are often open triangle soups. A cutter can cross a small triangle
  // without catching any sampled point, so tiny overlapping triangles are clipped too.
  const triangleSpan = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, bounds.maxZ - bounds.minZ);
  const cutterSpan = Math.max(holeBounds.maxX - holeBounds.minX, holeBounds.maxY - holeBounds.minY, holeBounds.maxZ - holeBounds.minZ);
  return triangleSpan <= cutterSpan * 0.35;
}

function cutterTouchedTriangleCount(mesh: MeshData, cutters: WorkplaneShape[]) {
  const cutterInfo = cutters.map((cutter) => ({ shape: cutter, bounds: meshAabb(cutter) }));
  return mesh.faces.reduce((total, [ai, bi, ci]) => {
    const triangle = [mesh.vertices[ai], mesh.vertices[bi], mesh.vertices[ci]];
    return total + (cutterInfo.some((cutter) => triangleTouchesHoleShape(triangle, cutter.shape, cutter.bounds)) ? 1 : 0);
  }, 0);
}

/** A box with a rounded radius: only older files carry one, and it is drawn round (RoundedBoxGeometry), not as a cuboid. */
function isRoundedLegacyBox(shape: WorkplaneShape) {
  return shape.kind === "box" && (shape.radius ?? 0) > 0;
}

function isAxisAlignedBoxCutter(shape: WorkplaneShape) {
  const rotation = Math.abs(normalizeDegrees(shape.rotation));
  const rotationX = Math.abs(normalizeDegrees(shape.rotationX ?? 0));
  const rotationZ = Math.abs(normalizeDegrees(shape.rotationZ ?? 0));
  const straightY = rotation < 0.001 || Math.abs(rotation - 180) < 0.001 || Math.abs(rotation - 360) < 0.001;
  const straightX = rotationX < 0.001 || Math.abs(rotationX - 180) < 0.001 || Math.abs(rotationX - 360) < 0.001;
  const straightZ = rotationZ < 0.001 || Math.abs(rotationZ - 180) < 0.001 || Math.abs(rotationZ - 360) < 0.001;
  // A tapered, twisted or leaning box is no longer a box: the fast paths that
  // treat it as one dropped the deformation when grouping (Eichhornkobel,
  // forum, 27.09.2026).
  // A box hole with corner relief (Discussion #2296) is no cuboid either, nor is a box with a rounded radius.
  // Nor is a flared box (shapeFlare.ts).
  return shape.kind === "box" && straightX && straightY && straightZ && !shapeHasShapeDeform(shape) && shapeCornerReliefDiameter(shape) === 0 && !isRoundedLegacyBox(shape) && !shapeBoxFrame(shape) && !shapeFlare(shape);
}

function cuboidsToMesh(name: string, cuboids: Cuboid[], centerX: number, centerZ: number, baseY = 0): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];

  const uniqueSorted = (values: number[]) =>
    values
      .slice()
      .sort((a, b) => a - b)
      .filter((value, index, sorted) => index === 0 || Math.abs(value - sorted[index - 1]) > 0.0001);

  const xs = uniqueSorted(cuboids.flatMap((cuboid) => [cuboid.minX, cuboid.maxX]));
  const ys = uniqueSorted(cuboids.flatMap((cuboid) => [cuboid.minY, cuboid.maxY]));
  const zs = uniqueSorted(cuboids.flatMap((cuboid) => [cuboid.minZ, cuboid.maxZ]));
  const filled = new Set<string>();
  const cellKey = (x: number, y: number, z: number) => `${x}:${y}:${z}`;

  for (let xi = 0; xi < xs.length - 1; xi += 1) {
    for (let yi = 0; yi < ys.length - 1; yi += 1) {
      for (let zi = 0; zi < zs.length - 1; zi += 1) {
        const cx = (xs[xi] + xs[xi + 1]) / 2;
        const cy = (ys[yi] + ys[yi + 1]) / 2;
        const cz = (zs[zi] + zs[zi + 1]) / 2;
        const inside = cuboids.some(
          (cuboid) =>
            cx > cuboid.minX + 0.0001 &&
            cx < cuboid.maxX - 0.0001 &&
            cy > cuboid.minY + 0.0001 &&
            cy < cuboid.maxY - 0.0001 &&
            cz > cuboid.minZ + 0.0001 &&
            cz < cuboid.maxZ - 0.0001,
        );
        if (inside) {
          filled.add(cellKey(xi, yi, zi));
        }
      }
    }
  }

  const isFilled = (x: number, y: number, z: number) => filled.has(cellKey(x, y, z));
  const addQuad = (points: Vec3[]) => {
    const offset = vertices.length;
    vertices.push(...points);
    faces.push([offset, offset + 1, offset + 2], [offset, offset + 2, offset + 3]);
  };

  for (let xi = 0; xi < xs.length - 1; xi += 1) {
    for (let yi = 0; yi < ys.length - 1; yi += 1) {
      for (let zi = 0; zi < zs.length - 1; zi += 1) {
        if (!isFilled(xi, yi, zi)) {
          continue;
        }

        const x0 = xs[xi] - centerX;
        const x1 = xs[xi + 1] - centerX;
        const y0 = ys[yi] - baseY;
        const y1 = ys[yi + 1] - baseY;
        const z0 = zs[zi] - centerZ;
        const z1 = zs[zi + 1] - centerZ;

        if (!isFilled(xi - 1, yi, zi)) addQuad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
        if (!isFilled(xi + 1, yi, zi)) addQuad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]);
        if (!isFilled(xi, yi - 1, zi)) addQuad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
        if (!isFilled(xi, yi + 1, zi)) addQuad([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]);
        if (!isFilled(xi, yi, zi - 1)) addQuad([[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]);
        if (!isFilled(xi, yi, zi + 1)) addQuad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
      }
    }
  }

  return { name, vertices, faces };
}

function booleanMeshShape(selection: WorkplaneShape[], groupChildren?: WorkplaneShape[]): WorkplaneShape | null {
  const solids = selection.filter((shape) => !shape.hole && !shape.locked);
  const holes = selection.filter((shape) => shape.hole);
  if (solids.length === 0 || holes.length === 0) {
    return null;
  }

  try {
    const activeSolids = solids.filter((solid) => meshForShape(solid).faces.length > 0);
    if (activeSolids.length === 0) {
      return null;
    }
    const activeHoles = holes.filter((hole) => meshForShape(hole).faces.length > 0);
    const sourceTriangleCount = activeSolids.reduce((total, solid) => total + meshForShape(solid).faces.length, 0);
    const overlappingCut = hasSolidHoleOverlap(activeSolids, activeHoles);
    const evaluator = new Evaluator();
    evaluator.useGroups = false;
    evaluator.attributes = ["position", "normal"];
    let result = brushFromShape(activeSolids[0]);

    activeSolids.slice(1).forEach((solid) => {
      result = evaluator.evaluate(result, brushFromShape(solid), ADDITION);
    });

    activeHoles.forEach((hole) => {
      result = evaluator.evaluate(result, brushFromShape(hole, true), SUBTRACTION);
    });

    const resultPositions = positionsFromGeometryDrawRange(result.geometry);
    const groupBounds = boundsForPositions(resultPositions);
    if (!groupBounds) {
      return null;
    }

    const centerX = (groupBounds.minX + groupBounds.maxX) / 2;
    const centerZ = (groupBounds.minZ + groupBounds.maxZ) / 2;
    const minY = groupBounds.minY;
    const rawWidth = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxX - groupBounds.minX);
    const rawHeight = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxY - groupBounds.minY);
    const rawDepth = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxZ - groupBounds.minZ);
    const width = cleanModelDimension(rawWidth);
    const height = cleanModelDimension(rawHeight);
    const depth = cleanModelDimension(rawDepth);
    const positions: number[] = [];

    for (let i = 0; i < resultPositions.length; i += 3) {
      positions.push(resultPositions[i] - centerX, resultPositions[i + 1] - minY, resultPositions[i + 2] - centerZ);
    }

    const firstSolid = solids[0];
    const finish = sharedSolidFinish(groupChildren ?? solids);
    const nextTriangleCount = Math.floor(positions.length / 9);
    if (overlappingCut && Math.abs(nextTriangleCount - sourceTriangleCount) <= 1) {
      return null;
    }

    return {
      id: createLocalId("grouped-boolean"),
      name: "Group",
      kind: "mesh",
      color: firstSolid.color,
      ...(finish ? { finish } : {}),
      x: centerX,
      z: centerZ,
      elevation: minY,
      size: Math.max(width, depth),
      width,
      depth,
      height,
      rotation: 0,
      importedMesh: {
        positions,
        baseWidth: rawWidth,
        baseDepth: rawDepth,
        baseHeight: rawHeight,
        triangleCount: nextTriangleCount,
        sourceFormat: "json",
      },
      groupedBaseWidth: width,
      groupedBaseDepth: depth,
      groupedBaseHeight: height,
      groupedShapes: (groupChildren ?? selection).map((shape) => cloneAsGroupChild(shape, centerX, centerZ, minY)),
      locked: false,
      hidden: false,
    };
  } catch {
    return null;
  }
}

function resultGeometryToMeshShape(
  selection: WorkplaneShape[],
  solids: WorkplaneShape[],
  geometry: THREE.BufferGeometry,
  idPrefix: string,
  groupChildren?: WorkplaneShape[],
): WorkplaneShape | null {
  const resultPositions = positionsFromGeometryDrawRange(geometry);
  const groupBounds = boundsForPositions(resultPositions);
  if (!groupBounds) {
    return null;
  }

  const centerX = (groupBounds.minX + groupBounds.maxX) / 2;
  const centerZ = (groupBounds.minZ + groupBounds.maxZ) / 2;
  const minY = groupBounds.minY;
  const rawWidth = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxX - groupBounds.minX);
  const rawHeight = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxY - groupBounds.minY);
  const rawDepth = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxZ - groupBounds.minZ);
  const width = cleanModelDimension(rawWidth);
  const height = cleanModelDimension(rawHeight);
  const depth = cleanModelDimension(rawDepth);
  const positions: number[] = [];

  for (let i = 0; i < resultPositions.length; i += 3) {
    positions.push(resultPositions[i] - centerX, resultPositions[i + 1] - minY, resultPositions[i + 2] - centerZ);
  }

  const firstSolid = solids[0];
  const finish = sharedSolidFinish(groupChildren ?? solids);

  return {
    id: createLocalId(idPrefix),
    name: "Group",
    kind: "mesh",
    color: firstSolid.color,
    ...(finish ? { finish } : {}),
    x: centerX,
    z: centerZ,
    elevation: minY,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    importedMesh: {
      positions,
      baseWidth: rawWidth,
      baseDepth: rawDepth,
      baseHeight: rawHeight,
      triangleCount: Math.floor(positions.length / 9),
      sourceFormat: "json",
    },
    groupedBaseWidth: width,
    groupedBaseDepth: depth,
    groupedBaseHeight: height,
    groupedShapes: (groupChildren ?? selection).map((shape) => cloneAsGroupChild(shape, centerX, centerZ, minY)),
    locked: false,
    hidden: false,
  };
}

function isUsableBooleanGroup(group: WorkplaneShape | null, sourceTriangleCount = 0, enforceMinimumTriangles = true) {
  if (!group?.importedMesh) {
    return false;
  }

  const positions = group.importedMesh.positions;
  const triangleCount = group.importedMesh.triangleCount;
  const dimensions = [group.width, group.height, group.depth, group.size, group.x, group.z, group.elevation ?? 0];
  if (positions.length < 9 || triangleCount < 1 || positions.some((value) => !Number.isFinite(value)) || dimensions.some((value) => !Number.isFinite(value))) {
    return false;
  }

  const minTriangles = enforceMinimumTriangles && sourceTriangleCount > 0 ? Math.max(2, Math.min(48, Math.floor(sourceTriangleCount * 0.004))) : 2;
  if (triangleCount < minTriangles || group.width < MIN_SHAPE_DIMENSION || group.height < MIN_SHAPE_DIMENSION || group.depth < MIN_SHAPE_DIMENSION) {
    return false;
  }
  if (group.width > MIN_SHAPE_DIMENSION && group.height > MIN_SHAPE_DIMENSION && group.depth > MIN_SHAPE_DIMENSION) {
    return true;
  }
  const bounds = boundsForPositions(positions);
  return bounds !== null && bounds.maxX - bounds.minX > 1e-4 && bounds.maxY - bounds.minY > 1e-4 && bounds.maxZ - bounds.minZ > 1e-4;
}

function looksLikeUnchangedBooleanResult(group: WorkplaneShape | null, sourceTriangleCount: number, requireChanged = true) {
  if (!group?.importedMesh) {
    return true;
  }

  if (!requireChanged) {
    return false;
  }

  const sameTriangles = Math.abs(group.importedMesh.triangleCount - sourceTriangleCount) <= 1;
  return sameTriangles;
}

function shapeContainsImportedMesh(shape: WorkplaneShape): boolean {
  return Boolean(shape.importedMesh) || Boolean(shape.groupedShapes?.some(shapeContainsImportedMesh));
}

function shapeIsImportedHole(shape: WorkplaneShape): boolean {
  return Boolean(shape.hole) && shapeContainsImportedMesh(shape);
}

function coplanarRescueCutterShape(shape: WorkplaneShape): WorkplaneShape {
  if (!shapeIsImportedHole(shape) || hasNonZeroRotation(shape)) {
    return shape;
  }
  return {
    ...shape,
    rotation: shape.rotation + COPLANAR_BOOLEAN_RESCUE_DEGREES,
    rotationZ: (shape.rotationZ ?? 0) + COPLANAR_BOOLEAN_RESCUE_DEGREES,
  };
}

export function cloneAsGroupChild(shape: WorkplaneShape, centerX: number, centerZ: number, minY: number): WorkplaneShape {
  const { cutAsDrawn: _former, ...kept } = shape;
  return {
    ...kept,
    id: derivedLocalId(shape.id, "group-child"),
    x: shape.x - centerX,
    z: shape.z - centerZ,
    elevation: (shape.elevation ?? 0) - minY,
    ...(isCutAsDrawn(shape) ? { cutAsDrawn: true } : {}),
  };
}

function mergedSolidMeshData(solids: WorkplaneShape[]) {
  const mergedSolidMesh: MeshData = { name: "ImportedBooleanSource", vertices: [], faces: [] };

  solids.forEach((solid) => {
    appendMeshData(mergedSolidMesh.vertices, mergedSolidMesh.faces, meshForShape(solid));
  });

  return mergedSolidMesh;
}

export function meshDataToManifoldMesh(runtime: ManifoldToplevel, mesh: MeshData, merge = true) {
  const vertProperties = new Float32Array(mesh.vertices.length * 3);
  mesh.vertices.forEach(([x, y, z], index) => {
    vertProperties[index * 3] = x;
    vertProperties[index * 3 + 1] = y;
    vertProperties[index * 3 + 2] = z;
  });

  const triVerts = new Uint32Array(mesh.faces.length * 3);
  mesh.faces.forEach(([a, b, c], index) => {
    triVerts[index * 3] = a;
    triVerts[index * 3 + 1] = b;
    triVerts[index * 3 + 2] = c;
  });

  const manifoldMesh = new runtime.Mesh({
    numProp: 3,
    vertProperties,
    triVerts,
    tolerance: 0.0001,
  });
  if (merge) manifoldMesh.merge();
  return manifoldMesh;
}

/**
 * The openings capped, and the ones too large to cap, since the last `takeHoleFillTally`, per mesh:
 * one task may build the same body more than once.
 */
type HoleFillTallyMap = Map<string, { closed: number; open: number }>;

let holeFillTally: HoleFillTallyMap = new Map();

function summarizeHoleFillTally(tally: HoleFillTallyMap) {
  let closed = 0;
  let open = 0;
  for (const entry of tally.values()) {
    closed += entry.closed;
    open += entry.open;
  }
  return { closed, open };
}

/** Runs synchronous kernel work with its own tally so concurrent async calls never cross-talk. */
function runWithHoleFillTally<T>(tally: HoleFillTallyMap, fn: () => T): T {
  const previous = holeFillTally;
  holeFillTally = tally;
  try {
    return fn();
  } finally {
    holeFillTally = previous;
  }
}

export function takeHoleFillTally() {
  const summary = summarizeHoleFillTally(holeFillTally);
  holeFillTally = new Map();
  return summary;
}

function noteHoleFill(data: MeshData, closed: number, open: number) {
  if (closed === 0 && open === 0) return;
  holeFillTally.set(`${data.faces.length}|${data.vertices.length}|${data.vertices[0]?.join(",") ?? ""}`, { closed, open });
}

function manifoldOfMeshData(runtime: ManifoldToplevel, data: MeshData, tolerance?: number) {
  const mesh = meshDataToManifoldMesh(runtime, data);
  if (tolerance !== undefined) mesh.tolerance = tolerance;
  try {
    return runtime.Manifold.ofMesh(mesh);
  } finally {
    disposeManifold(mesh);
  }
}

/** How much of its volume (part of the whole) a mesh may lose on its way into the kernel: rounding stays far below it. */
const READ_VOLUME_LOSS = 1e-4;
/** Telling the bodies of a mesh apart takes half a second and 200 MB at this many triangles, six seconds and 900 MB at a million. */
const MAX_SHELL_FACES = 250_000;

/** Asking the kernel which way it holds each face takes 10 ms at this many triangles, 160 at 8,000 and two minutes at 126,000. */
const MAX_FACES_ASKED = 2_000;

/**
 * The area of the faces the kernel holds for turned over: they look one way by their corners and the other way by the
 * kernel. It swaps their edges as soon as it can, and seen from above they are left out of the outline.
 */
function turnedArea(solid: ManifoldSolid): number {
  if (solid.numTri() > MAX_FACES_ASKED) return 0;
  const asked = solid.calculateNormals(0, 0);
  let mesh: ReturnType<ManifoldSolid["getMesh"]> | null = null;
  try {
    mesh = asked.getMesh();
    const { numProp, triVerts, vertProperties } = mesh;
    const [a, b, c, held, side, other, normal] = Array.from({ length: 7 }, () => new THREE.Vector3());
    let area = 0;
    for (let at = 0; at < triVerts.length; at += 3) {
      a.fromArray(vertProperties, triVerts[at] * numProp);
      b.fromArray(vertProperties, triVerts[at + 1] * numProp);
      c.fromArray(vertProperties, triVerts[at + 2] * numProp);
      held.fromArray(vertProperties, triVerts[at] * numProp + 3);
      normal.crossVectors(side.subVectors(b, a), other.subVectors(c, a));
      if (normal.dot(held) < 0) area += normal.length() / 2;
    }
    return area;
  } finally {
    disposeManifold(mesh);
    disposeManifold(asked);
  }
}

/** Above this many triangles a mesh is not read again shaken: six readings more, for a fault met on small results. */
const MAX_SHAKEN_FACES = 50_000;

/** How large (square mm) the faces held for turned over may be in all; below it they are needles, whose direction is chance. */
const TURNED_AREA = 0.01;

/**
 * The solid of a mesh whose bodies touch along an edge, when the kernel lost volume pairing the faces there; or `solid` as
 * it was. The faces are paired by their angle, and when volume is still missing by the bodies they are known to belong to:
 * each finds some the other does not. What is missing then went where the mesh folds back on itself without thickness, as
 * it does where two bodies touch over part of a face: the kernel takes the two sides of the fold for one flat face, holds
 * the side that looks the other way for turned over, and swaps its edges. With every point moved by less than half the
 * kernel's own tolerance the sides are two faces. Where a body touches itself along an edge, the edges are told apart too.
 * The reading nearest to the drawing is taken, when it halves the loss at least. With `facesToo` a mesh read with all its
 * volume is read again as well when faces of it are held for turned over.
 */
function withTouchingShellsWhole(runtime: ManifoldToplevel, data: MeshData, solid: ManifoldSolid, tolerance?: number, facesToo = false): ManifoldSolid {
  if (data.faces.length > MAX_SHELL_FACES) return solid;
  const drawn = drawnMeshVolume(data);
  const enough = Math.max(0.05, Math.abs(drawn) * READ_VOLUME_LOSS);
  /** What is wrong with a reading: the volume it misses, or as much as may be missing when only faces are turned over. */
  const wrongWith = (read: ManifoldSolid, askFaces: boolean) => {
    const lost = Math.abs(read.volume() - drawn);
    if (!(lost <= enough)) return lost;
    return askFaces && turnedArea(read) > TURNED_AREA ? enough : 0;
  };
  const wrong = wrongWith(solid, facesToo);
  if (!wrong) return solid;
  let best = solid;
  let bestWrong = wrong > enough ? wrong / 2 : wrong;
  const readings: MeshData[] = [];
  const shaking = data.faces.length <= MAX_SHAKEN_FACES;
  // Only what still misses volume is read with the edges told apart as well, and shaken more.
  const tries = [0, ...(shaking ? SHAKES : [])].map((shake) => ({ shake, edgesApart: false }))
    .concat([0, ...(shaking ? MORE_SHAKES : [])].map((shake) => ({ shake, edgesApart: true })));
  for (const { shake, edgesApart } of tries) {
    if (edgesApart && (best === solid ? wrong : bestWrong) <= enough) break;
    for (const shellsFirst of [false, true]) {
      const at = Number(shellsFirst) + Number(edgesApart) * 2;
      const told = readings[at] ?? meshWithShellsApart(data, shellsFirst, edgesApart);
      if (!told) return best;
      readings[at] = told;
      const shaken = shake ? shakenMesh(told, shake) : null;
      let mesh: ReturnType<typeof meshDataToManifoldMesh> | null = null;
      let read: ManifoldSolid | null = null;
      try {
        // Not merged: the points say by their number which faces hang together.
        mesh = meshDataToManifoldMesh(runtime, shaken?.mesh ?? told, false);
        if (shaken) mesh.tolerance = 0;
        else if (tolerance !== undefined) mesh.tolerance = tolerance;
        read = runtime.Manifold.ofMesh(mesh);
        if (shaken && read.status() === "NoError") {
          const inPlace = read.translate(shaken.middle);
          disposeManifold(read);
          read = inPlace;
        }
        const readWrong = read.status() === "NoError" ? wrongWith(read, true) : Infinity;
        if (readWrong < bestWrong) {
          if (best !== solid) disposeManifold(best);
          best = read;
          read = null;
          bestWrong = readWrong;
        }
      } catch (error) {
        if (isKernelMemoryFault(error)) {
          // The caller frees `solid`; of a better reading it does not know.
          if (best !== solid) disposeManifold(best);
          throw error;
        }
        // The kernel refuses it: the best reading so far stands.
      } finally {
        disposeManifold(mesh);
        disposeManifold(read);
      }
      if (best !== solid && !bestWrong) {
        disposeManifold(solid);
        return best;
      }
    }
  }
  if (best !== solid) disposeManifold(solid);
  return best;
}

/**
 * The solid of a mesh taken to be closed, its openings not capped: as the kernel reads it, refusal and all, but whole
 * where bodies in it touch.
 */
export function closedMeshSolid(runtime: ManifoldToplevel, data: MeshData, tolerance?: number): ManifoldSolid {
  const solid = manifoldOfMeshData(runtime, data, tolerance);
  if (solid.status() !== "NoError") return solid;
  try {
    return withTouchingShellsWhole(runtime, data, solid, tolerance, true);
  } catch (error) {
    disposeManifold(solid);
    throw error;
  }
}

/**
 * The solid of a mesh. A mesh with small openings (an OBJ figure whose eyes are left open, #791)
 * is refused by the kernel as "Not manifold"; its openings are then capped and the mesh is tried
 * again, and the tally says how many were capped or stayed open for the message.
 */
export function manifoldFromMeshData(runtime: ManifoldToplevel, data: MeshData): ManifoldSolid {
  let solid: ManifoldSolid | null = null;
  let refusal: unknown = null;
  try {
    solid = manifoldOfMeshData(runtime, data);
    if (solid.status() === "NoError") return withTouchingShellsWhole(runtime, data, solid);
  } catch (error) {
    // Not a refusal: nothing more can be asked of this kernel, least of all the same mesh with its openings capped.
    if (noteManifoldFault(error)) {
      disposeManifold(solid);
      throw error;
    }
    refusal = error;
  }
  const repair = closeSmallMeshHoles(data);
  if (repair.closed > 0) {
    try {
      const repaired = manifoldOfMeshData(runtime, repair.mesh);
      if (repaired.status() === "NoError") {
        disposeManifold(solid);
        noteHoleFill(data, repair.closed, repair.open);
        return repaired;
      }
      disposeManifold(repaired);
    } catch (error) {
      if (noteManifoldFault(error)) {
        disposeManifold(solid);
        throw error;
      }
      // The capped mesh is refused too; the first answer stands.
    }
  }
  noteHoleFill(data, 0, repair.open);
  if (solid) return solid;
  throw refusal;
}

function boxBoundsToManifold(runtime: ManifoldToplevel, bounds: Cuboid, created: ManifoldSolid[]) {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const depth = bounds.maxZ - bounds.minZ;
  if (width <= 0.0001 || height <= 0.0001 || depth <= 0.0001) {
    return null;
  }

  const box = runtime.Manifold.cube([width, height, depth]);
  created.push(box);
  const moved = box.translate([bounds.minX, bounds.minY, bounds.minZ]);
  if (moved !== box && moved) {
    created.push(moved);
  }
  return moved;
}

function trackManifold<T extends ManifoldSolid | null>(created: ManifoldSolid[], value: T): T {
  if (value) {
    created.push(value);
  }
  return value;
}

function manifoldTransformFromMatrix(matrix: THREE.Matrix4) {
  return matrix.elements as unknown as Parameters<ManifoldSolid["transform"]>[0];
}

function shapeRotationQuaternion(shape: WorkplaneShape) {
  return new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
}

function primitiveTransformMatrix(shape: WorkplaneShape, scale: THREE.Vector3, align?: THREE.Matrix4) {
  const center = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const matrix = new THREE.Matrix4().compose(center, shapeRotationQuaternion(shape), new THREE.Vector3(1, 1, 1));
  // A mirrored shape is mirrored about its own middle before it is turned, as transformMesh does it. A box, a sphere
  // and an even cylinder look the same either way, a cone with two radii does not: it came out upside down (#1733).
  if (shape.mirrorX || shape.mirrorY || shape.mirrorZ) {
    matrix.multiply(new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)));
  }
  if (align) {
    matrix.multiply(align);
  }
  matrix.multiply(new THREE.Matrix4().makeScale(scale.x, scale.y, scale.z));
  return matrix;
}

function transformedPrimitiveManifold(primitive: ManifoldSolid, matrix: THREE.Matrix4, created: ManifoldSolid[]) {
  trackManifold(created, primitive);
  return trackManifold(created, primitive.transform(manifoldTransformFromMatrix(matrix)));
}

/** How far (mm) a face of a building part may stand off after it was joined and read in again, and still count as whole. */
const ARCH_PART_DENT = 0.01;

/** So many comparisons with every plane are made for triangles that lie on none of the faces beside them: a second at most. */
const DENT_SEARCH_LIMIT = 2e7;

type TriangleCorners = [a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3];

/**
 * Hands out each of `count` triangles that reaches into one of the `areas`, with its normal, where its height is at least
 * `thinnest` (mm); a hair-thin one has no direction worth reading. `place` puts a triangle's corners into the three points.
 */
function eachTriangleNear(count: number, place: (triangle: number, corners: TriangleCorners) => void, areas: readonly Cuboid[], thinnest: number, take: (corners: TriangleCorners, normal: THREE.Vector3) => void) {
  const [a, b, c, normal, side] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const corners: TriangleCorners = [a, b, c];
  for (let triangle = 0; triangle < count; triangle += 1) {
    place(triangle, corners);
    if (!areas.some((area) => triangleTouches(a, b, c, area))) continue;
    normal.subVectors(b, a).cross(side.subVectors(c, a));
    const doubled = normal.length();
    if (doubled / Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) >= thinnest) take(corners, normal.divideScalar(doubled));
  }
}

/** Puts the corners of a kernel mesh's triangles, standing `moved` away, into the points of eachTriangleNear. */
function cornersOfKernelMesh({ vertProperties, triVerts, numProp }: { vertProperties: Float32Array; triVerts: Uint32Array; numProp: number }, moved: Vec3 = [0, 0, 0]) {
  return (triangle: number, corners: TriangleCorners) => corners.forEach((corner, k) => {
    const at = triVerts[triangle * 3 + k] * numProp;
    corner.set(vertProperties[at] + moved[0], vertProperties[at + 1] + moved[1], vertProperties[at + 2] + moved[2]);
  });
}

type FacePlane = [x: number, y: number, z: number, distance: number];

/** Into so many cells along each axis the space the building parts stand in is divided to find the faces at a place. */
const FACE_CELLS = 16;

/**
 * The planes of the faces near the building parts, each once, and in which cells of the space round the `areas` its faces
 * lie: a triangle of the joined body lies on a face at its own place, so that is where its plane is looked for first.
 */
function facePlanes(areas: readonly Cuboid[]) {
  const planes = new Map<string, FacePlane>();
  const cells = new Map<number, Set<FacePlane>>();
  const { minX, minY, minZ, maxX, maxY, maxZ } = boundsForCuboids([...areas]);
  const [from, to] = [[minX, minY, minZ], [maxX, maxY, maxZ]];
  const cell = (value: number, k: number) => Math.min(FACE_CELLS - 1, Math.max(0, Math.floor(((value - from[k]) / Math.max(1e-6, to[k] - from[k])) * FACE_CELLS)));
  return {
    planes,
    take: ([a, b, c]: TriangleCorners, n: THREE.Vector3) => {
      const distance = n.dot(a);
      const key = `${Math.round(n.x * 1e4)},${Math.round(n.y * 1e4)},${Math.round(n.z * 1e4)},${Math.round(distance * 1e3)}`;
      const plane = planes.get(key) ?? [n.x, n.y, n.z, distance];
      planes.set(key, plane);
      const [low, high] = [Math.min, Math.max].map((most, end) => (["x", "y", "z"] as const).map((axis, k) => cell(most(a[axis], b[axis], c[axis]) + (end ? ARCH_PART_DENT : -ARCH_PART_DENT), k)));
      for (let x = low[0]; x <= high[0]; x += 1) for (let y = low[1]; y <= high[1]; y += 1) for (let z = low[2]; z <= high[2]; z += 1) {
        const at = (x * FACE_CELLS + y) * FACE_CELLS + z;
        const there = cells.get(at);
        if (there) there.add(plane);
        else cells.set(at, new Set([plane]));
      }
    },
    /** The planes of the faces round the middle of a triangle. */
    beside: ([a, b, c]: TriangleCorners): Iterable<FacePlane> => cells.get((cell((a.x + b.x + c.x) / 3, 0) * FACE_CELLS + cell((a.y + b.y + c.y) / 3, 1)) * FACE_CELLS + cell((a.z + b.z + c.z) / 3, 2)) ?? [],
  };
}

/**
 * The pieces of a solid that stand near the `areas`, as a group keeps them and joins them again: loose triangles in 32 bits
 * moved to `middle`, joined where their points lie (meshPositionsToGroupShape, meshDataToManifoldMesh); with the volume they
 * had before. A piece away from them, such as a big import beside a dormer, is not what the parts could lose from. Null
 * where the kernel refuses the mesh.
 */
function readAsGroupMesh(runtime: ManifoldToplevel, solid: ManifoldSolid, areas: readonly Cuboid[], middle: Vec3, created: ManifoldSolid[]) {
  const own = solid.getMesh();
  let near: number[] | null;
  let loose: Float32Array;
  let volume = 0;
  try {
    near = trianglesOfPiecesNear(own, areas);
    const { vertProperties, triVerts, numProp } = own;
    const count = near ? near.length : triVerts.length / 3;
    loose = new Float32Array(count * 9);
    for (let i = 0; i < count; i += 1) {
      const triangle = near ? near[i] : i;
      for (let k = 0; k < 9; k += 1) loose[i * 9 + k] = vertProperties[triVerts[triangle * 3 + Math.floor(k / 3)] * numProp + (k % 3)] - middle[k % 3];
      if (!near) continue;
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = loose.subarray(i * 9, i * 9 + 9);
      volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    }
  } finally {
    disposeManifold(own);
  }
  const kept = new runtime.Mesh({ numProp: 3, vertProperties: loose, triVerts: Uint32Array.from({ length: loose.length / 3 }, (_, i) => i), tolerance: 0.0001 });
  try {
    kept.merge();
    const again = trackManifold(created, runtime.Manifold.ofMesh(kept));
    return again.status() === "NoError" ? { again, volume: near ? volume : solid.volume() } : null;
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    // The kernel does not only answer with a status: a mesh that is no closed surface it throws out.
    return null;
  } finally {
    disposeManifold(kept);
  }
}

/** The triangles of the pieces of a kernel mesh whose box reaches into one of the `areas`; null where that is all of them. */
function trianglesOfPiecesNear({ vertProperties, triVerts, numProp, mergeFromVert, mergeToVert }: { vertProperties: Float32Array; triVerts: Uint32Array; numProp: number; mergeFromVert?: Uint32Array; mergeToVert?: Uint32Array }, areas: readonly Cuboid[]): number[] | null {
  const root = Uint32Array.from({ length: vertProperties.length / numProp }, (_, i) => i);
  const find = (vertex: number) => {
    let at = vertex;
    while (root[at] !== at) {
      root[at] = root[root[at]];
      at = root[at];
    }
    return at;
  };
  const join = (left: number, right: number) => {
    root[find(left)] = find(right);
  };
  for (let i = 0; i < triVerts.length; i += 3) {
    join(triVerts[i], triVerts[i + 1]);
    join(triVerts[i], triVerts[i + 2]);
  }
  if (mergeFromVert && mergeToVert) for (let i = 0; i < mergeFromVert.length; i += 1) join(mergeFromVert[i], mergeToVert[i]);
  const boxes = new Map<number, Cuboid>();
  for (let vertex = 0; vertex < root.length; vertex += 1) {
    const [x, y, z] = [vertProperties[vertex * numProp], vertProperties[vertex * numProp + 1], vertProperties[vertex * numProp + 2]];
    const piece = find(vertex);
    const box = boxes.get(piece);
    if (!box) {
      boxes.set(piece, { minX: x, minY: y, minZ: z, maxX: x, maxY: y, maxZ: z });
      continue;
    }
    if (x < box.minX) box.minX = x;
    if (y < box.minY) box.minY = y;
    if (z < box.minZ) box.minZ = z;
    if (x > box.maxX) box.maxX = x;
    if (y > box.maxY) box.maxY = y;
    if (z > box.maxZ) box.maxZ = z;
  }
  const near = new Set([...boxes].filter(([, box]) => areas.some((area) => cuboidsTouch(box, area))).map(([piece]) => piece));
  if (near.size === boxes.size) return null;
  const triangles: number[] = [];
  for (let i = 0; i < triVerts.length; i += 3) if (near.has(find(triVerts[i]))) triangles.push(i / 3);
  return triangles;
}

/**
 * The dents in a solid that stands `moved` from where the `faces` are: `depth` (mm) is how far a triangle within the
 * `areas` is at most from lying on one of the planes (0 below ARCH_PART_DENT), `where` the boxes round such triangles.
 */
function dentsIn(solid: ManifoldSolid, faces: ReturnType<typeof facePlanes>, areas: readonly Cuboid[], moved: Vec3) {
  const dents: { depth: number; where: Cuboid[] } = { depth: 0, where: [] };
  const off = ([x, y, z, distance]: FacePlane, [a, b, c]: TriangleCorners) => Math.max(
    Math.abs(x * a.x + y * a.y + z * a.z - distance),
    Math.abs(x * b.x + y * b.y + z * b.z - distance),
    Math.abs(x * c.x + y * c.y + z * c.z - distance),
  );
  const nearestOf = (planes: Iterable<FacePlane>, corners: TriangleCorners) => {
    let nearest = Infinity;
    for (const plane of planes) {
      nearest = Math.min(nearest, off(plane, corners));
      if (nearest < ARCH_PART_DENT) break;
    }
    return nearest;
  };
  let left = DENT_SEARCH_LIMIT;
  const mesh = solid.getMesh();
  try {
    eachTriangleNear(mesh.triVerts.length / 3, cornersOfKernelMesh(mesh, moved), areas, ARCH_PART_DENT, (corners) => {
      if (nearestOf(faces.beside(corners), corners) < ARCH_PART_DENT || left <= 0) return;
      left -= faces.planes.size;
      const nearest = nearestOf(faces.planes.values(), corners);
      if (nearest < ARCH_PART_DENT) return;
      dents.depth = Math.max(dents.depth, nearest);
      const { min, max } = new THREE.Box3().setFromPoints(corners);
      dents.where.push({ minX: min.x, minY: min.y, minZ: min.z, maxX: max.x, maxY: max.y, maxZ: max.z });
    });
  } finally {
    disposeManifold(mesh);
  }
  return dents;
}

/** Whether the box round a triangle reaches into `area`. */
function triangleTouches(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, area: Cuboid) {
  return Math.max(a.x, b.x, c.x) >= area.minX && Math.min(a.x, b.x, c.x) <= area.maxX
    && Math.max(a.y, b.y, c.y) >= area.minY && Math.min(a.y, b.y, c.y) <= area.maxY
    && Math.max(a.z, b.z, c.z) >= area.minZ && Math.min(a.z, b.z, c.z) <= area.maxZ;
}

/** The volume (mm³) the pieces `again` of a `solid` may gain or lose by their points being rounded to 32 bits and moved: well above what was measured, as a dent is found by its planes. */
function roundingVolume(again: ManifoldSolid, solid: ManifoldSolid) {
  const { min, max } = solid.boundingBox();
  return again.surfaceArea() * (1e-5 + Math.max(...min.map(Math.abs), ...max.map(Math.abs)) * 5e-7);
}

/** Where a group with this solid has its middle, on its underside. */
function groupMiddle(solid: ManifoldSolid): Vec3 {
  const { min, max } = solid.boundingBox();
  return [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
}

/**
 * A building part's solid from its joined body (archPartBodyAndPlacement), or from the steadier one asked for
 * (archPartJoin); null where there is none, and the mesh is taken.
 */
function archPartManifold(runtime: ManifoldToplevel, shape: WorkplaneShape, created: ManifoldSolid[]) {
  const body = archPartBodyAndPlacement(shape, archPartJoin && suffersFrom(shape, archPartJoin.dents) ? archPartSteadyBodies(shape)[archPartJoin.way] : undefined);
  if (!body) return null;
  // No merge: the points are the kernel's own, and each is shared by exactly the triangles that share it there.
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: body.points, triVerts: body.corners });
  try {
    const own = trackManifold(created, runtime.Manifold.ofMesh(mesh));
    if (own.status() !== "NoError" || own.numTri() < 1) return null;
    return trackManifold(created, own.transform(manifoldTransformFromMatrix(body.placement)));
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return null;
  } finally {
    disposeManifold(mesh);
  }
}

/**
 * Which of archPartSteadyBodies the building parts are taken as where one of the `dents` lies, solid and hole alike (a
 * part cut with its own copy must not leave the hair between two joins standing); null for the usual body everywhere.
 * Set by withWholeArchParts while it joins.
 */
let archPartJoin: { way: number; dents: readonly Cuboid[] } | null = null;

/** Whether one of the dents lies in the part's box; with none known, only the volume told, and it may be any part. */
function suffersFrom(shape: WorkplaneShape, dents: readonly Cuboid[]) {
  if (!dents.length) return true;
  const box = meshAabb(shape);
  return dents.some((dent) => cuboidsTouch(dent, box));
}

/** The solids of the shapes that are no building part, kept while withWholeArchParts joins the same body another way. */
let solidsKept: Map<WorkplaneShape, ManifoldSolid> | null = null;

/**
 * The faces of the shapes near the `areas`, as the kernel takes them: its own sphere has others than the drawn one, and an
 * open mesh was closed on the way in. So the solid the join was made with is asked (solidsKept), where there is one.
 */
function facesNear(runtime: ManifoldToplevel, shapes: readonly WorkplaneShape[], areas: readonly Cuboid[], created: ManifoldSolid[]) {
  const faces = facePlanes(areas);
  for (const shape of shapes) {
    const box = meshAabb(shape);
    if (!areas.some((area) => cuboidsTouch(box, area))) continue;
    const solid = shape.kind === "archPart" ? null : solidsKept?.get(shape) ?? primitiveManifoldForShape(runtime, shape, created);
    if (solid) {
      const mesh = solid.getMesh();
      try {
        eachTriangleNear(mesh.triVerts.length / 3, cornersOfKernelMesh(mesh), areas, 1e-3, faces.take);
      } finally {
        disposeManifold(mesh);
      }
      continue;
    }
    const { vertices, faces: triangles } = meshForShape(shape);
    eachTriangleNear(triangles.length, (triangle, corners) => corners.forEach((corner, k) => corner.fromArray(vertices[triangles[triangle][k]])), areas, 1e-3, faces.take);
  }
  return faces;
}

/**
 * The body `join` makes of these solids. A building part can lose a piece in it: turned onto a roof, or where it meets
 * the others, one of its hair-thin triangles folds over, at once or when the group's mesh is joined once more (#2899).
 * So a body with building parts in it is read in again as a group's mesh is, and looked over for dents where the parts
 * stand; when it suffers, it is joined again with the steadier bodies (archPartSteadyBodies) of the parts a dent lies in,
 * and that one is taken if it is clearly better. One that comes out whole is what it always was, triangle for triangle.
 * `shapes` are the solids and the holes that are joined, the holes padded as they cut; its faces have to lie on theirs. A building part inside a closed group
 * goes as that group's mesh and has no other join. A body that is not `joinedAgain`, as one written to a file, is only
 * looked over as it is.
 */
export function withWholeArchParts(runtime: ManifoldToplevel, shapes: WorkplaneShape[], created: ManifoldSolid[], join: () => ManifoldSolid | null, joinedAgain = true): ManifoldSolid | null {
  const parts = shapes.filter((shape) => shape.kind === "archPart" && archPartBodyAndPlacement(shape) !== null);
  if (!parts.length) return join();
  const outer = { archPartJoin, solidsKept };
  solidsKept = new Map();
  let best: ManifoldSolid | null = null;
  try {
    const usual = join();
    if (!usual || usual.status() !== "NoError") return usual;
    best = usual;
    const areas = parts.map((part) => meshAabb(part));
    const faces = facesNear(runtime, [...new Set([...shapes, ...solidsKept.keys()])], areas, created);
    const damageOf = (solid: ManifoldSolid): ReturnType<typeof dentsIn> => {
      if (!joinedAgain) return dentsIn(solid, faces, areas, [0, 0, 0]);
      const middle = groupMiddle(solid);
      const read = readAsGroupMesh(runtime, solid, areas, middle, created);
      if (!read) return { depth: Infinity, where: [] };
      const lost = Math.abs(read.again.volume() - read.volume);
      const { depth, where } = dentsIn(read.again, faces, areas, middle);
      return { depth: Math.max(depth, lost > roundingVolume(read.again, solid) ? lost : 0), where };
    };
    const { depth, where } = damageOf(usual);
    let damage = depth;
    for (let way = 0; way < 2 && damage > 0; way += 1) {
      archPartJoin = { way, dents: where };
      try {
        const other = join();
        if (!other || other.status() !== "NoError" || other.numTri() < 1) continue;
        const suffers = damageOf(other).depth;
        if (suffers < damage / 2) {
          best = other;
          damage = suffers;
        }
      } catch (error) {
        if (noteManifoldFault(error)) throw error;
        // This way does not join; the next one may.
      }
    }
    return best;
  } catch (error) {
    // Without the look for dents the body stays the one joined as always. An error of that join itself is the caller's, and a
    // kernel out of memory too: the body joined before lies in that memory and cannot be read any more.
    if (!best || noteManifoldFault(error)) throw error;
    return best;
  } finally {
    ({ archPartJoin, solidsKept } = outer);
  }
}

function primitiveManifoldForShape(runtime: ManifoldToplevel, shape: WorkplaneShape, created: ManifoldSolid[]) {
  // Taper, twist and lean are not part of the analytic primitives; the mesh
  // carries them. So does a flare at the foot or top (shapeFlare.ts).
  if (shapeHasShapeDeform(shape) || shapeFlare(shape)) {
    return null;
  }
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  if (width <= 0.0001 || depth <= 0.0001 || height <= 0.0001) {
    return null;
  }

  // A building part is taken as the kernel joined it, its triangles still sharing their points: built again from its
  // triangles, a dormer grouped with its roof got a stray triangle across a pane of its window (#2899). As a cutter it
  // takes its mesh, whose walls are widened by a hair, or a copy set to hole would leave a skin of the part (GP27-03).
  if (shape.kind === "archPart") {
    if (wallWidenedCutters.has(shape)) return null;
    return archPartManifold(runtime, shape, created);
  }

  // A box hole with corner relief (Discussion #2296) has a circle on each corner the kernel's cube has not: it takes its mesh.
  // So does a box with a rounded radius.
  // A box frame or a cylinder cut to a slice is no cube or full cylinder either: both take their meshes.
  if (shape.kind === "box" && shapeCornerReliefDiameter(shape) === 0 && !isRoundedLegacyBox(shape) && !shapeBoxFrame(shape)) {
    return transformedPrimitiveManifold(runtime.Manifold.cube(1, true), primitiveTransformMatrix(shape, new THREE.Vector3(width, height, depth)), created);
  }

  // A painted ball is cut as its own mesh: the kernel's lies up to a quarter of a millimetre off it at 100 mm, and in the
  // group's view most of the paint found no face to lie on.
  if (shape.kind === "sphere" && (shape.hole || !shape.paint?.length)) {
    const { widthSegments } = sphereTessellation(shape.steps);
    return transformedPrimitiveManifold(
      runtime.Manifold.sphere(1, widthSegments),
      primitiveTransformMatrix(shape, new THREE.Vector3(width / 2, height / 2, depth / 2)),
      created,
    );
  }

  // A drilled hole ends in a cone (Discussion #621), which the kernel's cylinder has not: it takes its mesh.
  if ((shape.kind === "cylinder" && shapeDrillPointAngle(shape) === undefined && shapeCylinderSlice(shape) === undefined) || shape.kind === "ellipse" || shape.kind === "cone") {
    // The body the display mesh draws (geometryMeshForShape), corner for corner: as many sides as the mesh has, the
    // first corner in front on +Z where THREE.CylinderGeometry puts it, and the kernel's first one on its +X.
    const drawnSides = roundSideCount(shape.sides, width, depth);
    if (!Number.isFinite(drawnSides)) {
      return null;
    }
    // The kernel's cylinder stands along its Z: its X goes to the shape's Z, its Y to the shape's X, its Z up.
    const align = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0));
    if (shape.kind === "cone") {
      // THREE.CylinderGeometry(topRadius, baseRadius), stretched along Z by depth / width. The top radius counts in
      // millimetres, also without a base radius, which then is half the width.
      const sides = Math.floor(drawnSides);
      const baseRadius = shape.baseRadius ?? width / 2;
      const topRadius = shape.topRadius ?? 0;
      // A cone on its tip, or one the kernel has no cylinder for, takes its mesh.
      if (sides < 3 || !(baseRadius > 0.0001) || !(topRadius >= 0)) {
        return null;
      }
      return transformedPrimitiveManifold(
        runtime.Manifold.cylinder(1, 1, topRadius / baseRadius, sides, true),
        primitiveTransformMatrix(shape, new THREE.Vector3(baseRadius * (depth / Math.max(0.001, width)), baseRadius, height), align),
        created,
      );
    }
    // createPrismGeometry: the polygon is stretched to fill width and depth and moved to their middle
    // (regularPolygonFootprintScale); a hexagon is wider across its corners than across its flats.
    const sides = Math.max(3, Math.round(drawnSides));
    const fit = regularPolygonFootprintScale(width, depth, sides);
    return transformedPrimitiveManifold(
      runtime.Manifold.cylinder(1, 1, 1, sides, true),
      primitiveTransformMatrix(shape, new THREE.Vector3(fit.z, fit.x, height), align.setPosition(fit.offsetX, 0, fit.offsetZ)),
      created,
    );
  }

  return null;
}

/**
 * The kernel's own box, sphere or cylinder with its corners rounded to 32 bits, as every mesh is on its way into the
 * kernel. Built from its own numbers, a face at -58.45, which 32 bits cannot hold, lay a millionth of a millimetre
 * away from the same face of a mesh, and a hole through both left that gap standing as a skin of no thickness (#1334).
 */
function onMeshGrid(runtime: ManifoldToplevel, solid: ManifoldSolid | null, created: ManifoldSolid[]) {
  if (!solid || solid.status() !== "NoError" || solid.numTri() < 1) return solid;
  const mesh = solid.getMesh();
  let snapped: ManifoldSolid;
  try {
    snapped = runtime.Manifold.ofMesh(mesh);
  } finally {
    // The mesh is the kernel's own memory and only the way to the snapped solid.
    disposeManifold(mesh);
  }
  created.push(snapped);
  return snapped.status() === "NoError" && snapped.numTri() > 0 ? snapped : solid;
}

/** A carriage of a linear rail that stands turned and still is the group of its parts (levelCarriageSolid). */
function isTurnedCarriage(shape: WorkplaneShape) {
  return Boolean(shape.linearCarriage && !shape.importedMesh && shape.groupedShapes?.length && (shape.rotation || shape.rotationX || shape.rotationZ));
}

/**
 * A turned carriage of a linear rail, joined as it lies level and turned afterwards; null for anything else. Its block, end
 * caps and seals only touch: turned first, their faces came to lie a millionth of a millimetre apart, the join left the gaps
 * as skins inside the body, and the next cut through it took pieces of the carriage away with them.
 */
function levelCarriageSolid(runtime: ManifoldToplevel, shape: WorkplaneShape, created: ManifoldSolid[]): ManifoldSolid | null {
  if (!isTurnedCarriage(shape)) return null;
  const level: WorkplaneShape = { ...shape, rotation: 0, rotationX: 0, rotationZ: 0 };
  const solid = shapeToManifoldSolid(runtime, level, created);
  if (!solid || solid.status() !== "NoError") return null;
  const frame = (of: WorkplaneShape) => {
    const [o, x, y, z] = transformMesh({ name: "frame", vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], faces: [] }, of).vertices.map((point) => new THREE.Vector3(...point));
    return new THREE.Matrix4().makeBasis(x.sub(o), y.sub(o), z.sub(o)).setPosition(o);
  };
  const turned = solid.transform(frame(shape).multiply(frame(level).invert()).toArray());
  created.push(turned);
  return onMeshGrid(runtime, turned, created);
}

export function shapeToManifoldSolid(runtime: ManifoldToplevel, shape: WorkplaneShape, created: ManifoldSolid[], useBoxPrimitive = false) {
  if (useBoxPrimitive && isAxisAlignedBoxCutter(shape)) {
    return onMeshGrid(runtime, primitiveManifoldForShape(runtime, shape, created) ?? boxBoundsToManifold(runtime, meshAabb(shape), created), created);
  }

  // A building part is not set on the 32-bit grid: its points would fold its hair-thin triangles over on the way, and
  // the kernel would mend them across its window heads (#2899). It is a body of many faces, not a box or a cylinder
  // whose faces meet a mesh's at a coordinate 32 bits cannot hold (#1334).
  const primitive = shape.kind === "archPart"
    ? primitiveManifoldForShape(runtime, shape, created)
    : onMeshGrid(runtime, primitiveManifoldForShape(runtime, shape, created), created);
  if (primitive) {
    return primitive;
  }

  const level = levelCarriageSolid(runtime, shape, created);
  if (level) return level;
  const solid = widenedCutter(runtime, shape)?.solid ?? manifoldFromMeshData(runtime, meshForShape(shape));
  // Listed before it is checked: a solid that did not close is the caller's to report and `created`'s to free.
  created.push(solid);
  if (solid.status() !== "NoError") return solid;
  // A group of solids is the loose pile of its parts' surfaces, and parts that
  // overlap or lie on top of one another (a frame whose posts stand in its
  // rails) are several shells in one mesh. A cut through such a pile comes out
  // wrong, so the shells are joined into one body first.
  const normalized = unionSplitManifoldComponents(runtime, solid);
  created.push(...normalized.created);
  return normalized.solid ?? solid;
}

/**
 * The combined Manifold solid of selected targets for tools that work on the joined body (Make lid, Make mold, Flexi):
 * hidden and non-solid shapes are skipped, bundles with holes cut other solids without cutting their own (#646), and
 * bore-as-hole tubes/T-clips cut other solids as grouping cuts them (#892). Plain selections without bundles or
 * multi-body bore-as-hole parts take the direct path unchanged.
 */
export function targetsToManifoldSolid(runtime: ManifoldToplevel, targets: readonly WorkplaneShape[], created: ManifoldSolid[]): ManifoldSolid | null {
  const shown = targets.filter((shape) => !shape.hidden && !isNonSolidShape(shape));
  const ok = (part: ManifoldSolid | null): part is ManifoldSolid => Boolean(part && part.status() === "NoError" && part.numTri() > 0);
  const valid = (part: ManifoldSolid | null): part is ManifoldSolid => Boolean(part && part.status() === "NoError");
  const needsExpand = shown.some(isBundleWithHole) || (shown.length > 1 && shown.some((shape) => !shape.hole && shape.tubeBoreHole === true));
  if (!needsExpand) {
    const solids = shown.filter((shape) => !shape.hole);
    const holes = shown.filter((shape) => shape.hole).map(paddedCutterShape);
    const rawSolids = solids.map((shape) => shapeToManifoldSolid(runtime, shape, created));
    const rawCutters = holes.map((shape) => shapeToManifoldSolid(runtime, shape, created));
    if (!rawSolids.every(valid) || !rawCutters.every(valid)) return null;
    const built = rawSolids.filter(ok);
    if (!built.length) return null;
    const cutters = rawCutters.filter(ok);
    let body = built.length === 1 ? built[0] : runtime.Manifold.union(built);
    created.push(body);
    if (cutters.length) {
      const together = runtime.Manifold.union(cutters);
      created.push(together);
      body = body.subtract(together);
      created.push(body);
    }
    return ok(body) ? body : null;
  }
  const bundles = shown.filter(isBundleWithHole);
  const rest = shown.filter((shape) => !bundles.includes(shape)).flatMap((shape) => (shape.hole ? [shape] : splitBoreTube(shape)));
  const bundleSets = bundles.map((bundle) => {
    const parts = bundleParts(bundle);
    return { solids: parts.filter((part) => !part.hole && !isNonSolidShape(part)), holes: parts.filter((part) => part.hole && !isNonSolidShape(part)) };
  });
  const solids = [...rest.filter((shape) => !shape.hole), ...bundleSets.flatMap((set) => set.solids)];
  const outerHoles = rest.filter((shape) => shape.hole);
  const rawSolids = solids.map((shape) => shapeToManifoldSolid(runtime, shape, created));
  const rawOuterHoles = outerHoles.map((shape) => shapeToManifoldSolid(runtime, paddedCutterShape(shape), created));
  if (!rawSolids.every(valid) || !rawOuterHoles.every(valid)) return null;
  const built = rawSolids.filter(ok);
  if (!built.length) return null;
  const builtOuterHoles = rawOuterHoles.filter(ok);
  let body = built.length === 1 ? built[0] : runtime.Manifold.union(built);
  created.push(body);
  if (builtOuterHoles.length) {
    const together = builtOuterHoles.length === 1 ? builtOuterHoles[0] : runtime.Manifold.union(builtOuterHoles);
    if (builtOuterHoles.length > 1) created.push(together);
    body = body.subtract(together);
    created.push(body);
  }
  for (const set of bundleSets) {
    const bores = set.holes.filter((hole) => set.solids.includes(boreSolids.get(hole)!));
    const groups = [
      { holes: set.holes.filter((hole) => !bores.includes(hole)), own: set.solids },
      ...bores.map((bore) => ({ holes: [bore], own: set.solids.filter((solid) => solid !== boreSolids.get(bore)) })),
    ];
    for (const { holes, own } of groups) {
      if (!holes.length) continue;
      const rawHoles = holes.map((shape) => shapeToManifoldSolid(runtime, paddedCutterShape(shape), created));
      if (!rawHoles.every(valid)) return null;
      const builtHoles = rawHoles.filter(ok);
      if (!builtHoles.length) continue;
      let cutter = builtHoles.length === 1 ? builtHoles[0] : runtime.Manifold.union(builtHoles);
      if (builtHoles.length > 1) created.push(cutter);
      if (own.length) {
        const rawOwn = own.map((shape) => shapeToManifoldSolid(runtime, paddedCutterShape(shape), created));
        if (!rawOwn.every(valid)) return null;
        const builtOwn = rawOwn.filter(ok);
        if (builtOwn.length) {
          const kept = builtOwn.length === 1 ? builtOwn[0] : runtime.Manifold.union(builtOwn);
          if (builtOwn.length > 1) created.push(kept);
          cutter = cutter.subtract(kept);
          created.push(cutter);
        }
      }
      body = body.subtract(cutter);
      created.push(body);
    }
  }
  return ok(body) ? body : null;
}

/**
 * The one body of a mesh for a cut or a join in the export, or null when it is no solid. As `shapeToManifoldSolid`
 * builds a shape's mesh: small openings are capped (#791), and shells lying in one another are joined first. Taken as
 * it is, the pile of a plain group counts twice where its parts overlap, and a hole takes only one of the two away.
 * Everything made is listed in `created`, which the caller frees once.
 *
 * Joined, the pile holds less than its shells add up to. A mesh whose shells only lie beside each other holds the
 * same and stays as it is, and so does one with a loose shell turned inside out, which the join would drop: parts
 * someone drew, and the file had them before (Issue #1781).
 */
function normalizedMeshManifold(runtime: ManifoldToplevel, data: MeshData, created: ManifoldSolid[]): ManifoldSolid | null {
  const solid = manifoldFromMeshData(runtime, data);
  created.push(solid);
  if (solid.status() !== "NoError" || solid.numTri() < 1) return null;
  return withShellsJoined(runtime, solid, created);
}

function shapesToManifoldUnion(runtime: ManifoldToplevel, shapes: WorkplaneShape[], created: ManifoldSolid[], useBoxPrimitive = false) {
  const parts: ManifoldSolid[] = [];
  for (const shape of shapes) {
    const part = solidsKept?.get(shape) ?? shapeToManifoldSolid(runtime, shape, created, useBoxPrimitive);
    if (part && part.status() === "NoError" && part.numTri() === 0) {
      if (!created.includes(part)) disposeManifold(part);
      continue;
    }
    if (!part || part.status() !== "NoError" || part.numTri() < 1) {
      // One listed in `created` is freed there; freeing it here as well would free it twice, which manifold refuses.
      if (part && !created.includes(part)) disposeManifold(part);
      return null;
    }
    parts.push(part);
    created.push(part);
    if (shape.kind !== "archPart") solidsKept?.set(shape, part);
  }

  if (parts.length === 0) {
    return null;
  }

  if (parts.length === 1) {
    return parts[0];
  }

  const union = runtime.Manifold.union(parts);
  created.push(union);
  return union.status() === "NoError" && union.numTri() > 0 ? union : null;
}

/**
 * A plane to cut with; `connectorRoom` when it is one of several (splitShapesIntoPieces, the Split panel's preview), how far
 * its connectors may reach into each half (splitConnectorRoom); `connectorDividers` when Split to fit crosses its face
 * with planes of the other directions, which its connectors keep clear of (splitFit.ts).
 */
export type SplitPlaneArgs = Pick<ModelSplitPlane, "axis" | "normal" | "position"> & { connectorRoom?: SplitConnectorRoom; connectorDividers?: SplitFitDivider[] };

/** User-facing message when a split source does not form a closed Manifold solid, without leaking raw Manifold status tokens. */
export function splitNotClosedMessage(status?: string): string {
  if (status === "ResultTooLarge") return t("error.outOfMemory");
  return t("boltSplit.error.notClosed");
}

/**
 * The two halves of a shape's solid, cut by the plane with the skins of no thickness dropped, and the solid they were cut
 * from; or why there are none. What it makes goes into `created`, for the caller to free.
 */
async function splitShapeHalves(shape: WorkplaneShape, plane: SplitPlaneArgs, created: ManifoldSolid[], tally: HoleFillTallyMap = new Map(), keepPaint = true) {
  const runtime = await getManifoldRuntime();
  let solid = runWithHoleFillTally(tally, () => shapeToManifoldSolid(runtime, shape, created));
  if (!solid || solid.status() !== "NoError" || solid.numTri() < 1) {
    return { error: openHolesError(tally) ?? splitNotClosedMessage(solid?.status()) };
  }
  const { closed: closedHoles } = summarizeHoleFillTally(tally);
  created.push(solid);
  const normalized = unionSplitManifoldComponents(runtime, solid);
  created.push(...normalized.created);
  if (!normalized.solid) {
    return { error: t("split.error.overlapping") };
  }
  solid = normalized.solid;
  // A painted body goes with its colours, so its pieces keep them; null for any other.
  const painted = keepPaint ? paintedSourceSolid(runtime, shape, solid, created) : null;
  if (painted) solid = painted.solid;
  const [rawPositive, rawNegative] = splitByPlaneClearOfFaces(solid, plane.normal, plane.position);
  created.push(rawPositive, rawNegative);
  const trimmedPositive = dropSplitSlivers(runtime, rawPositive);
  // In the caller's list at once, so a failing second half does not leave the first one's pieces behind (Antigravity round 37).
  created.push(...trimmedPositive.created);
  const trimmedNegative = dropSplitSlivers(runtime, rawNegative);
  created.push(...trimmedNegative.created);
  const positive = trimmedPositive.solid;
  const negative = trimmedNegative.solid;
  if (
    !positive || !negative
    || positive.status() !== "NoError" || negative.status() !== "NoError"
    || positive.numTri() < 1 || negative.numTri() < 1
  ) {
    return { error: t("split.error.emptyHalf") };
  }
  return { runtime, solid, positive, negative, closedHoles, paint: painted?.source ?? null };
}

/** How thin (mm) a sheet a connector left on its half may be for the kernel to fold it away, try by try. */
const CONNECTOR_SHEETS = [1e-4, 5e-4] as const;

/**
 * A half with connectors without the sheets of no thickness where a connector runs out flush with a slanted wall. Each is
 * an edge three or more faces share once its corners are rounded, which the print check tells of. Only such a half is
 * folded, and only when that moves no volume and leaves no such edge; any other stays as it is.
 */
function withoutConnectorSheets(half: ManifoldSolid, created: ManifoldSolid[]): ManifoldSolid {
  const sharedEdges = (solid: ManifoldSolid) => {
    const mesh = solid.getMesh();
    try {
      const { ids, count } = weldFlatOnGrid(manifoldMeshToPositions(mesh), 1e-4);
      const corners: number[] = [];
      for (let at = 0; at < ids.length; at += 3) {
        const [a, b, c] = [ids[at], ids[at + 1], ids[at + 2]];
        if (a !== b && b !== c && c !== a) corners.push(a, b, c);
      }
      return surfaceMeshReport(Uint32Array.from(corners), count, false).nonManifoldEdges;
    } finally {
      disposeManifold(mesh);
    }
  };
  if (!sharedEdges(half)) return half;
  const whole = half.asOriginal();
  created.push(whole);
  for (const thickness of CONNECTOR_SHEETS) {
    const folded = whole.setTolerance(thickness);
    created.push(folded);
    if (folded.status() === "NoError" && Math.abs(folded.volume() - half.volume()) < 0.05 && folded.surfaceArea() < half.surfaceArea() + 0.05 && !sharedEdges(folded)) return folded;
  }
  return half;
}

/**
 * Splits a shape in two with the plane: the two halves, named after their side, and with `connectors` (Discussion #832)
 * the holes, pegs and loose dowels that line them up again (splitConnectors.ts) - the dowels as a third body beside them.
 * A hole is split without: it has nothing to line up.
 */
export async function splitShapeByPlane(shape: WorkplaneShape, plane: SplitPlaneArgs, connectors?: SplitConnectorOptions) {
  const created: ManifoldSolid[] = [];
  const holeTally: HoleFillTallyMap = new Map();
  try {
    const halves = await splitShapeHalves(shape, plane, created, holeTally);
    if ("error" in halves) {
      return { parts: null, error: halves.error };
    }
    const { runtime, closedHoles, paint } = halves;
    let { positive, negative } = halves;
    let pins: ManifoldSolid | null = null;
    let tally: SplitConnectorTally | null = null;
    if (connectors && connectors.kind !== "none" && !shape.hole) {
      const plan = planSplitConnectors(runtime, positive, negative, plane.normal, plane.position, connectors, created, plane.connectorRoom, plane.connectorDividers);
      // A lip on a tilted cut and interlocking teeth are cut by the whole body (applySplitLips / applySplitTeeth); an axis-aligned flat cut meets the plane exactly.
      const tilted = plane.normal.filter((value) => Math.abs(value) > 1e-9).length > 1;
      ({ positive, negative, pins } = applySplitConnectors(runtime, positive, negative, plan, connectors, halves.solid.boundingBox(), created, tilted || connectors.kind === "teeth" ? halves.solid : undefined));
      tally = plan.tally;
      // A painted body's faces are known by where the kernel has them from, which folding forgets.
      if (!paint && positive.status() === "NoError" && negative.status() === "NoError") {
        positive = withoutConnectorSheets(positive, created);
        negative = withoutConnectorSheets(negative, created);
      }
      if (positive.status() !== "NoError" || negative.status() !== "NoError" || positive.numTri() < 1 || negative.numTri() < 1) {
        return { parts: null, error: t("split.error.emptyHalf") };
      }
    }

    const positiveMesh = positive.getMesh();
    const negativeMesh = negative.getMesh();
    const pinsMesh = pins?.getMesh() ?? null;
    try {
      const label = splitAxisLabel(plane.axis);
      const colored = (half: WorkplaneShape | null, mesh: typeof positiveMesh) => half && withFaceColors(half, pieceFaceColors(mesh, shape, paint));
      const positiveShape = colored(splitShapeFromWorldPositions(
        shape,
        manifoldMeshToPositions(positiveMesh),
        createLocalId(`${shape.id}-split-positive`),
        `${displayShapeName(shape)} (${label}+)`,
      ), positiveMesh);
      const negativeShape = colored(splitShapeFromWorldPositions(
        shape,
        manifoldMeshToPositions(negativeMesh),
        createLocalId(`${shape.id}-split-negative`),
        `${displayShapeName(shape)} (${label}-)`,
      ), negativeMesh);
      const pinsShape = pinsMesh
        ? splitShapeFromWorldPositions(shape, manifoldMeshToPositions(pinsMesh), createLocalId(`${shape.id}-split-dowels`), t("split.dowelsName", { name: displayShapeName(shape) }))
        : null;
      if (!positiveShape || !negativeShape || (pinsMesh && !pinsShape)) {
        return { parts: null, error: t("split.error.store") };
      }
      // Dowels on a breakaway base say so, for the print check (#1633).
      const dowels = pinsShape && connectors?.kind === "dowels" && connectors.dowelBase ? { ...pinsShape, breakawayBase: true } : pinsShape;
      const parts: WorkplaneShape[] = [canonicalizeShape(positiveShape), canonicalizeShape(negativeShape), ...(dowels ? [canonicalizeShape(dowels)] : [])];
      return { parts, closedHoles, ...(tally ? { connectors: tally } : {}) };
    } finally {
      disposeManifold(positiveMesh);
      disposeManifold(negativeMesh);
      disposeManifold(pinsMesh);
    }
  } catch (error) {
    const lost = noteManifoldFault(error);
    if (isProgramLoadError(error)) return { parts: null, error: t("error.programPartLoadFailed") };
    const message = error instanceof Error ? error.message : String(error ?? "");
    return { parts: null, error: (lost ? null : openHolesError(holeTally)) ?? (message ? t("split.error.kernel", { message: localizedErrorDetail(message) }) : t("split.error.kernelUnknown")) };
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

/** Longest a body is made longer or shorter in one stretch (Discussions #506, #1569), in mm. */
export const MAX_STRETCH_LENGTH = 1000;
/**
 * How far the pieces of a stretch reach into each other, in mm. Laid exactly face to face, Manifold's union can keep
 * them as separate shells where a tilted cut leaves its faces a rounding apart, or where the filler meets a floor over
 * only part of its face; this much overlap joins them for sure and is far below what a printer shows.
 */
const STRETCH_OVERLAP = 1e-3;
/**
 * How thin (mm) a triangle at a stretch's seams may be before the kernel folds it away. Where the overlap meets a slanted
 * or rounded wall, the union leaves slivers thinner than it along both seams and the filler's sides - over a thousand on
 * a ramp, drawn as black lines and left standing as remnants after a later cut (Discussion #1569); twice the overlap
 * folds them, as they would never print.
 */
const STRETCH_SEAM_TOLERANCE = 2 * STRETCH_OVERLAP;

/** What the Split panel's Stretch starts with, in mm. */
export const DEFAULT_STRETCH_LENGTH = 10;

/** A stretch's length for the status line, in the workspace's unit, without trailing zeros: "20 mm", "12.5 mm", "1⅝ in". */
export function stretchLengthLabel(length: number) {
  const shown = formatLengthMm(Math.abs(length), 2);
  return `${shownNumber(/^\d+\.\d+$/.test(shown) ? Number(shown) : shown)} ${currentLengthUnitLabel()}`;
}

/** The status line after a stretch: how many objects got how much longer or shorter. */
export function stretchNotice(length: number, count: number, lengthLabel: string, fill: StretchFill = "cut", pattern?: StretchPattern) {
  // A stretch replaced keeps the length (Discussion #2494); a pattern says how often it was laid in (Discussion #2493).
  if (fill === "replace") return tPlural(count, "status.stretchReplacedOne", "status.stretchReplacedMany", { length: lengthLabel });
  const made = length > 0
    ? tPlural(count, "status.stretchLongerOne", "status.stretchLongerMany", { length: lengthLabel })
    : tPlural(count, "status.stretchShorterOne", "status.stretchShorterMany", { length: lengthLabel });
  return pattern ? `${made}: ${t("status.stretchPattern", { count: pattern.copies, period: stretchLengthLabel(pattern.period) })}` : made;
}

/**
 * The rotation that turns `unit` onto +z, and its inverse, as Manifold's column-major matrices: the rows of the rotation
 * are two directions square to the normal and the normal itself, so it keeps the hand of the space.
 */
function rotationOntoZ(unit: Vec3) {
  const helper: Vec3 = Math.abs(unit[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const dot = helper[0] * unit[0] + helper[1] * unit[1] + helper[2] * unit[2];
  const rawU: Vec3 = [helper[0] - dot * unit[0], helper[1] - dot * unit[1], helper[2] - dot * unit[2]];
  const lengthU = Math.hypot(...rawU);
  const u: Vec3 = [rawU[0] / lengthU, rawU[1] / lengthU, rawU[2] / lengthU];
  const v: Vec3 = [unit[1] * u[2] - unit[2] * u[1], unit[2] * u[0] - unit[0] * u[2], unit[0] * u[1] - unit[1] * u[0]];
  type Mat4 = Parameters<ManifoldSolid["transform"]>[0];
  const onto = [u[0], v[0], unit[0], 0, u[1], v[1], unit[1], 0, u[2], v[2], unit[2], 0, 0, 0, 0, 1] as Mat4;
  const back = [u[0], u[1], u[2], 0, v[0], v[1], v[2], 0, unit[0], unit[1], unit[2], 0, 0, 0, 0, 1] as Mat4;
  return { onto, back };
}

/**
 * A face drawn out along `unit`, put back onto the plane it was drawn from: moved so its middle lies there, and drawn
 * together to a hair, so it lies on the surface it goes on from.
 */
function ontoPlane(corners: [Vec3, Vec3, Vec3], unit: Vec3, position: number): [Vec3, Vec3, Vec3] {
  const middle = [0, 1, 2].map((k) => (corners[0][k] + corners[1][k] + corners[2][k]) / 3);
  const off = position - (middle[0] * unit[0] + middle[1] * unit[1] + middle[2] * unit[2]);
  const longest = Math.max(1e-9, ...corners.map((corner) => Math.hypot(corner[0] - middle[0], corner[1] - middle[1], corner[2] - middle[2])));
  const scale = Math.min(1, 1e-3 / longest);
  return corners.map((corner) => [0, 1, 2].map((k) => middle[k] + (corner[k] - middle[k]) * scale + unit[k] * off) as Vec3) as [Vec3, Vec3, Vec3];
}

/**
 * Makes a shape longer at the plane (Discussions #506, #1569): the part on the side the plane's normal points to moves
 * `length` mm along it, and the cut through the body at the plane, drawn out over that length, fills the gap - so a case
 * gets longer through its straight walls while the compartments and rounded corners on either side keep their size. A
 * negative length shortens it instead: a slice that thick comes out on that side of the plane, and the part beyond moves
 * back to close the gap. One body comes back, a mesh, under the shape's name.
 */
export async function stretchShapeByPlane(
  shape: WorkplaneShape,
  plane: SplitPlaneArgs,
  length: number,
  options: StretchOptions = {},
): Promise<{ parts: WorkplaneShape[]; closedHoles: number; connectors?: SplitConnectorTally; pattern?: { period: number; copies: number } } | { parts: null; error: string }> {
  const created: ManifoldSolid[] = [];
  const holeTally: HoleFillTallyMap = new Map();
  const fill = options.fill ?? "cut";
  try {
    if (!Number.isFinite(length) || Math.abs(length) < 0.001) return { parts: null, error: t("split.error.stretchZero") };
    if (fill !== "cut" && length < 0) return { parts: null, error: t(fill === "pattern" ? "split.error.patternShorter" : "split.error.replaceShorter") };
    if (options.period !== undefined && !(Number.isFinite(options.period) && options.period >= PATTERN_PERIOD_MIN)) {
      return { parts: null, error: t("split.error.patternPeriod", { min: stretchLengthLabel(PATTERN_PERIOD_MIN) }) };
    }
    const halves = await splitShapeHalves(shape, plane, created, holeTally);
    if ("error" in halves) return { parts: null, error: halves.error ?? t("split.error.failedDefault") };
    const { runtime, solid, negative, positive, closedHoles, paint } = halves;
    const normalLength = Math.hypot(...plane.normal);
    const unit: Vec3 = [plane.normal[0] / normalLength, plane.normal[1] / normalLength, plane.normal[2] / normalLength];
    const keep = (made: ManifoldSolid) => {
      created.push(made);
      return made;
    };
    // The cut a hair past `at` on the side that moves, clear of a face lying there (a pocket's floor laid on with a
    // picked face), drawn out along the normal from `from` over `over` mm and turned back into place.
    const { onto, back } = rotationOntoZ(unit);
    const turned = keep(solid.transform(onto));
    const drawnOut = (at: number, from: number, over: number) => {
      const section = turned.slice(at + 1e-3);
      try {
        if (section.isEmpty() || section.area() <= 1e-9) return null;
        return keep(keep(keep(section.extrude(over)).translate([0, 0, from])).transform(back));
      } finally {
        section.delete();
      }
    };
    let joined: ManifoldSolid;
    let pattern: { period: number; copies: number } | undefined;
    // A hole has no texture to repeat: it is drawn out as always, as is a part with no pattern among patterned ones.
    const bottom = turned.boundingBox().min[2];
    const period = fill === "pattern" && !shape.hole ? options.period ?? findPatternPeriod(turned, plane.position, bottom) : null;
    if (fill === "pattern" && period === null && !(options.orCut || shape.hole)) return { parts: null, error: t("split.error.patternNotFound") };
    if (fill === "pattern" && period !== null) {
      // The stretch of body behind the plane that the pattern repeats in, laid end to end as often as fills the length,
      // each copy drawn out a little to fill it exactly (Discussion #2493): the cells keep their shape, and what lies
      // beyond moves by the length asked for, as a plain stretch moves it, so the parts of a group stay together.
      const at = plane.position;
      if (at - period < bottom + 1e-3) return { parts: null, error: t("split.error.patternNoRoom", { period: stretchLengthLabel(period) }) };
      const { copies, scale } = patternCopies(length, period);
      const [fromStart] = turned.splitByPlane([0, 0, 1], at - period - STRETCH_OVERLAP).map(keep);
      const [, slab] = fromStart.splitByPlane([0, 0, 1], at + STRETCH_OVERLAP).map(keep);
      if (slab.isEmpty()) return { parts: null, error: t("split.error.emptyHalf") };
      const pieces = Array.from({ length: copies }, (_, index) => keep(keep(keep(keep(slab
        .translate([0, 0, -(at - period)]))
        .scale([1, 1, scale]))
        .translate([0, 0, at + index * period * scale]))
        .transform(back)));
      const moved = keep(positive.translate([unit[0] * length, unit[1] * length, unit[2] * length]));
      joined = keep(runtime.Manifold.union([negative, ...pieces, moved]));
      pattern = { period, copies };
    } else if (fill === "replace") {
      // The stretch after the plane comes out and the cut at the plane, drawn out, takes its place (Discussion #2494):
      // laid on a plain ring, a texture in that stretch goes and the wall comes back as plain as the ring. Nothing moves.
      const top = turned.boundingBox().max[2];
      const over = Math.min(length, top - plane.position);
      if (over < 0.001) return { parts: null, error: t("split.error.emptyHalf") };
      // What lies beyond the length, when anything does and more than a sliver of it.
      let beyondPart: ManifoldSolid | null = null;
      if (over >= length) {
        const [beyond, slice] = splitByPlaneClearOfFaces(solid, unit, plane.position + length);
        keep(beyond);
        keep(slice);
        const trimmed = dropSplitSlivers(runtime, beyond);
        created.push(...trimmed.created);
        if (trimmed.solid && trimmed.solid.status() === "NoError" && trimmed.solid.numTri() > 0) beyondPart = trimmed.solid;
      }
      // The cut a hair before the plane, on the side that stays, so the texture just past it is not drawn out
      // (Antigravity, round 1); it reaches into what lies beyond only when something does (round 2).
      // With only a sliver beyond, the filler reaches the end itself, so the length stays exactly as it was.
      // Never past the body's end, where a part beyond thinner than the overlap would leave it sticking out.
      const reach = beyondPart ? Math.min(over + 2 * STRETCH_OVERLAP, top - plane.position + STRETCH_OVERLAP) : top - plane.position + STRETCH_OVERLAP;
      const filler = drawnOut(plane.position - 2e-3, plane.position - STRETCH_OVERLAP, reach);
      if (!filler) return { parts: null, error: t("split.error.emptyHalf") };
      const pieces: ManifoldSolid[] = beyondPart ? [negative, filler, beyondPart] : [negative, filler];
      joined = keep(runtime.Manifold.union(pieces));
    } else if (length > 0) {
      // A plain stretch, also for a hole or a part with no pattern when a pattern was asked for.
      // A plane through a gap between loose pieces (the dimples of a lid's hole, one on either side) cuts no material: both
      // halves are there, so the pieces beyond it just move on and the gap grows, with nothing to draw out (Discussion #2568).
      const filler = drawnOut(plane.position, plane.position - STRETCH_OVERLAP, length + 2 * STRETCH_OVERLAP);
      const moved = keep(positive.translate([unit[0] * length, unit[1] * length, unit[2] * length]));
      joined = keep(runtime.Manifold.union(filler ? [negative, filler, moved] : [negative, moved]));
    } else {
      // Shorter: what lies beyond the slice comes back onto the plane, joined by a hair-thin piece of its own cut face.
      const cut = -length;
      const [beyond, slice] = splitByPlaneClearOfFaces(solid, unit, plane.position + cut);
      keep(beyond);
      keep(slice);
      const trimmed = dropSplitSlivers(runtime, beyond);
      created.push(...trimmed.created);
      if (!trimmed.solid || trimmed.solid.status() !== "NoError" || trimmed.solid.numTri() < 1) {
        return { parts: null, error: t("split.error.stretchTooShort") };
      }
      const moved = keep(trimmed.solid.translate([-unit[0] * cut, -unit[1] * cut, -unit[2] * cut]));
      const joint = drawnOut(plane.position + cut, plane.position - STRETCH_OVERLAP, 2 * STRETCH_OVERLAP);
      joined = keep(runtime.Manifold.union(joint ? [negative, joint, moved] : [negative, moved]));
    }
    if (joined.status() !== "NoError" || joined.numTri() < 1) return { parts: null, error: t("split.error.emptyHalf") };
    // Where a face of the stretched body lay on the body: one drawn out past the plane goes on from the surface at the
    // plane, so a stripe across it goes on, and what lies beyond comes back by the length it moved.
    const moved = fill === "replace" ? 0 : length;
    const lay = (corners: [Vec3, Vec3, Vec3]) => {
      const along = corners.reduce((sum, corner) => sum + corner[0] * unit[0] + corner[1] * unit[1] + corner[2] * unit[2], 0) / 3 - plane.position;
      if (along < -STRETCH_OVERLAP) return corners;
      if (along <= (fill === "replace" ? length : Math.max(0, length)) + STRETCH_OVERLAP) return ontoPlane(corners, unit, plane.position);
      return corners.map((corner) => [0, 1, 2].map((k) => corner[k] - unit[k] * moved) as Vec3) as [Vec3, Vec3, Vec3];
    };
    let colors = paint;
    let recolored: ReturnType<typeof recoloredSolid> = null;
    if (paint) {
      const joinedMesh = joined.getMesh();
      try {
        const faceColors = pieceFaceColors(joinedMesh, shape, paint, lay);
        recolored = faceColors && recoloredSolid(runtime, joinedMesh, shape, faceColors, created);
      } finally {
        disposeManifold(joinedMesh);
      }
    }
    // The slivers at the seams come from different pieces, and the kernel folds only within one mesh: taken as one first,
    // a painted body as one per colour.
    if (recolored) colors = recolored.source;
    joined = foldedThinWalls(recolored?.solid ?? keep(joined.asOriginal()), joined, STRETCH_SEAM_TOLERANCE, created);
    const mesh = joined.getMesh();
    try {
      // The body stays the body it was, only longer: under its own id, with its folder, look, pins and links, so a lid
      // made for it, a note pinned to it or a selection set naming it still find it (Antigravity round 35). Under a new
      // id it lost them all, and a stretched group keeps its own id already.
      const stretched = splitShapeFromWorldPositions(shape, manifoldMeshToPositions(mesh), shape.id, shape.name);
      if (!stretched) return { parts: null, error: t("split.error.store") };
      return { parts: [canonicalizeShape(carryShapePivot(shape, carryPreservedShapeMetadata(shape, withFaceColors(stretched, pieceFaceColors(mesh, shape, colors, lay)))))], closedHoles, ...(pattern ? { pattern } : {}) };
    } finally {
      disposeManifold(mesh);
    }
  } catch (error) {
    const lost = noteManifoldFault(error);
    if (isProgramLoadError(error)) return { parts: null, error: t("error.programPartLoadFailed") };
    const message = error instanceof Error ? error.message : String(error ?? "");
    return { parts: null, error: (lost ? null : openHolesError(holeTally)) ?? (message ? t("split.error.kernel", { message: localizedErrorDetail(message) }) : t("split.error.kernelUnknown")) };
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

/**
 * Where the connectors would go, for the Split panel to show before the cut: what they come to, and their middles in the
 * world - or, for a dovetail, the outlines of its tongues on the plane, and in `dovetail` the size they were given and
 * whether they run across, where the face had no room for them as set (Discussion #2129): the first body's that has tongues.
 */
export type SplitConnectorPreview = {
  tally: SplitConnectorTally;
  points: Array<[number, number, number]>;
  holes: number;
  tongues?: SplitTongueOutline[];
  dovetail?: { dovetailWidth: number; dovetailDepth: number; turned: boolean; upright?: boolean };
  /** Grip fins: whether they run up a standing face, on every cut face. Their outlines are in `tongues`. */
  snaps?: { upright: boolean };
  /** The outlines of the lips on the plane, in the world. */
  lips?: Array<Array<[number, number, number]>>;
  /** The 3D wave ribbons of interlocking teeth along the cut seam. */
  teeth?: SplitTeethRibbon[];
  /** Where the planes face different ways (Fit printer's crossed cuts): the normal of the plane each point lies on. */
  normals?: Array<[number, number, number]>;
};

/**
 * The connectors the split would make, worked out as the split works them out, without making them: for each solid the
 * plane crosses, its halves, the pieces of its cut face and what fits there. Holes are counted apart; a body that cannot
 * be split adds nothing, the split itself says why.
 */
export async function previewSplitConnectors(targets: readonly WorkplaneShape[], plane: SplitPlaneArgs, connectors: SplitConnectorOptions): Promise<SplitConnectorPreview> {
  let tally = NO_CONNECTORS;
  const points: Array<[number, number, number]> = [];
  let holes = 0;
  const tongues: SplitTongueOutline[] = [];
  let dovetail: SplitConnectorPreview["dovetail"];
  const lips: NonNullable<SplitConnectorPreview["lips"]> = [];
  const teeth: SplitTeethRibbon[] = [];
  let snaps: SplitConnectorPreview["snaps"];
  if (connectors.kind === "none") return { tally, points, holes };
  for (const shape of targets) {
    if (!splitPlaneIntersectsPoints(meshForShape(shape).vertices, plane.normal, plane.position)) continue;
    if (shape.hole) {
      holes += 1;
      continue;
    }
    const created: ManifoldSolid[] = [];
    try {
      const halves = await splitShapeHalves(shape, plane, created, undefined, false);
      if ("error" in halves) continue;
      const plan = planSplitConnectors(halves.runtime, halves.positive, halves.negative, plane.normal, plane.position, connectors, created, plane.connectorRoom, plane.connectorDividers);
      tally = addConnectorTallies(tally, plan.tally);
      points.push(...plan.points.map((point) => splitFramePoint(plan.frame, point, plan.position)));
      tongues.push(...plan.tongues.flatMap((tongue) => tongueOutlines(plan.frame, plan.position, tongue, { ...connectors, ...dovetailSizeOf(plan) })));
      if (!dovetail && plan.dovetail && plan.tongues.length) dovetail = plan.dovetail;
      lips.push(...lipOutlines(halves.runtime, plan, created).map((ring) => ring.map(([a, b]) => splitFramePoint(plan.frame, [a, b], plan.position))));
      if (plan.teeth?.length) teeth.push(...plan.teeth.map((piece) => teethRibbon(plan.frame, plan.position, piece)));
      const planSnaps = plan.snaps;
      if (planSnaps && plan.points.length) {
        tongues.push(...plan.points.map((point) => snapOutlines(plan.frame, plan.position, point, planSnaps.angle, connectors)));
        // Lying as soon as one cut face lies.
        snaps = { upright: (snaps?.upright ?? true) && planSnaps.upright };
      }
    } catch (error) {
      noteManifoldFault(error);
      // The split will say what went wrong with this body.
    } finally {
      Array.from(new Set(created)).forEach(disposeManifold);
    }
  }
  return { tally, points, holes, ...(connectors.kind === "dovetail" ? { tongues, ...(dovetail ? { dovetail } : {}) } : {}), ...(connectors.kind === "lip" ? { lips } : {}), ...(connectors.kind === "teeth" ? { teeth } : {}), ...(connectors.kind === "snaps" ? { tongues, ...(snaps ? { snaps } : {}) } : {}) };
}

/**
 * The previews of several planes as one (Discussion #2244): their connectors added up and all their marks; a dovetail's
 * size from the first plane that has tongues. Given each preview's plane normal, and the planes do not all face the same
 * way, each point keeps the normal of its plane, so its ring and its pin are drawn on that plane and not on the first.
 */
export function mergeSplitConnectorPreviews(previews: readonly SplitConnectorPreview[], planeNormals?: ReadonlyArray<readonly [number, number, number]>): SplitConnectorPreview {
  const [first, ...rest] = previews;
  if (!first) return { tally: NO_CONNECTORS, points: [], holes: 0 };
  const facings = planeNormals?.slice(0, previews.length) ?? [];
  const crossed = facings.length === previews.length && facings.some((normal) => normal.some((value, k) => Math.abs(value - facings[0][k]) > 1e-9));
  const merged = rest.reduce<SplitConnectorPreview>((merged, next) => ({
    tally: addConnectorTallies(merged.tally, next.tally),
    points: [...merged.points, ...next.points],
    holes: Math.max(merged.holes, next.holes),
    ...(merged.tongues || next.tongues ? { tongues: [...(merged.tongues ?? []), ...(next.tongues ?? [])] } : {}),
    ...(merged.dovetail ?? next.dovetail ? { dovetail: merged.dovetail ?? next.dovetail } : {}),
    ...(merged.snaps || next.snaps ? { snaps: { upright: (merged.snaps?.upright ?? true) && (next.snaps?.upright ?? true) } } : {}),
    ...(merged.lips || next.lips ? { lips: [...(merged.lips ?? []), ...(next.lips ?? [])] } : {}),
    ...(merged.teeth || next.teeth ? { teeth: [...(merged.teeth ?? []), ...(next.teeth ?? [])] } : {}),
  }), first);
  if (!crossed) return merged;
  return { ...merged, normals: previews.flatMap((preview, index) => preview.points.map(() => [...facings[index]] as [number, number, number])) };
}

/** A status message with the note that small holes of the mesh were closed first (#791). */
export function withClosedHolesNote(message: string, closedHoles = 0) {
  if (closedHoles < 1) return message;
  const note = tPlural(closedHoles, "status.holeClosedOne", "status.holesClosedMany");
  return `${/[.!?。]$/.test(message) ? message : `${message}.`} ${note}`;
}

/** A piece of filament's length as the messages show it: in half millimetres, without a trailing zero. */
/**
 * A split's status message with what its connectors came to (Discussion #832): the dowels to print beside the halves,
 * or the pieces of filament to cut for them (`filament`: their length in mm, Discussion #1986), the plugs that line them up, the dovetails that hold them and how they go together, the magnets to press in, or that none fit and the parts
 * were split without. Nothing for a split without connectors, or one that only cut holes. `pieces` for a split into more
 * than two pieces (Discussion #2244): the messages then speak of the pieces and the cut faces, not of two halves.
 */
export function withConnectorsNote(
  message: string,
  kind: SplitConnectorKind,
  tally?: SplitConnectorTally,
  filament?: number,
  pieces = false,
  workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] } = { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 },
) {
  if (kind === "none" || !tally || tally.faces === 0) return message;
  const count = tally.placed;
  const note = count === 0
    ? (pieces
      ? t(kind === "dovetail" ? "status.splitNoDovetailPieces" : kind === "lip" ? "status.splitNoLipPieces" : kind === "teeth" ? "status.splitNoTeethPieces" : kind === "snaps" ? "status.splitNoSnapsPieces" : "status.splitNoConnectorsPieces")
      : t(kind === "dovetail" ? "status.splitNoDovetail" : kind === "lip" ? "status.splitNoLip" : kind === "teeth" ? "status.splitNoTeeth" : kind === "snaps" ? "status.splitNoSnaps" : "status.splitNoConnectors"))
    : kind === "snaps"
      ? (pieces
        ? tPlural(count, "status.splitSnapsOnePieces", "status.splitSnapsManyPieces")
        : tPlural(count, "status.splitSnapsOne", "status.splitSnapsMany"))
    : kind === "lip"
      ? (() => {
        const base = pieces
          ? tPlural(count, "status.splitLipOnePieces", "status.splitLipManyPieces")
          : tPlural(count, "status.splitLipOne", "status.splitLipMany");
        return tally.lipDepth !== undefined ? `${base} ${t("split.lipMadeShallower", { depth: formatLengthWithUnit(tally.lipDepth, workspace) })}` : base;
      })()
    : kind === "teeth"
      ? (pieces
        ? tPlural(count, "status.splitTeethOnePieces", "status.splitTeethManyPieces")
        : tPlural(count, "status.splitTeethOne", "status.splitTeethMany"))
    : kind === "dowels" && filament !== undefined
      ? tPlural(count, "status.splitFilamentOne", "status.splitFilamentMany", { length: formatLengthWithUnit(filament, workspace) })
    : kind === "dowels"
      ? (pieces
        ? tPlural(count, "status.splitDowelsOnePieces", "status.splitDowelsManyPieces")
        : tPlural(count, "status.splitDowelsOne", "status.splitDowelsMany"))
      : kind === "magnets"
        ? tPlural(count, "status.splitMagnetsOne", "status.splitMagnetsMany", { magnets: 2 * count })
      : kind === "dovetail"
        ? (pieces
          ? tPlural(count, "status.splitDovetailOnePieces", "status.splitDovetailManyPieces")
          : tPlural(count, "status.splitDovetailOne", "status.splitDovetailMany"))
        : pieces
          ? tPlural(count, "status.splitPlugsOnePieces", "status.splitPlugsManyPieces")
          : tPlural(count, "status.splitPlugsOne", "status.splitPlugsMany");
  return `${/[.!?。]$/.test(message) ? message : `${message}.`} ${note}`;
}

/**
 * Why Split to fit cannot cut (splitFit.ts), in the panel's words, or null when it can: the part fits the plate as it
 * is, the plate has no room left in a direction, it would take too many pieces, or a dovetail or lip was chosen for a
 * part cut in more than one direction.
 */
export function splitFitRefusal(plan: SplitFitPlan | null, connectors: Pick<SplitConnectorOptions, "kind">): string | null {
  if (!plan) return t("status.splitNoGeometry");
  if (plan.status === "fits") return t(plan.turned ? "split.fitFitsTurned" : "split.fitFits");
  if (plan.status === "noRoom") return t("split.fitNoRoom", { axis: splitAxisLabel(plan.axis) });
  if (plan.status === "tooMany") {
    return plan.axis
      ? t("split.fitTooManyAxis", { count: plan.total, axis: splitAxisLabel(plan.axis), max: MAX_SPLIT_PIECES })
      : t("split.fitTooMany", { count: plan.total, max: MAX_SPLIT_FIT_PIECES });
  }
  if (splitFitConnectorNeedsOneDirection(connectors.kind) && splitFitDirections(plan) > 1) return t(connectors.kind === "teeth" ? "split.fitOneDirectionTeeth" : "split.fitOneDirection");
  return null;
}

/**
 * The pieces Split to fit made that do not fit the plate after all, measured on their own meshes (splitFitPieceFits):
 * the check the plan cannot make, as it knows the planes and not what the cut and its connectors gave each piece.
 * Holes and hidden parts are not printed and do not count.
 */
export function splitFitPiecesOverBed(parts: readonly WorkplaneShape[], bed: SplitFitBed): WorkplaneShape[] {
  return parts.filter((part) => {
    if (part.hole || part.hidden) return false;
    const vertices = meshForShape(part).vertices;
    const size = splitFitPieceSize(vertices);
    // On a round plate the piece's own outline decides, not its box: a round piece fits a plate its box's diagonal does not.
    return size !== null && !splitFitPieceFits(size, bed, bed.round ? splitFitPieceAcross(vertices) : undefined);
  });
}

/** The most pieces the status message names when some do not fit: the rest are counted. */
const FIT_NOTICE_NAMES = 3;

/**
 * Split to fit's status message: what the cut made, what its connectors came to (withConnectorsNote), and whether every
 * piece fits the plate - or which do not.
 */
export function splitFitNotice(
  parts: readonly WorkplaneShape[],
  bed: SplitFitBed,
  message: string,
  connectors: SplitConnectorOptions,
  tally?: SplitConnectorTally,
  workspace?: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] },
) {
  const withConnectors = withConnectorsNote(message, connectors.kind, tally, filamentDowels(connectors) ? filamentDowelLength(connectors) : undefined, true, workspace);
  const over = splitFitPiecesOverBed(parts, bed);
  const sentence = over.length === 0
    ? t("status.splitFitAllFit")
    : (() => {
      const names = over.slice(0, FIT_NOTICE_NAMES).map((part) => displayShapeName(part)).join(", ") + (over.length > FIT_NOTICE_NAMES ? ", …" : "");
      return tPlural(over.length, "status.splitFitOverOne", "status.splitFitOver", { names });
    })();
  return `${/[.!?。]$/.test(withConnectors) ? withConnectors : `${withConnectors}.`} ${sentence}`;
}

/** Why a mesh with openings too large to cap could not be cut, or null when that was not the cause (#791). */
function openHolesError(tally: HoleFillTallyMap) {
  const { open } = summarizeHoleFillTally(tally);
  return open > 0 ? t("status.holesTooLarge", { count: open }) : null;
}

export type SplitShapesOutcome =
  | { status: "stale" }
  | { status: "failed"; shape: WorkplaneShape; error: string }
  | {
    status: "done";
    replacements: Map<string, WorkplaneShape[]>;
    splitCount: number;
    /**
     * How many pieces the cut made, the dowels left out (Antigravity round 32): the solids, or the holes when only holes
     * were cut. A stretch counts the parts it made.
     */
    pieceCount: number;
    closedHoles: number;
    /** What the connectors came to, when the split was asked for them. */
    connectors?: SplitConnectorTally;
    /** The first pattern a stretch repeated (Discussion #2493). */
    pattern?: StretchPattern;
  };

/**
 * The cut of one target - or with `stretch` the target made that much longer there -, or `missed` when the plane does
 * not go through it, with `beyond` when it lies wholly on the side the plane's normal points to (a stretch moves it).
 */
export async function splitShapeIfCrossed(shape: WorkplaneShape, plane: SplitPlaneArgs, connectors?: SplitConnectorOptions, stretch?: number, stretchOptions?: StretchOptions) {
  const vertices = madeToKeep(() => meshForShape(shape)).vertices;
  if (!splitPlaneIntersectsPoints(vertices, plane.normal, plane.position)) {
    const [nx, ny, nz] = plane.normal;
    return { missed: true as const, beyond: vertices.some(([x, y, z]) => x * nx + y * ny + z * nz > plane.position + 1e-5) };
  }
  if (stretch !== undefined) return stretchShapeByPlane(shape, plane, stretch, stretchOptions);
  return splitShapeByPlane(shape, plane, connectors);
}

/** A group built again from its parts after a stretch, keeping what is its own (lib/LayerlingEditor's rebuildGroupFromParts). */
export type RebuildStretchedGroup = (group: WorkplaneShape, parts: WorkplaneShape[]) => Promise<WorkplaneShape | { error: string }>;

type StretchPartsResult =
  | { missed: true; beyond: boolean }
  | { parts: WorkplaneShape[]; closedHoles: number; pattern?: StretchPattern }
  | { parts: null; error?: string };

/** The spacing a stretch repeated a pattern at, and how many times (Discussion #2493): for the status line. */
export type StretchPattern = { period: number; copies: number };

/** `shape` moved as a whole by `offset` in the world (x, height, z), as a part beyond a stretch's plane goes. */
function shiftedShape(shape: WorkplaneShape, offset: Vec3): WorkplaneShape {
  const clean = (value: number) => (Math.abs(value) < 1e-9 ? 0 : Math.round(value * 1e6) / 1e6);
  return { ...shape, x: clean(shape.x + offset[0]), elevation: clean((shape.elevation ?? 0) + offset[1]), z: clean(shape.z + offset[2]) };
}

/**
 * Where a part of a group lies against the band a shorter stretch takes out, from the plane to `cut` past it: wholly in
 * it ("inside"), reaching past only one end of it (cut there and keep the side past it: `before` the plane or `beyond`
 * the band's far end), or null for a part the stretch deals with as always (wholly before the band, wholly beyond it, or
 * across the whole band).
 */
export function shorterStretchPart(shape: WorkplaneShape, plane: SplitPlaneArgs, cut: number): "inside" | { at: number; keep: "before" | "beyond" } | null {
  const length = Math.hypot(...plane.normal) || 1;
  const [nx, ny, nz] = plane.normal.map((value) => value / length);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const [x, y, z] of madeToKeep(() => meshForShape(shape)).vertices) {
    const along = x * nx + y * ny + z * nz;
    if (along < min) min = along;
    if (along > max) max = along;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  const start = plane.position;
  const end = plane.position + cut;
  const eps = 1e-5;
  if (max <= start + eps || min >= end - eps) return null;
  if (min >= start - eps && max <= end + eps) return "inside";
  if (min < start - eps && max <= end + eps) return { at: start, keep: "before" };
  if (min >= start - eps && max > end + eps) return { at: end, keep: "beyond" };
  return null;
}

/**
 * A group stretched part by part (Discussion #1707): the parts the plane crosses get longer, the parts wholly beyond it
 * move along by the length, the parts before it stay as they are, and the group is built again from them, so it stays a
 * group that can be ungrouped, its holes stay holes and its untouched parts keep their settings. A group inside it is
 * stretched the same way. Only a group whose parts lie where its box says (`groupCanKeepParts`: not mirrored, deformed,
 * filleted, textured or wrapped) goes so; any other is stretched as one body, as before.
 */
async function stretchGroupByParts(
  group: WorkplaneShape,
  plane: SplitPlaneArgs,
  stretch: number,
  splitOne: typeof splitShapeIfCrossed,
  rebuildGroup: RebuildStretchedGroup,
  offset: Vec3,
  stretchOptions?: StretchOptions,
): Promise<StretchPartsResult | null> {
  if (group.groupOperation !== "bundle" && !groupOpensAsDrawn(group)) return null;
  const children = openedParts(group);
  const holesCut = group.groupOperation !== "bundle" && children.some((child) => !child.hidden && !child.hole);
  const next: WorkplaneShape[] = [];
  let crossed = false;
  let beyondCount = 0;
  let shownCount = 0;
  let closedHoles = 0;
  let pattern: StretchPattern | undefined;
  for (const child of children) {
    // Shorter, the band from the plane to `cut` past it comes out, as the preview shows it on the group as one body
    // (Antigravity round 39): a part wholly in it goes, a part reaching past only one end of it keeps what lies past
    // that end. Asked only at the plane, a part in the band was moved back into the half that stays, and a part ending
    // in it could not be made shorter.
    const shorter = stretch < 0 && (stretchOptions?.fill ?? "cut") === "cut" ? shorterStretchPart(child, plane, -stretch) : null;
    if (shorter === "inside") {
      if (!child.hidden) crossed = true;
      continue;
    }
    if (shorter && !(groupCanKeepParts(child) && child.groupedShapes?.length)) {
      const trimmed = await splitOne(child, { ...plane, position: shorter.at });
      if ("missed" in trimmed) {
        if (!child.hidden) {
          shownCount += 1;
          if (shorter.keep === "beyond") beyondCount += 1;
        }
        next.push(shorter.keep === "before" ? child : shiftedShape(child, offset));
        continue;
      }
      if (!trimmed.parts || trimmed.parts.length < 2) return { parts: null, error: trimmed.parts ? undefined : trimmed.error };
      if (holesCut && child.tubeBoreHole === true && !child.hole && !child.hidden) return null;
      const piece = trimmed.parts[shorter.keep === "before" ? 1 : 0];
      // Still the part it was, only shorter: under its own id and name, with its folder, look and links.
      const kept = canonicalizeShape(carryShapePivot(child, carryPreservedShapeMetadata(child, { ...piece, id: child.id, name: child.name })));
      if (!child.hidden) crossed = true;
      closedHoles += trimmed.closedHoles ?? 0;
      next.push(shorter.keep === "before" ? kept : shiftedShape(kept, offset));
      continue;
    }
    const result: StretchPartsResult | null = groupCanKeepParts(child)
      ? await stretchGroupByParts(child, plane, stretch, splitOne, rebuildGroup, offset, stretchOptions)
      : await splitOne(child, plane, undefined, stretch, stretchOptions);
    if (!result) return null;
    // A hidden part goes along, but it is not what the group shows: whether the plane meets the group is up to the rest.
    if (!child.hidden) shownCount += 1;
    if ("missed" in result) {
      if (result.beyond && !child.hidden) beyondCount += 1;
      next.push(result.beyond ? shiftedShape(child, offset) : child);
      continue;
    }
    if (!result.parts) return { parts: null, error: result.error };
    // A tube whose bore cuts the group comes back a plain mesh, and its bore would no longer cut the rest on rebuilding:
    // the group is then stretched as one body.
    if (holesCut && child.tubeBoreHole === true && !child.hole && !child.hidden) return null;
    if (!child.hidden) crossed = true;
    closedHoles += result.closedHoles ?? 0;
    if ("pattern" in result && result.pattern) pattern ??= result.pattern;
    next.push(...result.parts);
  }
  // The plane in a gap between the parts still makes the group longer; wholly on one side it is missed. Replacing a
  // stretch of it (Discussion #2494) changes nothing there, so a gap is missed too.
  if (!crossed && (beyondCount === 0 || beyondCount === shownCount || stretchOptions?.fill === "replace")) return { missed: true, beyond: beyondCount > 0 };
  if (!next.some((part) => !part.hidden && (!holesCut || !part.hole))) return { parts: null, error: t("split.error.stretchTooShort") };
  if (next.length === 1) {
    const [part] = next;
    const finish = !groupShowsPartColors(group) ? group.finish : part.finish ?? group.finish;
    const appearance = !groupShowsPartColors(group)
      ? { color: group.color, multicolor: false, gridfinityLabelColor: undefined, paint: undefined }
      : groupShowsPartPaint(group) ? {} : { paint: undefined };
    const unwrapped = carryShapePivot(group, carryPreservedShapeMetadata(group, {
      ...part,
      id: group.id,
      name: group.name,
      hidden: group.hidden,
      ...(group.transparent ? { transparent: true } : toldOpaque(group) ? { transparent: transparencySetting(part, false) } : {}),
      finish,
      ...appearance,
    }));
    const single = canonicalizeShape(group.hole ? withHoleMode(unwrapped, true) : unwrapped);
    return { parts: [single], closedHoles, ...(pattern ? { pattern } : {}) };
  }
  const rebuilt = await rebuildGroup(group, next);
  if ("error" in rebuilt) return { parts: null, error: rebuilt.error };
  return { parts: [rebuilt], closedHoles, ...(pattern ? { pattern } : {}) };
}

/** One half of a group split part by part: the group built again from its side's parts, or its only part as it is. */
async function splitGroupHalf(group: WorkplaneShape, parts: WorkplaneShape[], rebuildGroup: RebuildStretchedGroup, side: "positive" | "negative", name: string): Promise<WorkplaneShape | null> {
  const id = createLocalId(`${group.id}-split-${side}`);
  // A group of one would only be in the way: the part stands for the half, in the colour the group showed it in.
  if (parts.length === 1) {
    const [part] = parts;
    const finish = !groupShowsPartColors(group) ? group.finish : part.finish ?? group.finish;
    // As the view draws it (groupChildAppearance): a group in one colour gives the part that colour, letters and paint
    // included; a part's own paint shows only where the group showed it (groupShowsPartPaint).
    const appearance = !groupShowsPartColors(group)
      ? { color: group.color, multicolor: false, gridfinityLabelColor: undefined, paint: undefined }
      : groupShowsPartPaint(group) ? {} : { paint: undefined };
    const only = {
      ...withNewName(part, name),
      id,
      hidden: group.hidden,
      ...(group.transparent ? { transparent: true } : toldOpaque(group) ? { transparent: transparencySetting(part, false) } : {}),
      finish,
      ...appearance,
    };
    return canonicalizeShape(group.hole ? withHoleMode(only, true) : only);
  }
  const rebuilt = await rebuildGroup(group, parts);
  if ("error" in rebuilt) return null;
  // The pivot and single-owner links belonged to the whole group; each new half turns round its own middle without claiming the whole group's links.
  return canonicalizeShape({
    ...withNewName(rebuilt, name),
    id,
    rotationPivot: undefined,
    pinnedSizes: undefined,
    pinnedSelections: undefined,
    formulas: undefined,
    lidFor: undefined,
    insertFor: undefined,
    moldOf: undefined,
    supportRibFor: undefined,
    surfaceFillOf: undefined,
    vasePartOf: undefined,
    gridfinityKeyOf: undefined,
    gridfinityClipOf: undefined,
    gridfinityLabelOf: undefined,
    gridfinityLabelShelf: undefined,
    gridfinityLabelOwnText: undefined,
    surfaceTextureMask: undefined,
    keepShapeZone: undefined,
  });
}

/**
 * A group split part by part (Discussion #2171): each solid the plane crosses is cut, a part wholly on one side stays as
 * it is and goes with that side, and each side is a group again, so it can be ungrouped and what was not cut keeps its
 * settings. A hole of a cutting group that the plane crosses goes whole into both sides: it cuts the same either way and
 * stays the exact hole it was. In a bundle, or a group of holes only, nothing is cut by a hole, so it is split like the
 * rest. A group inside is split the same way. Null when the group cannot go so; it is then split as one body.
 */
async function splitGroupByParts(
  group: WorkplaneShape,
  plane: SplitPlaneArgs,
  splitOne: typeof splitShapeIfCrossed,
  rebuildGroup: RebuildStretchedGroup,
): Promise<{ parts: WorkplaneShape[]; closedHoles: number } | null> {
  if (group.groupOperation !== "bundle" && !groupOpensAsDrawn(group)) return null;
  const children = openedParts(group);
  const holesCut = group.groupOperation !== "bundle" && children.some((child) => !child.hidden && !child.hole);
  const positive: WorkplaneShape[] = [];
  const negative: WorkplaneShape[] = [];
  let closedHoles = 0;
  const [nx, ny, nz] = plane.normal;
  for (const child of children) {
    if (holesCut && child.hole) {
      const vertices = madeToKeep(() => meshForShape(child)).vertices;
      const beyond = vertices.some(([x, y, z]) => x * nx + y * ny + z * nz > plane.position + 1e-5);
      if (splitPlaneIntersectsPoints(vertices, plane.normal, plane.position)) {
        positive.push(child);
        // Deep-clone with fresh IDs so nested hole groups and edge histories don't share IDs across both halves.
        negative.push(cloneWorkplaneShapeTreeWithFreshIds(child, "split"));
      } else {
        (beyond ? positive : negative).push(child);
      }
      continue;
    }
    // Whether the plane crosses a solid is asked where it is cut, off the page: for a large part that builds its mesh.
    const result = (groupCanKeepParts(child) ? await splitGroupByParts(child, plane, splitOne, rebuildGroup) : null)
      ?? await splitOne(child, plane);
    if ("missed" in result) {
      (result.beyond ? positive : negative).push(child);
      continue;
    }
    if (!result.parts || result.parts.length !== 2) return null;
    // A tube whose bore cuts the group comes back as two plain meshes, and its bore would no longer cut the rest on
    // rebuilding: the group is then split as one body.
    if (holesCut && child.tubeBoreHole === true && !child.hole && !child.hidden) return null;
    closedHoles += result.closedHoles ?? 0;
    positive.push(result.parts[0]);
    negative.push(result.parts[1]);
  }
  // A side of nothing but holes is not a half of the body: only a hole reaches across the plane there. Nor is a side of
  // hidden parts only: made the half on its own, a hidden part came out shown.
  const holds = (side: WorkplaneShape[]) => side.some((part) => !part.hidden && (!holesCut || !part.hole));
  if (!holds(positive) || !holds(negative)) return null;
  const label = splitAxisLabel(plane.axis);
  const first = await splitGroupHalf(group, positive, rebuildGroup, "positive", `${displayShapeName(group)} (${label}+)`);
  const second = first && await splitGroupHalf(group, negative, rebuildGroup, "negative", `${displayShapeName(group)} (${label}-)`);
  return first && second ? { parts: [first, second], closedHoles } : null;
}

/** How many pieces a cut made (SplitShapesOutcome.pieceCount): its solids, or its holes when it cut only holes. */
function splitPieceCount(pieces: readonly WorkplaneShape[]) {
  const solids = pieces.filter((piece) => !piece.hole).length;
  return solids > 0 ? solids : pieces.length;
}

/**
 * Splits every target the plane crosses; `stillCurrent` is asked after each one. `splitOne` makes
 * each cut, off the page in the editor (lib/geometryWorker.ts), the test whether the plane crosses
 * included: for a large import that test builds its whole mesh.
 */
export async function splitShapesByPlane(
  targets: readonly WorkplaneShape[],
  plane: SplitPlaneArgs,
  stillCurrent: () => boolean,
  splitOne: typeof splitShapeIfCrossed = splitShapeIfCrossed,
  connectors?: SplitConnectorOptions,
  stretch?: number,
  rebuildGroup?: RebuildStretchedGroup,
  stretchOptions?: StretchOptions,
): Promise<SplitShapesOutcome> {
  const replacements = new Map<string, WorkplaneShape[]>();
  // The pieces each cut made, its dowels (after the two halves) left out; a stretch's parts as they are.
  const made: WorkplaneShape[] = [];
  let splitCount = 0;
  let closedHoles = 0;
  let pattern: StretchPattern | undefined;
  let firstStretched: WorkplaneShape | undefined;
  // With several bodies a pattern may be on some only: the rest are drawn out, and only none at all fails (below).
  const partOptions: StretchOptions | undefined = stretchOptions?.fill === "pattern" ? { ...stretchOptions, orCut: true } : stretchOptions;
  // A stretch keeps each body whole, so it takes no connectors.
  const asked = stretch === undefined && connectors && connectors.kind !== "none" ? connectors : undefined;
  let tally: SplitConnectorTally | undefined = asked ? NO_CONNECTORS : undefined;
  // How far a stretch moves what lies beyond its plane: along the plane's normal, by the length (back for a minus one).
  const normalLength = Math.hypot(...plane.normal) || 1;
  // Replacing a stretch of the body (Discussion #2494) keeps its length: nothing moves.
  const offset: Vec3 = stretch === undefined || stretchOptions?.fill === "replace"
    ? [0, 0, 0]
    : [plane.normal[0] / normalLength * stretch, plane.normal[1] / normalLength * stretch, plane.normal[2] / normalLength * stretch];
  for (const shape of targets) {
    // Without connectors a group keeps its parts; connectors are laid out on the cut face of one body. A group that
    // cannot go part by part (null) is cut or stretched as one body.
    const result: StretchPartsResult | Awaited<ReturnType<typeof splitShapeIfCrossed>> = (stretch !== undefined && rebuildGroup && groupCanKeepParts(shape)
      ? await stretchGroupByParts(shape, plane, stretch, splitOne, rebuildGroup, offset, partOptions)
      : stretch === undefined && !asked && rebuildGroup && groupCanKeepParts(shape)
        ? await splitGroupByParts(shape, plane, splitOne, rebuildGroup)
        : null)
      ?? await splitOne(shape, plane, asked, stretch, partOptions);
    if (!stillCurrent()) return { status: "stale" };
    if ("missed" in result) {
      // Selected with the stretched ones, a part wholly beyond the plane moves along (Discussion #1707): a hole at the
      // end of a case stays at the end. It is not counted as stretched.
      // Replacing a stretch moves nothing, so nothing beyond it changes.
      if (stretch !== undefined && result.beyond && stretchOptions?.fill !== "replace") replacements.set(shape.id, [shiftedShape(shape, offset)]);
      continue;
    }
    if (!result.parts) return { status: "failed", shape, error: result.error ?? t("split.error.failedDefault") };
    replacements.set(shape.id, result.parts);
    for (const part of stretch === undefined ? result.parts.slice(0, 2) : result.parts) made.push(part);
    splitCount += 1;
    firstStretched ??= shape;
    closedHoles += result.closedHoles ?? 0;
    if ("pattern" in result && result.pattern) pattern ??= result.pattern;
    if (tally && "connectors" in result && result.connectors) tally = addConnectorTallies(tally, result.connectors);
  }
  if (stretchOptions?.fill === "pattern" && firstStretched && !pattern) return { status: "failed", shape: firstStretched, error: t("split.error.patternNotFound") };
  return { status: "done", replacements, splitCount, pieceCount: splitPieceCount(made), closedHoles, ...(tally ? { connectors: tally } : {}), ...(pattern ? { pattern } : {}) };
}

/**
 * The planes of a cut into several pieces, each with the room its connectors have (splitConnectorRoom); a single plane
 * as it is. The split (splitShapesIntoPieces) and the Split panel's connector preview both plane with these.
 */
export function withSplitConnectorRooms<T extends SplitPlaneArgs>(planes: readonly T[]): T[] {
  if (planes.length < 2) return [...planes];
  const positions = planes.map((plane) => plane.position);
  return planes.map((plane) => ({ ...plane, connectorRoom: splitConnectorRoom(plane.position, positions) }));
}

/**
 * Cuts the targets into pieces with several parallel planes (Discussion #2244), the lowest plane first: each cut takes
 * the side its plane's normal points to on to the next plane and leaves the other side as a finished piece, so a loose
 * part a cut makes (the dowels) is never cut again, and a target one plane misses waits for the next. `runCut` makes one
 * cut of a list of targets, as `splitShapesByPlane` does. The pieces of each target are named after it and counted
 * along the normal, "Box (1/4)" to "Box (4/4)"; the dowels follow them. Nothing is committed in between, so the caller
 * makes it one undo step. Each plane goes to `runCut` with its `connectorRoom` (splitConnectorRoom): its connectors reach
 * at most half way to the next plane, so a hole never runs through the next cut or into the next cut's holes, and the
 * preview (withSplitConnectorRooms) shows what is made.
 */
export async function splitShapesIntoPieces(
  targets: readonly WorkplaneShape[],
  planes: readonly SplitPlaneArgs[],
  runCut: (targets: WorkplaneShape[], plane: SplitPlaneArgs) => Promise<SplitShapesOutcome>,
): Promise<SplitShapesOutcome> {
  const outcome = await cutIntoPieces(targets, planes, runCut);
  if (outcome.status !== "done") return outcome;
  const { status, replacements, splitCount, pieceCount, closedHoles, connectors } = outcome;
  return { status, replacements, splitCount, pieceCount, closedHoles, ...(connectors ? { connectors } : {}) };
}

/** A cut into pieces with each target's pieces and dowels apart, by the target's id (cutIntoPieces). */
type PiecesOutcome = Exclude<SplitShapesOutcome, { status: "done" }>
  | (Extract<SplitShapesOutcome, { status: "done" }> & { piecesOf: Map<string, WorkplaneShape[]>; dowelsOf: Map<string, WorkplaneShape[]> });

/**
 * splitShapesIntoPieces with each target's pieces and dowels apart as well (`piecesOf`, `dowelsOf`, by the target's id),
 * so Split to fit tells them apart by where they came from, not by their names.
 */
async function cutIntoPieces(
  targets: readonly WorkplaneShape[],
  planes: readonly SplitPlaneArgs[],
  runCut: (targets: WorkplaneShape[], plane: SplitPlaneArgs) => Promise<SplitShapesOutcome>,
): Promise<PiecesOutcome> {
  type Pending = { shape: WorkplaneShape; source: WorkplaneShape };
  let pending: Pending[] = targets.map((shape) => ({ shape, source: shape }));
  const pieces = new Map<string, WorkplaneShape[]>();
  const loose = new Map<string, WorkplaneShape[]>();
  let closedHoles = 0;
  let tally: SplitConnectorTally | undefined;
  for (const plane of withSplitConnectorRooms(planes)) {
    if (!pending.length) break;
    const outcome = await runCut(pending.map((entry) => entry.shape), plane);
    if (outcome.status !== "done") {
      // A failure names the target it was cut from, not the piece it had come to.
      if (outcome.status === "failed") {
        const source = pending.find((entry) => entry.shape.id === outcome.shape.id)?.source ?? outcome.shape;
        return { ...outcome, shape: source };
      }
      return outcome;
    }
    closedHoles += outcome.closedHoles;
    if (outcome.connectors) tally = addConnectorTallies(tally ?? NO_CONNECTORS, outcome.connectors);
    pending = pending.map((entry) => {
      const parts = outcome.replacements.get(entry.shape.id);
      if (!parts || parts.length < 2) return entry;
      const [positive, negative, ...rest] = parts;
      pieces.set(entry.source.id, [...(pieces.get(entry.source.id) ?? []), negative]);
      if (rest.length) loose.set(entry.source.id, [...(loose.get(entry.source.id) ?? []), ...rest]);
      return { shape: positive, source: entry.source };
    });
  }
  const replacements = new Map<string, WorkplaneShape[]>();
  const piecesOf = new Map<string, WorkplaneShape[]>();
  const dowelsOf = new Map<string, WorkplaneShape[]>();
  pending.forEach(({ shape, source }) => {
    const below = pieces.get(source.id);
    if (!below) return;
    const all = [...below, shape];
    const named = all.map((piece, index) => withNewName(piece, `${displayShapeName(source)} (${index + 1}/${all.length})`));
    // Each cut lays its dowels beside the piece it cut, on that piece's floor, all in the same spot: the later sets go
    // down to the first one's floor and stand in a row in front of it, 3 mm apart.
    const looseParts = loose.get(source.id) ?? [];
    const floor = Math.min(...looseParts.map((part) => part.elevation ?? 0));
    let shift = 0;
    const dowels = looseParts.map((part) => {
      const moved = { ...part, name: t("split.dowelsName", { name: displayShapeName(source) }), elevation: floor, z: part.z + shift };
      shift += part.depth + 3;
      return moved;
    });
    replacements.set(source.id, [...named, ...dowels]);
    piecesOf.set(source.id, named);
    dowelsOf.set(source.id, dowels);
  });
  const pieceCount = splitPieceCount([...piecesOf.values()].flat());
  return { status: "done", replacements, splitCount: replacements.size, pieceCount, closedHoles, ...(tally ? { connectors: tally } : {}), piecesOf, dowelsOf };
}

/**
 * Cuts the targets into a grid for Split to fit (splitFit.ts): `passes` holds the planes of each direction cut, X first,
 * then Y, then Z, each the lowest first. Each pass cuts every piece the passes before it left, as `splitShapesIntoPieces`
 * cuts one direction, so a piece the plane misses waits for the next one and a loose part a cut makes (the dowels) is
 * never cut again. Each piece is named after its target and where it lies (splitFitPieceName, from `axes`): its place
 * along each direction is counted from its middle, so a piece of an L-shaped part that one plane misses still gets the
 * number of the slot it lies in. The dowels of all cuts stand in a row in front of the target's pieces, on their floor,
 * 3 mm apart, so none lies inside a neighbouring piece. Nothing is committed in between: the caller makes it one undo
 * step.
 */
export async function splitShapesIntoGrid(
  targets: readonly WorkplaneShape[],
  passes: readonly (readonly SplitPlaneArgs[])[],
  axes: readonly SplitFitAxisPlan[],
  runCut: (targets: WorkplaneShape[], plane: SplitPlaneArgs) => Promise<SplitShapesOutcome>,
): Promise<SplitShapesOutcome> {
  type Entry = { shape: WorkplaneShape; source: WorkplaneShape };
  let entries: Entry[] = targets.map((shape) => ({ shape, source: shape }));
  const loose = new Map<string, WorkplaneShape[]>();
  const cutSources = new Set<string>();
  let closedHoles = 0;
  let tally: SplitConnectorTally | undefined;
  for (const planes of passes) {
    if (!planes.length) continue;
    const outcome = await cutIntoPieces(entries.map((entry) => entry.shape), planes, runCut);
    if (outcome.status !== "done") {
      if (outcome.status === "failed") {
        const source = entries.find((entry) => entry.shape.id === outcome.shape.id)?.source ?? outcome.shape;
        return { ...outcome, shape: source };
      }
      return outcome;
    }
    closedHoles += outcome.closedHoles;
    if (outcome.connectors) tally = addConnectorTallies(tally ?? NO_CONNECTORS, outcome.connectors);
    const { piecesOf, dowelsOf } = outcome;
    entries = entries.flatMap((entry) => {
      const cut = piecesOf.get(entry.shape.id);
      if (!cut) return [entry];
      cutSources.add(entry.source.id);
      const dowels = dowelsOf.get(entry.shape.id) ?? [];
      if (dowels.length) loose.set(entry.source.id, [...(loose.get(entry.source.id) ?? []), ...dowels]);
      return cut.map((shape) => ({ shape, source: entry.source }));
    });
  }
  const replacements = new Map<string, WorkplaneShape[]>();
  const gridPieces: WorkplaneShape[] = [];
  for (const target of targets) {
    if (!cutSources.has(target.id)) continue;
    const named = entries
      .filter((entry) => entry.source.id === target.id)
      .map(({ shape }) => {
        const middle: [number, number, number] = [shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z];
        return { shape, cell: splitFitCell(middle, axes) };
      })
      .sort((a, b) => {
        // X first, then Y, then Z, as the names read.
        for (let index = 0; index < a.cell.length; index += 1) if (a.cell[index] !== b.cell[index]) return a.cell[index] - b.cell[index];
        return 0;
      })
      .map(({ shape, cell }) => withNewName(shape, splitFitPieceName(displayShapeName(target), cell, axes)));
    const looseParts = loose.get(target.id) ?? [];
    const front = Math.max(...named.map((piece) => shapeBedFootprint(piece).maxZ));
    const floor = Math.min(...named.map((piece) => piece.elevation ?? 0));
    let shift = DOWEL_ROW_GAP;
    const dowels = looseParts.map((part) => {
      const moved = { ...part, name: t("split.dowelsName", { name: displayShapeName(target) }), elevation: floor, z: front + shift + part.depth / 2 };
      shift += part.depth + DOWEL_ROW_GAP;
      return moved;
    });
    replacements.set(target.id, [...named, ...dowels]);
    gridPieces.push(...named);
  }
  return { status: "done", replacements, splitCount: replacements.size, pieceCount: splitPieceCount(gridPieces), closedHoles, ...(tally ? { connectors: tally } : {}) };
}

/**
 * The planes of Split to fit (splitFit.ts) as the cuts take them: one list for each direction cut, X first, then Y, then
 * Z, each plane with the room its connectors have between its neighbours (withSplitConnectorRooms) and the planes of the
 * other directions as dividers they keep `clear` mm from (splitFitDividers). The preview plans every plane of all of them
 * on the whole selection and finds what the cuts find, one direction after the other.
 */
export function splitFitPlaneGroups(planes: readonly ModelSplitPlane[], clear: number): SplitPlaneArgs[][] {
  const dividers = splitFitDividers(planes, clear);
  const args: SplitPlaneArgs[] = planes.map((plane, index) => ({
    axis: plane.axis,
    normal: plane.normal,
    position: plane.position,
    ...(dividers[index].length ? { connectorDividers: dividers[index] } : {}),
  }));
  // A dovetail's tongues stay on the minus side here: the room each piece has on the plate was counted with them there.
  const keepSides = (plane: SplitPlaneArgs): SplitPlaneArgs => ({ ...plane, connectorRoom: { ...(plane.connectorRoom ?? { above: Infinity, below: Infinity }), keepSides: true } });
  return SPLIT_FIT_AXES.map((axis) => withSplitConnectorRooms(args.filter((plane) => plane.axis === axis)).map(keepSides)).filter((group) => group.length > 0);
}

/** How far apart the rows of dowels of Split to fit stand, and from the pieces, in mm. */
/**
 * Lays the loose dowels a split made clear of every body (Discussion #2583). A cut stands its dowels beside the piece it
 * cut, which is only free of other bodies when that piece is alone: split the three strips of an earlier split again
 * and the dowels of the first strip stand inside the second, those of the second inside the third, hidden in them
 * (they are lower than the plate). A dowel that overlaps another body in plan and in height moves, with its z kept, to
 * a row right of everything, 3 mm apart; so does one that lies on another dowel of the same split. `replacements` is what the split made (the sources' ids to their parts, the
 * dowels after the pieces, named `split.dowelsName`), `scene` the shapes before it.
 */
export function withLooseDowelsClear(replacements: Map<string, WorkplaneShape[]>, scene: readonly WorkplaneShape[], workspace?: PlateWorkspace) {
  const sourceName = new Map(scene.map((shape) => [shape.id, displayShapeName(shape)] as const));
  const isDowel = (sourceId: string, part: WorkplaneShape) => part.name === t("split.dowelsName", { name: sourceName.get(sourceId) ?? "" });
  // Reference images and rulers lie under or beside the work and are no obstacle.
  const bodies: WorkplaneShape[] = scene.filter((shape) => !replacements.has(shape.id) && !shape.hidden && !isNonSolidShape(shape));
  const loose: WorkplaneShape[] = [];
  replacements.forEach((parts, sourceId) => parts.forEach((part) => (isDowel(sourceId, part) ? loose : bodies).push(part)));
  const touches = (a: WorkplaneShape, b: WorkplaneShape) => {
    const fa = shapeBedFootprint(a);
    const fb = shapeBedFootprint(b);
    const ya = shapeVerticalExtent(a);
    const yb = shapeVerticalExtent(b);
    const eps = 1e-6;
    return fa.minX < fb.maxX - eps && fb.minX < fa.maxX - eps && fa.minZ < fb.maxZ - eps && fb.minZ < fa.maxZ - eps && ya.minY < yb.maxY - eps && yb.minY < ya.maxY - eps;
  };
  // A dowel also moves where it lies on one the split made before it (two sources standing side by side).
  const clear: WorkplaneShape[] = [];
  const hidden: WorkplaneShape[] = [];
  loose.forEach((dowel) => (bodies.some((body) => touches(dowel, body)) || clear.some((kept) => touches(dowel, kept)) ? hidden : clear).push(dowel));
  if (!hidden.length) return replacements;
  const multiPlate = Boolean(workspace && plateCount(workspace) > 1);
  const all = [...bodies, ...clear];
  const cursorByPlate = new Map<number, number>();
  const moved = new Map<string, WorkplaneShape>();
  hidden.forEach((dowel) => {
    const plate = multiPlate ? plateOfShape(workspace!, dowel) : 0;
    let cursor = cursorByPlate.get(plate);
    if (cursor === undefined) {
      const samePlate = multiPlate ? all.filter((shape) => plateOfShape(workspace!, shape) === plate) : all;
      const obstacles = samePlate.length ? samePlate : all;
      cursor = Math.max(...obstacles.map((shape) => shapeBedFootprint(shape).maxX)) + 2 * DOWEL_ROW_GAP;
    }
    const footprint = shapeBedFootprint(dowel);
    moved.set(dowel.id, { ...dowel, x: dowel.x + cursor - footprint.minX });
    cursorByPlate.set(plate, cursor + footprint.maxX - footprint.minX + DOWEL_ROW_GAP);
  });
  const result = new Map<string, WorkplaneShape[]>();
  replacements.forEach((parts, sourceId) => result.set(sourceId, parts.map((part) => moved.get(part.id) ?? part)));
  return result;
}

const DOWEL_ROW_GAP = 3;

export function manifoldMeshToPositions(mesh: InstanceType<ManifoldToplevel["Mesh"]>) {
  const positions: number[] = [];
  const numProp = mesh.numProp;
  for (let i = 0; i < mesh.triVerts.length; i += 1) {
    const vertexIndex = mesh.triVerts[i];
    const offset = vertexIndex * numProp;
    positions.push(mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]);
  }
  return positions;
}

function positionsInteriorTriangleCount(positions: number[], cutters: WorkplaneShape[], strictInterior = false) {
  let count = 0;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const centroid: Vec3 = [
      (positions[i] + positions[i + 3] + positions[i + 6]) / 3,
      (positions[i + 1] + positions[i + 4] + positions[i + 7]) / 3,
      (positions[i + 2] + positions[i + 5] + positions[i + 8]) / 3,
    ];
    if (cutters.some((cutter) => pointInsideHoleShape(centroid, cutter, strictInterior))) {
      count += 1;
    }
  }
  return count;
}

function meshPositionsToGroupShape(selection: WorkplaneShape[], solids: WorkplaneShape[], positions: number[], idPrefix: string, groupChildren?: WorkplaneShape[]): WorkplaneShape | null {
  if (positions.length < 9) {
    return null;
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }

  if (![minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite)) {
    return null;
  }

  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const rawWidth = Math.max(MIN_SHAPE_DIMENSION, maxX - minX);
  const rawHeight = Math.max(MIN_SHAPE_DIMENSION, maxY - minY);
  const rawDepth = Math.max(MIN_SHAPE_DIMENSION, maxZ - minZ);
  const width = cleanModelDimension(rawWidth);
  const height = cleanModelDimension(rawHeight);
  const depth = cleanModelDimension(rawDepth);
  const normalizedPositions: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    normalizedPositions.push(positions[i] - centerX, positions[i + 1] - minY, positions[i + 2] - centerZ);
  }

  const firstSolid = solids[0];
  const finish = sharedSolidFinish(groupChildren ?? solids);
  return {
    id: createLocalId(idPrefix),
    name: "Group",
    kind: "mesh",
    color: firstSolid.color,
    ...(finish ? { finish } : {}),
    x: centerX,
    z: centerZ,
    elevation: minY,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    importedMesh: {
      positions: normalizedPositions,
      baseWidth: rawWidth,
      baseDepth: rawDepth,
      baseHeight: rawHeight,
      triangleCount: Math.floor(normalizedPositions.length / 9),
      sourceFormat: "json",
    },
    groupedBaseWidth: width,
    groupedBaseDepth: depth,
    groupedBaseHeight: height,
    groupedShapes: (groupChildren ?? selection).map((shape) => cloneAsGroupChild(shape, centerX, centerZ, minY)),
    locked: false,
    hidden: false,
  };
}

function manifoldMeshToMeshData(mesh: InstanceType<ManifoldToplevel["Mesh"]>, name: string): MeshData {
  const numProp = mesh.numProp;
  const vertices: Vec3[] = [];
  for (let offset = 0; offset + 2 < mesh.vertProperties.length; offset += numProp) {
    vertices.push([mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]]);
  }
  const faces: [number, number, number][] = [];
  for (let offset = 0; offset + 2 < mesh.triVerts.length; offset += 3) {
    faces.push([mesh.triVerts[offset], mesh.triVerts[offset + 1], mesh.triVerts[offset + 2]]);
  }
  return { name, vertices, faces };
}

/**
 * Was sich durchdringt, wird fuer die Ausfuhr zu einem Koerper. Sonst stehen
 * zwei ineinander steckende Huellen in der Datei: der Schneider raeumt das
 * meist still auf, CGAL bricht daran ab. Getrennte Teile bleiben getrennt, und
 * wenn die Vereinigung nicht gelingt, geht die Ausfuhr trotzdem durch - nur
 * eben mit den einzelnen Koerpern und einem Hinweis.
 */
/**
 * A group of solids without holes is the loose pile of its parts' surfaces,
 * so its parts overlap each other even when nothing else does.
 */
function isPileOfSolids(shape: WorkplaneShape) {
  return Boolean(shape.groupedShapes && shape.groupedShapes.length > 1 && !shape.importedMesh);
}

/** Meshes side by side as one list of corners and triangles, nothing joined. */
function piledMeshes(parts: readonly MeshData[]): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (const part of parts) {
    const offset = vertices.length;
    for (const vertex of part.vertices) vertices.push(vertex);
    for (const [a, c, d] of part.faces) faces.push([a + offset, c + offset, d + offset]);
  }
  return { name: parts[0]?.name ?? "", vertices, faces };
}

/**
 * How many edges of a mesh a slicer would call broken once the corners are welded as an STL holds them (32-bit numbers):
 * edges that are not used once each way by two faces (more than two faces, one, or two running the same way), plus the
 * triangles that collapse to a line. 0 for a closed mesh.
 */
function stlEdgeFaults(mesh: MeshData): number {
  const ids = new Map<string, number>();
  const weld = new Int32Array(mesh.vertices.length);
  mesh.vertices.forEach((vertex, index) => {
    const key = `${Math.fround(vertex[0])},${Math.fround(vertex[1])},${Math.fround(vertex[2])}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
    }
    weld[index] = id;
  });
  const span = ids.size + 1;
  // Per edge, the faces running one way count 1 and the faces running the other way 0x10000: a good edge is 0x10001.
  const uses = new Map<number, number>();
  const use = (from: number, to: number) => {
    const key = from < to ? from * span + to : to * span + from;
    uses.set(key, (uses.get(key) ?? 0) + (from < to ? 1 : 0x10000));
  };
  let collapsed = 0;
  for (const face of mesh.faces) {
    const p = weld[face[0]], q = weld[face[1]], r = weld[face[2]];
    if (p === q || q === r || p === r) {
      collapsed += 1;
      continue;
    }
    use(p, q);
    use(q, r);
    use(r, p);
  }
  let faults = collapsed;
  uses.forEach((count) => {
    if (count !== 0x10001) faults += 1;
  });
  return faults;
}

async function unionOverlappingExportMeshesRaw(shapes: WorkplaneShape[], meshes: MeshData[], cut?: readonly boolean[], options?: { painted?: boolean; partsOf?: ExportPartsOf }) {
  // The meshes whose loose pieces are parts someone drew. A body a loose hole was cut from is none any more. A mesh
  // layerling worked out itself, such as a group cut with its holes, may hold the splinters of that cut, so it is
  // marked: there only a piece of more than a handful of triangles is a drawn one. Every group the editor keeps is
  // such a mesh, and left out altogether the teeth and dots of a grouped logo still went as splinters (Issue #1781).
  const drawnMeshes = (indices: readonly number[]): DrawnMesh[] => indices
    .filter((index) => !cut?.[index])
    .map((index) => (shapes[index]?.importedMesh?.sourceFormat === "json" ? { ...meshes[index], workedOut: true } : meshes[index]));
  const gruppen = overlappingExportClusters(meshes.map((mesh) => meshBounds(mesh.vertices)));
  if (!gruppen.some((gruppe) => gruppe.length > 1 || isPileOfSolids(shapes[gruppe[0]]))) {
    return { meshes, quellen: meshes.map((_, index) => index), verschmolzen: 0, gescheitert: 0, gestutzt: meshes.map((_, index) => Boolean(cut?.[index])), gezeichnet: meshes.map((_, index) => drawnMeshes([index])) };
  }
  const runtime = await getManifoldRuntime().catch(() => null);
  const ergebnis: MeshData[] = [];
  // Which results a cut or a merge of several bodies made: only there a splinter can have been left behind (#585).
  const gestutzt: boolean[] = [];
  // The meshes each result was made from: their loose pieces are parts someone drew, not splinters (Issue #1781).
  const gezeichnet: DrawnMesh[][] = [];
  // Which input shape each result stands for - a merged body takes its first
  // member, so the 3MF export can keep names and colours.
  const quellen: number[] = [];
  let verschmolzen = 0;
  let gescheitert = 0;
  for (const gruppe of gruppen) {
    if (gruppe.length === 1 && !isPileOfSolids(shapes[gruppe[0]])) {
      ergebnis.push(meshes[gruppe[0]]);
      quellen.push(gruppe[0]);
      gestutzt.push(Boolean(cut?.[gruppe[0]]));
      gezeichnet.push(drawnMeshes(gruppe));
      continue;
    }
    const created: ManifoldSolid[] = [];
    let vereinigt: MeshData | null = null;
    try {
      // A body a loose hole was cut from is joined as its cut mesh, not rebuilt from its uncut shape.
      let union: ManifoldSolid | null = null;
      if (gruppe.length === 1 && cut?.[gruppe[0]] && knownExportFaceColors(meshes[gruppe[0]])) {
        // Joined and coloured as it was cut (cutInColors): joined again it would lose its colours.
        vereinigt = meshes[gruppe[0]];
      } else if (runtime && gruppe.some((index) => cut?.[index])) {
        const parts = gruppe.map((index) => normalizedMeshManifold(runtime, meshes[index], created));
        if (parts.every(Boolean)) union = parts.length === 1 ? parts[0] : runtime.Manifold.union(parts as ManifoldSolid[]);
      } else if (runtime) {
        const members = gruppe.map((index) => shapes[index]);
        union = withWholeArchParts(runtime, members, created, () => shapesToManifoldUnion(runtime, members, created, true), false);
      }
      if (union) created.push(union);
      if (union && union.status() === "NoError" && union.numTri() > 0) {
        vereinigt = manifoldMeshToMeshData(union.getMesh(), meshes[gruppe[0]].name);
        // Rebuilding a Multicolor group from its parts drops the paint cuts made in exportBodiesWithLooseHoles:
        // cut the painted parts' strokes into the unioned mesh so circles, brushes and height bands survive.
        if (options?.painted && gruppe.length === 1 && !cut?.[gruppe[0]]) {
          vereinigt = paintCutGroupMesh(shapes[gruppe[0]], vereinigt) ?? vereinigt;
          if (runtime && options.partsOf) vereinigt = flushGroupInColors(runtime, shapes[gruppe[0]], meshes[gruppe[0]], union, options.partsOf, created) ?? vereinigt;
        }
      }
    } catch (error) {
      // A file with bodies left unjoined would say the bodies are at fault; the export says what happened instead.
      if (noteManifoldFault(error)) throw error;
      vereinigt = null;
    } finally {
      Array.from(new Set(created)).forEach(disposeManifold);
    }
    // A textured body and its pattern part (exportPatternPairOf) lie on each other a hair apart in a real wall; joined,
    // that can leave edges of four faces and slivers that a slicer cannot repair without the texture. When the two as
    // the closed shells they are are the cleaner file, they stay so, as a slicer joins them when it cuts the layers
    // (Discussion #2676). A join that comes out clean, as on a plain box, stays one body.
    const pairedParts = gruppe.length > 1 && exportPatternPairOf(shapes[gruppe[0]]) !== undefined
      && gruppe.every((index) => exportPatternPairOf(shapes[index]) === exportPatternPairOf(shapes[gruppe[0]]));
    // The weight estimate and the drawing take the same two shells (exportSolidVolume, buildDrawing): the volume is then
    // whole where the broken join lost a share of it, and the surface at their meeting faces is counted twice.
    const unionFaults = vereinigt && pairedParts ? stlEdgeFaults(vereinigt) : 0;
    if (vereinigt && unionFaults > 0 && stlEdgeFaults(piledMeshes(gruppe.map((index) => meshes[index]))) < unionFaults) {
      gruppe.forEach((index) => {
        ergebnis.push(meshes[index]);
        quellen.push(index);
        gestutzt.push(Boolean(cut?.[index]));
        gezeichnet.push(drawnMeshes([index]));
      });
      continue;
    }
    if (vereinigt && vereinigt.faces.length > 0) {
      ergebnis.push(vereinigt);
      quellen.push(gruppe[0]);
      // One shape that is only a pile of its own pieces, such as a text, has lost nothing by being joined.
      gestutzt.push(gruppe.length > 1 || gruppe.some((index) => cut?.[index]));
      gezeichnet.push(drawnMeshes(gruppe));
      if (gruppe.length > 1) verschmolzen += gruppe.length;
    } else {
      gruppe.forEach((index) => {
        ergebnis.push(meshes[index]);
        quellen.push(index);
        gestutzt.push(Boolean(cut?.[index]));
        gezeichnet.push(drawnMeshes([index]));
      });
      gescheitert += 1;
    }
  }
  return { meshes: ergebnis, quellen, verschmolzen, gescheitert, gestutzt, gezeichnet };
}

/**
 * Das Volumen dessen, was eine STL enthielte: nur sichtbare Koerper, Gruppen
 * mit ihren Aussparungen verrechnet, Durchdringungen nur einmal gezaehlt.
 * Daraus schaetzt das Exportfenster Gewicht und Filament.
 */
/**
 * The bodies an export writes, with every hole left ungrouped taken out of the bodies it
 * reaches (#203) - as the view shades it, as grouping would cut it and as the STEP export
 * already did. Only the holes that go along count: with a selection, the selected ones.
 * A body cut away entirely drops out; one whose cut fails stays whole and is counted.
 */
/** The kernel, loaded if it is not yet, or null where it cannot load (no page to load it from); never throws. */
async function manifoldRuntimeIfAny() {
  const loaded = loadedManifoldRuntime();
  if (loaded) return loaded;
  try {
    return await getManifoldRuntime();
  } catch {
    return null;
  }
}

/**
 * The parts of a body that show their own colours, null for a body with none; whoever makes them frees them. Those lying
 * inside it, whose colours the walls cut into it take, or with `drawn` those its mesh is made of: a group inside it that
 * was cut is one of them there, as it was left.
 */
export type ExportPartsOf = (shape: WorkplaneShape, drawn?: boolean) => PartColorSolid[] | null;

/**
 * The colour of every face of an export mesh made of `shape`, or null for a body that goes in one colour: as it was noted
 * (knownExportFaceColors); of a painted body the paint a face lies on, and for one that lies on none, the wall of a hole or
 * the pocket of another body, the colour of the part behind it, else the body's own; of a group the colours of its parts.
 */
export function exportMeshFaceColors(mesh: MeshData, shape: WorkplaneShape | undefined, partsOf: ExportPartsOf): string[] | null {
  const painted = knownExportFaceColors(mesh) ?? (shape ? paintOfExportFaces(mesh, shape) : null);
  if (!shape || (painted && !painted.includes(undefined))) return painted as string[] | null;
  const parts = partsOf(shape);
  if (!painted) return parts && exportFaceColors(mesh, parts, shape.color);
  return withWallColors(mesh, painted, parts, shape.color);
}

/** The colours of a mesh's faces with those not known yet, all of them inside the body, those of the parts they lie in, else `own`. */
function withWallColors(mesh: MeshData, colors: readonly (string | undefined)[], parts: PartColorSolid[] | null, own: string): string[] {
  const walls = colors.flatMap((color, face) => (color === undefined ? [face] : []));
  // Not a part's paint: that ends at its surface.
  const found = parts && exportFaceColors({ ...mesh, faces: walls.map((face) => mesh.faces[face]) }, parts.map((part) => ({ ...part, faceColors: undefined })), own);
  const all = [...colors];
  walls.forEach((face, at) => { all[face] = found?.[at] ?? own; });
  return all as string[];
}

/**
 * A group of solids in its parts' colours joined to one mesh with the colour of every face, noted for
 * knownExportFaceColors, where two of its parts share ground, a label let in flush with a plate (partsJoinedInColors).
 * Null for any other group or body: `joined`, the group joined without its colours, is good enough there. Null as well
 * where it would not be the same body.
 */
function flushGroupInColors(runtime: ManifoldToplevel, shape: WorkplaneShape, pile: MeshData, joined: ManifoldSolid, partsOf: ExportPartsOf, created: ManifoldSolid[]): MeshData | null {
  try {
    const parts = isPileOfSolids(shape) && hasOwnFaceColors(shape) ? partsOf(shape, true) : null;
    const sharing = parts && partsSharingGround(parts);
    if (!sharing?.some((earlier) => earlier.length > 0)) return null;
    const colored = partsJoinedInColors(runtime, pile, parts!, sharing, partSolids(runtime, widenedCutterMesh, created), created);
    if (!colored?.shared || !sameVolume(closedMeshVolume(colored.mesh.vertices, colored.mesh.faces), joined.volume())) return null;
    rememberExportFaceColors(colored.mesh, colored.colors);
    return colored.mesh;
  } catch (error) {
    // The colours of a join must not cost the join: it stays as it is without them, unless the kernel gave out.
    if (noteManifoldFault(error)) throw error;
    return null;
  }
}

/**
 * `mesh`, an export mesh of `shape`, with the `cutters` taken off, every face of what is left in its colour
 * (knownExportFaceColors). The kernel lays new triangles wherever it cuts, and one across a flat side can be as long as
 * the side: asked for the colour at its middle, it ran over into the next one's ground. So the body goes in with a run
 * for each colour, and no triangle is laid across the border of two. A wall a cutter leaves has the colour of the part of
 * the body behind it, divided where one part ends and the next begins, or the body's own. "empty" when nothing is left;
 * null for a body in one colour, and where the kernel does not take it with its colours.
 */
function cutInColors(runtime: ManifoldToplevel, shape: WorkplaneShape, mesh: MeshData, cutters: readonly ManifoldSolid[], partsOf: ExportPartsOf, created: ManifoldSolid[]): MeshData | "empty" | null {
  try {
    return withoutCutters(runtime, shape, mesh, cutters, partsOf, created);
  } catch (error) {
    // The colours of a cut must not cost the cut: it is made without them, unless the kernel gave out.
    if (noteManifoldFault(error)) throw error;
    return null;
  }
}

function withoutCutters(runtime: ManifoldToplevel, shape: WorkplaneShape, mesh: MeshData, cutters: readonly ManifoldSolid[], partsOf: ExportPartsOf, created: ManifoldSolid[]): MeshData | "empty" | null {
  const parts = partsOf(shape);
  const solidOf = partSolids(runtime, widenedCutterMesh, created);
  const drawn = isPileOfSolids(shape) && !knownExportFaceColors(mesh) ? partsOf(shape, true) : null;
  const group = drawn && partsJoinedInColors(runtime, mesh, drawn, partsSharingGround(drawn), solidOf, created);
  const colors = group?.colors ?? exportMeshFaceColors(mesh, shape, partsOf);
  if (!colors) return null;
  const before = { mesh: group?.mesh ?? mesh, colors };
  let runs = new Map<number, string>();
  // The joined parts are a solid already, only not with the ground two of them share divided.
  let body = group && !group.shared ? null : coloredSolid(runtime, before, runs, created);
  if (body) body = withShellsJoined(runtime, body, created);
  else if (group) [body, runs] = [group.solid, group.runs];
  if (!body) return null;
  const ofBody = new Set(runs.keys());
  const whole = cutters.length === 1 ? cutters[0] : runtime.Manifold.union([...cutters]);
  if (cutters.length > 1) created.push(whole);
  const tool = (parts && cutterInPartColors(runtime, whole, cutters.map((cutter) => cutter.boundingBox()), parts, solidOf, runs, created)) ?? whole;
  const rest = body.subtract(tool);
  created.push(rest);
  if (rest.status() !== "NoError") return null;
  if (rest.numTri() === 0) return "empty";
  const made = rest.getMesh();
  try {
    const left = manifoldMeshToMeshData(made, mesh.name);
    // A run of neither is that of walls with one part alone round them, or none.
    const found = withWallColors(left, runColors(made, runs), parts, shape.color);
    const walls = runColors(made, new Map([...ofBody].map((run) => [run, "body"]))).map((own) => !own);
    const result = shavedFacesInColors(runtime, { mesh: left, colors: found }, walls, before) ?? { mesh: left, colors: found };
    rememberExportFaceColors(result.mesh, result.colors);
    return result.mesh;
  } finally {
    disposeManifold(made);
  }
}

export async function exportBodiesWithLooseHoles(visible: readonly WorkplaneShape[], options: { painted?: boolean; partsOf?: ExportPartsOf } = {}) {
  const candidateSolids = visible.filter((shape) => !shape.hole && !isNonSolidShape(shape));
  // A file that keeps colours (3MF, OBJ) takes a painted body cut along its paint (paintMesh.ts), the kernel loaded
  // first so the strokes are cut in rather than coloured on whole faces. An STL stays one colour and as it was.
  // The parts of a group that shows its parts' colours keep their paint too (multicolorExportSolids).
  // The kernel is loaded first for every export, not only a painted one: in a fresh worker (after an aborted or timed-out
  // job) a Skadis board, a Gridfinity bin, an arch or a box frame were otherwise built as their stand-ins, a board
  // without holes and a bin without walls (Antigravity round 34). Once loaded this is the same promise again.
  const runtime = await manifoldRuntimeIfAny();
  const candidatePainted = candidateSolids.map((shape) => (options.painted ? paintedWorldMesh(shape)?.mesh ?? paintCutGroupMesh(shape) : undefined));
  const candidateMeshes = candidateSolids.map((shape, index) => candidatePainted[index] ?? meshForShape(shape));
  const solids: WorkplaneShape[] = [];
  const paintedMeshes: (MeshData | null | undefined)[] = [];
  const meshes: MeshData[] = [];
  candidateSolids.forEach((shape, index) => {
    if (candidateMeshes[index].faces.length === 0) return;
    solids.push(shape);
    paintedMeshes.push(candidatePainted[index]);
    meshes.push(candidateMeshes[index]);
  });
  const holes = visible.filter((shape) => shape.hole && !isNonSolidShape(shape));
  const untouched = { solids, meshes, cut: solids.map(() => false), holeCutsFailed: 0 };
  if (holes.length === 0 || solids.length === 0) return untouched;
  const solidBounds = meshes.map((mesh) => meshBounds(mesh.vertices));
  // A hole of a bundle passes the bundle's own parts by (expandBundles), as in the STEP export: a bundled peg with a
  // wider hole round it went out cut away entirely (Antigravity round 35).
  const solidScopes = solids.map(exportBundleScopeOf);
  const holeScopes = holes.map(exportBundleScopeOf);
  // Build each overlapping hole's Manifold solid once and reuse it across every solid it touches.
  const sharedCutterCreated: ManifoldSolid[] = [];
  try {
    // Padded like a grouped cut, so a hole flush with a face goes cleanly through it.
    // A wall-widened cutter only needs widening when its loose bounds can reach at least one solid outside its own
    // bundle scope; deferring widening until a solid actually builds its body preserves Manifold originalID ordering
    // (for unpainted and painted cuts alike) and reuses the widened solid instead of rebuilding a third Manifold.
    const roughMargin = CUTTER_LATERAL_PADDING + CUTTER_PADDING + 1e-2;
    type LooseCutterEntry = {
      padded: WorkplaneShape;
      wallWidened: boolean;
      roughBounds: ReturnType<typeof meshBounds>;
      exactBounds: ReturnType<typeof meshBounds>;
      data: MeshData | null;
      solid: ManifoldSolid | null;
      built: boolean;
    };
    const cutters: (LooseCutterEntry | null)[] = holes.map((hole, holeIndex) => {
      const padded = paddedCutterShape(hole);
      const holeScope = holeScopes[holeIndex];
      if (wallWidenedCutters.has(padded)) {
        const roughBounds = boundsForShapesOfVertices([hole]);
        const maybeReaches = solidBounds.some((bounds, solidIndex) => {
          const scope = solidScopes[solidIndex];
          return (scope === undefined || holeScope !== scope)
            && Boolean(bounds && boundsOverlap(bounds, roughBounds, roughMargin));
        });
        if (!maybeReaches) return null;
        return { padded, wallWidened: true, roughBounds, exactBounds: null, data: null, solid: null, built: false };
      }
      const data = meshForShape(padded);
      const bounds = meshBounds(data.vertices);
      return { padded, wallWidened: false, roughBounds: bounds, exactBounds: bounds, data, solid: null, built: false };
    });
    const candidates = solidBounds.map((bounds, solidIndex) => {
      const scope = solidScopes[solidIndex];
      return cutters.filter((entry, index): entry is LooseCutterEntry => Boolean(
        entry
        && (scope === undefined || holeScopes[index] !== scope)
        && bounds
        && (entry.exactBounds
          ? boundsOverlap(bounds, entry.exactBounds, -1e-4)
          : entry.roughBounds && boundsOverlap(bounds, entry.roughBounds, roughMargin)),
      ));
    });
    if (candidates.every((list) => list.length === 0)) return untouched;
    const keptSolids: WorkplaneShape[] = [];
    const keptMeshes: MeshData[] = [];
    const keptCut: boolean[] = [];
    let holeCutsFailed = 0;
    const resolveCutter = (entry: LooseCutterEntry): LooseCutterEntry => {
      if (entry.built) return entry;
      entry.built = true;
      if (entry.wallWidened) {
        const wide = widenedCutter(runtime, entry.padded);
        if (wide) {
          sharedCutterCreated.push(wide.solid);
          entry.data = wide.data;
          entry.solid = wide.solid;
          entry.exactBounds = meshBounds(wide.data.vertices);
          return entry;
        }
        entry.data = meshForShape(entry.padded);
        entry.exactBounds = meshBounds(entry.data.vertices);
      }
      if (!runtime || !entry.data) return entry;
      try {
        entry.solid = normalizedMeshManifold(runtime, entry.data, sharedCutterCreated);
      } catch (error) {
        if (noteManifoldFault(error)) throw error;
        entry.solid = null;
      }
      return entry;
    };
    meshes.forEach((mesh, index) => {
      const possible = candidates[index];
      if (possible.length === 0) {
        keptSolids.push(solids[index]);
        keptMeshes.push(mesh);
        keptCut.push(false);
        return;
      }
      const created: ManifoldSolid[] = [];
      let result: MeshData | null = null;
      let emptied = false;
      let hadOverlap = false;
      try {
        // A body that goes into the file in several colours is read with them (cutInColors), and without them only where that fails.
        const colored = Boolean(options.painted && options.partsOf && hasOwnFaceColors(solids[index]));
        const readPlain = (): ManifoldSolid | null => {
          if (!runtime) return null;
          try {
            // A building part from the body the kernel joined, as its cutter is (widenedCutter), or a skin was left (#2899).
            return (solids[index].kind === "archPart" && !paintedMeshes[index] ? archPartManifold(runtime, solids[index], created) : null)
              ?? normalizedMeshManifold(runtime, mesh, created);
          } catch (error) {
            if (noteManifoldFault(error)) throw error;
            return null;
          }
        };
        let body = colored ? null : readPlain();
        const bounds = solidBounds[index];
        const cutting = possible.filter((entry) => {
          resolveCutter(entry);
          return Boolean(bounds && entry.exactBounds && boundsOverlap(bounds, entry.exactBounds, -1e-4));
        });
        if (cutting.length === 0) {
          keptSolids.push(solids[index]);
          keptMeshes.push(mesh);
          keptCut.push(false);
          return;
        }
        hadOverlap = true;
        if (!runtime) throw new Error("no manifold runtime");
        const tools = cutting.map((entry) => entry.solid);
        const inColors = colored && tools.every(Boolean) ? cutInColors(runtime, solids[index], mesh, tools as ManifoldSolid[], options.partsOf!, created) : null;
        if (colored && !inColors) body = readPlain();
        if (inColors === "empty") emptied = true;
        else if (inColors) result = inColors;
        else if (body && tools.every(Boolean)) {
          const cutter = tools.length === 1 ? tools[0]! : runtime.Manifold.union(tools as ManifoldSolid[]);
          if (tools.length > 1) created.push(cutter);
          let rest = body.subtract(cutter);
          created.push(rest);
          if (rest.status() === "NoError") {
            // Not for a body cut along its paint: folding thin triangles merged the rim of a painted patch into its
            // neighbours and the patch went out in the body's own colour (paintExport.e2e).
            if (!options.painted) rest = foldCutterPaddingSteps(rest, created);
            if (rest.numTri() > 0) result = manifoldMeshToMeshData(rest.getMesh(), mesh.name);
            else emptied = true;
          }
        }
      } catch (error) {
        // Not a hole that would not cut: every one after it would be left out as well.
        if (noteManifoldFault(error)) throw error;
        result = null;
      } finally {
        Array.from(new Set(created)).forEach(disposeManifold);
      }
      if (!hadOverlap) return;
      if (emptied) return;
      if (!result) holeCutsFailed += 1;
      keptSolids.push(solids[index]);
      keptMeshes.push(result ?? mesh);
      keptCut.push(Boolean(result));
    });
    return { solids: keptSolids, meshes: keptMeshes, cut: keptCut, holeCutsFailed };
  } finally {
    Array.from(new Set(sharedCutterCreated)).forEach(disposeManifold);
  }
}

export async function exportSolidVolume(source: readonly WorkplaneShape[]) {
  const { visible } = visibleExportShapes(source);
  const { solids, meshes: cut, cut: wasCut, holeCutsFailed } = await exportBodiesWithLooseHoles(visible);
  if (solids.length === 0) return { volumeMm3: 0, sideMm2: 0, flatMm2: 0, parts: [] as BodyVolumeAreas[], solids: 0, bodies: 0, unionFailed: 0 };
  const { meshes, gescheitert } = await unionOverlappingExportMeshes(solids, cut, wasCut);
  // The volume and surface per body, so thin bodies clamp their own skin instead of stealing infill from thick ones (#320).
  const parts: BodyVolumeAreas[] = meshes.map((mesh) => ({
    volumeMm3: Math.abs(closedMeshVolume(mesh.vertices, mesh.faces)),
    ...meshSurfaceAreas(mesh.vertices, mesh.faces),
  }));
  const volumeMm3 = parts.reduce((sum, part) => sum + part.volumeMm3, 0);
  const sideMm2 = parts.reduce((sum, part) => sum + part.sideMm2, 0);
  const flatMm2 = parts.reduce((sum, part) => sum + part.flatMm2, 0);
  return { volumeMm3, sideMm2, flatMm2, parts, solids: solids.length, bodies: meshes.length, unionFailed: gescheitert + holeCutsFailed };
}

export type ExportSolidVolume = Awaited<ReturnType<typeof exportSolidVolume>>;

export const PRINT_MATERIAL_STORAGE_KEY = "layerling.printMaterial";
export const PRINT_INFILL_STORAGE_KEY = "layerling.printInfill";
export const PRINT_WALLS_STORAGE_KEY = "layerling.printWalls";

export function formatEstimateNumber(value: number, digits: number) {
  return value.toLocaleString(numberLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/**
 * Fuer die 3MF: Farben bleiben eigene Koerper, damit der Slicer sie Filamenten
 * zuordnen kann. Gleichfarbiges wird wie bei STL verschmolzen. Wo sich zwei
 * Farben durchdringen, gewinnt die spaeter angelegte Form - ein Logo, das in
 * einer Platte steckt, schneidet sich dort seine Tasche, statt dass zwei
 * Koerper denselben Raum beanspruchen (Discussion #79).
 */
/** Die Lage der Schnittebene fuer Dateiname und Titel: auf Zehntel, ohne ueberfluessige Nullen. */
export function formatSectionOffset(offset: number) {
  const rounded = Math.round(offset * 100) / 100;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

export const SECTION_SEEN_FROM_KEYS = {
  right: "camera.sectionSeenFromRight",
  top: "camera.sectionSeenFromTop",
  front: "camera.sectionSeenFromFront",
} as const;

/** Die sichtbaren Teile fuer einen Export, dazu der Satz, der die ausgeblendeten nennt. */
/**
 * A part of a bundle as expandBundles gives it for an export: `exportBundleScope` names the outermost solid bundle it came
 * from, so its holes pass that bundle's own parts by (exportBodiesWithLooseHoles), as the STEP export does
 * (withBundlesOpened) and as the bundle note says. Transient, export only: it rides along to the geometry worker in
 * the shapes sent there and is never saved; the scene's own shapes never carry it.
 */
export type ExportBundleTransform = { group: WorkplaneShape; stretch: readonly [number, number, number]; deformFrame?: DeformFrame };
export type ExportBundleOrigin = { part: WorkplaneShape; group: WorkplaneShape; stretch: readonly [number, number, number]; outer?: readonly ExportBundleTransform[] };
export type ExportScopedShape = WorkplaneShape & { exportBundleScope?: string; exportPatternPair?: string; exportBundleOrigin?: ExportBundleOrigin; exportBundleDeformSource?: WorkplaneShape; exportHolesOnly?: boolean };
export type ExpandBundlesOptions = {
  /** Keep parametric parts with `exportBundleOrigin` (exact STEP export) instead of baking deviating resized-bundle parts into stretched meshes. */
  keepExact?: boolean;
};

/**
 * The id of the textured bundle whose body and pattern part (SurfaceTextureSettings.patternPart) this export part is, if
 * it is one of them. The two are closed shells that lie on each other along the pattern's border, made for a colour
 * change: joined into one, their meeting faces differ by a hair (the part's points that moved less than PART_STILL stay
 * on the body), and the join leaves edges of four faces that a slicer cannot repair without taking the texture away
 * (Discussion #2676). An STL keeps them as the two closed shells they are, which a slicer joins when it cuts the layers.
 */
export function exportPatternPairOf(shape: WorkplaneShape): string | undefined {
  return (shape as ExportScopedShape).exportPatternPair;
}

/** The bundle an export part came from (expandBundles), if any. */
export function exportBundleScopeOf(shape: WorkplaneShape): string | undefined {
  return (shape as ExportScopedShape).exportBundleScope;
}

/** The unstretched child, bundle and stretch an export part came from when its bundle was resized (expandBundles). */
export function exportBundleOriginOf(shape: WorkplaneShape): ExportBundleOrigin | undefined {
  return (shape as ExportScopedShape).exportBundleOrigin;
}

/** The deformed enclosing bundle a baked export mesh came from (expandBundles with keepExact), for STEP skip reporting. */
export function exportBundleDeformSourceOf(shape: WorkplaneShape): WorkplaneShape | undefined {
  return (shape as ExportScopedShape).exportBundleDeformSource;
}

/**
 * A bundle that brings only its holes into an export (looseHolesAlone): a hole to everything that counts or colours the
 * bodies of the file, taken apart as the bundle it is. It stays whole until then, so it can still be moved to another
 * plate, and hiding its bodies instead would move the frame its taper or twist is measured in.
 */
export function bundleHolesAlone(bundle: WorkplaneShape): WorkplaneShape {
  return { ...bundle, hole: true, exportHolesOnly: true } as ExportScopedShape;
}

/**
 * A bundle goes out as its parts, each a body of its own with its own colour (or the bundle's, letters included, with
 * Multicolor off); its holes never cut its own parts (exportBundleScope), only the bodies around it.
 */
export function expandBundles(source: readonly WorkplaneShape[], scope?: string, options?: ExpandBundlesOptions): WorkplaneShape[] {
  return source.flatMap((shape) => {
    if (!(shape as ExportScopedShape).exportHolesOnly) return expandBundleEntry(shape, shape, scope, options, [], true);
    const bundle: ExportScopedShape = { ...shape, hole: undefined, exportHolesOnly: undefined };
    return expandBundleEntry(bundle, bundle, scope, options, [], true).filter((part) => part.hole);
  });
}

function expandBundleEntry(
  shape: WorkplaneShape,
  raw: WorkplaneShape,
  scope: string | undefined,
  options: ExpandBundlesOptions | undefined,
  enclosing: readonly ExportBundleTransform[],
  allowPaint: boolean,
): WorkplaneShape[] {
  if (shape.groupOperation === "bundle" && shape.groupedShapes?.length && !keptWholeForItsDeform(shape)) {
    // The outermost bundle sets the scope; a bundle that is a hole as a whole has none, its holes cut as loose ones.
    const own = scope ?? (shape.hole ? undefined : shape.id);
    const patternPair = shape.surfaceTexture ? shape.id : undefined;
    const rawChildren = raw.groupedShapes ?? [];
    const ownResized = groupIsResized(raw);
    const ownDeformed = shapeHasShapeDeform(raw);
    const nextAllowPaint = allowPaint && shape.multicolor !== false;
    const restored = restoreGroupedChildren(shape);
    if (!ownResized && !ownDeformed && enclosing.length === 0) {
      return restored.flatMap((part) => {
        if (part.hidden) return [];
        const asHole = shape.hole ? withHoleMode(part, true) : part;
        const part2: WorkplaneShape = shape.multicolor === false ? { ...asHole, color: shape.color, multicolor: false, gridfinityLabelColor: undefined, paint: undefined } : asHole;
        const marked = patternPair ? ({ ...part2, exportPatternPair: patternPair } as ExportScopedShape) : part2;
        return expandBundleEntry(marked, marked, own, options, [], nextAllowPaint);
      });
    }
    const stretch = groupedContentScale(raw, localGroupBounds(rawChildren));
    const deformFrame = ownDeformed ? deformFrameOf(groupedContentMesh(raw, true).vertices) : undefined;
    const chain: readonly ExportBundleTransform[] = [{ group: raw, stretch, ...(deformFrame ? { deformFrame } : {}) }, ...enclosing];
    return restored.flatMap((part, index) => {
      const child = rawChildren[index];
      if (!child || part.hidden || child.hidden) return [];
      const asHole = shape.hole ? withHoleMode(part, true) : part;
      const part2: WorkplaneShape = shape.multicolor === false ? { ...asHole, color: shape.color, multicolor: false, gridfinityLabelColor: undefined, paint: undefined } : asHole;
      const marked = patternPair ? ({ ...part2, exportPatternPair: patternPair } as ExportScopedShape) : part2;
      if (child.groupOperation === "bundle" && child.groupedShapes?.length && !keptWholeForItsDeform(child)) {
        return expandBundleEntry(marked, child, own, options, chain, nextAllowPaint);
      }
      const leaf = resizedBundleLeafPart(marked, child, chain, options, nextAllowPaint);
      if (own === undefined) return [leaf];
      const scoped: ExportScopedShape = { ...leaf, exportBundleScope: own };
      if (stretchedTextBodies.has(leaf)) stretchedTextBodies.add(scoped);
      return [scoped];
    });
  }
  if (scope === undefined) return [shape];
  const scoped: ExportScopedShape = { ...shape, exportBundleScope: scope };
  if (stretchedTextBodies.has(shape)) stretchedTextBodies.add(scoped);
  return [scoped];
}

/**
 * A bundle tapered, twisted or leaned as a whole goes out whole (#1648): its parts on their own cannot carry that, so
 * taken apart its texture came out straight while the view showed it twisted. meshForShape turns it as the view does.
 * One with a hole in it is still taken apart, or the hole would come out solid.
 */
export function keptWholeForItsDeform(bundle: WorkplaneShape): boolean {
  if (!shapeHasShapeDeform(bundle)) return false;
  const hasHole = (shape: WorkplaneShape): boolean => (shape.groupedShapes ?? []).some((part) => !part.hidden && (part.hole || hasHole(part)));
  return !hasHole(bundle);
}

/** A bundle counts as resized when its size differs from its parts' by more than this share along an axis. */
const BUNDLE_STRETCH_TOLERANCE = 1e-6;
/** Relative volume or bounding-box deviation above which a resized bundle part is exported as its stretched mesh (0.05% < 0.1%). */
const BUNDLE_EXPORT_DEVIATION_TOLERANCE = 5e-4;
/** Plain primitives whose mesh scales linearly with their bounding box under an even stretch (no inner measures in mm). */
const LINEAR_EVEN_PRIMITIVES = new Set(["box", "cylinder", "cone", "pyramid", "roof", "wedge", "sphere", "hemisphere", "icosahedron"]);

function isLinearEvenPrimitive(shape: WorkplaneShape): boolean {
  return LINEAR_EVEN_PRIMITIVES.has(shape.kind)
    && !(shape.bevel && shape.bevel > 0)
    && !shape.flareTop
    && !shape.flareBottom
    && !shape.radius
    && !shape.boxFrame
    && !shape.cornerRelief
    && !shape.edgeTreatments?.length
    && !shape.cadBrep
    && !shape.importedMesh
    && !shapeHasShapeDeform(shape)
    && !shape.groupedShapes?.length
    && !shape.tubeBoreHole
    && !shape.surfaceTexture
    && !shape.cylinderWrap
    && !shape.vase
    && !shape.paint?.length;
}

function applyBundleTransformChain(local: MeshData, chain: readonly ExportBundleTransform[]): MeshData {
  let mesh = local;
  for (const step of chain) {
    mesh = { name: mesh.name, vertices: scaleGroupedVertices(mesh.vertices, step.stretch) as Vec3[], faces: mesh.faces };
    mesh = transformMesh(mesh, step.group, step.deformFrame);
  }
  return mesh;
}

function measuresDeviation(own: { volume: number; spread: readonly number[] }, drawn: { volume: number; spread: readonly number[] }): number {
  const off = (value: number, wanted: number) => {
    if (value === wanted) return 0;
    const share = Math.abs(value - wanted) / Math.abs(wanted);
    return Number.isNaN(share) ? Infinity : share;
  };
  return Math.max(off(own.volume, drawn.volume), ...drawn.spread.map((spread, axis) => off(own.spread[axis], spread)));
}

function resizedBundleLeafPart(
  part: WorkplaneShape,
  child: WorkplaneShape,
  chain: readonly ExportBundleTransform[],
  options: ExpandBundlesOptions | undefined,
  allowPaint: boolean,
): WorkplaneShape {
  const hasDeform = chain.some((step) => shapeHasShapeDeform(step.group));
  // Threads are drawn at the size opening gives them (groupedThreadAtStretch, Discussion #1066): keep them parametric unless a bundle deform shapes them.
  if (child.kind === "thread" && !hasDeform) return part;
  // Gridfinity bins with a separate label-letter colour need kind === "gridfinity" so multicolorExportSolids keeps the letters' filament.
  if (allowPaint && gridfinityLabelColor(part) && !hasDeform) return part;
  const inner = chain[0]!;
  const outer = chain.length > 1 ? chain.slice(1) : undefined;
  const patternPair = exportPatternPairOf(part);
  const deformSource = hasDeform && options?.keepExact
    ? (chain.find((step) => Math.abs(step.group.extrudeTwist ?? 0) > 1e-9)?.group ?? chain.find((step) => shapeHasShapeDeform(step.group))?.group)
    : undefined;
  const withPatternPair = (shape: WorkplaneShape): WorkplaneShape => {
    if ((!patternPair || exportPatternPairOf(shape) === patternPair) && !deformSource) return shape;
    const out: ExportScopedShape = {
      ...shape,
      ...(patternPair ? { exportPatternPair: patternPair } : {}),
      ...(deformSource ? { exportBundleDeformSource: deformSource } : {}),
    };
    if (stretchedTextBodies.has(shape)) stretchedTextBodies.add(out);
    return out;
  };
  const attachOrigin = (shape: WorkplaneShape): WorkplaneShape => {
    const origin: ExportBundleOrigin = { part: child, group: inner.group, stretch: inner.stretch, ...(outer ? { outer } : {}) };
    const out: ExportScopedShape = { ...shape, exportBundleOrigin: origin };
    if (patternPair) out.exportPatternPair = patternPair;
    if (stretchedTextBodies.has(shape)) stretchedTextBodies.add(out);
    return out;
  };
  // Fast path: plain primitives under a single even stretch (and unrotated boxes under any stretch) never deviate from their restored box.
  const linearBoxUneven = child.kind === "box" && !(child.rotation || child.rotationX || child.rotationZ);
  if (!outer && !hasDeform && isLinearEvenPrimitive(child) && (stretchIsEven(inner.stretch) || linearBoxUneven)) {
    return options?.keepExact ? attachOrigin(part) : part;
  }
  if (options?.keepExact && !hasDeform) {
    return !child.groupedShapes?.length ? attachOrigin(part) : part;
  }
  if (child.kind === "text") {
    const world = applyBundleTransformChain(meshForShape(child), chain);
    const stretched = stretchedPartMeshShape(part, world);
    if (stretched) {
      stretchedTextBodies.add(stretched);
      return withPatternPair(stretched);
    }
    return part;
  }
  let differs = false;
  let prebuiltWorld: MeshData | null = null;
  try {
    if (hasDeform) {
      prebuiltWorld = applyBundleTransformChain(meshForShape(child), chain);
      differs = true;
    } else if (!outer && !child.groupedShapes?.length) {
      differs = openedPartDeviation(child, inner.group, inner.stretch) > BUNDLE_EXPORT_DEVIATION_TOLERANCE;
    } else {
      prebuiltWorld = applyBundleTransformChain(meshForShape(child), chain);
      differs = measuresDeviation(meshMeasures(meshForShape(part), [1, 1, 1]), meshMeasures(prebuiltWorld, [1, 1, 1])) > BUNDLE_EXPORT_DEVIATION_TOLERANCE;
    }
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    differs = false;
  }
  if (!differs) return part;
  const painted = allowPaint && !part.hole && child.paint?.length ? paintedWorldMesh(child) : null;
  const world = painted ? applyBundleTransformChain(painted.mesh, chain) : (prebuiltWorld ?? applyBundleTransformChain(meshForShape(child), chain));
  const stretched = stretchedPartMeshShape(part, world);
  if (!stretched) return part;
  const colored = painted ? withFaceColors(stretched, painted.faceColors) : stretched;
  stretchedTextBodies.add(colored);
  return withPatternPair(colored);
}

/**
 * The parts of a bundle as an export writes them. A bundle that was resized is drawn, measured and aligned as its
 * parts' meshes stretched to its size (meshForShape); taken apart, each part is built again at the size the stretch
 * gives its box (restoreGroupedChildren). For a box or a cylinder that is the same body, but parts with inner measures
 * in millimetres (tubes, rings, springs, frames, pipe fittings, text, etc.) would lose their scaled proportions
 * (Issue #1899, GP48-45). Deviating parts in a resized bundle go out as the stretched mesh the bundle shows instead,
 * while threads keep their parametric form as drawn (groupedThreadAtStretch).
 */
function bundleExportParts(bundle: WorkplaneShape): WorkplaneShape[] {
  const parts = restoreGroupedChildren(bundle);
  const children = bundle.groupedShapes ?? [];
  const deformed = shapeHasShapeDeform(bundle);
  if (!groupIsResized(bundle) && !deformed) return parts;
  const stretch = groupedContentScale(bundle, localGroupBounds(children));
  const deformFrame = deformed ? deformFrameOf(groupedContentMesh(bundle, true).vertices) : undefined;
  const chain: readonly ExportBundleTransform[] = [{ group: bundle, stretch, ...(deformFrame ? { deformFrame } : {}) }];
  const allowPaint = bundle.multicolor !== false;
  return parts.map((part, index) => {
    const child = children[index];
    if (!child || child.hidden || part.hidden) return part;
    if (child.groupOperation === "bundle" && child.groupedShapes?.length && !keptWholeForItsDeform(child)) {
      const innerParts = expandBundleEntry(part, child, undefined, undefined, chain, allowPaint).map((entry) => {
        const scoped = entry as ExportScopedShape;
        if (scoped.exportBundleOrigin === undefined && scoped.exportBundleScope === undefined && scoped.exportPatternPair === undefined && scoped.exportBundleDeformSource === undefined) return entry;
        const { exportBundleOrigin: _o, exportBundleScope: _s, exportPatternPair: _p, exportBundleDeformSource: _d, ...clean } = scoped;
        return clean;
      });
      if (innerParts.length === 1) return innerParts[0]!;
      if (innerParts.length > 1) {
        const rebuilt = groupedShape(innerParts);
        if (rebuilt) {
          return canonicalizeShape({
            ...rebuilt,
            id: part.id,
            name: part.name,
            groupOperation: "bundle",
            color: part.color,
            multicolor: part.multicolor,
            hole: part.hole,
            hidden: part.hidden,
          });
        }
      }
    }
    return resizedBundleLeafPart(part, child, chain, undefined, allowPaint);
  });
}

/**
 * Separates a bundle into editor scene parts (for "Separate Parts"), preserving the stretched geometry of resized
 * bundle parts while stripping transient export-only fields.
 */
export function separateBundleParts(bundle: WorkplaneShape): WorkplaneShape[] {
  return bundleExportParts(bundle).map((part) => {
    const scoped = part as ExportScopedShape;
    if (scoped.exportBundleOrigin === undefined && scoped.exportBundleScope === undefined && scoped.exportPatternPair === undefined && scoped.exportBundleDeformSource === undefined) return part;
    const { exportBundleOrigin: _o, exportBundleScope: _s, exportPatternPair: _p, exportBundleDeformSource: _d, ...clean } = scoped;
    return clean;
  });
}

/** How a resized bundle with texts stretches them (bundleExportParts writes those texts as meshes), or null. */
function bundleTextStretch(bundle: WorkplaneShape): [number, number, number] | null {
  const children = bundle.groupedShapes ?? [];
  if (bundle.importedMesh || shapeHasShapeDeform(bundle) || !children.some((child) => child.kind === "text")) return null;
  const stretch = groupedContentScale(bundle, localGroupBounds(children));
  if (stretch.every((factor) => Math.abs(factor - 1) <= BUNDLE_STRETCH_TOLERANCE)) return null;
  return [stretch[0], stretch[1], stretch[2]];
}

/**
 * A bundle's parts as bundleExportParts gives them, for their colours only: a stretched text keeps its colour, hole
 * and hidden mark there and loses its paint, so here it loses the paint without its letters being built. The export
 * window asked for the colours after every change of the scene, and built every resized name tag's letters for it
 * (Antigravity round 31).
 */
function bundleColorParts(bundle: WorkplaneShape): WorkplaneShape[] {
  const parts = restoreGroupedChildren(bundle);
  if (!bundleTextStretch(bundle)) return parts;
  const children = bundle.groupedShapes ?? [];
  return parts.map((part, index) => (children[index]?.kind === "text" && part.paint ? { ...part, paint: undefined } : part));
}

/** expandBundles for colours only (bundleColorParts). A bundle that is a hole stays whole: none of its parts colours the file. */
function expandBundlesForColors(source: readonly WorkplaneShape[]): WorkplaneShape[] {
  return source.flatMap((shape) => (
    !shape.hole && shape.groupOperation === "bundle" && shape.groupedShapes?.length && !keptWholeForItsDeform(shape)
      ? expandBundlesForColors(bundleColorParts(shape).map((part) => (shape.multicolor === false ? { ...part, color: shape.color, multicolor: false, gridfinityLabelColor: undefined, paint: undefined } : part))).filter((part) => !part.hidden)
      : [shape]
  ));
}

/**
 * The stretched letters bundleExportParts makes. They are layerling's own shapes drawn as meshes, not an imported
 * mesh: a cut does not count them against the triangle limit, and a group without holes stays a plain group.
 */
const stretchedTextBodies = new WeakSet<WorkplaneShape>();

/**
 * A group's parts as a cut, a split or a stretch takes them: those of a bundle as the export writes them, so a
 * resized name tag keeps its size there too (Issue #2192). The group itself still holds the bundle, so taking the
 * group apart gives the tag back as it was, texts and all.
 */
function openedParts(group: WorkplaneShape): WorkplaneShape[] {
  return group.groupOperation === "bundle" ? bundleExportParts(group) : restoreGroupedChildren(group);
}

/** A part of a resized bundle as a mesh body standing where `world` has it, with the part's id, name, colour and whether it is a hole. */
function stretchedPartMeshShape(part: WorkplaneShape, world: MeshData): WorkplaneShape | null {
  const bounds = meshBounds(world.vertices);
  if (!bounds || world.faces.length === 0) return null;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerZ = (bounds.minZ + bounds.maxZ) / 2;
  const width = Math.max(MIN_SHAPE_DIMENSION, bounds.maxX - bounds.minX);
  const height = Math.max(MIN_SHAPE_DIMENSION, bounds.maxY - bounds.minY);
  const depth = Math.max(MIN_SHAPE_DIMENSION, bounds.maxZ - bounds.minZ);
  const positions: number[] = [];
  world.faces.forEach((face) => face.forEach((point) => {
    const [x, y, z] = world.vertices[point];
    positions.push(x - centerX, y - bounds.minY, z - centerZ);
  }));
  return carryPreservedShapeMetadata(part, {
    id: part.id,
    name: part.name,
    kind: "mesh",
    color: part.color,
    x: centerX,
    z: centerZ,
    elevation: bounds.minY,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    importedMesh: { positions, baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: Math.floor(positions.length / 9), sourceFormat: "json" },
    ...(part.hole ? { hole: true } : {}),
    locked: part.locked,
    hidden: part.hidden,
  });
}

export function visibleExportShapes(source: readonly WorkplaneShape[], options?: ExpandBundlesOptions) {
  // A reference image (#680) is a guide, never part of an export, a section or an estimate; nor is the 3D ruler
  // (Antigravity round 33).
  const bodies = source.filter((shape) => !isNonSolidShape(shape));
  const shown = bodies.filter((shape) => !shape.hidden);
  const hidden = bodies.length - shown.length;
  const visible = expandBundles(shown, undefined, options);
  const hiddenNote = hidden === 0 ? "" : tPlural(hidden, "status.exportHiddenSkippedOne", "status.exportHiddenSkippedMany");
  return { visible, hiddenNote, hiddenCount: hidden };
}

/** `faceColors`: a painted part's colour for each face of its probe, its own where no paint lies. */
export type PartColorSolid = {
  probe: THREE.Mesh; box: THREE.Box3; color: string; faceColors?: string[];
  /** How far (mm) the group's mesh may lie off a painted part's own, where that is more than a hair (see coarseness). */
  reach?: number;
};

/**
 * The parts of a group that shows each part in its own colour (Multicolor), as solids in the
 * world, ready to ask "which part is this point in" (#153), and a Gridfinity bin's letters in a
 * colour of their own, then the bin (#1308). A group cut into one mesh keeps its
 * parts in the frame of that mesh, standing on its lowest point; a group of separate parts in
 * the frame its children have before the group's own size and place are applied. Without `trees` they come without their
 * bounds trees, most of the time they take on a large body, for a caller that may do with their boxes. With `drawn` a cut
 * group of one colour inside it is one part, as it was left, not the parts it was cut from.
 */
export function multicolorExportSolids(shape: WorkplaneShape, trees = true, drawn = false): PartColorSolid[] | null {
  // The first solid a point lies in gives its colour, so the letters come first. The box round the bin keeps the
  // nearest-box fallback from giving the faces beside the letters their colour.
  const letterColor = gridfinityLabelColor(shape);
  if (letterColor) {
    // Checked before any solid is made: each one holds a geometry and a bounds tree the caller would never free.
    const letterMeshes = gridfinityLetterMeshes(shape);
    const bounds = letterMeshes.length ? meshBounds(meshForShape(shape).vertices) : null;
    if (!letterMeshes.length || !bounds) return null;
    const letters = letterMeshes.map((letter) => partColorSolid(transformMesh(letter, shape), letterColor));
    return [...letters, partColorSolid(cuboidsToMesh("bin", [bounds], 0, 0), shape.color)];
  }
  if (!showsOwnPartColors(shape)) return null;
  const colors = new Map<string, string>();
  collectPartColors(shape, colors, true);
  if (colors.size < 2) return null;
  const meshes = partColorMeshes(shape, undefined, undefined, undefined, drawn);
  return meshes.length ? meshes.map(({ mesh, color, faceColors, coarse }) => partColorSolid(mesh, color, faceColors, trees, coarse)) : null;
}

/**
 * Whether a group's parts keep their own colours, as the view draws them. A part of such a group that is a group or
 * bundle itself - an Icon tag is a bundle of its layers - shows its own parts' colours in turn (#1398).
 */
function showsOwnPartColors(shape: WorkplaneShape) {
  return !shape.hole && Boolean(shape.groupedShapes?.length) && groupShowsPartColors(shape);
}

/**
 * The colours of a 3MF export in the order the file lists them, and so the order of the slicer's filaments: body by
 * body as they are exported, each with its letters and its paint, a group that shows its parts' colours with those.
 * The export window shows this list, and the 3MF writer follows it, so the numbers there are the filaments.
 */
export function exportColorOrder(source: readonly WorkplaneShape[]): string[] {
  const order: string[] = [];
  const add = (color: string | undefined) => {
    const key = color && /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : null;
    if (key && !order.includes(key)) order.push(key);
  };
  const visit = (shape: WorkplaneShape) => {
    if (shape.hole || shape.hidden) return;
    if (showsOwnPartColors(shape)) {
      shape.groupedShapes!.forEach(visit);
      return;
    }
    add(shape.color);
    add(gridfinityBuiltLabelColor(shape));
    shape.paint?.forEach((stroke) => add(stroke.color));
  };
  // visibleExportShapes without building the letters of resized bundles (expandBundlesForColors).
  expandBundlesForColors(source.filter((shape) => !isNonSolidShape(shape) && !shape.hidden)).forEach(visit);
  return order;
}

/**
 * The one colour a body goes into a file with, as the view shows it: a Multicolor group whose visible parts all share
 * one colour shows that colour, not its own, which is hidden behind its parts.
 */
export function resolvedExportColor(shape: WorkplaneShape | undefined): string | undefined {
  if (!shape) return undefined;
  if (!showsOwnPartColors(shape)) return shape.color;
  const colors = new Map<string, string>();
  collectPartColors(shape, colors);
  return colors.size === 1 ? colors.values().next().value : shape.color;
}

/** Whether a body goes into a file with a colour per face: paint, Gridfinity letters, or a group of several colours. */
function hasOwnFaceColors(shape: WorkplaneShape): boolean {
  if (shape.paint?.length || gridfinityBuiltLabelColor(shape)) return true;
  if (!showsOwnPartColors(shape)) return false;
  const colors = new Map<string, string>();
  collectPartColors(shape, colors, true);
  return colors.size >= 2;
}

/**
 * The colours a group shows, down through the groups and bundles inside it that show their parts' colours too; with
 * `paint`, its parts' paint as well (whether its faces take colours of their own, not the one colour it goes in).
 */
function collectPartColors(shape: WorkplaneShape, into: Map<string, string>, paint = false) {
  // Keyed as the file writers compare colours (#d41721 is #D41721), each kept as first spelled (Antigravity round 37).
  const add = (color: string) => {
    const key = exportColorKey(color) ?? color;
    if (!into.has(key)) into.set(key, color);
  };
  (shape.groupedShapes ?? []).filter((part) => !part.hole && !part.hidden).forEach((part) => {
    const letters = gridfinityBuiltLabelColor(part);
    if (letters) add(letters);
    if (showsOwnPartColors(part)) collectPartColors(part, into, paint);
    else {
      add(part.color);
      if (paint) part.paint?.forEach((stroke) => {
        if (stroke.color) add(stroke.color);
      });
    }
  });
}

/**
 * The parts of a group as meshes in their own colours, placed as `meshForShape` places the group: in the world for a
 * group on the plate, in its group's frame for a group inside another one. A part that shows its own parts' colours
 * gives those parts instead of one mesh in its own colour, so an Icon tag in a Multicolor group keeps its layers (#1398).
 */
/** A painted part of a group showing its parts' colours, and how a mesh in its place is put where the group's mesh lies. */
type PaintedPartPlacement = { part: WorkplaneShape; place: (local: MeshData) => MeshData; affine: boolean };

/** A group's visible solid parts, each closed, where and as large as the group draws it, with its colour. */
export function drawnPartColorMeshes(group: WorkplaneShape) {
  return partColorMeshes(group);
}

/**
 * The parts of a group that shows several colours, for the cut of the section view: each closed, in the world, with its
 * own colour (paint lies on the surface only and is left out). Null for every other body. Nothing is built before the
 * colours have been counted, so an ordinary design pays nothing for it.
 */
export function sectionPartColorMeshes(group: WorkplaneShape): Array<{ mesh: MeshData; color: string }> | null {
  if (!showsOwnPartColors(group)) return null;
  const colors = new Map<string, string>();
  collectPartColors(group, colors);
  if (colors.size < 2) return null;
  const parts = partColorMeshes(group, undefined, undefined, undefined, true);
  return parts.length > 1 ? parts.map(({ mesh, color }) => ({ mesh, color })) : null;
}

function partColorMeshes(
  shape: WorkplaneShape,
  painted?: PaintedPartPlacement[],
  outer: (mesh: MeshData) => MeshData = (mesh) => mesh,
  outerAffine = true,
  drawn = false,
): Array<{ mesh: MeshData; color: string; faceColors?: string[]; coarse?: number }> {
  const parts = (shape.groupedShapes ?? []).filter((part) => !part.hole && !part.hidden);
  const imported = shape.importedMesh;
  let lowest = Number.POSITIVE_INFINITY;
  if (imported) for (let index = 1; index < imported.positions.length; index += 3) lowest = Math.min(lowest, imported.positions[index]);
  const scale = imported ? null : groupedContentScale(shape, localGroupBounds(shape.groupedShapes ?? []));
  // A tapered or twisted group turns each part over the whole group's height, as meshForShape does, not over the
  // part's own: the pattern of a twisted bundle, higher up than its body, kept its colour off the twisted faces (#1648).
  const shift = Number.isFinite(lowest) ? lowest : 0;
  const importedVertices = (flat: number[]) => {
    const resized = resizedImportedCoordinates(shape, flat);
    const vertices: Vec3[] = [];
    for (let index = 0; index + 2 < resized.length; index += 3) vertices.push([resized[index], resized[index + 1], resized[index + 2]]);
    return vertices;
  };
  // A cut group's body (its mesh) deforms over the whole mesh, as importedMeshForShape draws it; its parts follow that
  // frame, taken where the parts lie, not each its own height and middle.
  const frame = !shapeHasShapeDeform(shape)
    ? undefined
    : imported
      ? deformFrameOf(importedVertices(imported.positions.map((value, index) => (index % 3 === 1 ? value - shift : value))))
      : deformFrameOf(groupedContentMesh(shape, true).vertices);
  const meshes: Array<{ mesh: MeshData; color: string; faceColors?: string[]; coarse?: number }> = [];
  const own = (local: MeshData) => {
    const vertices = imported
      ? importedVertices(local.vertices.flatMap(([x, y, z]) => [x, y - shift, z]))
      : scaleGroupedVertices(local.vertices, scale!) as Vec3[];
    return transformMesh({ name: local.name, vertices, faces: local.faces }, shape, frame);
  };
  const add = (local: MeshData, color: string, faceColors?: string[], coarse?: number) => {
    if (local.faces.length === 0) return;
    meshes.push({ mesh: own(local), color, ...(faceColors ? { faceColors } : {}), ...(coarse ? { coarse } : {}) });
  };
  // A cut group resized keeping its treated edges their size stretches its mesh round them: no one matrix places its parts.
  const affine = outerAffine && !shapeHasShapeDeform(shape) && !(imported && preservesEdgeTreatmentSize(shape));
  parts.forEach((part) => {
    // A bin's letters in their own colour come before the bin, as for a bin on its own; here the bin stays its mesh, as
    // the group's other parts lie in its box.
    const color = gridfinityLabelColor(part);
    if (color) gridfinityLetterMeshes(part).forEach((letter) => add(transformMesh(letter, part), color));
    if (showsOwnPartColors(part)) {
      const colors = new Map<string, string>();
      if (drawn && part.importedMesh) collectPartColors(part, colors, true);
      // Cut and in one colour, as one of several goes in as a painted body (forColorFile in groupColorsAsPaint.ts).
      if (colors.size === 1) add(meshForShape(part), [...colors.values()][0]);
      else partColorMeshes(part, painted, (mesh) => outer(own(mesh)), affine, drawn).forEach((inner) => add(inner.mesh, inner.color, inner.faceColors, inner.coarse));
      return;
    }
    // A painted part goes as its mesh cut along its paint (paintMesh.ts), placed as meshForShape places it, a colour per face.
    const paintedMesh = part.paint?.length ? paintedWorldMesh(part) : null;
    if (!paintedMesh) {
      add(meshForShape(part), part.color);
      return;
    }
    painted?.push({ part, place: (mesh) => outer(own(mesh)), affine });
    // Placed colour by colour: a twisted group slices the faces it turns into bands, and each band keeps its colour.
    const byColor = new Map<string, number[]>();
    // Each face added to its colour's list in place: copying the list for every face took seconds on a large painted part.
    paintedMesh.faceColors.forEach((color, face) => {
      const list = byColor.get(color);
      if (list) list.push(face);
      else byColor.set(color, [face]);
    });
    const vertices: Vec3[] = [];
    const faces: Array<[number, number, number]> = [];
    const faceColors: string[] = [];
    byColor.forEach((list, color) => {
      const used = new Map<number, number>();
      const patchVertices: Vec3[] = [];
      const patchFaces = list.map((face) => paintedMesh.mesh.faces[face].map((corner) => {
        if (!used.has(corner)) {
          used.set(corner, patchVertices.length);
          patchVertices.push(paintedMesh.mesh.vertices[corner]);
        }
        return used.get(corner)!;
      }) as [number, number, number]);
      const placed = own({ name: paintedMesh.mesh.name, vertices: patchVertices, faces: patchFaces });
      const base = vertices.length;
      // One by one: spread as arguments, a patch of some hundred thousand corners overflowed the call stack.
      for (const vertex of placed.vertices) vertices.push(vertex);
      placed.faces.forEach(([a, b, c]) => {
        faces.push([a + base, b + base, c + base]);
        faceColors.push(color);
      });
    });
    if (faces.length) meshes.push({ mesh: { name: paintedMesh.mesh.name, vertices, faces }, color: part.color, faceColors, coarse: coarseness(part) });
  });
  return meshes;
}

/**
 * A group showing its parts' colours as it goes into a file, cut along the paint of its painted parts, so a patch of
 * paint smaller than one of the group's faces has faces of its own to take its colour (exportFaceColors). Null when it
 * has none, or before the kernel is there. A part in a tapered or twisted group stands where no one matrix puts it: its
 * paint colours the group's faces as they are, each by the part's painted face nearest to it.
 */
function hasPaintedVisibleSolidChild(shape: WorkplaneShape): boolean {
  for (const child of shape.groupedShapes ?? []) {
    if (child.hidden || child.hole) continue;
    if (child.paint?.length) return true;
    if (child.groupedShapes?.length && hasPaintedVisibleSolidChild(child)) return true;
  }
  return false;
}

function paintCutGroupMesh(shape: WorkplaneShape, base?: MeshData): MeshData | null {
  if (!showsOwnPartColors(shape) || !hasPaintedVisibleSolidChild(shape)) return null;
  const runtime = loadedManifoldRuntime();
  if (!runtime) return null;
  const painted: PaintedPartPlacement[] = [];
  partColorMeshes(shape, painted);
  let mesh: MeshData | null = null;
  for (const { part, place, affine } of painted) {
    if (!affine) continue;
    // Where the group puts the corners of a unit box: the matrix from the part's place to the group's mesh.
    const corners = place({ name: "frame", vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], faces: [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]] }).vertices;
    if (corners.length !== 4) continue;
    const [origin, x, y, z] = corners.map((corner) => new THREE.Vector3(...corner));
    const placement = new THREE.Matrix4().makeBasis(x.sub(origin), y.sub(origin), z.sub(origin)).setPosition(origin);
    mesh = cutMeshAlongPaint(runtime, mesh ?? base ?? meshForShape(shape), part, placement) ?? mesh;
  }
  return mesh;
}

/**
 * How far off its painted mesh a part's faces may lie in its group, as a share of its radius: a ball goes into a cut as the
 * kernel's own, divided otherwise than the mesh the paint lies on (primitiveManifoldForShape).
 */
const coarseness = (part: WorkplaneShape) => (part.kind === "sphere" ? 4 * (1 - Math.cos(Math.PI / sphereTessellation(part.steps).widthSegments)) : 0);

/** A body in the world as a solid to ask "is this point in it"; a painted one with the colour of each of its faces. */
function partColorSolid(world: MeshData, color: string, faceColors?: string[], tree = true, coarse = 0): PartColorSolid {
  const { faces, vertices } = world;
  const positions = new Float32Array(faces.length * 9);
  for (let faceIndex = 0; faceIndex < faces.length; faceIndex += 1) {
    const face = faces[faceIndex];
    const base = faceIndex * 9;
    const v0 = vertices[face[0]];
    const v1 = vertices[face[1]];
    const v2 = vertices[face[2]];
    positions[base] = v0[0];
    positions[base + 1] = v0[1];
    positions[base + 2] = v0[2];
    positions[base + 3] = v1[0];
    positions[base + 4] = v1[1];
    positions[base + 5] = v1[2];
    positions[base + 6] = v2[0];
    positions[base + 7] = v2[1];
    positions[base + 8] = v2[2];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.computeBoundingBox();
  if (tree) computeBoundsTree.call(geometry, { targetLeafSize: 12 });
  const probe = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.raycast = acceleratedRaycast;
  const box = geometry.boundingBox ?? new THREE.Box3();
  const reach = coarse > 0 && !box.isEmpty() ? (coarse * Math.max(...box.getSize(new THREE.Vector3()).toArray())) / 2 : 0;
  return { probe, box, color, ...(faceColors && faceColors.length === faces.length ? { faceColors } : {}), ...(reach > PAINTED_FACE_REACH ? { reach } : {}) };
}

/** How far inside a face its part is looked for, mm. */
const PART_COLOR_INSET = 0.02;
/** How far a face may lie from a painted part's own one and still be it, mm. */
const PAINTED_FACE_REACH = 0.05;
const PAINTED_FACE_RAY = new THREE.Raycaster();

/**
 * The colour a part gives a face, `point` a hair inside its middle: a painted part's that of its own face lying there and
 * turned the same way. With `facing`, a face that is none of the part's own (the wall a hole cut into it) has the body's
 * colour, as in the view: given the nearest face's, the upper half of a bore took the colour painted round its rim.
 */
function partColorAt(solid: PartColorSolid, point: THREE.Vector3, facing?: THREE.Vector3): string {
  if (!solid.faceColors) return solid.color;
  const geometry = solid.probe.geometry as THREE.BufferGeometry & { boundsTree?: { closestPointToPoint(point: THREE.Vector3): { faceIndex: number } | null } };
  // The tree may lay its own index over the faces (one per face of the solid, three corners each): back to the face.
  const colorOf = (at: number) => solid.faceColors![geometry.index ? Math.floor(geometry.index.getX(at * 3) / 3) : at] ?? solid.color;
  if (!facing) {
    const hit = geometry.boundsTree?.closestPointToPoint(point);
    return hit ? colorOf(hit.faceIndex) : solid.color;
  }
  const reach = solid.reach ?? PAINTED_FACE_REACH;
  const { ray } = PAINTED_FACE_RAY;
  ray.origin.copy(point).addScaledVector(facing, PART_COLOR_INSET + reach);
  ray.direction.copy(facing).negate();
  PAINTED_FACE_RAY.far = 2 * reach;
  const hits: THREE.Intersection[] = [];
  solid.probe.raycast(PAINTED_FACE_RAY, hits);
  let best: THREE.Intersection | null = null;
  for (const hit of hits) {
    if (!hit.face || hit.faceIndex === undefined || hit.faceIndex === null || Math.abs(hit.face.normal.dot(facing)) < 0.5) continue;
    if (!best || Math.abs(hit.distance - reach) < Math.abs(best.distance - reach)) best = hit;
  }
  return best ? colorOf(best.faceIndex!) : solid.color;
}

const PART_COLOR_PROBE = new THREE.Vector3(0.5773, 0.5774, 0.5775).normalize();

/**
 * A colour for every face of an exported body: the colour of the part the face belongs to,
 * found a hair inside the face. A face in no part (a body merged in with it) keeps `fallback`.
 */
export function exportFaceColors(mesh: MeshData, solids: PartColorSolid[], fallback: string): string[] {
  const raycaster = new THREE.Raycaster();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const point = new THREE.Vector3();
  const near = 0.5;
  const solidOrder = new Map(solids.map((solid, index) => [solid, index]));
  const bySolidOrder = (left: PartColorSolid, right: PartColorSolid) => (solidOrder.get(left) ?? -1) - (solidOrder.get(right) ?? -1);
  const containing: PartColorSolid[] = [];
  const hits: THREE.Intersection[] = [];
  const { faces, vertices } = mesh;
  const result = new Array<string>(faces.length);
  for (let faceIndex = 0; faceIndex < faces.length; faceIndex += 1) {
    const [ia, ib, ic] = faces[faceIndex];
    a.fromArray(vertices[ia]);
    b.fromArray(vertices[ib]);
    c.fromArray(vertices[ic]);
    normal.subVectors(b, a).cross(edge.subVectors(c, a));
    const area = normal.length();
    if (area < 1e-12) {
      result[faceIndex] = fallback;
      continue;
    }
    normal.divideScalar(area);
    point.addVectors(a, b).add(c).multiplyScalar(1 / 3).addScaledVector(normal, -PART_COLOR_INSET);
    containing.length = 0;
    for (let solidIndex = 0; solidIndex < solids.length; solidIndex += 1) {
      const solid = solids[solidIndex];
      if (!solid.box.containsPoint(point)) continue;
      if (!solid.probe.layers.test(raycaster.layers)) continue;
      raycaster.set(point, PART_COLOR_PROBE);
      hits.length = 0;
      solid.probe.raycast(raycaster, hits);
      if (startsInside(hits, solid.probe, PART_COLOR_PROBE)) containing.push(solid);
    }
    // Flush faces of two parts: the kernel can lay one triangle over their overlap and one part's own ground. The part
    // covering all of it owns it, as in the view; between equals the first, the one higher in the Objects list (#2212).
    if (containing.length > 1) {
      result[faceIndex] = partColorAt(ownerCoveringTriangle(containing, a, b, c, normal, 0.02, raycaster, bySolidOrder), point, normal);
      continue;
    }
    if (containing.length === 1) {
      result[faceIndex] = partColorAt(containing[0], point, normal);
      continue;
    }
    let best: PartColorSolid | null = null;
    let bestDistance = near;
    for (let solidIndex = 0; solidIndex < solids.length; solidIndex += 1) {
      const solid = solids[solidIndex];
      const distance = solid.box.distanceToPoint(point);
      if (distance <= bestDistance) {
        best = solid;
        bestDistance = distance;
      }
    }
    result[faceIndex] = best ? partColorAt(best, point) : fallback;
  }
  return result;
}

/**
 * The colour separation cuts on a grid of a millionth of a millimetre. Nudging and grouping leave a face a few
 * billionths off the plane of another one: a text lying face down in a cover stood 6e-9 mm above the cover's floor.
 * Cut there, the cover kept a closed skin under the text's pocket and the text a skin without thickness, which a slicer
 * dropped as an object with zero volume (Issue #2316). On the grid both faces lie in one plane, as drawn.
 */
const EXPORT_CUT_GRID = 1e6;
/** What a cut leaves below this many cubic millimetres is no body: the skin of two faces a hair apart. */
const EMPTY_CUT_VOLUME = 1e-6;
/**
 * Mesh data that went through a Float32Array lies a float32 step off: 1.9e-6 mm at 20 mm, 1.5e-5 mm at 200 mm. On the
 * grid alone a face one step above another one's plane stayed a plane of its own, and the cover kept a skin of 2 nm under
 * the pocket again. Values this many float32 steps apart on one axis are one plane; a wall of 0.01 mm stays a wall.
 */
const EXPORT_CUT_FLOAT32_STEPS = 4;

/** How far apart two values on one axis may lie and still be one plane. */
const exportCutReach = (value: number) => {
  const magnitude = Math.abs(value);
  const float32Step = magnitude < 1 ? 2 ** -23 : 2 ** (Math.floor(Math.log2(magnitude)) - 23);
  return Math.max(1 / EXPORT_CUT_GRID, EXPORT_CUT_FLOAT32_STEPS * float32Step);
};
/** How far a value lies off the cut grid: the value nearest its grid point stands for the plane. */
const offExportCutGrid = (value: number) => Math.abs(value * EXPORT_CUT_GRID - Math.round(value * EXPORT_CUT_GRID));

function axisRange(meshes: readonly MeshData[], axis: number) {
  let low = Infinity;
  let high = -Infinity;
  for (const mesh of meshes) {
    for (const vertex of mesh.vertices) {
      if (vertex[axis] < low) low = vertex[axis];
      if (vertex[axis] > high) high = vertex[axis];
    }
  }
  return { low, high };
}

/**
 * One snap for a body and its cutters: everything goes on the cut grid, and where the body and the cutters meet, values
 * on one axis a few float32 steps apart become one plane first. Only the band where both reach is sorted: a large body
 * with a small text pays little. Measured (Node, 300,000 corners at random coordinates): with a small cutter 60-100 ms
 * instead of 15-30 ms, two such bodies lying wholly in each other 500-550 ms instead of 25-30 ms.
 */
function exportCutSnapper(body: MeshData, cutters: readonly MeshData[]) {
  const meshes = [body, ...cutters];
  const total = meshes.reduce((sum, mesh) => sum + mesh.vertices.length, 0);
  const planes = [0, 1, 2].map((axis) => {
    // Grid keys of the values that join another one, and the grid key of their plane.
    const plane = new Map<number, number>();
    const own = axisRange([body], axis);
    const theirs = axisRange(cutters, axis);
    const low = Math.max(own.low, theirs.low);
    const high = Math.min(own.high, theirs.high);
    const reach = exportCutReach(Math.max(Math.abs(low), Math.abs(high)));
    if (!(low - reach <= high + reach)) return plane;
    const band = new Float64Array(total);
    let count = 0;
    for (const mesh of meshes) {
      for (const vertex of mesh.vertices) {
        if (vertex[axis] >= low - reach && vertex[axis] <= high + reach) band[count++] = vertex[axis];
      }
    }
    const values = band.subarray(0, count).sort();
    let start = 0;
    while (start < count) {
      const last = values[start] + exportCutReach(values[start]);
      let end = start;
      let best = values[start];
      while (end + 1 < count && values[end + 1] <= last) {
        end += 1;
        if (offExportCutGrid(values[end]) < offExportCutGrid(best)) best = values[end];
      }
      if (values[end] !== values[start]) {
        const key = Math.round(best * EXPORT_CUT_GRID);
        for (let index = start; index <= end; index += 1) plane.set(Math.round(values[index] * EXPORT_CUT_GRID), key);
      }
      start = end + 1;
    }
    return plane;
  });
  const snap = (plane: Map<number, number>, value: number) => {
    const key = Math.round(value * EXPORT_CUT_GRID);
    return (plane.size > 0 ? plane.get(key) ?? key : key) / EXPORT_CUT_GRID;
  };
  return (mesh: MeshData): MeshData => ({
    ...mesh,
    vertices: mesh.vertices.map(([x, y, z]) => [snap(planes[0], x), snap(planes[1], y), snap(planes[2], z)] as [number, number, number]),
  });
}

async function colorSeparatedExportMeshesRaw(shapes: WorkplaneShape[], meshes: MeshData[], cut?: readonly boolean[], options: { painted?: boolean; partsOf?: ExportPartsOf } = {}) {
  // A body with colours on its faces is never joined with another one of its base colour: the joined body took the
  // other body's single colour and the paint or the Multicolor parts were gone from the 3MF. It goes as a colour of its own.
  const farben = exportColorGroups(shapes.map((shape, index) => (hasOwnFaceColors(shape) ? `own:${index}` : resolvedExportColor(shape))));
  if (farben.length <= 1) {
    return unionOverlappingExportMeshesRaw(shapes, meshes, cut, options);
  }
  const koerper: { mesh: MeshData; quelle: number; farbe: number; gestutzt: boolean; gezeichnet: DrawnMesh[] }[] = [];
  let verschmolzen = 0;
  let gescheitert = 0;
  for (const [farbe, gruppe] of farben.entries()) {
    const teil = await unionOverlappingExportMeshesRaw(gruppe.map((index) => shapes[index]), gruppe.map((index) => meshes[index]), cut && gruppe.map((index) => cut[index]), options);
    teil.meshes.forEach((mesh, index) => koerper.push({ mesh, quelle: gruppe[teil.quellen[index]], farbe, gestutzt: teil.gestutzt[index], gezeichnet: teil.gezeichnet[index] }));
    verschmolzen += teil.verschmolzen;
    gescheitert += teil.gescheitert;
  }

  const grenzen = koerper.map((entry) => meshBounds(entry.mesh.vertices));
  // Echte Durchdringung, kein blosses Beruehren: das schneidet nichts weg.
  const durchdringt = (a: number, b: number) => {
    const ka = grenzen[a];
    const kb = grenzen[b];
    return Boolean(ka && kb && boundsOverlap(ka, kb, -1e-4));
  };
  const runtime = koerper.some((_, a) => koerper.some((entry, b) => entry.farbe !== koerper[a].farbe && durchdringt(a, b)))
    ? await getManifoldRuntime().catch(() => null)
    : null;

  const ergebnis: MeshData[] = [];
  const quellen: number[] = [];
  const gestutzt: boolean[] = [];
  const gezeichnet: DrawnMesh[][] = [];

  /** The bodies of another colour that reach a body and came later: the shapes that cut it (Discussion #79). */
  const spaeter = (index: number) => koerper
    .map((other, otherIndex) => ({ other, otherIndex }))
    .filter(({ other, otherIndex }) => other.farbe !== koerper[index].farbe && other.quelle > koerper[index].quelle && durchdringt(index, otherIndex));

  /** A body with the cutters taken off: what is left, nothing (`leer`), or a cut that did not work (`rest` and `leer` both null/false). */
  const abziehen = (entry: (typeof koerper)[number], schneider: { other: (typeof koerper)[number] }[]) => {
    const created: ManifoldSolid[] = [];
    let rest: MeshData | null = null;
    let leer = false;
    try {
      // On the cut grid: a face a hair off another one's plane is on it (Issue #2316, see EXPORT_CUT_GRID and
      // EXPORT_CUT_FLOAT32_STEPS). The body and its cutters share one snap, so their planes meet.
      const onCutPlanes = exportCutSnapper(entry.mesh, schneider.map(({ other }) => other.mesh));
      const ofMesh = (mesh: MeshData) => normalizedMeshManifold(runtime!, onCutPlanes(mesh), created);
      // A body in several colours keeps them through the cut (cutInColors); without them it is cut only where that fails.
      const shape = shapes[entry.quelle];
      const bunt = options.painted && options.partsOf && hasOwnFaceColors(shape) ? exportMeshFaceColors(entry.mesh, shape, options.partsOf) : null;
      let basis = bunt ? null : ofMesh(entry.mesh);
      const werkzeuge = schneider.map(({ other }) => ofMesh(other.mesh));
      let farbig: MeshData | "empty" | null = null;
      if (bunt && werkzeuge.every(Boolean)) {
        // Known from here on: it may be cut by others in turn, or go into the file as it is.
        rememberExportFaceColors(entry.mesh, bunt);
        const eben = onCutPlanes(entry.mesh);
        rememberExportFaceColors(eben, bunt);
        farbig = cutInColors(runtime!, shape, eben, werkzeuge as ManifoldSolid[], options.partsOf!, created);
      }
      if (bunt && !farbig) basis = ofMesh(entry.mesh);
      if (farbig === "empty") leer = true;
      else if (farbig) {
        // As below: a skin without volume is nothing left.
        if (Math.abs(closedMeshVolume(farbig.vertices, farbig.faces)) > EMPTY_CUT_VOLUME) rest = farbig;
        else leer = true;
      } else if (basis && werkzeuge.every(Boolean)) {
        const vereinigt = werkzeuge.length === 1 ? werkzeuge[0]! : runtime!.Manifold.union(werkzeuge as ManifoldSolid[]);
        created.push(vereinigt);
        const differenz = basis.subtract(vereinigt);
        created.push(differenz);
        if (differenz.status() === "NoError") {
          // A skin without volume is nothing left: written, a slicer drops it as an object with zero volume.
          if (differenz.numTri() > 0 && differenz.volume() > EMPTY_CUT_VOLUME) rest = manifoldMeshToMeshData(differenz.getMesh(), entry.mesh.name);
          else leer = true;
        }
      }
    } catch (error) {
      if (noteManifoldFault(error)) throw error;
      rest = null;
      leer = false;
    } finally {
      Array.from(new Set(created)).forEach(disposeManifold);
    }
    return { rest, leer };
  };

  // A body that lies entirely inside later ones of another colour would be cut away to nothing and vanish from the file
  // without a word (#906: a text inside a plate). It stays whole instead and the later bodies take its pocket.
  type Schnitt = ReturnType<typeof abziehen>;
  type Nachbar = ReturnType<typeof spaeter>[number];
  // One cut per body and list of cutters: the list decides the triangles, so the same list is not cut twice.
  const schnitte = new Map<string, Schnitt>();
  const geschnitten = (index: number, schneider: Nachbar[]) => {
    const schluessel = `${index}:${schneider.map(({ otherIndex }) => otherIndex).join()}`;
    const schnitt = schnitte.get(schluessel) ?? abziehen(koerper[index], schneider);
    schnitte.set(schluessel, schnitt);
    return schnitt;
  };
  // 0, or 1 for a swallowed body. Where bodies meet, the higher level wins, and of one level the later body.
  const ebene = koerper.map(() => 0);
  if (runtime) {
    koerper.forEach((_, index) => {
      const schneider = spaeter(index);
      if (schneider.length > 0 && geschnitten(index, schneider).leer) ebene[index] = 1;
    });
  }
  const gehoben = new Set<number>();
  /**
   * A swallowed body is cut only by later swallowed ones; any other body by the later bodies that were not swallowed and
   * by the earlier ones that were. A later swallowed one is left out: what swallowed it is later still and cuts as well,
   * and one cutter more would only draw other triangles. One that was raised (below) cuts wherever it is.
   */
  const schneiderFuer = (index: number): Nachbar[] => {
    const { farbe, quelle } = koerper[index];
    const nachbarn = koerper
      .map((other, otherIndex) => ({ other, otherIndex }))
      .filter(({ other, otherIndex }) => other.farbe !== farbe && ebene[otherIndex] >= ebene[index] && durchdringt(index, otherIndex));
    return [
      ...nachbarn.filter(({ other, otherIndex }) => ebene[otherIndex] === ebene[index] && other.quelle > quelle),
      ...nachbarn.filter(({ other, otherIndex }) => ebene[otherIndex] > ebene[index] && (other.quelle < quelle || gehoben.has(otherIndex))),
    ];
  };
  let schneiderVon = koerper.map((_, index) => schneiderFuer(index));
  if (runtime) {
    // Bodies in one another more than once (a core in a sleeve in a housing) can still leave one with nothing: it is
    // raised over those that cut it, and so is one that this leaves with nothing, the largest first, as the smaller ones
    // lie in it. Kept is the first order that loses the fewest: of two bodies in the same place one goes, whichever is raised.
    const verloren = new Set(koerper.flatMap((_, index) => (schneiderVon[index].length > 0 && geschnitten(index, schneiderVon[index]).leer ? [index] : [])));
    const volumen = new Map<number, number>();
    const groesse = (index: number) => {
      if (!volumen.has(index)) volumen.set(index, Math.abs(closedMeshVolume(koerper[index].mesh.vertices, koerper[index].mesh.faces)));
      return volumen.get(index)!;
    };
    let wenigste = verloren.size;
    let beste = schneiderVon;
    for (;;) {
      const jetzt = [...verloren].filter((index) => !gehoben.has(index)).sort((a, b) => groesse(b) - groesse(a) || a - b)[0];
      if (jetzt === undefined || wenigste === 0) break;
      ebene[jetzt] = Math.max(...schneiderVon[jetzt].map(({ otherIndex }) => ebene[otherIndex])) + 1;
      gehoben.add(jetzt);
      schneiderVon = schneiderVon.slice();
      koerper.forEach(({ farbe }, index) => {
        if (index !== jetzt && (farbe === koerper[jetzt].farbe || !durchdringt(index, jetzt))) return;
        schneiderVon[index] = schneiderFuer(index);
        if (schneiderVon[index].length > 0 && geschnitten(index, schneiderVon[index]).leer) verloren.add(index);
        else verloren.delete(index);
      });
      if (verloren.size < wenigste) {
        wenigste = verloren.size;
        beste = schneiderVon;
      }
    }
    schneiderVon = beste;
  }
  koerper.forEach((entry, index) => {
    const schneider = schneiderVon[index];
    if (schneider.length === 0 || !runtime) {
      if (schneider.length > 0) gescheitert += 1;
      ergebnis.push(entry.mesh);
      quellen.push(entry.quelle);
      gestutzt.push(entry.gestutzt);
      gezeichnet.push(entry.gezeichnet);
      return;
    }
    const schnitt = geschnitten(index, schneider);
    if (schnitt.leer) return;
    if (schnitt.rest && schnitt.rest.faces.length > 0) {
      ergebnis.push(schnitt.rest);
      gestutzt.push(true);
    } else {
      gescheitert += 1;
      ergebnis.push(entry.mesh);
      gestutzt.push(entry.gestutzt);
    }
    quellen.push(entry.quelle);
    gezeichnet.push(entry.gezeichnet);
  });
  return { meshes: ergebnis, quellen, verschmolzen, gescheitert, gestutzt, gezeichnet };
}

/**
 * What an export writes: the loose splinters a cut or the colour separation leaves behind are left out (#352), as
 * `splinters` counts. A slicer shows them as spikes, and they can lift a flat design off the plate.
 */
function withoutSplinters<T extends { meshes: MeshData[]; gestutzt: boolean[]; gezeichnet: DrawnMesh[][] }>(result: T): T & { splinters: number } {
  let splinters = 0;
  const meshes = result.meshes.map((mesh, index) => {
    // Only what a cut, a merge of several bodies or the colour separation made can hold a splinter. A body they did
    // not touch is as it was drawn: a thin small letter is no splinter (#585). In one they did touch, what is left of
    // a piece it was drawn with is no splinter either (Issue #1781).
    if (!result.gestutzt[index]) return mesh;
    const cleaned = removeLooseSplinters(mesh, result.gezeichnet[index]);
    splinters += cleaned.removed;
    const colors = cleaned.kept && knownExportFaceColors(mesh);
    if (colors) rememberExportFaceColors(cleaned.mesh, cleaned.kept!.map((face) => colors[face]));
    return cleaned.mesh;
  });
  return { ...result, meshes, splinters };
}

/**
 * "Keep overlapping bodies as they are" (#2489): every body as it is, nothing joined and nothing cut for another. A
 * body a loose hole cut can still hold that cut's splinters, which go as in every other export (#352).
 */
export function keptExportMeshes(meshes: MeshData[], cut?: readonly boolean[]) {
  return withoutSplinters({
    meshes,
    quellen: meshes.map((_, index) => index),
    verschmolzen: 0,
    gescheitert: 0,
    gestutzt: meshes.map((_, index) => Boolean(cut?.[index])),
    gezeichnet: meshes.map((): DrawnMesh[] => []),
  });
}

export async function unionOverlappingExportMeshes(shapes: WorkplaneShape[], meshes: MeshData[], cut?: readonly boolean[]) {
  return withoutSplinters(await unionOverlappingExportMeshesRaw(shapes, meshes, cut));
}

/**
 * The surface the face tools read a face from: a plain group's or bundle's
 * solid parts joined into one, as for the export, so a face across two parts
 * is one face; any other body, and one with a hole among its parts or in a
 * bundle inside them, as it is drawn.
 */
export async function faceReadMesh(shape: WorkplaneShape): Promise<MeshData> {
  // With the kernel there, as for the export: before it, bodies built with it are their stand-ins (exportBodiesWithLooseHoles).
  await manifoldRuntimeIfAny();
  const mesh = meshForShape(shape);
  if (!faceReadJoins(shape)) return mesh;
  return (await unionOverlappingExportMeshes([shape], [mesh])).meshes[0];
}

/** Whether faceReadMesh joins this body's parts: a plain group or bundle of solids, no hole among them. */
export function faceReadJoins(shape: WorkplaneShape) {
  return isPileOfSolids(shape) && !bundleParts(shape).some((part) => part.hole);
}

/** The triangles of faceReadMesh in the world, nine numbers each: what the face readers take. */
export async function faceReadPositions(shape: WorkplaneShape): Promise<Float64Array> {
  const mesh = await faceReadMesh(shape);
  const positions = new Float64Array(mesh.faces.length * 9);
  mesh.faces.forEach((face, index) => {
    face.forEach((vertexIndex, corner) => {
      const vertex = mesh.vertices[vertexIndex];
      positions[index * 9 + corner * 3] = vertex[0];
      positions[index * 9 + corner * 3 + 1] = vertex[1];
      positions[index * 9 + corner * 3 + 2] = vertex[2];
    });
  });
  return positions;
}

/** painted: only for a file that keeps the paint (3MF, OBJ) and whose bodies came painted from exportBodiesWithLooseHoles; footprints, drawings and the section view take the bodies as drawn. */
export async function colorSeparatedExportMeshes(shapes: WorkplaneShape[], meshes: MeshData[], cut?: readonly boolean[], options: { painted?: boolean; partsOf?: ExportPartsOf } = {}) {
  return withoutSplinters(await colorSeparatedExportMeshesRaw(shapes, meshes, cut, options));
}

export function disposeManifold(value: unknown) {
  freeManifold(value);
}

/** Whether a body was made from parts of which one stands askew: where such parts touch, 32-bit numbers leave a crack between them. */
function madeOfTurnedParts(shape: WorkplaneShape): boolean {
  const askew = (part: WorkplaneShape): boolean => [part.rotation, part.rotationX, part.rotationZ].some((angle) => (angle ?? 0) % 90 !== 0) || Boolean(part.groupedShapes?.some(askew));
  return carriesImportedMesh(shape) && Boolean(shape.groupedShapes?.length) && askew(shape);
}

/**
 * `solid` less `cutter`. A body read from a mesh may hold cracks a millionth of a millimetre wide, where turned parts of it
 * touched; a cut through one may take a piece of the body beside it along (GP55-43). With `cracked`, what the cut took must
 * be what the two have in common: when it is not, the body is cut again with its points moved by a hair.
 */
function cutWithoutLoss(runtime: ManifoldToplevel, solid: ManifoldSolid, cutter: ManifoldSolid, cracked: boolean, created: ManifoldSolid[], sourceMesh?: MeshData): ManifoldSolid {
  /** What is left, and how much is neither in that nor in what was taken out. */
  const cutApart = (body: ManifoldSolid) => {
    const [common, rest] = body.split(cutter);
    const lost = Math.abs(solid.volume() - rest.volume() - common.volume());
    disposeManifold(common);
    return { rest, lost };
  };
  if (!cracked || solid.numTri() > MAX_SHAKEN_FACES) {
    const cut = solid.subtract(cutter);
    created.push(cut);
    return cut;
  }
  const { rest: cut, lost } = cutApart(solid);
  created.push(cut);
  const enough = Math.max(0.05, Math.abs(solid.volume()) * READ_VOLUME_LOSS);
  if (cut.status() !== "NoError" || !(lost > enough)) return cut;
  let best = cut;
  let bestLost = lost / 2;
  const tryShaken = (base: MeshData, verifyVolume: boolean) => {
    for (const shake of [...SHAKES, ...MORE_SHAKES]) {
      const moved = shakenMesh(base, shake);
      const read = meshDataToManifoldMesh(runtime, moved.mesh, false);
      let middled: ManifoldSolid;
      try {
        read.tolerance = 0;
        middled = runtime.Manifold.ofMesh(read);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        continue;
      } finally {
        disposeManifold(read);
      }
      const shaken = middled.status() === "NoError" ? middled.translate(moved.middle) : null;
      disposeManifold(middled);
      const again = shaken && !(verifyVolume && Math.abs(shaken.volume() - solid.volume()) > enough) ? cutApart(shaken) : null;
      disposeManifold(shaken);
      if (!again) continue;
      const { rest, lost: restLost } = again;
      if (rest.status() !== "NoError" || restLost >= bestLost) {
        disposeManifold(rest);
        continue;
      }
      created.push(rest);
      best = rest;
      bestLost = restLost;
      if (bestLost <= enough) break;
    }
  };
  const mesh = solid.getMesh();
  let data: MeshData;
  try {
    data = manifoldMeshToMeshData(mesh, "cut");
  } finally {
    disposeManifold(mesh);
  }
  tryShaken(data, false);
  // If `solid` was already read with a shaken fallback that baked in a pinched crease, shaking `solid.getMesh()`
  // preserves that crease; retrying fresh shakes on the original un-folded `sourceMesh` avoids it.
  if (bestLost > enough && sourceMesh && sourceMesh.faces.length <= MAX_SHAKEN_FACES && Math.abs(drawnMeshVolume(sourceMesh) - solid.volume()) <= enough) {
    const told = meshWithShellsApart(sourceMesh, false, false);
    if (told) tryShaken(told, true);
  }
  return best;
}

async function manifoldBooleanMeshShape(selection: WorkplaneShape[], triangleLimit: number, options: { requireImported?: boolean; idPrefix?: string; outcome?: { consumed?: boolean } } = {}, groupChildren?: WorkplaneShape[], holeTally: HoleFillTallyMap = new Map()): Promise<WorkplaneShape | null> {
  // GROUPING SAFETY NOTE FOR FUTURE AGENTS:
  // Imported STL + hole grouping stays on exact boolean first. Rotated cutters
  // are validated against their real oriented volume, not their broad AABB.
  const solids = selection.filter((shape) => !shape.hole && !shape.locked);
  const holes = selection.filter((shape) => shape.hole);
  if (solids.length === 0 || holes.length === 0 || (options.requireImported !== false && !selection.some((shape) => Boolean(shape.importedMesh)))) {
    return null;
  }

  const sourceMesh = mergedSolidMeshData(solids);
  const cutterTriangleCount = holes.reduce((total, hole) => total + meshForShape(hole).faces.length, 0);
  if (sourceMesh.faces.length + cutterTriangleCount > triangleLimit) {
    return null;
  }
  const activeHoles = holes.filter(shapeHasMesh);
  const cutterShapes = activeHoles.map(paddedCutterShape);
  const residualValidationShapes = activeHoles;
  let cachedSourceCutTriangles: number | null = null;
  const sourceCutTriangles = () => {
    if (cachedSourceCutTriangles === null) {
      const sourceInteriorTriangles = cutterInteriorTriangleCount(sourceMesh, cutterShapes);
      const sourceTouchedTriangles = cutterTouchedTriangleCount(sourceMesh, cutterShapes);
      cachedSourceCutTriangles = Math.max(sourceInteriorTriangles, sourceTouchedTriangles);
    }
    return cachedSourceCutTriangles;
  };

  const created: ManifoldSolid[] = [];
  let result: ManifoldSolid | null = null;
  let manifoldDisjoint = false;
  let manifoldVolumeChanged = false;

  try {
    const runtime = await getManifoldRuntime();
    result = runWithHoleFillTally(holeTally, () => {
      return withWholeArchParts(runtime, [...solids, ...cutterShapes], created, () => {
        const solid = shapesToManifoldUnion(runtime, solids, created, true);
        if (!solid) return null;
        if (cutterShapes.length === 0) return solid;
        const cutterSolid = shapesToManifoldUnion(runtime, cutterShapes, created, true);
        if (!cutterSolid) return null;
        const cut = cutWithoutLoss(runtime, solid, cutterSolid, solids.some(madeOfTurnedParts), created, solids.length === 1 ? sourceMesh : undefined);
        if (cut.status() !== "NoError") return null;
        if (cut.numTri() < 1) {
          if (options.outcome && Math.abs(solid.volume()) > 1e-6) options.outcome.consumed = true;
          return null;
        }
        // Exact CSG: when subtracting a valid cutter leaves the same triangle count and volume,
        // the hole did not touch the solid. Keep the untouched solid so grouping matches boxes and bundles.
        if (Math.abs(cut.numTri() - solid.numTri()) <= 1 && Math.abs(cut.volume() - solid.volume()) <= 1e-6) {
          manifoldDisjoint = true;
          return solid;
        }
        // Exact CSG: when subtracting a valid cutter genuinely removes volume even with the same triangle count
        // (e.g. trimming an existing hole wall), keep this manifold result instead of falling back to hollow CSG.
        if (Math.abs(cut.volume() - solid.volume()) > 1e-6) {
          manifoldVolumeChanged = true;
        }
        return foldCutterPaddingSteps(cut, created);
      });
    });
    if (!result) {
      return null;
    }

    const outputMesh = result.getMesh();
    const positions = manifoldMeshToPositions(outputMesh);
    const resultChanged = cutterShapes.length === 0 || manifoldDisjoint || manifoldVolumeChanged || positionsDifferFromMeshData(positions, sourceMesh);
    if (!resultChanged) {
      return null;
    }
    const hasImportedOperand = selection.some((shape) => Boolean(shape.importedMesh));
    const canUseResidualInteriorValidation =
      !hasImportedOperand && activeHoles.length > 0 && activeHoles.every((hole) => hole.kind === "box" && !hole.importedMesh && !hole.groupedShapes?.length && shapeCornerReliefDiameter(hole) === 0 && !isRoundedLegacyBox(hole)
        // A tapered, twisted or leaning box hole fills only part of its box: the triangles left in that box are no sign of a failed cut.
        && !shapeHasShapeDeform(hole)
        && !shapeBoxFrame(hole));
    if (canUseResidualInteriorValidation) {
      const remainingInteriorTriangles = positionsInteriorTriangleCount(positions, residualValidationShapes, true);
      const cutCount = sourceCutTriangles();
      if (cutCount > 0 && remainingInteriorTriangles > Math.max(12, Math.floor(cutCount * 0.35))) {
        return null;
      }
    }

    const group = meshPositionsToGroupShape(selection, solids, positions, options.idPrefix ?? "grouped-manifold-cut", groupChildren);
    const usable = isUsableBooleanGroup(group, sourceMesh.faces.length, cutterShapes.length > 0);
    const changedEnough = cutterShapes.length === 0 || manifoldDisjoint || manifoldVolumeChanged || !looksLikeUnchangedBooleanResult(group, sourceMesh.faces.length, true) || sourceCutTriangles() > 0;
    if (!usable || !changedEnough) {
      return null;
    }
    return group;
  } catch (error) {
    if (noteManifoldFault(error) || isProgramLoadError(error)) throw error;
    return null;
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

/**
 * A hole sticks out a thousandth at its ends (CUTTER_PADDING), so one flush with the outside leaves no skin. Where an end
 * rests on a face inside the body - a hole on the top of a plate, to take a peg off it - it cut that thousandth into the
 * face too, and the step round the hole showed as a line on the plate (#1133). The kernel folds walls that thin away.
 */
const CUT_STEP_TOLERANCE = CUTTER_PADDING * 2;

/**
 * Whether folding thin walls away left the solid's shape alone. Folding a step a few thousandths high moves next to no
 * volume and surface, but the kernel can also fold a whole corner into one slanted face: in a housing grouped with its
 * holes, the corner of a block beside a round dent lost 51 mm³ and 371 mm² that way (Discussion #1272). Such a fold
 * is not taken; the solid then keeps its thin steps, which only show as fine lines.
 */
export function foldKeptShape(before: { volume: number; area: number }, after: { volume: number; area: number }) {
  const volumeChange = Math.abs(after.volume - before.volume);
  const areaChange = Math.abs(after.area - before.area);
  return volumeChange <= Math.max(0.05, Math.abs(before.volume) * 1e-4) && areaChange <= Math.max(1, before.area * 1e-3);
}

function measured(solid: ManifoldSolid) {
  return { volume: solid.volume(), area: solid.surfaceArea() };
}

/** The solid with walls thinner than `tolerance` folded away by the kernel, or the solid as it was when that fails or changes its shape. */
function foldedThinWalls(source: ManifoldSolid, result: ManifoldSolid, tolerance: number, created: ManifoldSolid[]): ManifoldSolid {
  const tidy = source.setTolerance(tolerance);
  created.push(tidy);
  if (tidy.status() !== "NoError" || tidy.numTri() < 1) return result;
  return foldKeptShape(measured(result), measured(tidy)) ? tidy : result;
}

function foldCutterPaddingSteps(result: ManifoldSolid, created: ManifoldSolid[]): ManifoldSolid {
  // The step's floor comes from the hole and its rim from the part: the kernel folds only within one source mesh, so
  // the result is taken as a mesh of its own first. Nothing reads the triangles' source afterwards.
  const whole = result.asOriginal();
  created.push(whole);
  return foldedThinWalls(whole, result, CUT_STEP_TOLERANCE, created);
}

/** How thin (mm) a triangle of a merged group may be before the kernel folds it away: well above the viewer's 1/10,000 mm, far below anything printable. */
const MERGE_SLIVER_TOLERANCE = 5e-4;

function manifoldUnionMeshShapeWithRuntime(
  selection: WorkplaneShape[],
  triangleLimit: number,
  groupChildren: WorkplaneShape[] | undefined,
  options: { requireImported?: boolean },
  runtime: ManifoldToplevel,
): WorkplaneShape | null {
  const solids = selection.filter((shape) => !shape.hole && !shape.locked);
  if (solids.length < 2 || (options.requireImported !== false && !selection.some((shape) => Boolean(shape.importedMesh)))) {
    return null;
  }

  const mergedSourceMesh = mergedSolidMeshData(solids);
  if (mergedSourceMesh.faces.length > triangleLimit) {
    return null;
  }

  const created: ManifoldSolid[] = [];
  let result: ManifoldSolid | null = null;
  try {
    // The merged boundary is independent of selection order. Surface colours are assigned later by
    // testing which source part actually contributes each exposed face, not by kernel triangle provenance.
    // Where round parts cross, the merge leaves triangles thinner than the viewer can tell apart (a corner is one
    // when it rounds to the same 1/10,000 mm). Every such sliver breaks the pairing of its neighbours there, and the
    // edge lines drew the unpaired edges as stray strokes across a see-through group. The kernel folds them away,
    // keeping the merged boundary cleaner.
    result = withWholeArchParts(runtime, solids, created, () => {
      const union = shapesToManifoldUnion(runtime, solids, created, true);
      if (!union || union.status() !== "NoError" || union.numTri() < 1) return null;
      return options.requireImported === false ? foldedThinWalls(union, union, MERGE_SLIVER_TOLERANCE, created) : union;
    });
    if (!result) {
      return null;
    }
    const positions = manifoldMeshToPositions(result.getMesh());
    const group = meshPositionsToGroupShape(selection, solids, positions, "grouped-manifold-union", groupChildren);
    return isUsableBooleanGroup(group, mergedSourceMesh.faces.length, false) ? group : null;
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return null;
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

async function manifoldUnionMeshShape(
  selection: WorkplaneShape[],
  triangleLimit: number,
  groupChildren?: WorkplaneShape[],
  options: { requireImported?: boolean } = {},
  holeTally: HoleFillTallyMap = new Map(),
): Promise<WorkplaneShape | null> {
  try {
    const runtime = await getManifoldRuntime();
    return runWithHoleFillTally(holeTally, () => manifoldUnionMeshShapeWithRuntime(selection, triangleLimit, groupChildren, options, runtime));
  } catch (error) {
    if (noteManifoldFault(error) || isProgramLoadError(error)) throw error;
    return null;
  }
}

/**
 * Builds the merged mesh for display only. The returned mesh is derived from the group's original parts and must
 * never be assigned to the saved WorkplaneShape. Callers should cache it against the group's geometry signature.
 */
export function buildGroupDisplayMesh(shape: WorkplaneShape): NonNullable<WorkplaneShape["importedMesh"]> | null {
  const runtime = loadedManifoldRuntime();
  const parts = shape.groupedShapes;
  // Plain, visible, solid primitives and plain groups of them only. Bundles, holes and imported meshes retain the
  // existing renderer rather than risking a misleading partial merge. A plain group inside is opened into its
  // solids, so they merge with the parts beside them.
  if (!runtime || !parts || !groupDisplayMergeable(shape)) return null;
  // Manifold's triangulation can depend on operand order, especially for coplanar/coincident faces.
  // Use a canonical order so selecting the same solids in a different order cannot change the displayed
  // boundary mesh. This order is only for the derived display mesh; saved child order is untouched.
  const solids = displayMergeSolids(parts);
  if (!solids) return null;
  const canonicalParts = solids.sort((left, right) => left.id.localeCompare(right.id));
  try {
    const merged = manifoldUnionMeshShapeWithRuntime(canonicalParts, IMPORTED_FALLBACK_BOOLEAN_TRIANGLE_LIMIT, canonicalParts, { requireImported: false }, runtime);
    return merged?.importedMesh ?? null;
  } catch (error) {
    // The group is drawn from its parts, as without the kernel.
    if (!noteManifoldFault(error)) throw error;
    return null;
  }
}

/**
 * The solids a merged group is drawn from: its parts, with the plain groups among them opened, at any depth; or null
 * where an inner group cannot be opened as it is drawn. A group resized after it was made stretches its parts' meshes,
 * as it is drawn and exported; opened, a part takes the new size by its own measures instead, keeping its rounding,
 * wall and twist and an upright shape at a slant (Antigravity, rounds 1 and 2): such a group keeps its parts.
 */
function displayMergeSolids(parts: WorkplaneShape[]): WorkplaneShape[] | null {
  const solids: WorkplaneShape[] = [];
  for (const part of parts) {
    if (!part.groupedShapes?.length) {
      solids.push(part);
      continue;
    }
    if (groupIsResized(part)) return null;
    const opened = displayMergeSolids(restoreGroupedChildren(part));
    if (!opened) return null;
    solids.push(...opened);
  }
  return solids;
}

const MERGED_PLAIN_GROUP_CACHE_LIMIT = 32;
/** Points the kept merged groups may hold together: 32 groups of 250k points held hundreds of MB (Antigravity round 31). */
const MERGED_PLAIN_GROUP_CACHE_VERTICES = 1_500_000;
const mergedPlainGroupContentCache = new Map<string, MeshData | null>();
let mergedPlainGroupCacheVertices = 0;

/** Forgets the kept merged groups: the editor calls it when it closes (Antigravity round 31), tests between cases. */
export function clearMergedPlainGroupContentCache() {
  mergedPlainGroupContentCache.clear();
  mergedPlainGroupCacheVertices = 0;
}

const MERGED_GROUP_KEY_SKIP = new Set([
  "id",
  "name",
  "nameTyped",
  "defaultNameOf",
  "color",
  "multicolor",
  "multicolorFromPaint",
  "locked",
  "shapeLocked",
  "transparent",
  "finish",
  "paint",
  "listFolder",
  "pinnedSizes",
  "pinnedSelections",
  "formulas",
  "edgeTreatmentHistory",
  "gridfinityLabelColor",
  "breakawayBase",
  "stencilBridge",
  "supportRibFor",
  "moldOf",
  "surfaceTexture",
  "surfaceTextureLayers",
  "surfaceTextureMask",
  "keepShapeZone",
  "surfaceFillOf",
]);

const importedPositionsHashCache = new WeakMap<readonly number[], string>();
const hashFloat64 = new Float64Array(1);
const hashUint32 = new Uint32Array(hashFloat64.buffer);

/** Full-content 64-bit hash over every coordinate in `positions`, remembered per array instance. */
function importedPositionsHash(positions: readonly number[]): string {
  const cached = importedPositionsHashCache.get(positions);
  if (cached !== undefined) return cached;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < positions.length; i += 1) {
    const value = positions[i];
    hashFloat64[0] = value === 0 ? 0 : value;
    const lo = hashUint32[0];
    const hi = hashUint32[1];
    h1 = Math.imul(h1 ^ lo, 0x01000193);
    h1 = Math.imul(h1 ^ hi, 0x01000193);
    h2 = Math.imul(h2 ^ hi, 0x85ebca6b);
    h2 = Math.imul(h2 ^ lo, 0xc2b2ae35);
    h2 = (h2 << 13) | (h2 >>> 19);
  }
  const digest = `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
  importedPositionsHashCache.set(positions, digest);
  return digest;
}

function importedMeshFingerprint(mesh: NonNullable<WorkplaneShape["importedMesh"]>) {
  return [
    mesh.triangleCount,
    mesh.baseWidth,
    mesh.baseDepth,
    mesh.baseHeight,
    mesh.positions.length,
    importedPositionsHash(mesh.positions),
  ];
}

function mergedGroupPartKey(part: WorkplaneShape): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(part).sort()) {
    if (MERGED_GROUP_KEY_SKIP.has(key)) continue;
    const value = (part as unknown as Record<string, unknown>)[key];
    if (value === undefined) continue;
    if (key === "importedMesh" && part.importedMesh) {
      out[key] = importedMeshFingerprint(part.importedMesh);
    } else if (key === "groupedShapes" && part.groupedShapes) {
      out[key] = part.groupedShapes.map(mergedGroupPartKey);
    } else {
      out[key] = value;
    }
  }
  // Font-backed children (text and Gridfinity shelf labels) build stand-ins or omit glyphs until built-in,
  // custom, or CJK fonts finish loading; fold the live font state into the key so the union rebuilds then.
  if (part.kind === "text") {
    out.__fontState = [
      textFontsLoaded(),
      fontChangeCount(),
      customFontRevision(part.font),
      part.textBack ? customFontRevision(part.textBack.font) : 0,
    ];
  } else if (part.kind === "gridfinity") {
    out.__fontState = [
      textFontsLoaded(),
      fontChangeCount(),
      customFontRevision(part.gridfinityLabelFont),
    ];
  }
  return out;
}

function mergedPlainGroupKey(shape: WorkplaneShape): string {
  return JSON.stringify({
    width: shapeWidth(shape),
    depth: shapeDepth(shape),
    height: shape.height,
    base: [shape.groupedBaseWidth, shape.groupedBaseDepth, shape.groupedBaseHeight],
    children: (shape.groupedShapes ?? []).map(mergedGroupPartKey),
  });
}

function cacheMergedPlainGroupContent(key: string, mesh: MeshData | null) {
  const before = mergedPlainGroupContentCache.get(key);
  if (before) mergedPlainGroupCacheVertices -= before.vertices.length;
  mergedPlainGroupContentCache.delete(key);
  mergedPlainGroupContentCache.set(key, mesh);
  if (mesh) mergedPlainGroupCacheVertices += mesh.vertices.length;
  // The newest stays even when it alone is over the points: it is the one being drawn.
  while (mergedPlainGroupContentCache.size > MERGED_PLAIN_GROUP_CACHE_LIMIT
    || (mergedPlainGroupContentCache.size > 1 && mergedPlainGroupCacheVertices > MERGED_PLAIN_GROUP_CACHE_VERTICES)) {
    const oldest = mergedPlainGroupContentCache.keys().next().value;
    if (oldest === undefined || oldest === key) break;
    mergedPlainGroupCacheVertices -= mergedPlainGroupContentCache.get(oldest)?.vertices.length ?? 0;
    mergedPlainGroupContentCache.delete(oldest);
  }
}

/**
 * Whether `shape` is a plain solid group (no pre-merged importedMesh, not a hole, not a bundle/hull/loft/intersection,
 * and containing no visible holes or non-plain groups at any depth). Hidden parts are ignored here and omitted from
 * the merged body.
 */
function isPlainSolidGroup(shape: WorkplaneShape): boolean {
  if (!shape.groupedShapes?.length || shape.hole || shape.importedMesh) return false;
  if (shape.groupOperation && shape.groupOperation !== "group") return false;
  return shape.groupedShapes.every((child) => {
    if (child.hidden) return true;
    if (child.hole) return false;
    if (child.groupedShapes?.length && !child.importedMesh) {
      if (child.groupOperation && child.groupOperation !== "group") return false;
      return isPlainSolidGroup(child);
    }
    return true;
  });
}

/**
 * Whether `shape` is a plain solid group whose visible parts need a Manifold union to form one closed solid
 * (for surface texturing, face picking and region drawing): at least two visible parts, or one visible nested
 * plain group that itself needs merging.
 */
export function needsPlainGroupMerge(shape: WorkplaneShape): boolean {
  if (!isPlainSolidGroup(shape)) return false;
  const visible = (shape.groupedShapes ?? []).filter((child) => !child.hidden);
  if (visible.length >= 2) return true;
  return visible.length === 1 && needsPlainGroupMerge(visible[0]);
}

function mergedPlainGroupContentMesh(shape: WorkplaneShape, runtime: ManifoldToplevel): MeshData | null {
  const key = mergedPlainGroupKey(shape);
  if (mergedPlainGroupContentCache.has(key)) {
    const cached = mergedPlainGroupContentCache.get(key) ?? null;
    mergedPlainGroupContentCache.delete(key);
    mergedPlainGroupContentCache.set(key, cached);
    return cached;
  }

  if (manifoldGaveUpOn(key)) return null;

  const children = shape.groupedShapes ?? [];
  const visible = children.filter((child) => !child.hidden);
  if (visible.length === 0) return null;

  const stretch = groupedContentScale(shape, localGroupBounds(children));
  const unstretched = Math.abs(stretch[0] - 1) <= 1e-6 && Math.abs(stretch[1] - 1) <= 1e-6 && Math.abs(stretch[2] - 1) <= 1e-6;

  if (visible.length === 1) {
    const inner = mergedPlainGroupMeshWithRuntime(visible[0], runtime);
    if (!inner) {
      // Not kept when the kernel was lost on the group inside: the fresh one is asked again.
      if (loadedManifoldRuntime() === runtime) cacheMergedPlainGroupContent(key, null);
      return null;
    }
    const mesh: MeshData = unstretched
      ? { name: shape.name, vertices: inner.vertices, faces: inner.faces }
      : { name: shape.name, vertices: scaleGroupedVertices(inner.vertices, stretch), faces: inner.faces };
    cacheMergedPlainGroupContent(key, mesh);
    return mesh;
  }

  // Canonical order so selection order cannot change coplanar triangulation.
  const canonical = [...visible].sort((left, right) => left.id.localeCompare(right.id));
  const prepared: MeshData[] = [];
  let totalTriangles = 0;
  for (const child of canonical) {
    let mesh: MeshData;
    if (child.kind === "thread") {
      mesh = meshForShape(groupedThreadAtStretch(child, stretch));
    } else if (needsPlainGroupMerge(child)) {
      const inner = mergedPlainGroupMeshWithRuntime(child, runtime) ?? meshForShape(child);
      mesh = unstretched ? inner : { ...inner, vertices: scaleGroupedVertices(inner.vertices, stretch) };
    } else {
      const raw = meshForShape(child);
      mesh = unstretched ? raw : { ...raw, vertices: scaleGroupedVertices(raw.vertices, stretch) };
    }
    totalTriangles += mesh.faces.length;
    if (totalTriangles > IMPORTED_FALLBACK_BOOLEAN_TRIANGLE_LIMIT) {
      cacheMergedPlainGroupContent(key, null);
      return null;
    }
    prepared.push(mesh);
  }

  const created: ManifoldSolid[] = [];
  try {
    const parts: ManifoldSolid[] = [];
    for (const mesh of prepared) {
      const solid = normalizedMeshManifold(runtime, mesh, created);
      if (!solid || solid.status() !== "NoError" || solid.numTri() < 1) {
        if (solid && !created.includes(solid)) disposeManifold(solid);
        cacheMergedPlainGroupContent(key, null);
        return null;
      }
      parts.push(solid);
      created.push(solid);
    }

    let result = runtime.Manifold.union(parts);
    created.push(result);
    if (result.status() !== "NoError" || result.numTri() < 1) {
      cacheMergedPlainGroupContent(key, null);
      return null;
    }
    result = foldedThinWalls(result, result, MERGE_SLIVER_TOLERANCE, created);
    const mesh = manifoldMeshToMeshData(result.getMesh(), shape.name);
    cacheMergedPlainGroupContent(key, mesh.faces.length > 0 ? mesh : null);
    return mesh.faces.length > 0 ? mesh : null;
  } catch (error) {
    // Only what the kernel refuses is kept; what broke it is asked of a fresh one once more.
    if (!noteManifoldFault(error, key)) cacheMergedPlainGroupContent(key, null);
    return null;
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

function mergedPlainGroupMeshWithRuntime(shape: WorkplaneShape, runtime: ManifoldToplevel): MeshData | null {
  if (!needsPlainGroupMerge(shape)) return null;
  const content = mergedPlainGroupContentMesh(shape, runtime);
  if (!content || !content.faces.length) return null;
  return transformMesh(content, shape);
}

/**
 * Returns one merged, closed solid mesh (in the editor's inside frame) for a plain solid group, with hidden parts
 * omitted, stretches applied, and the group's own taper/twist/rotation/position applied via `transformMesh`.
 * Returns null if `shape` does not need merging, Manifold is not loaded yet, or the kernel cannot close a part.
 */
export function mergedPlainGroupMesh(shape: WorkplaneShape): MeshData | null {
  const runtime = loadedManifoldRuntime();
  if (!runtime) return null;
  return mergedPlainGroupMeshWithRuntime(shape, runtime);
}

/** All parts of a bundle with the bundles in it opened too, so their holes and solids count as the bundle's own. */
function bundleParts(bundle: WorkplaneShape): WorkplaneShape[] {
  return expandBundles([bundle]).filter((part) => !part.hidden).flatMap((part) => expandGroupsForBoolean([part]));
}

function isBundleWithHole(shape: WorkplaneShape) {
  return !shape.hole && shape.groupOperation === "bundle" && Boolean(shape.groupedShapes?.length) && bundleParts(shape).some((part) => part.hole);
}

/**
 * A bundle with a hole in it, grouped with other parts, cuts them but not its own solids, as in Tinkercad (#646):
 * a peg in a bundle with the hole beside it used to lose the part of it the hole overlaps. The hole of a bundle
 * cuts as itself less the bundle's solids; the rest is one cut as before, so the bundle's solids still take the
 * other holes.
 */
async function manifoldBundleCutShape(selected: WorkplaneShape[], triangleLimit: number, groupChildren: WorkplaneShape[], holeTally: HoleFillTallyMap = new Map(), outcome?: { consumed?: boolean }): Promise<WorkplaneShape | null> {
  const bundles = selected.filter(isBundleWithHole);
  if (bundles.length === 0) return null;
  const rest = expandGroupsForBoolean(selected.filter((shape) => !bundles.includes(shape)));
  const bundleSets = bundles.map((bundle) => {
    const parts = bundleParts(bundle);
    return { solids: parts.filter((part) => !part.hole && !part.locked), holes: parts.filter((part) => part.hole) };
  });
  const solids = [...rest.filter((shape) => !shape.hole && !shape.locked), ...bundleSets.flatMap((set) => set.solids)];
  const outerHoles = rest.filter((shape) => shape.hole);
  if (solids.length === 0) return null;
  const sourceMesh = mergedSolidMeshData(solids);
  const cutterTriangleCount = [...outerHoles, ...bundleSets.flatMap((set) => set.holes)]
    .reduce((total, hole) => total + meshForShape(hole).faces.length, 0);
  if (sourceMesh.faces.length + cutterTriangleCount > triangleLimit) return null;

  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    // Each padded once, so that a second join finds its solid again (withWholeArchParts).
    const cutters = new Map<WorkplaneShape, WorkplaneShape>();
    const padded = (shape: WorkplaneShape) => {
      const cutter = cutters.get(shape) ?? paddedCutterShape(shape);
      cutters.set(shape, cutter);
      return cutter;
    };
    const activeOuterHoles = outerHoles.filter(shapeHasMesh);
    const cracked = solids.some(madeOfTurnedParts);
    const cutBody = () => {
      let result = shapesToManifoldUnion(runtime, solids, created, true);
      if (!result) return null;
      const initialVolume = Math.abs(result.volume());
      let uncutMesh: MeshData | undefined = solids.length === 1 ? sourceMesh : undefined;
      if (activeOuterHoles.length) {
        const cutter = shapesToManifoldUnion(runtime, activeOuterHoles.map(padded), created, true);
        if (!cutter) return null;
        result = cutWithoutLoss(runtime, result, cutter, cracked, created, uncutMesh);
        uncutMesh = undefined;
      }
      for (const set of bundleSets) {
        // The bore of a tube in the bundle (#892) passes the bundle's other solids by, as its holes do, but not its own
        // tube: left out with the rest, the tube came out a full cylinder.
        const bores = set.holes.filter((hole) => set.solids.includes(boreSolids.get(hole)!));
        const steps = [
          { holes: set.holes.filter((hole) => !bores.includes(hole)), own: set.solids },
          ...bores.map((bore) => ({ holes: [bore], own: set.solids.filter((solid) => solid !== boreSolids.get(bore)) })),
        ];
        for (const { holes, own } of steps) {
          const activeHoles = holes.filter(shapeHasMesh);
          if (activeHoles.length === 0) continue;
          let cutter = shapesToManifoldUnion(runtime, activeHoles.map(padded), created, true);
          if (!cutter) return null;
          const activeOwn = own.filter(shapeHasMesh);
          if (activeOwn.length) {
            const kept = shapesToManifoldUnion(runtime, activeOwn.map(padded), created, true);
            if (!kept) return null;
            cutter = cutter.subtract(kept);
            created.push(cutter);
          }
          result = cutWithoutLoss(runtime, result, cutter, cracked, created, uncutMesh);
          uncutMesh = undefined;
        }
      }
      if (result.status() !== "NoError") return null;
      if (result.numTri() < 1) {
        if (outcome && initialVolume > 1e-6) outcome.consumed = true;
        return null;
      }
      return foldCutterPaddingSteps(result, created);
    };
    return runWithHoleFillTally(holeTally, () => {
      const holes = [...activeOuterHoles, ...bundleSets.flatMap((set) => set.holes).filter(shapeHasMesh)];
      const result = withWholeArchParts(runtime, [...solids, ...holes.map(padded)], created, cutBody);
      if (!result) return null;
      const positions = manifoldMeshToPositions(result.getMesh());
      const group = meshPositionsToGroupShape(selected, solids, positions, "grouped-bundle-cut", groupChildren);
      return isUsableBooleanGroup(group, sourceMesh.faces.length, false) ? group : null;
    });
  } catch (error) {
    if (noteManifoldFault(error) || isProgramLoadError(error)) throw error;
    return null;
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

function asIntersectionGroup(group: WorkplaneShape): WorkplaneShape {
  return {
    ...group,
    name: "Intersection",
    hole: false,
  };
}

// Was miteinander geschnitten wird: entweder alle Koerper gegen alle
// Aussparungen (je Seite vereinigt, so war es seit 1.0.0) oder - ohne
// Aussparung in der Auswahl - jeder Koerper fuer sich, so dass nur bleibt,
// was alle gemeinsam haben. Die Anleitung versprach Letzteres immer schon,
// der Knopf blieb aber grau (Forum 617194).
export type IntersectionPlan = {
  operands: WorkplaneShape[][];
  colorSource: WorkplaneShape[];
  children: WorkplaneShape[];
};

function intersectionPlanForSelection(groupable: WorkplaneShape[]): IntersectionPlan | null {
  const candidates = groupable.filter((shape) => !shape.locked);
  // Each shape counts as it looks, groups and tubes whole: opened, the bore of a tube or the holes of a bundle went
  // into the holes' side and came out of the intersection as solid rods. Hidden parts stay in `children` so editing an
  // intersection keeps them in `groupedShapes`, while only visible parts take part in the cut.
  const shown = candidates.filter(shownInCut);
  if (shown.some((shape) => shape.hole)) {
    const solids = shown.filter((shape) => !shape.hole);
    const holes = shown.filter((shape) => shape.hole);
    return solids.length && holes.length ? { operands: [solids, holes], colorSource: solids, children: candidates } : null;
  }
  // Eine Gruppe zaehlt hier als ein Koerper, so wie sie aussieht - also mit
  // ihren Bohrungen, nicht als lose Teile.
  return shown.length >= 2 ? { operands: shown.map((shape) => [shape]), colorSource: shown, children: candidates } : null;
}

export function canIntersectShapes(groupable: WorkplaneShape[]) {
  return intersectionPlanForSelection(groupable) !== null;
}

function intersectionOperandsOverlap(operands: WorkplaneShape[][]) {
  const [first, ...rest] = operands;
  return rest.every((operand) => first.some((left) => operand.some((right) => cutterReachesBody(left, right))));
}

/**
 * What two bodies have in common, without the sheets of no thickness where they only touch. A box standing exactly on
 * another has nothing in common with it, but the kernel counts a shared face as an overlap with no height: of a box with
 * a ball in it and a box on top of that box, the ball's upper part came out with the whole touching face hanging on it
 * as a paper-thin layer (Issue #1886). The kernel folds walls that thin away, as it does the steps a hole's padding
 * leaves (#1133); it folds only within one source mesh, so the result is taken as a mesh of its own first.
 *
 * A sheet has no volume, so taking it away changes none and only makes the surface smaller. A fold that moved volume or
 * added surface did something else (Discussion #1272) and is not taken. Two bodies that only touch fold to nothing at
 * all, which is the empty intersection they have.
 */
function withoutTouchingSheets(result: ManifoldSolid, created: ManifoldSolid[]): ManifoldSolid {
  const whole = result.asOriginal();
  created.push(whole);
  const tidy = whole.setTolerance(MERGE_SLIVER_TOLERANCE);
  created.push(tidy);
  if (tidy.status() !== "NoError") return result;
  const before = measured(result);
  const after = measured(tidy);
  const sameVolume = Math.abs(after.volume - before.volume) <= Math.max(0.05, Math.abs(before.volume) * 1e-4);
  const noNewSurface = after.area <= before.area + Math.max(1, before.area * 1e-3);
  return sameVolume && noNewSurface ? tidy : result;
}

async function manifoldIntersectionMeshShape(plan: IntersectionPlan, triangleLimit: number): Promise<IntersectionAttempt> {
  const sourceTriangleCount = plan.operands.flat().reduce((total, shape) => total + meshForShape(shape).faces.length, 0);
  if (sourceTriangleCount > triangleLimit) {
    return { status: "unsupported" };
  }

  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    let result: ManifoldSolid | null = null;
    for (const operand of plan.operands) {
      const solid = shapesToManifoldUnion(runtime, operand, created, true);
      if (!solid) {
        return { status: "unsupported" };
      }
      if (!result) {
        result = solid;
        continue;
      }
      result = result.intersect(solid);
      created.push(result);
      if (result.status() !== "NoError") {
        return { status: "unsupported" };
      }
    }
    if (result) result = withoutTouchingSheets(result, created);
    if (!result || result.numTri() < 1) {
      return { status: "empty" };
    }

    const outputMesh = result.getMesh();
    const positions = manifoldMeshToPositions(outputMesh);
    const group = meshPositionsToGroupShape(plan.children, plan.colorSource, positions, "grouped-manifold-intersection");
    return group && isUsableBooleanGroup(group, sourceTriangleCount, false)
      ? { status: "success", group: asIntersectionGroup(group) }
      : { status: "unsupported" };
  } catch (error) {
    if (isProgramLoadError(error)) return { status: "failed", failureNotice: t("error.programPartLoadFailed") };
    if (noteManifoldFault(error)) return { status: "failed", failureNotice: localizedErrorDetail(error instanceof Error ? error.message : String(error ?? "")) };
    return { status: "unsupported" };
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

function bvhIntersectionMeshShape(plan: IntersectionPlan, operation: CSGOperation, idPrefix: string): IntersectionAttempt {
  // Die hohle Schnittmenge behaelt nur die Haut der ersten Seite - fuer mehr
  // als zwei Partner ist das keine Schnittmenge mehr.
  if (operation === HOLLOW_INTERSECTION && plan.operands.length !== 2) {
    return { status: "unsupported" };
  }

  try {
    const evaluator = new Evaluator();
    evaluator.useGroups = false;
    evaluator.attributes = ["position", "normal"];
    (evaluator as Evaluator & { useCDTClipping: boolean }).useCDTClipping = true;

    const operandBrushes = plan.operands.map((operand) => {
      let brush = brushFromShape(operand[0]);
      operand.slice(1).forEach((shape) => {
        brush = evaluator.evaluate(brush, brushFromShape(shape), ADDITION);
        brush.updateMatrixWorld(true);
      });
      return brush;
    });

    let result = operandBrushes[0];
    operandBrushes.slice(1).forEach((brush) => {
      result = evaluator.evaluate(result, brush, operation);
      result.updateMatrixWorld(true);
    });
    if (positionsFromGeometryDrawRange(result.geometry).length < 9) {
      return { status: "empty" };
    }

    const sourceTriangleCount = plan.operands[0].reduce((total, shape) => total + meshForShape(shape).faces.length, 0);
    const group = resultGeometryToMeshShape(plan.children, plan.colorSource, result.geometry, idPrefix);
    return group && isUsableBooleanGroup(group, sourceTriangleCount, false)
      ? { status: "success", group: asIntersectionGroup(group) }
      : { status: "unsupported" };
  } catch {
    return { status: "unsupported" };
  }
}

export async function buildIntersectionShapeFromSelection(groupable: WorkplaneShape[], triangleLimit: number): Promise<IntersectionBuildResult> {
  const plan = intersectionPlanForSelection(groupable);
  if (!plan) {
    return {
      group: null,
      empty: false,
      failureNotice: t("status.selectSolidAndHole"),
    };
  }

  if (!intersectionOperandsOverlap(plan.operands)) {
    return { group: null, empty: true, failureNotice: "" };
  }

  const manifoldAttempt = await manifoldIntersectionMeshShape(plan, triangleLimit);
  if (manifoldAttempt.status === "success") {
    return { group: withSharedSeeThrough(manifoldAttempt.group, groupable), empty: false, failureNotice: "" };
  }
  if (manifoldAttempt.status === "empty") {
    return { group: null, empty: true, failureNotice: "" };
  }
  if (manifoldAttempt.status === "failed") {
    return { group: null, empty: false, failureNotice: manifoldAttempt.failureNotice };
  }

  const exactAttempt = bvhIntersectionMeshShape(plan, INTERSECTION, "grouped-intersection");
  if (exactAttempt.status === "success") {
    return { group: withSharedSeeThrough(exactAttempt.group, groupable), empty: false, failureNotice: "" };
  }
  const hasImportedMesh = plan.children.some((shape) => Boolean(shape.importedMesh));
  if (exactAttempt.status === "empty" && !hasImportedMesh) {
    return { group: null, empty: true, failureNotice: "" };
  }

  const hollowAttempt = bvhIntersectionMeshShape(plan, HOLLOW_INTERSECTION, "grouped-hollow-intersection");
  if (hollowAttempt.status === "success") {
    return { group: withSharedSeeThrough(hollowAttempt.group, groupable), empty: false, failureNotice: "" };
  }
  if (hollowAttempt.status === "empty" || exactAttempt.status === "empty") {
    return { group: null, empty: true, failureNotice: "" };
  }

  return {
    group: null,
    empty: false,
    failureNotice: t("status.intersectionFailed"),
  };
}

export type HullBuildResult = {
  group: WorkplaneShape | null;
  failureNotice: string;
};

/** Whether a selection can be hulled: two visible unlocked shapes or more, at least one a solid (or all holes). */
export function canHullShapes(shapes: WorkplaneShape[]) {
  const shown = shapes.filter((shape) => !shape.locked && !shape.hidden && !isNonSolidShape(shape));
  const solids = shown.filter((shape) => !shape.hole);
  // Holes only make a hole: two cylinder holes, a slot (#1055).
  return shown.length >= 2 && (solids.length >= 1 || shown.every((shape) => shape.hole));
}

/**
 * The convex hull of the selected solids (#863): the smallest convex body round all of them, as if
 * they were shrink-wrapped, so a half sphere on a cylinder or four corner posts become one smooth body.
 * Holes in the selection are cut out of the hull afterwards, as a group cuts them; a selection of holes
 * only is wrapped itself and the hull is a hole (#1055), so two cylinder holes cut a slot. The parts stay in the
 * group, which Edit group opens again and builds anew; the hull itself is a mesh (Manifold.hull of the
 * parts' solids), so its round faces are facets, as the parts' own meshes are.
 */
export type HullBuildOptions = {
  /**
   * The holes and hollows of each part stay open (Discussion #1440): what a part's own hull has more than the part - the
   * bore of a tube, the inside of a hollowed cylinder, the holes of a group - is cut out of the hull again, and the parts
   * are joined back in, so a neighbour that reaches into it is not cut. A recess at the side of a part stays too.
   */
  keepHoles?: boolean;
};

export async function buildHullShapeFromSelection(groupable: WorkplaneShape[], triangleLimit: number, options: HullBuildOptions = {}): Promise<HullBuildResult> {
  const children = groupable.filter((shape) => !shape.locked && !isNonSolidShape(shape));
  const shapes = children.filter(shownInCut);
  if (!canHullShapes(shapes)) return { group: null, failureNotice: t("status.hullNeedsShapes") };
  const holesOnly = shapes.every((shape) => shape.hole);
  const solids = holesOnly ? shapes : shapes.filter((shape) => !shape.hole);
  const holes = holesOnly ? [] : shapes.filter((shape) => shape.hole);
  const sourceTriangleCount = shapes.reduce((total, shape) => total + meshForShape(shape).faces.length, 0);
  if (sourceTriangleCount > triangleLimit) {
    return { group: null, failureNotice: t("status.hullTooBig", { count: formatTriangleCount(sourceTriangleCount), limit: formatTriangleCount(triangleLimit) }) };
  }
  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const parts: ManifoldSolid[] = [];
    for (const solid of solids) {
      const part = shapeToManifoldSolid(runtime, solid, created);
      if (!part || part.status() !== "NoError" || part.numTri() < 1) return { group: null, failureNotice: t("status.hullFailed") };
      created.push(part);
      parts.push(part);
    }
    let result = runtime.Manifold.hull(parts);
    created.push(result);
    const keepHoles = Boolean(options.keepHoles) && !holesOnly;
    if (keepHoles) {
      for (const part of parts) {
        const own = runtime.Manifold.hull([part]);
        created.push(own);
        const inside = own.subtract(part);
        created.push(inside);
        if (inside.isEmpty()) continue;
        result = result.subtract(inside);
        created.push(result);
      }
      for (const part of parts) {
        result = result.add(part);
        created.push(result);
      }
    }
    const activeHullHoles = holes.filter(shapeHasMesh);
    if (activeHullHoles.length) {
      const cutter = shapesToManifoldUnion(runtime, activeHullHoles.map(paddedCutterShape), created, true);
      if (!cutter) return { group: null, failureNotice: t("status.hullFailed") };
      result = result.subtract(cutter);
      created.push(result);
      result = foldCutterPaddingSteps(result, created);
    }
    if (result.status() !== "NoError" || result.numTri() < 1) return { group: null, failureNotice: t("status.hullFailed") };
    const group = meshPositionsToGroupShape(shapes, solids, manifoldMeshToPositions(result.getMesh()), "grouped-hull", children);
    return group
      ? { group: withSharedSeeThrough({ ...group, name: "Hull", hole: holesOnly, ...(keepHoles ? { hullKeepHoles: true } : {}) }, children), failureNotice: "" }
      : { group: null, failureNotice: t("status.hullFailed") };
  } catch (error) {
    return { group: null, failureNotice: isProgramLoadError(error) ? t("error.programPartLoadFailed") : noteManifoldFault(error) ? localizedErrorDetail(error instanceof Error ? error.message : String(error ?? "")) : t("status.hullFailed") };
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

export type BlendBuildOptions = { radius?: number; detail?: BlendDetail };

/** Whether a selection can be blended: two visible unlocked solids or more, or two holes or more and nothing else. */
export function canBlendShapes(shapes: WorkplaneShape[]) {
  const shown = shapes.filter((shape) => !shape.locked && !shape.hidden && !isNonSolidShape(shape));
  const solids = shown.filter((shape) => !shape.hole).length;
  return solids >= 2 || (solids === 0 && shown.length >= 2);
}

/** The solids a blend is made of, or its holes when it has nothing else. */
function blendedParts(shapes: WorkplaneShape[]) {
  return shapes.every((shape) => shape.hole) ? shapes : shapes.filter((shape) => !shape.hole);
}

/** The widest a finished blend can be set to: what its parts have use for at the size they have in it. */
export function widestRadiusOfBlend(blend: WorkplaneShape) {
  const shapes = restoreGroupedChildren(blend.hidden ? { ...blend, hidden: false } : blend).filter((shape) => !isNonSolidShape(shape) && shownInCut(shape));
  return shapes.length ? widestBlendRadius(blendedParts(shapes)) : BLEND_RADIUS.max;
}

/**
 * The selected solids flowing smoothly into each other (Discussion #2166, lib/blendShapes.ts). As with a hull the parts stay
 * in the group, which Edit group opens again and builds anew, holes among them are cut out afterwards, holes only make a
 * hole, and the result is a mesh.
 */
export async function buildBlendShapeFromSelection(groupable: WorkplaneShape[], triangleLimit: number, options: BlendBuildOptions = {}): Promise<HullBuildResult> {
  const children = groupable.filter((shape) => !shape.locked && !isNonSolidShape(shape));
  const shapes = children.filter(shownInCut);
  if (!canBlendShapes(shapes)) return { group: null, failureNotice: t("status.blendNeedsShapes") };
  const holesOnly = shapes.every((shape) => shape.hole);
  const solids = blendedParts(shapes);
  const holes = holesOnly ? [] : shapes.filter((shape) => shape.hole);
  const sourceTriangleCount = shapes.reduce((total, shape) => total + meshForShape(shape).faces.length, 0);
  if (sourceTriangleCount > triangleLimit) {
    return { group: null, failureNotice: t("status.blendTooBig", { count: formatTriangleCount(sourceTriangleCount), limit: formatTriangleCount(triangleLimit) }) };
  }
  const radius = Math.min(clampBlendRadius(options.radius ?? defaultBlendRadius(solids)), widestBlendRadius(solids));
  const detail = options.detail ?? "medium";
  const failed = { group: null, failureNotice: t("status.blendFailed") };
  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const parts: ManifoldSolid[] = [];
    for (const solid of solids) {
      const part = shapeToManifoldSolid(runtime, solid, created);
      if (!part || part.status() !== "NoError" || part.numTri() < 1) return failed;
      created.push(part);
      parts.push(part);
    }
    let result = blendSolids(runtime, parts, radius, detail) as ManifoldSolid;
    created.push(result);
    const activeBlendHoles = holes.filter(shapeHasMesh);
    if (activeBlendHoles.length) {
      const cutter = shapesToManifoldUnion(runtime, activeBlendHoles.map(paddedCutterShape), created, true);
      if (!cutter) return failed;
      result = result.subtract(cutter);
      created.push(result);
      result = foldCutterPaddingSteps(result, created);
    }
    if (result.status() !== "NoError" || result.numTri() < 1) return failed;
    const group = meshPositionsToGroupShape(shapes, solids, manifoldMeshToPositions(result.getMesh()), "grouped-blend", children);
    return group
      ? { group: withSharedSeeThrough({ ...group, name: "Blend", groupOperation: "blend", hole: holesOnly, blendRadius: radius, ...(detail === "medium" ? {} : { blendDetail: detail }) }, children), failureNotice: "" }
      : failed;
  } catch (error) {
    // Out of memory: the worker has to know, so that it starts anew and the next cut works again.
    if (isKernelMemoryFault(error) || isProgramLoadError(error)) throw error;
    return failed;
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

function cutterInteriorTriangleCount(mesh: MeshData, cutters: WorkplaneShape[]) {
  return mesh.faces.reduce((total, [ai, bi, ci]) => {
    const centroid = triangleCentroid([mesh.vertices[ai], mesh.vertices[bi], mesh.vertices[ci]]);
    return total + (cutters.some((cutter) => pointInsideHoleShape(centroid, cutter)) ? 1 : 0);
  }, 0);
}

function geometryInteriorTriangleCount(geometry: THREE.BufferGeometry, cutters: WorkplaneShape[], strictInterior = false) {
  const positions = positionsFromGeometryDrawRange(geometry);
  let count = 0;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const centroid: Vec3 = [
      (positions[i] + positions[i + 3] + positions[i + 6]) / 3,
      (positions[i + 1] + positions[i + 4] + positions[i + 7]) / 3,
      (positions[i + 2] + positions[i + 5] + positions[i + 8]) / 3,
    ];
    if (cutters.some((cutter) => pointInsideHoleShape(centroid, cutter, strictInterior))) {
      count += 1;
    }
  }
  return count;
}

function clearsImportedCutVolume(geometry: THREE.BufferGeometry, sourceInteriorTriangles: number, cutters: WorkplaneShape[]) {
  if (sourceInteriorTriangles <= 0 || cutters.length === 0) {
    return true;
  }

  const remainingInteriorTriangles = geometryInteriorTriangleCount(geometry, cutters, true);
  return remainingInteriorTriangles <= Math.max(4, Math.floor(sourceInteriorTriangles * 0.05));
}

function importedBooleanMeshShape(selection: WorkplaneShape[], groupChildren?: WorkplaneShape[]): WorkplaneShape | null {
  const solids = selection.filter((shape) => !shape.hole && !shape.locked);
  const holes = selection.filter((shape) => shape.hole);
  if (solids.length === 0 || holes.length === 0 || !selection.some((shape) => Boolean(shape.importedMesh))) {
    return null;
  }

  const mergedSolidMesh = mergedSolidMeshData(solids);
  const sourceTriangleCount = mergedSolidMesh.faces.length;
  const cutterTriangleCount = holes.reduce((total, hole) => total + meshForShape(hole).faces.length, 0);
  if (sourceTriangleCount + cutterTriangleCount > IMPORTED_FALLBACK_BOOLEAN_TRIANGLE_LIMIT) {
    return null;
  }

  const activeHoles = holes.filter(shapeHasMesh);
  if (activeHoles.length === 0) {
    if (sourceTriangleCount < 1) return null;
    const group = meshPositionsToGroupShape(selection, solids, meshDataPositions(mergedSolidMesh), "grouped-import-cut", groupChildren);
    return isUsableBooleanGroup(group, sourceTriangleCount, false) ? group : null;
  }

  const cutterShapes = activeHoles.map(paddedCutterShape);
  const hasImportedHole = activeHoles.some(shapeIsImportedHole);
  const hasStraightImportedHole = activeHoles.some((hole) => shapeIsImportedHole(hole) && !hasNonZeroRotation(hole));
  const sourceInteriorTriangles = cutterInteriorTriangleCount(mergedSolidMesh, cutterShapes);
  const sourceTouchedTriangles = cutterTouchedTriangleCount(mergedSolidMesh, cutterShapes);
  const sourceCutTriangles = Math.max(sourceInteriorTriangles, sourceTouchedTriangles);
  const overlappingCut = sourceCutTriangles > 0 || hasSolidHoleOverlap(solids, activeHoles);
  const baseAttempts: Array<{ operation: CSGOperation; idPrefix: string; rescueCoplanar?: boolean }> = [
    // Imported STLs are often not watertight. Hollow subtraction still lets the hole bite into triangle meshes.
    { operation: HOLLOW_SUBTRACTION, idPrefix: "grouped-import-hollow-cut" },
    { operation: SUBTRACTION, idPrefix: "grouped-import-cut" },
  ];
  const attempts = hasStraightImportedHole
    ? [
        ...baseAttempts,
        { operation: HOLLOW_SUBTRACTION, idPrefix: "grouped-import-rescue-hollow-cut", rescueCoplanar: true },
        { operation: SUBTRACTION, idPrefix: "grouped-import-rescue-cut", rescueCoplanar: true },
      ]
    : baseAttempts;

  for (const attempt of attempts) {
    try {
      const evaluator = new Evaluator();
      evaluator.useGroups = false;
      evaluator.attributes = ["position", "normal"];
      (evaluator as Evaluator & { useCDTClipping: boolean }).useCDTClipping = true;
      let result = new Brush(geometryFromMeshData(mergedSolidMesh));
      result.updateMatrixWorld(true);

      const operationHoles = attempt.rescueCoplanar ? activeHoles.map(coplanarRescueCutterShape) : activeHoles;
      operationHoles.forEach((hole) => {
        result = evaluator.evaluate(result, brushFromShape(hole, true), attempt.operation);
        result.updateMatrixWorld(true);
      });

      const group = resultGeometryToMeshShape(selection, solids, result.geometry, attempt.idPrefix, groupChildren);
      const resultPositions = positionsFromGeometryDrawRange(result.geometry);
      const resultChanged = geometryDiffersFromMeshData(result.geometry, mergedSolidMesh);
      const hasOpenCutBoundary = hasImportedHole && introducesOpenCutBoundary(resultPositions, mergedSolidMesh, operationHoles.map(paddedCutterShape));
      if (
        isUsableBooleanGroup(group, sourceTriangleCount) &&
        (sourceCutTriangles > 0 ? resultChanged : !overlappingCut || !looksLikeUnchangedBooleanResult(group, sourceTriangleCount, true)) &&
        !hasOpenCutBoundary &&
        clearsImportedCutVolume(result.geometry, sourceCutTriangles, operationHoles)
      ) {
        return group;
      }
    } catch {
      // Try the next boolean operation before giving up.
    }
  }

  return null;
}

function boxedBooleanMeshShape(selection: WorkplaneShape[], groupChildren?: WorkplaneShape[]): WorkplaneShape | null {
  // An open box frame is no cuboid: it takes the general cut. Nor is a box with a flare (shapeFlare.ts).
  if (selection.some((shape) => shapeBoxFrame(shape) || shapeFlare(shape))) {
    return null;
  }
  const solids = selection.filter((shape) => !shape.hole && shape.kind === "box" && !shape.locked);
  const holes = selection.filter((shape) => shape.hole && shape.kind === "box");
  if (solids.length === 0 || holes.length === 0) {
    return null;
  }
  // A hole with corner relief (Discussion #2296) is no cuboid: the general cut builds it from its outline.
  if (holes.some((hole) => shapeCornerReliefDiameter(hole) > 0)) {
    return null;
  }

  const solidBoxes = solids.map(shapeAabb);
  const cutters = holes.map((hole) => shapeAabb(paddedCutterShape(hole)));
  // A box of 0.01 mm that a hole reaches: the cuboids below drop so thin a one whole, so the general cut takes it.
  // One no hole reaches, or that one only touches, changes nothing, and a hole that only grazes a thicker box goes on leaving it alone, as saved groups do.
  const reaches = (a: Cuboid, b: Cuboid) =>
    Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 1e-4 && Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) > 1e-4 && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 1e-4;
  if (solidBoxes.some((box) => !positiveCuboid(box) && holes.some((hole) => reaches(box, shapeAabb(hole))))) {
    return null;
  }
  const cuboids = solidBoxes.flatMap((solidBox) => cutters.reduce<Cuboid[]>((parts, cutter) => parts.flatMap((part) => subtractCuboid(part, cutter)), [solidBox]));
  if (cuboids.length === 0) {
    return null;
  }

  const groupBounds = boundsForCuboids(cuboids);
  const centerX = (groupBounds.minX + groupBounds.maxX) / 2;
  const centerZ = (groupBounds.minZ + groupBounds.maxZ) / 2;
  const width = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxX - groupBounds.minX);
  const minY = groupBounds.minY;
  const height = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxY - groupBounds.minY);
  const depth = Math.max(MIN_SHAPE_DIMENSION, groupBounds.maxZ - groupBounds.minZ);
  const mesh = cuboidsToMesh("Group", cuboids, centerX, centerZ, minY);
  const positions = mesh.faces.flatMap(([ai, bi, ci]) => [mesh.vertices[ai], mesh.vertices[bi], mesh.vertices[ci]]).flat();
  const firstSolid = solids[0];
  const finish = sharedSolidFinish(groupChildren ?? solids);

  return {
    id: createLocalId("grouped-boolean"),
    name: "Group",
    kind: "mesh",
    color: firstSolid.color,
    ...(finish ? { finish } : {}),
    x: centerX,
    z: centerZ,
    elevation: minY,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    importedMesh: {
      positions,
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
      triangleCount: Math.floor(positions.length / 9),
      sourceFormat: "json",
    },
    groupedBaseWidth: width,
    groupedBaseDepth: depth,
    groupedBaseHeight: height,
    groupedShapes: (groupChildren ?? selection).map((shape) => cloneAsGroupChild(shape, centerX, centerZ, minY)),
    locked: false,
    hidden: false,
  };
}

function cutFullyConsumesSolids(selection: WorkplaneShape[]) {
  const solids = selection.filter((shape) => !shape.hole && !shape.locked);
  const holes = selection.filter((shape) => shape.hole && meshForShape(shape).faces.length > 0).map(paddedCutterShape);
  if (solids.length === 0 || holes.length === 0) {
    return false;
  }

  const sourceMesh = mergedSolidMeshData(solids);
  if (sourceMesh.faces.length === 0 || !solids.some((solid) => holes.some((hole) => cutterReachesBody(solid, hole)))) {
    return false;
  }

  return sourceMesh.faces.every(([ai, bi, ci]) => {
    const triangle = [sourceMesh.vertices[ai], sourceMesh.vertices[bi], sourceMesh.vertices[ci]];
    const centroid: Vec3 = [
      (triangle[0][0] + triangle[1][0] + triangle[2][0]) / 3,
      (triangle[0][1] + triangle[1][1] + triangle[2][1]) / 3,
      (triangle[0][2] + triangle[1][2] + triangle[2][2]) / 3,
    ];
    return holes.some((hole) => pointInsideHoleShape(centroid, hole));
  });
}

function mergedMeshShape(selection: WorkplaneShape[], groupChildren?: WorkplaneShape[]): WorkplaneShape | null {
  const groupable = selection.filter((shape) => !shape.locked);
  if (groupable.length < 2) {
    return null;
  }

  // Keep imported STL/SVG groups as a baked mesh. The viewport child-group path rescales children to a wrapper box.
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  groupable.map(meshForShape).forEach((mesh) => {
    appendMeshData(vertices, faces, mesh);
  });

  if (vertices.length < 3 || faces.length < 1) {
    return null;
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  vertices.forEach(([x, y, z]) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  });

  if (![minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite)) {
    return null;
  }

  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const rawWidth = Math.max(MIN_SHAPE_DIMENSION, maxX - minX);
  const rawHeight = Math.max(MIN_SHAPE_DIMENSION, maxY - minY);
  const rawDepth = Math.max(MIN_SHAPE_DIMENSION, maxZ - minZ);
  const width = cleanModelDimension(rawWidth);
  const height = cleanModelDimension(rawHeight);
  const depth = cleanModelDimension(rawDepth);
  const positions: number[] = [];

  faces.forEach(([ai, bi, ci]) => {
    [vertices[ai], vertices[bi], vertices[ci]].forEach(([x, y, z]) => {
      positions.push(x - centerX, y - minY, z - centerZ);
    });
  });

  const firstSolid = groupable.find((shape) => !shape.hole) ?? groupable[0];
  const holeOnly = groupable.every((shape) => shape.hole);
  const finish = holeOnly ? undefined : sharedSolidFinish(groupChildren ?? groupable);

  return {
    id: createLocalId("grouped-mesh"),
    name: "Group",
    kind: "mesh",
    color: holeOnly ? "#b8c2cc" : firstSolid.color,
    ...(finish ? { finish } : {}),
    hole: holeOnly,
    x: centerX,
    z: centerZ,
    elevation: minY,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    importedMesh: {
      positions,
      baseWidth: rawWidth,
      baseDepth: rawDepth,
      baseHeight: rawHeight,
      triangleCount: faces.length,
      sourceFormat: "json",
    },
    groupedBaseWidth: width,
    groupedBaseDepth: depth,
    groupedBaseHeight: height,
    groupedShapes: (groupChildren ?? groupable).map((shape) => cloneAsGroupChild(shape, centerX, centerZ, minY)),
    locked: false,
    hidden: false,
  };
}

function effectiveSharedFinish(shape: WorkplaneShape, inherited?: ShapeFinish): ShapeFinish | undefined {
  if (shape.hole || shape.hidden || shape.locked || isNonSolidShape(shape)) return undefined;
  const own = shapeFinish(shape);
  if (!shape.groupedShapes?.length || !groupShowsPartColors(shape)) {
    return own ?? inherited;
  }
  const fallback = own ?? inherited;
  const children = shape.groupedShapes.filter((child) => !child.hole && !child.hidden && !child.locked && !isNonSolidShape(child));
  if (children.length === 0) return undefined;
  let shared: ShapeFinish | undefined;
  for (const child of children) {
    const next = effectiveSharedFinish(child, fallback);
    if (!next) return undefined;
    if (shared === undefined) shared = next;
    else if (shared !== next) return undefined;
  }
  return shared;
}

function sharedSolidFinish(shapes: readonly WorkplaneShape[]): ShapeFinish | undefined {
  const solids = shapes.filter((shape) => !shape.hole && !shape.hidden && !shape.locked && !isNonSolidShape(shape));
  if (solids.length === 0) return undefined;
  let shared: ShapeFinish | undefined;
  for (const solid of solids) {
    const next = effectiveSharedFinish(solid);
    if (!next) return undefined;
    if (shared === undefined) shared = next;
    else if (shared !== next) return undefined;
  }
  return shared;
}

/**
 * The finish a rebuilt group keeps: an explicit finish set on the group itself (differing from what its parts shared,
 * or on a bundle/loft whose rebuild does not derive one) stays; an explicit reset to standard (`undefined`) on a group
 * whose own surface finish governed its look stays standard as long as its parts still share the same finish; otherwise
 * an inherited finish follows the rebuilt parts.
 */
export function rebuiltGroupFinish(
  original: WorkplaneShape,
  rebuilt: WorkplaneShape,
  operation: "group" | "intersection" | "hull" | "blend" | "bundle" | "loft",
): ShapeFinish | undefined {
  if (operation === "bundle" || operation === "loft") return original.finish ?? rebuilt.finish;
  const originalShared = original.groupedShapes?.length ? sharedSolidFinish(original.groupedShapes) : undefined;
  if (original.finish) {
    const ownFinish = !original.groupedShapes?.length || originalShared !== original.finish;
    return ownFinish ? original.finish : rebuilt.finish;
  }
  const usesGroupFinish = original.multicolor === false || Boolean(original.importedMesh) || groupDisplayMergeable(original);
  if (!original.hole && usesGroupFinish && originalShared !== undefined && originalShared === rebuilt.finish) {
    return undefined;
  }
  return rebuilt.finish;
}

/**
 * A group the person makes of plain solids is one body, so it starts in one colour; Multicolor brings
 * the parts' colours back. Groups saved before keep showing their parts' colours (#1029), and so do the groups
 * the editor makes itself (a name tag's plate and letters). A painted body among them brings its colours along, so the
 * group starts with Multicolor on, as one with a hole cut into it does.
 */
function newPlainGroup(selection: WorkplaneShape[]): WorkplaneShape | null {
  const group = groupedShape(selection);
  if (!group) return null;
  const painted = !group.hole && selection.some((shape) => !shape.locked && showsForeignPaint(shape));
  if (!groupStartsInOneColour(group)) return painted ? { ...group, multicolor: true } : group;
  const finish = sharedSolidFinish(selection);
  return { ...group, multicolor: painted, ...(finish ? { finish } : {}) };
}

export function groupedShape(selection: WorkplaneShape[], least = 2): WorkplaneShape | null {
  const groupable = selection.filter((shape) => !shape.locked);
  if (groupable.length < least) {
    return null;
  }

  const groupBounds = boundsForShapesOfVertices(groupable);
  const minX = groupBounds.minX;
  const maxX = groupBounds.maxX;
  const minY = groupBounds.minY;
  const maxY = groupBounds.maxY;
  const minZ = groupBounds.minZ;
  const maxZ = groupBounds.maxZ;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const width = cleanModelDimension(Math.max(MIN_SHAPE_DIMENSION, maxX - minX));
  const depth = cleanModelDimension(Math.max(MIN_SHAPE_DIMENSION, maxZ - minZ));
  const height = cleanModelDimension(Math.max(MIN_SHAPE_DIMENSION, maxY - minY));
  const firstSolid = groupable.find((shape) => !shape.hole) ?? groupable[0];
  const holeOnly = groupable.every((shape) => shape.hole);

  const children = groupable.map((shape) => cloneAsGroupChild(shape, centerX, centerZ, minY));
  const renamed = new Map(groupable.map((shape, index) => [shape.id, children[index].id] as const));

  return {
    id: createLocalId("group"),
    name: "Group",
    kind: "mesh",
    color: firstSolid.color,
    hole: holeOnly,
    x: centerX,
    z: centerZ,
    elevation: minY,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    groupedBaseWidth: width,
    groupedBaseDepth: depth,
    groupedBaseHeight: height,
    groupedShapes: relinkCrossBodyLinks(children, renamed),
    locked: false,
    hidden: false,
  };
}

export function quaternionForShape(shape: { rotation: number; rotationX?: number; rotationZ?: number }) {
  return new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(shape.rotation),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
}

export function rotationFromQuaternion(quaternion: THREE.Quaternion) {
  // Not the readable set of the two (readableEulerDegrees): the parts of saved groups are built from these angles, and a
  // standing cylinder leaves its yaw out (meshYawDegrees), so with 120 instead of 180, 60, 180 its seam would move.
  const euler = new THREE.Euler().setFromQuaternion(quaternion, "XYZ");
  return {
    rotationX: cleanRotationDegrees(THREE.MathUtils.radToDeg(euler.x)),
    rotation: cleanRotationDegrees(THREE.MathUtils.radToDeg(euler.y)),
    rotationZ: cleanRotationDegrees(THREE.MathUtils.radToDeg(euler.z)),
  };
}

export function cleanShapePatch(patch: ShapeUpdatePatch): Partial<WorkplaneShape> {
  const { bakeTransform: _bakeTransform, textBoxDone: _textBoxDone, ...rest } = patch;
  const next = { ...rest };
  if (typeof next.rotation === "number") {
    next.rotation = cleanRotationDegrees(next.rotation, 2);
  }
  if (typeof next.rotationX === "number") {
    next.rotationX = cleanRotationDegrees(next.rotationX, 2);
  }
  if (typeof next.rotationZ === "number") {
    next.rotationZ = cleanRotationDegrees(next.rotationZ, 2);
  }
  return next;
}

function coneRadiiForWidth(cone: WorkplaneShape, width: number): Partial<WorkplaneShape> {
  const factor = width / Math.max(0.001, shapeWidth(cone));
  return {
    baseRadius: (cone.baseRadius ?? shapeWidth(cone) / 2) * factor,
    ...(cone.topRadius !== undefined ? { topRadius: cone.topRadius * factor } : {}),
  };
}

/** The taper, the lean and a pyramid's top face of a part a group stretches by `scaleX` along its width and `scaleZ` along its depth. */
function taperedPartPatch(part: WorkplaneShape, scaleX: number, scaleZ: number): Partial<WorkplaneShape> {
  const patch: Partial<WorkplaneShape> = {};
  if (part.kind === "pyramid") {
    if (part.topWidth !== undefined && part.topWidth > 0) patch.topWidth = part.topWidth * scaleX;
    if (part.topDepth !== undefined && part.topDepth > 0) patch.topDepth = part.topDepth * scaleZ;
  }
  if (shapeHasTaper(part)) {
    const taper = shapeTaperDimensions(part);
    patch.taperTopWidth = Math.max(MIN_SHAPE_DIMENSION, taper.topWidth * scaleX);
    patch.taperBottomWidth = Math.max(MIN_SHAPE_DIMENSION, taper.bottomWidth * scaleX);
    patch.taperTopDepth = Math.max(MIN_SHAPE_DIMENSION, taper.topDepth * scaleZ);
    patch.taperBottomDepth = Math.max(MIN_SHAPE_DIMENSION, taper.bottomDepth * scaleZ);
  }
  if (part.extrudeTopOffsetX) patch.extrudeTopOffsetX = part.extrudeTopOffsetX * scaleX;
  if (part.extrudeTopOffsetZ) patch.extrudeTopOffsetZ = part.extrudeTopOffsetZ * scaleZ;
  return patch;
}

/** A box frame's openings follow a stretched group along each resized axis so bars stretch with the body. */
function boxFramePartPatch(part: WorkplaneShape, scaleX: number, scaleZ: number, scaleY: number): Partial<WorkplaneShape> {
  if (!part.boxFrame || (part.kind !== "box" && part.kind !== "roundedBox") || part.importedMesh || part.cadBrep || part.groupedShapes?.length) return {};
  const frame = shapeBoxFrame(part);
  if (!frame) return {};
  const patch: Partial<WorkplaneShape> = {};
  if (Math.abs(scaleX - 1) > 1e-6) patch.boxFrameX = frame.x * scaleX;
  if (Math.abs(scaleZ - 1) > 1e-6) patch.boxFrameY = frame.y * scaleZ;
  if (Math.abs(scaleY - 1) > 1e-6) patch.boxFrameZ = frame.z * scaleY;
  return patch;
}

/** A part's own x, y and z axes in its group's frame: where its width, height and depth lie there. */
export function groupPartAxes(child: WorkplaneShape): [[number, number, number], [number, number, number], [number, number, number]] {
  const childQuaternion = quaternionForShape(child);
  return [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
    .map((axis) => axis.applyQuaternion(childQuaternion).toArray() as [number, number, number]) as [[number, number, number], [number, number, number], [number, number, number]];
}

/**
 * The parts of a group where they stand, at the size the group gives them. Left to itself the group stretches
 * them all by its own stretch; `placements` (one for each part, in their order) put each part somewhere of its
 * own instead - its middle in the group's frame, x and z from the group's middle and y from its foot, and its
 * stretch along the group's axes - for a group that keeps its holes and small parts (Discussion #526).
 */
export function restoreGroupedChildren(group: WorkplaneShape, placements?: readonly Pick<GroupPartPlacement, "center" | "stretch">[]): WorkplaneShape[] {
  const children = group.groupedShapes ?? [];
  if (children.length === 0) {
    return [];
  }

  const [sx, sy, sz] = groupedContentScale(group, localGroupBounds(children));
  const groupQuaternion = quaternionForShape(group);
  const groupReflection = new THREE.Matrix4().makeScale(mirrorSign(group.mirrorX), mirrorSign(group.mirrorY), mirrorSign(group.mirrorZ));
  const groupCenter = new THREE.Vector3(group.x, (group.elevation ?? 0) + group.height / 2, group.z);

  const restoredChildren = children.map((child, index) => {
    // The group stretches along its own axes; a turned part has its width, height and depth on others.
    const placement = placements?.[index];
    // A part of one size (the Slot Peg) comes out of a stretched group as it is, where the group's stretch puts it.
    const partScale = hasFixedSize(child) ? { width: 1, height: 1, depth: 1 } : groupedPartSizeScale(groupPartAxes(child), placement?.stretch ?? [sx, sy, sz]);
    const width = shapeWidth(child) * partScale.width;
    const depth = shapeDepth(child) * partScale.depth;
    const height = child.height * partScale.height;
    const [localX, localY, localZ] = placement?.center ?? [child.x * sx, ((child.elevation ?? 0) + child.height / 2) * sy, child.z * sz];
    const localCenter = new THREE.Vector3(
      localX * mirrorSign(group.mirrorX),
      (localY - group.height / 2) * mirrorSign(group.mirrorY),
      localZ * mirrorSign(group.mirrorZ),
    ).applyQuaternion(groupQuaternion);
    const worldCenter = groupCenter.clone().add(localCenter);
    const childRotationMatrix = new THREE.Matrix4()
      .makeRotationFromQuaternion(groupQuaternion)
      .multiply(groupReflection)
      .multiply(new THREE.Matrix4().makeRotationFromQuaternion(quaternionForShape(child)))
      .multiply(groupReflection);
    const childRotation = rotationFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(childRotationMatrix));
    // A cylinder always stays round (canonicalizeShape), so one the group stretches more one way than the other
    // would come back as a circle of the larger size: an ellipse keeps both (#844).
    const asEllipse = Math.abs(width - depth) > 1e-6 ? cylinderToEllipsePatch(child) : null;
    const resized = Math.abs(partScale.width - 1) > 1e-6 || Math.abs(partScale.depth - 1) > 1e-6 || Math.abs(partScale.height - 1) > 1e-6;
    const slopeSized = resized
      ? scaledSlopePatch(asEllipse ? { ...child, ...asEllipse } : child, { x: partScale.width, z: partScale.depth, height: partScale.height })
      : null;
    // A pulley takes its stretched box as teeth/groove and belt/rope width, a bearing as outer diameter and axial width,
    // a hinge stretched the same all round keeps its pin and leaf in proportion (#2845), braille adjusts only plate
    // width/depth/thickness, and cagedLadder/pipeClamp share their scaleByPercent scalers.
    const plain = !child.importedMesh && !child.cadBrep && !child.groupedShapes?.length;
    const uniformXZ = Math.abs(partScale.width - partScale.depth) <= 1e-6 * Math.max(1, partScale.width, partScale.depth);
    const uniformPartScale = uniformXZ
      && Math.abs(partScale.width - partScale.height) <= 1e-6 * Math.max(1, partScale.width, partScale.height);
    const pipeClampFactor = uniformXZ
      ? partScale.width
      : Math.abs(Math.log(partScale.width)) >= Math.abs(Math.log(partScale.depth)) ? partScale.width : partScale.depth;
    const parametricSizePatch = isParametricEgg(child) && resized && uniformPartScale
      ? eggScaledPatch(child, partScale.width)
      : plain && resized && child.kind === "cagedLadder" && uniformPartScale
        ? cagedLadderScaledPatch(child, partScale.width)
        : plain && resized && child.kind === "pipeClamp"
          ? pipeClampScaledPatch(child, pipeClampFactor, height)
          : child.kind === "pulley" || child.kind === "bearing" || child.kind === "egg" || child.kind === "hinge" || child.kind === "braille"
              || (plain && resized && (child.kind === "tube" || child.kind === "ring") && tubeHasActiveBell(child))
            ? pulleySizedPatch(child, { width, depth, height })
            : null;
    // Shared with scaleByPercent (arrow, houseRoof, shapedCylinder, turningKnob, shelfConnector, pipeFitting, profileBar, corrugatedSheet, gemstone).
    const innerMeasuresPatch = plain && resized ? innerMeasuresScaledPatch(child, partScale.width, partScale.depth, partScale.height) : null;
    const finalHeight = parametricSizePatch?.height ?? height;
    // An egg's halves stand on their seam and their neck keeps its length, so their box is not as high as the group drew
    // it: the plane they stand on stays, not the middle, or they came out floating over the plate or sunk into it.
    if (uniformPartScale && isParametricEgg(child) && eggHasHalves(child)) {
      const up = Boolean(child.mirrorY) !== Boolean(group.mirrorY) ? -1 : 1;
      worldCenter.add(new THREE.Vector3(0, (up * (finalHeight - height)) / 2, 0).applyQuaternion(quaternionForShape(childRotation)));
    }
    const restored: WorkplaneShape = {
      ...child,
      ...asEllipse,
      id: derivedLocalId(child.id, "ungroup"),
      x: worldCenter.x,
      z: worldCenter.z,
      elevation: worldCenter.y - finalHeight / 2,
      width,
      depth,
      height,
      size: resizedShapeSize(width, depth),
      // A cone is shaped by its own radii, not by its width: they stretch with it (#756).
      ...(child.kind === "cone" ? coneRadiiForWidth(child, width) : {}),
      ...(parametricSizePatch ?? {}),
      ...(child.kind === "star" ? starSettingsForSize({ ...child, width: shapeWidth(child), depth: shapeDepth(child) }, width, depth) : {}),
      ...(innerMeasuresPatch ?? {}),
      // A taper and a lean are kept in millimetres: they stretch with the part, or a tapered top fell back to its
      // old size when a widened group was cut with a hole or opened (#893).
      ...taperedPartPatch(child, partScale.width, partScale.depth),
      ...(resized ? boxFramePartPatch(child, partScale.width, partScale.depth, partScale.height) : {}),
      ...(slopeSized ?? {}),
      ...curvedTextPartPatch(child, partScale.width, partScale.depth),
      rotation: childRotation.rotation,
      rotationX: childRotation.rotationX,
      rotationZ: childRotation.rotationZ,
      mirrorX: Boolean(child.mirrorX) !== Boolean(group.mirrorX) || undefined,
      mirrorY: Boolean(child.mirrorY) !== Boolean(group.mirrorY) || undefined,
      mirrorZ: Boolean(child.mirrorZ) !== Boolean(group.mirrorZ) || undefined,
      hidden: group.hidden ? true : child.hidden,
    };
    const egg = isParametricEgg(child);
    const drawn = {
      width: egg ? (parametricSizePatch?.width ?? width) : width,
      depth: egg ? (parametricSizePatch?.depth ?? depth) : depth,
      height: egg ? finalHeight : height,
      centerY: worldCenter.y,
    };
    const canonical = canonicalizeShape(group.hole && !children.some(cutsAsHoleInGroup) ? withHoleMode(restored, true) : restored);
    return resized && needsLowestPointElevation(canonical, drawn)
      ? canonicalizeShape({ ...canonical, elevation: elevationOnLowestPoint(canonical, drawn) })
      : canonical;
  });
  const renamed = new Map(children.map((child, index) => [child.id, restoredChildren[index].id] as const));
  return relinkCrossBodyLinks(restoredChildren, renamed);
}

/**
 * Curved text is its letter size and its circle or curve, and its box follows them: with the box alone stretched, a text
 * taken out of a resized group was drawn to fit, showed its old size in the fields and fell back to it at the next change.
 */
function curvedTextPartPatch(child: WorkplaneShape, scaleX: number, scaleZ: number): Partial<WorkplaneShape> {
  if (child.kind !== "text" || !child.textCurved || !curvedTextMeasurable(child) || (Math.abs(scaleX - 1) <= 1e-6 && Math.abs(scaleZ - 1) <= 1e-6)) return {};
  const stretched = (part: WorkplaneShape): WorkplaneShape => ({ ...part, ...curvedTextPatch(part, { width: shapeWidth(part) * scaleX, depth: shapeDepth(part) * scaleZ }) });
  const changed = (part: WorkplaneShape, textStroke: WorkplaneShape["textStroke"]): WorkplaneShape => ({ ...part, ...curvedTextPatch(part, { textStroke }) });
  // A line round the letters is part of what the group stretches: it grows with them, and the letters are measured without it.
  const stroke = normalizeSketchStroke(child.textStroke);
  const part = stroke
    ? changed(stretched(changed(child, undefined)), normalizeSketchStroke({ ...stroke, width: stroke.width * Math.min(scaleX, scaleZ) }) ?? stroke)
    : stretched(child);
  const { width, depth, size, textSize, textRadius, textPath, textStroke } = part;
  return { width, depth, size, textSize, textRadius, textPath, textStroke };
}

/**
 * Whether a resized group holds curved text that only a mesh can show as it is drawn: letters on a circle or a curve have
 * one size, so stretched more one way than the other they keep the smaller one once the group is opened.
 */
export function stretchesCurvedText(group: WorkplaneShape): boolean {
  if (!group.groupedShapes?.length || !groupIsResized(group)) return false;
  const stretch = groupedContentScale(group, localGroupBounds(group.groupedShapes));
  return group.groupedShapes.some((child) => {
    if (child.hidden) return false;
    const { width, height, depth } = groupedPartSizeScale(groupPartAxes(child), stretch);
    // A group in the group is opened in its turn, at the size it gets here; one that is a single body is drawn as that body.
    if (child.groupedShapes?.length) {
      return !child.importedMesh && !shapeHasShapeDeform(child)
        && stretchesCurvedText({ ...child, width: shapeWidth(child) * width, height: child.height * height, depth: shapeDepth(child) * depth });
    }
    if (child.kind !== "text" || !child.textCurved) return false;
    return Math.abs(width - depth) > 1e-6 * Math.max(width, depth);
  });
}

/**
 * Whether `restoreGroupedChildren` gives back the body a group is drawn as. A group resized after it was made is drawn
 * with its parts' meshes stretched; opened, each part takes the new size by its own measures. Mostly that is the same
 * body with its roundings kept, but not for a part turned off the group's axes under an uneven stretch (the stretch
 * shears it, the opened part stays square: a turned square hole cut both walls of a widened box, Antigravity round 34)
 * nor for a part of one size, which the opened group keeps as it is while the drawing stretches it. Such a group is
 * left whole where its exact parts would be built from it (STEP, the edge tool).
 */
export function groupOpensAsDrawn(group: WorkplaneShape): boolean {
  if (!group.groupedShapes?.length || !groupIsResized(group)) return true;
  if (stretchesCurvedText(group)) return false;
  const [sx, sy, sz] = groupedContentScale(group, localGroupBounds(group.groupedShapes));
  const even = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
  let restoredChildren: WorkplaneShape[] | null = null;
  return group.groupedShapes.every((child, index) => {
    if (child.hidden) return true;
    if (hasFixedSize(child)) return false;
    const axes = groupPartAxes(child);
    // Each of the part's own axes along one of the group's, or the stretch even over the axes it mixes.
    if (!axes.every((axis) => {
      const used = [Math.abs(axis[0]) > 1e-4, Math.abs(axis[1]) > 1e-4, Math.abs(axis[2]) > 1e-4];
      const factors = [sx, sy, sz].filter((_, index) => used[index]);
      return factors.every((factor) => even(factor, factors[0]));
    })) return false;
    const partScale = groupedPartSizeScale(axes, [sx, sy, sz]);
    const resized = !even(partScale.width, 1) || !even(partScale.depth, 1) || !even(partScale.height, 1);
    if (!resized) return true;
    // A print-in-place bearing keeps its bore, clearance, ridge depth and circular footprint when reopened,
    // and braille keeps its ISO 17049 dot spacing, so a group that stretches it does not draw what restoreGroupedChildren produces.
    // Nor for a lithophane and its stand, which keep their thicknesses and their slot.
    if ((child.kind === "bearing" || child.kind === "egg" || child.kind === "braille" || child.kind === "lithophane" || child.kind === "lithophaneStand" || child.kind === "pipeFitting" || ((child.kind === "tube" || child.kind === "ring") && tubeHasActiveBell(child))) && !child.importedMesh && !child.cadBrep) return false;
    // A pipe clamp made wider and higher takes its mm settings along when opened. Stretched in height alone it opens as it
    // did in 1.218.0, its screw holes round: its exact edges keep their numbers.
    if (child.kind === "pipeClamp" && !child.importedMesh && !child.cadBrep && !even(partScale.height, 1) && !(even(partScale.width, 1) && even(partScale.depth, 1))) return false;
    // A keyhole's circular head and a screw boss's circular post cannot stretch unevenly across X and Z.
    if ((child.kind === "keyhole" || child.kind === "screwBoss") && !child.importedMesh && !child.cadBrep && !even(partScale.width, partScale.depth)) return false;
    // Letters fill their box by its smaller side and keep their proportions: opened, a lettering stretched unevenly is
    // not as wide or as deep as the group draws it.
    if (child.kind === "text" && !child.importedMesh && !child.cadBrep && !even(partScale.width, partScale.depth)) return false;
    // Any single-level parametric leaf whose restored box diverges from the stretched box (clamped
    // Wall-System parts, snapped thread/Gridfinity/pipeClamp sizes, or round-only shapes such as
    // involute gear/star/knurl/hirth/sliced cylinder stretched unevenly) cannot open as drawn.
    // Compare against the real restoreGroupedChildren box so cone radii, star settings, tapers,
    // pulley sizing, and curved text stay in lockstep.
    if (!child.groupedShapes?.length && !child.importedMesh && !child.cadBrep) {
      restoredChildren ??= restoreGroupedChildren(group);
      const restored = restoredChildren[index];
      const wantedWidth = shapeWidth(child) * partScale.width;
      const wantedDepth = shapeDepth(child) * partScale.depth;
      const wantedHeight = child.height * partScale.height;
      // Uniformly stretched timing pulleys snap to integer teeth (at most half a tooth: 0.318 mm in diameter for
      // GT2, more for a larger pitch); allow that and 0.032 mm on width/depth when X/Z stretch evenly so uniformly scaled pulley
      // groups keep opening as exact CAD bodies while clamped or unevenly stretched pulleys stay closed.
      const pulleyTol = child.kind === "pulley" && even(partScale.width, partScale.depth) ? pulleySizeStep(child) / 2 + 0.032 : 0;
      const close = (a: number, b: number, absTol = 0) => Math.abs(a - b) <= Math.max(absTol, 1e-3 * Math.max(1, Math.abs(a), Math.abs(b)));
      if (!close(shapeWidth(restored), wantedWidth, pulleyTol) || !close(shapeDepth(restored), wantedDepth, pulleyTol) || !close(restored.height, wantedHeight)) return false;
      // A house roof always fills its box, whatever stands in it: stretched more along than across, the slopes at its ends
      // would have a pitch of their own, which the opened roof cannot have.
      if (child.kind === "houseRoof" && !houseRoofIsStretched(
        child, { width: shapeWidth(child), depth: shapeDepth(child), height: child.height },
        restored, { width: shapeWidth(restored), depth: shapeDepth(restored), height: restored.height },
      )) return false;
      if (child.kind === "shapedCylinder" && !shapedIsStretched(
        child, { width: shapeWidth(child), depth: shapeDepth(child), height: child.height },
        restored, { width: shapeWidth(restored), depth: shapeDepth(restored), height: restored.height },
      )) return false;
      if (child.kind === "profileBar" && !profileBarIsStretched({ ...child, width: shapeWidth(child) }, { ...restored, width: shapeWidth(restored) })) return false;
      if (child.kind === "corrugatedSheet" && !corrugatedIsStretched({ ...child, width: shapeWidth(child) }, { ...restored, width: shapeWidth(restored) })) return false;
      if (child.kind === "gemstone" && !gemstoneIsStretched({ ...child, width: shapeWidth(child), depth: shapeDepth(child) }, { ...restored, width: shapeWidth(restored), depth: shapeDepth(restored) })) return false;
      // Its rungs and hoops follow the height; stretched sideways alone it opens as drawn, and its edges keep their numbers.
      if (child.kind === "cagedLadder" && !even(partScale.height, 1) && (!even(partScale.width, partScale.depth) || !even(partScale.width, partScale.height) || !cagedLadderIsStretched(child, restored, partScale.width))) return false;
      const origFrame = shapeBoxFrame(child);
      const restoredFrame = shapeBoxFrame(restored);
      // Only a frame that vanishes counts against it: an opening held back by a kept corner rounding is still the drawn body
      // ("the same body with its roundings kept"), and refusing it would send ordinary shrunk groups down the mesh path.
      if (Boolean(origFrame) !== Boolean(restoredFrame)) return false;
      if (shapeHasTaper(child)) {
        const beforeTaper = shapeTaperDimensions(child);
        const afterTaper = shapeTaperDimensions(restored);
        if (
          !close(afterTaper.topWidth, beforeTaper.topWidth * partScale.width)
          || !close(afterTaper.bottomWidth, beforeTaper.bottomWidth * partScale.width)
          || !close(afterTaper.topDepth, beforeTaper.topDepth * partScale.depth)
          || !close(afterTaper.bottomDepth, beforeTaper.bottomDepth * partScale.depth)
        ) return false;
      }
    }
    return true;
  });
}

/** Volume and spread along the three axes of a mesh, its points stretched by `stretch`: two bodies that agree in all of them are taken as the same. */
export function meshMeasures(mesh: MeshData, [sx, sy, sz]: readonly [number, number, number]) {
  let volume = 0;
  let mx = 0;
  let my = 0;
  let mz = 0;
  let xx = 0;
  let yy = 0;
  let zz = 0;
  const vertices = mesh.vertices;
  const faces = mesh.faces;
  for (let i = 0; i < faces.length; i += 1) {
    const face = faces[i];
    const p = vertices[face[0]];
    const q = vertices[face[1]];
    const r = vertices[face[2]];
    const px = p[0] * sx;
    const py = p[1] * sy;
    const pz = p[2] * sz;
    const qx = q[0] * sx;
    const qy = q[1] * sy;
    const qz = q[2] * sz;
    const rx = r[0] * sx;
    const ry = r[1] * sy;
    const rz = r[2] * sz;
    const v = (px * (qy * rz - qz * ry) - py * (qx * rz - qz * rx) + pz * (qx * ry - qy * rx)) / 6;
    volume += v;
    mx += (v * (px + qx + rx)) / 4;
    my += (v * (py + qy + ry)) / 4;
    mz += (v * (pz + qz + rz)) / 4;
    xx += (v * (px * px + qx * qx + rx * rx + px * qx + qx * rx + rx * px)) / 10;
    yy += (v * (py * py + qy * qy + ry * ry + py * qy + qy * ry + ry * py)) / 10;
    zz += (v * (pz * pz + qz * qz + rz * rz + pz * qz + qz * rz + rz * pz)) / 10;
  }
  if (Math.abs(volume) <= 1e-18) {
    return { volume: 0, spread: [0, 0, 0] };
  }
  const cx = mx / volume;
  const cy = my / volume;
  const cz = mz / volume;
  return {
    volume,
    spread: [
      Math.sqrt(Math.max(0, xx / volume - cx * cx)),
      Math.sqrt(Math.max(0, yy / volume - cy * cy)),
      Math.sqrt(Math.max(0, zz / volume - cz * cz)),
    ],
  };
}

export function stretchIsEven([sx, sy, sz]: readonly [number, number, number]) {
  return Math.abs(sx - sy) < 1e-6 && Math.abs(sy - sz) < 1e-6;
}

/** What openedPartDeviation measured, for a group and a part of it, and with which kernel and fonts (measuredWith). */
const partDeviations = new WeakMap<WorkplaneShape, WeakMap<WorkplaneShape, { with: string; deviation: number }>>();

/** Until the kernel and the fonts are there, some parts are measured by a stand-in: a wall plate without its slots. */
function measuredWith() {
  return `${manifoldRevision()}|${measuresStandIns() ? 1 : 0}|${textFontsLoaded() ? 1 : 0}|${fontChangeCount()}`;
}

/** A part as opening its group builds it, without the group's own turn, so it lies along the same axes as the part itself. */
function openedUpright(part: WorkplaneShape, group: WorkplaneShape, stretch: readonly [number, number, number]): WorkplaneShape {
  // Keep mixed-group hole semantics: restoreGroupedChildren only turns parts into holes when none of the group's children already cut as holes.
  const inheritHole = Boolean(group.hole && !group.groupedShapes?.some(cutsAsHoleInGroup));
  return restoreGroupedChildren({
    ...group, hole: inheritHole, groupedShapes: [part], rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: undefined, mirrorY: undefined, mirrorZ: undefined,
    groupedBaseWidth: shapeWidth(group) / stretch[0], groupedBaseHeight: group.height / stretch[1], groupedBaseDepth: shapeDepth(group) / stretch[2],
  })[0];
}

/**
 * How far a part opened out of a resized group is from what the group draws, as a share of the drawn volume or spread:
 * opened, a part takes the group's size by its own measures and keeps those it has in millimetres.
 */
export function openedPartDeviation(part: WorkplaneShape, group: WorkplaneShape, stretch: readonly [number, number, number]): number {
  let known = partDeviations.get(group);
  if (!known) partDeviations.set(group, known = new WeakMap());
  const before = known.get(part);
  const using = `${measuredWith()}|${stretch[0]}|${stretch[1]}|${stretch[2]}`;
  if (before?.with === using) return before.deviation;
  const upright = openedUpright(part, group, stretch);
  const drawn = meshMeasures(meshForShape(part), stretch);
  const own = meshMeasures(meshForShape(upright), [1, 1, 1]);
  const off = (value: number, wanted: number) => {
    if (value === wanted) return 0;
    const share = Math.abs(value - wanted) / Math.abs(wanted);
    return Number.isNaN(share) ? Infinity : share;
  };
  const deviation = Math.max(off(own.volume, drawn.volume), ...drawn.spread.map((spread, axis) => off(own.spread[axis], spread)));
  known.set(part, { with: using, deviation });
  return deviation;
}

/**
 * Whether a part opened out of a resized group has a surface further than `limit` (mm) from the one the group draws. What
 * openedPartDeviation does not see: webs, holes or a slot that lie elsewhere, but take away as much as before.
 */
export function openedPartLiesElsewhere(part: WorkplaneShape, group: WorkplaneShape, stretch: readonly [number, number, number], limit: number): boolean {
  const own = meshForShape(openedUpright(part, { ...group, x: 0, z: 0, elevation: 0 }, stretch));
  const mesh = meshForShape(part);
  const drawn: MeshData = { ...mesh, vertices: mesh.vertices.map(([x, y, z]) => [x * stretch[0], y * stretch[1], z * stretch[2]]) };
  const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= limit;
  // Mostly the same triangles in the same order.
  if (own.faces.length === drawn.faces.length
    && own.faces.every((face, index) => face.every((corner, at) => near(own.vertices[corner], drawn.vertices[drawn.faces[index][at]])))) return false;
  const point = new THREE.Vector3();
  const target = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  const strays = (from: MeshData, to: MeshData) => {
    if (!from.faces.length || !to.faces.length) return from.faces.length !== to.faces.length;
    const positions = new Float32Array(to.faces.length * 9);
    to.faces.forEach((face, index) => face.forEach((corner, at) => positions.set(to.vertices[corner], index * 9 + at * 3)));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const tree = new MeshBVH(geometry, { indirect: true });
    // Corners, the middle of each side and of each face: a hole that moved within a flat face shows by its rim.
    // Told a limit, the tree still hands out what it finds beyond it in the same leaf.
    const off = (x: number, y: number, z: number) => (tree.closestPointToPoint(point.set(x, y, z), target, 0, limit)?.distance ?? Infinity) > limit;
    return from.vertices.some(([x, y, z]) => off(x, y, z)) || from.faces.some((face) => {
      const [a, b, c] = face.map((corner) => from.vertices[corner]);
const midway = (p: readonly number[], q: readonly number[]) => off((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
      return off((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3) || midway(a, b) || midway(b, c) || midway(c, a);
    });
  };
  return strays(own, drawn) || strays(drawn, own);
}

/** From which deviation on (openedPartDeviation) a group stretched evenly is cut as it is drawn: the STEP file and the edge tool then have its parts just as exact. */
const EVEN_CUT_TOLERANCE = 0.005;
/** The same for one stretched unevenly, whose edges are facets once it stays whole. */
const UNEVEN_CUT_TOLERANCE = 0.02;

/**
 * Whether a cut takes a group apart into its parts: only where they are the body it is drawn as, or the cut changes more
 * than what its hole takes away. A tube keeps its wall in millimetres, a spring its wire, a screw hole its head: cut with
 * its parts opened, a group with a tube made half as large again lost 28 % of the tube to a small hole beside it.
 * Asked apart from groupOpensAsDrawn, which lets such parts pass: the STEP file builds them as they are drawn
 * (partOrigins), and the edge tool's numbers are kept in the design.
 */
export function groupCutsAsParts(group: WorkplaneShape): boolean {
  return groupOpening(group) === "same";
}

/** What groupOpening found for a group, and with which kernel and fonts (measuredWith): asked several times in a cut, and once more by each group round it. */
const groupOpenings = new WeakMap<WorkplaneShape, { with: string; opening: "same" | "other" | "closed" }>();

/** What a group's parts are once opened: the body it is drawn as, another one, or it stays closed (groupOpensAsDrawn). */
function groupOpening(group: WorkplaneShape): "same" | "other" | "closed" {
  const using = measuredWith();
  const before = groupOpenings.get(group);
  if (before?.with === using) return before.opening;
  const opening = !groupOpensAsDrawn(group) ? "closed" : openedPartsDiffer(group) ? "other" : "same";
  groupOpenings.set(group, { with: using, opening });
  return opening;
}

function openedPartsDiffer(group: WorkplaneShape): boolean {
  if (!group.groupedShapes?.length || !groupIsResized(group)) return false;
  const stretch = groupedContentScale(group, localGroupBounds(group.groupedShapes));
  const even = stretchIsEven(stretch);
  let opened: WorkplaneShape[] | null = null;
  return group.groupedShapes.some((part, index) => {
    // A thread is drawn at the size opening gives it (groupedThreadAtStretch).
    if (part.hidden || part.kind === "thread") return false;
    // A group in the group stays closed in the cut, but the edge tool opens it too, and its parts jumped back there.
    if (part.groupedShapes?.length) {
      const inner = (opened ??= restoreGroupedChildren(group))[index];
      return edgeToolOpens(inner) && groupOpening(inner) === "other";
    }
    if ((part.importedMesh || part.cadBrep) && !preservesEdgeTreatmentSize(part)) return false;
    // Stretched unevenly, a rounded box keeps its roundings round, whatever the stretch.
    if (!even && part.kind === "roundedBox") return false;
    try {
      return openedPartDeviation(part, group, stretch) > (even ? EVEN_CUT_TOLERANCE : UNEVEN_CUT_TOLERANCE);
    } catch (error) {
      if (noteManifoldFault(error)) throw error;
      return false;
    }
  });
}

/** Whether restoreGroupedChildrenForEdges opens such a group in a group at all: a hull, a treated or textured one, or one whose holes do not go with it as a hole or a solid goes as its mesh. */
function edgeToolOpens(group: WorkplaneShape): boolean {
  if (shapeHasShapeDeform(group) || group.edgeTreatments?.length || group.cadBrep || group.surfaceTexture || group.cylinderWrap || group.vase) return false;
  const parts = group.groupedShapes!.filter(shownInCut).flatMap(splitBoreTube);
  const holes = parts.filter((part) => part.hole).length;
  if (parts.length === 0) return false;
  if (group.groupOperation === "bundle") return holes === parts.length || (holes > 0 && !group.hole);
  if (group.groupOperation !== undefined && group.groupOperation !== "group") return false;
  return holes === 0 || (group.hole ? holes === parts.length : holes < parts.length);
}

/** Whether a group is one that opens, but is cut whole as it is drawn: what the mark cutAsDrawn says of a part. */
function isCutAsDrawn(shape: WorkplaneShape): boolean {
  return Boolean(shape.groupedShapes?.length) && (shape.groupOperation === undefined || shape.groupOperation === "group")
    && groupIsResized(shape) && !shapeHasShapeDeform(shape) && groupOpening(shape) === "other";
}

/**
 * A group stretched evenly, at its own size on the same middle, and what makes it as large as it is drawn: so its parts
 * reach the edge tool as the exact bodies they are and grow there, a tube with its wall. Null where the stretch is uneven,
 * or a thread is in it, which does not grow with its group.
 */
function atOwnSize(group: WorkplaneShape): { shape: WorkplaneShape; grown: CadPartGrowth } | null {
  const holdsThread = (shape: WorkplaneShape): boolean => !shape.hidden && (shape.kind === "thread" || Boolean(shape.groupedShapes?.some(holdsThread)));
  const stretch = groupedContentScale(group, localGroupBounds(group.groupedShapes!));
  if (!stretchIsEven(stretch) || !(stretch[0] > 0) || holdsThread(group)) return null;
  const factor = stretch[0];
  const width = shapeWidth(group) / factor;
  const depth = shapeDepth(group) / factor;
  const height = group.height / factor;
  const middle = [group.x, (group.elevation ?? 0) + group.height / 2, group.z];
  return {
    shape: { ...group, width, depth, height, size: resizedShapeSize(width, depth), elevation: middle[1] - height / 2 },
    grown: { factor, offset: middle.map((value) => value * (1 - factor)) as [number, number, number] },
  };
}

/** One growth after another as a single one. */
function grownTwice(inner: CadPartGrowth, outer: CadPartGrowth | undefined): CadPartGrowth {
  if (!outer) return inner;
  return { factor: inner.factor * outer.factor, offset: inner.offset.map((value, axis) => value * outer.factor + outer.offset[axis]) as [number, number, number] };
}

/**
 * The bodies of a group for the edge tool, with the groups inside it opened into their parts where that changes nothing:
 * a group of nothing but holes (the usual way to cut a pattern) or of nothing but solids. Left closed it
 * reaches the kernel as one mesh of several loose pieces, and its curves are facets there; opened, every
 * hole is the exact shape it was.
 *
 * A group that mixes solids and holes cuts only its own solids (#394), so its parts come with a scope of their own:
 * the kernel cuts its holes into its solids before the rest is added. Left closed it went as its mesh, and four
 * such groups patterned and grouped were thousands of triangles the edge tool could not finish (#996).
 */
/** `grown`: the part is at its own size, and grows by this once it is built (atOwnSize). */
export type EdgeToolPart = { shape: WorkplaneShape; scope: number[]; grown?: CadPartGrowth };

export function restoreGroupedChildrenForEdges(group: WorkplaneShape, scope: number[] = [], nestedScopes = { count: 0 }, within: { cut?: boolean; grown?: CadPartGrowth } = {}): EdgeToolPart[] {
  const cut = within.cut || Boolean(group.importedMesh);
  const asPart = (shape: WorkplaneShape): EdgeToolPart => ({ shape, scope, ...(within.grown ? { grown: within.grown } : {}) });
  // A hull or an intersection is its own body, not the sum of its parts: opened, Hollow hollowed the two rounds of a
  // hull one by one and the hull was gone, and an intersection could not be hollowed at all (#908). Its mesh goes.
  // A loft between two sketches is the same: its parts are only its two outlines.
  if (group.groupOperation === "hull" || group.groupOperation === "blend" || group.groupOperation === "intersection" || group.groupOperation === "loft") return [asPart(group)];
  // A hidden group's own flag is not handed down: restoreGroupedChildren stamps it on every part, and all would drop out.
  const children = restoreGroupedChildren(group.hidden ? { ...group, hidden: false } : group);
  return children.flatMap((restored, index) => {
    if (!shownInCut(restored)) return [];
    // A group the cut took as it is drawn is that here too, or its walls jumped back with the first fillet: at its own size,
    // to grow in the kernel, or stretched unevenly as its mesh.
    const drawn = cut && group.groupedShapes![index].cutAsDrawn === true;
    const own = drawn ? atOwnSize(restored) : null;
    if (drawn && !own) return [asPart(restored)];
    const child = own?.shape ?? restored;
    const inside = { cut, grown: own ? grownTwice(own.grown, within.grown) : within.grown };
    // A part hidden in the group is no part of its body (#1323): handed on, the edge tool built it into the result.
    const grandChildren = (child.groupedShapes ?? []).filter(shownInCut);
    // A tube whose bore cuts as a hole counts as both, a solid and a hole (#1790): a group with one in it cuts its own
    // solids with that bore, so it opens into a scope of its own as any group that mixes the two.
    const cutParts = grandChildren.flatMap(splitBoreTube);
    // Only while its mesh is still nothing but its parts. Every computed group carries its mesh, so that alone says
    // nothing; baking an edge treatment, a deform or a simplification drops the parts, and texture, wrap or vase stay out.
    // A resized group whose opened parts are not the body it is drawn as (groupOpensAsDrawn) goes as its mesh.
    const plainParts = grandChildren.length > 0
      && groupOpensAsDrawn(child)
      && !shapeHasShapeDeform(child)
      && !child.edgeTreatments?.length
      && !child.cadBrep
      && !child.surfaceTexture
      && !child.cylinderWrap
      && !child.vase;
    const plainGroup = plainParts && (child.groupOperation === undefined || child.groupOperation === "group");
    // A bundle of nothing but holes cuts what it is grouped with, as its holes would one by one. Left closed it went as
    // its mesh, each round hole a polygon of 96 flat strips, and filleting their rims lost a whole hole (#1503).
    const holeBundle = plainParts && child.groupOperation === "bundle" && cutParts.every((part) => part.hole);
    const opensCleanly = holeBundle || (plainGroup
      && (cutParts.every((part) => part.hole) || cutParts.every((part) => !part.hole))
      && (child.hole || cutParts.every((part) => !part.hole)));
    // Opened into the same level, so it numbers the scopes inside it on with that level's count.
    if (opensCleanly) return restoreGroupedChildrenForEdges(child, scope, nestedScopes, inside);
    const opensInOwnScope = plainGroup
      && !child.hole
      && cutParts.some((part) => part.hole)
      && cutParts.some((part) => !part.hole);
    if (opensInOwnScope) return restoreGroupedChildrenForEdges(child, [...scope, nestedScopes.count++], { count: 0 }, inside);
    // A bundle that mixes solids and holes: its holes cut what it is grouped with, not its own solids (#646). Left closed it
    // went as its mesh, which has the hole already taken out of its own solids and so no hole at all: a peg standing in its
    // own hole came out of a chamfer with the hole filled (#1164).
    const opensAsBundle = grandChildren.length > 0
      && child.groupOperation === "bundle"
      && groupOpensAsDrawn(child)
      && !shapeHasShapeDeform(child)
      && !child.hole
      && !child.edgeTreatments?.length
      && !child.cadBrep
      && !child.surfaceTexture
      && !child.cylinderWrap
      && !child.vase
      && cutParts.some((part) => part.hole)
      && cutParts.some((part) => !part.hole);
    if (opensAsBundle) return restoreGroupedChildrenForEdges(child, [...scope, BUNDLE_SCOPE_BASE + nestedScopes.count++], { count: 0 }, inside);
    // A group that stays closed stays as large as it is drawn.
    if (own) return [asPart(restored)];
    // A tube whose bore cuts as a hole goes as the group was cut: the tube and its bore, a hole (#1790). Handed on as the
    // one hollow tube it is, its bore cut nothing, and a chamfer on the group filled the opening it had made in the rest.
    // Inside a bundle scope, cadModifier.worker.ts cuts bundleHoles into outer solids only and fuses bundleSolids afterwards,
    // so keeping the hollow tube as the solid (as stepExport.ts withGroupBoresSplit does) leaves its own bore open.
    const split = splitBoreTube(child);
    // Only directly in the bundle's own scope: a tube in a plain group nested inside a bundle opens in a scope of its own,
    // where the worker already cuts the bore, and changing it there renumbered sound bodies' edges (cross-read gp19-02).
    if (split.length > 1 && scope.length > 0 && isBundleScopeKey(scope[scope.length - 1])) {
      return [asPart({ ...child, tubeBoreHole: undefined }), ...split.slice(1).map((bore) => asPart(bore))];
    }
    return split.map((shape) => asPart(shape));
  });
}

/**
 * A bent tube's opening as a hole (#892), as `splitBoreTube` does it for a tube: the pipe as a solid without its opening, and the opening as a bent tube of its own
 * that is a hole - same path, same start, the opening's profile as its outside. Both come from `bentTubeParameterPatch`,
 * so a pipe that was stretched by its handles keeps that stretch in each part.
 */
function splitBentTubeBore(shape: WorkplaneShape): WorkplaneShape[] {
  const settings = bentTubeSettings(shape);
  const radii = bentTubeProfileRadii(settings);
  if (settings.innerProfile === "none" || radii.inner === null) return [shape];
  const bellPlan = bentTubeBellPlanFromSettings(settings);
  if (bellPlan.active) {
    const cuts = bentTubeBellCutProfiles(bellPlan);
    if (cuts) {
      const { tubeBoreHole: _flag, bellEnd: _be, bellDepth: _bd, bellClearance: _bc, ...rest } = shape;
      const solid = {
        ...rest,
        ...bentTubeParameterPatch(shape, {
          bentTubeInnerProfile: "none",
          bellEnd: undefined,
          bellDepth: undefined,
          bellClearance: undefined,
          bellCut: cuts.outerCut,
        }),
      };
      const bore = {
        ...rest,
        ...bentTubeParameterPatch(shape, {
          bentTubeProfile: "round",
          bentTubeInnerProfile: "none",
          bentTubeSize: bellPlan.pipeInnerDiameter,
          bentTubeSegments: settings.segments,
          bellEnd: undefined,
          bellDepth: undefined,
          bellClearance: undefined,
          bellCut: cuts.boreCut,
        }),
        id: derivedLocalId(shape.id, "bore"),
        hole: true,
      };
      return [solid, bore];
    }
  }
  const sides = settings.innerProfile === "square" ? 4 : settings.innerProfile === "hexagon" ? 6 : settings.innerProfile === "octagon" ? 8 : 0;
  const boreSize = sides === 0 ? 2 * radii.inner : 2 * radii.inner * Math.cos(Math.PI / sides);
  const { tubeBoreHole: _flag, ...rest } = shape;
  const solid = { ...rest, ...bentTubeParameterPatch(shape, { bentTubeInnerProfile: "none" }) };
  // The opening starts where the pipe starts, in all three directions, turned and mirrored as the pipe is: handed its
  // path, the patch keeps the start in place in height too, as it does when the bends change. Its box sharing its middle
  // with the pipe's is not enough: a pipe lying flat has the opening a wall lower (#892), and one standing, by its
  // rotation (#1367) or by the roll of a bend (#1545), has a leg and a bend in its height, so the opening ended short of
  // the top end and closed it.
  const boreChanges = { bentTubeProfile: settings.innerProfile, bentTubeInnerProfile: "none" as const, bentTubeSize: boreSize, bentTubeSegments: settings.segments };
  const bore = {
    ...rest,
    ...bentTubeParameterPatch(shape, boreChanges),
    id: derivedLocalId(shape.id, "bore"),
    hole: true,
  };
  return [solid, bore];
}

/**
 * A tube or ring whose bore counts as a hole (#892) is cut as two shapes: its outer cylinder, a solid, and its bore, a hole.
 * The bore then cuts whatever the tube is grouped with, as a hole does - the wall of the other tube in a T-junction, which the
 * bore of a plain tube never reaches. Only where shapes are combined: the tube itself stays one shape.
 */
export function splitBoreTube(shape: WorkplaneShape): WorkplaneShape[] {
  const split = splitBoreTubeParts(shape);
  // The bore remembers the solid it was split from: in a bundle it must still cut that one (manifoldBundleCutShape).
  if (split.length > 1) split.slice(1).forEach((bore) => boreSolids.set(bore, split[0]));
  return split;
}

/** The solid each bore that `splitBoreTube` split off was taken from. */
const boreSolids = new WeakMap<WorkplaneShape, WorkplaneShape>();

function splitBoreTubeParts(shape: WorkplaneShape): WorkplaneShape[] {
  // A T-Clip seat that cuts its own hole (Discussion #2482): the seat stays the solid it is, and the same seat built as
  // its hole, its slot and its cone (tClipSeatCut) cuts the part it is grouped with. Same box and turn, so it lines up.
  if (shape.tubeBoreHole === true && !shape.hole && !shape.importedMesh && shape.kind === "skadis") {
    if (shape.skadisPart !== "tClipSeat") return [shape];
    const { tubeBoreHole: _flag, tClipSeatWall: wall, ...rest } = shape;
    return [rest, { ...rest, id: derivedLocalId(shape.id, "bore"), hole: true, tClipSeatCut: normalizeTClipSeatWall(wall) }];
  }
  // A filleted or chamfered tube stays the solid it is, its ends rounded; the bore of the tube it was cuts the rest (#1067).
  const tube = shape.tubeBoreHole === true && !shape.hole ? tubeBeforeEdgeTreatments(shape) : null;
  if (tube) return [{ ...shape, tubeBoreHole: undefined }, ...splitBoreTubeParts({ ...tube, tubeBoreHole: true }).slice(1)];
  if (shape.tubeBoreHole === true && !shape.hole && !shape.importedMesh && shape.kind === "bentTube") return splitBentTubeBore(shape);
  if (shape.tubeBoreHole !== true || shape.hole || shape.importedMesh || (shape.kind !== "tube" && shape.kind !== "ring")) return [shape];
  const bellPlan = tubeBellPlan(shape);
  if (bellPlan.active) {
    const cuts = tubeBellCutProfiles(bellPlan);
    if (cuts) {
      const outerWidth = shapeWidth(shape);
      const outerDepth = shapeDepth(shape);
      const outerSides = roundSideCount(shape.sides, outerWidth, outerDepth);
      const { tubeBoreHole: _flag, bevel: _wall, bellEnd: _be, bellDepth: _bd, bellClearance: _bc, ...rest } = shape;
      const boreDia = bellPlan.bellInnerDiameter;
      return [
        {
          ...rest,
          kind: "tube",
          bentTubeProfile: "round",
          bentTubeInnerProfile: "none",
          bellCut: cuts.outerCut,
          sides: outerSides,
        },
        {
          ...rest,
          id: derivedLocalId(shape.id, "bore"),
          kind: "tube",
          hole: true,
          bentTubeProfile: "round",
          bentTubeInnerProfile: "none",
          bellCut: cuts.boreCut,
          sides: outerSides,
          width: boreDia,
          depth: boreDia,
          size: boreDia,
        },
      ];
    }
  }
  if (tubeUsesProfiledGeometry(shape)) {
    const { profile, innerProfile } = tubeProfilesOf(shape);
    if (innerProfile === "none") return [shape];
    const outerWidth = shapeWidth(shape);
    const outerDepth = shapeDepth(shape);
    const { size, scaleX, scaleZ } = tubeProfileScale(profile, outerWidth, outerDepth);
    // The tube is drawn with the side count of its outer size (`roundSideCount`, as the display and the CAD body take it);
    // the bore takes the same count, or with no count set it followed its own, smaller size and left thin rings standing.
    const outerSides = roundSideCount(shape.sides, outerWidth, outerDepth);
    const innerSize = tubeProfileInnerSize(profile, innerProfile, size, shape.bevel ?? 4, outerSides);
    if (innerSize === null) return [shape];
    const innerBox = tubeProfileFootprint(innerProfile, innerSize);
    const width = innerBox.width * scaleX;
    const depth = innerBox.depth * scaleZ;
    if (!(width > 0.05) || !(depth > 0.05)) return [shape];
    const { tubeBoreHole: _flag, bevel: _wall, ...rest } = shape;
    const boreTaper: Partial<WorkplaneShape> = {};
    if (shape.taperTopWidth !== undefined && outerWidth > 1e-6) boreTaper.taperTopWidth = shape.taperTopWidth * (width / outerWidth);
    if (shape.taperBottomWidth !== undefined && outerWidth > 1e-6) boreTaper.taperBottomWidth = shape.taperBottomWidth * (width / outerWidth);
    if (shape.taperTopDepth !== undefined && outerDepth > 1e-6) boreTaper.taperTopDepth = shape.taperTopDepth * (depth / outerDepth);
    if (shape.taperBottomDepth !== undefined && outerDepth > 1e-6) boreTaper.taperBottomDepth = shape.taperBottomDepth * (depth / outerDepth);
    return [
      { ...rest, bentTubeProfile: profile, bentTubeInnerProfile: "none" },
      { ...rest, ...boreTaper, id: derivedLocalId(shape.id, "bore"), kind: "tube", hole: true, bentTubeProfile: innerProfile, bentTubeInnerProfile: "none", sides: outerSides, width, depth, size: Math.max(width, depth), slopeSpan: { width: outerWidth, depth: outerDepth } },
    ];
  }
  const wall = Math.max(0, shape.bevel ?? 4);
  const outerWidth = shapeWidth(shape);
  const outerDepth = shapeDepth(shape);
  const width = outerWidth - 2 * wall;
  const depth = outerDepth - 2 * wall;
  if (!(width > 0.05) || !(depth > 0.05)) return [shape];
  const { tubeBoreHole: _flag, bevel: _wall, ...rest } = shape;
  // The tube draws its wall and its bore with the side count of its outer size; the bore cylinder takes that count too,
  // or with no count set it followed its own, smaller size and left thin slivers of wall standing (Antigravity round 35).
  const outerSides = roundSideCount(shape.sides, outerWidth, outerDepth);
  // A taper is given in millimetres of the tube; the tube narrows its bore in proportion, so the bore takes the same
  // proportion of its own width. Copied as they were, the bore's ends were as wide as the tube's and cut its wall away.
  const boreTaper: Partial<WorkplaneShape> = {};
  if (shape.taperTopWidth !== undefined && outerWidth > 1e-6) boreTaper.taperTopWidth = shape.taperTopWidth * (width / outerWidth);
  if (shape.taperBottomWidth !== undefined && outerWidth > 1e-6) boreTaper.taperBottomWidth = shape.taperBottomWidth * (width / outerWidth);
  if (shape.taperTopDepth !== undefined && outerDepth > 1e-6) boreTaper.taperTopDepth = shape.taperTopDepth * (depth / outerDepth);
  if (shape.taperBottomDepth !== undefined && outerDepth > 1e-6) boreTaper.taperBottomDepth = shape.taperBottomDepth * (depth / outerDepth);
  return [
    { ...rest, kind: "cylinder", bevel: 0 },
    // The bore's slope and side drop are measured over the tube, so its top lies on the tube's (#1698): measured over its
    // own, narrower width it ran down more steeply, stood out past the sloped end on one side and stopped short on the other.
    { ...rest, ...boreTaper, id: derivedLocalId(shape.id, "bore"), kind: "cylinder", hole: true, bevel: 0, sides: outerSides, width, depth, size: Math.max(width, depth), slopeSpan: { width: outerWidth, depth: outerDepth } },
  ];
}

function expandGroupsForBoolean(selection: WorkplaneShape[]): WorkplaneShape[] {
  return selection.filter(shownInCut).flatMap((shape) => {
    // A tapered, twisted or leaning group shapes its parts as one body: opened, the parts lost that shape in the cut.
    // So does one stretched unevenly over a turned part (groupCutsAsParts): opened, its hole was up to 40 % off what was drawn.
    // A turned carriage is joined level first (levelCarriageSolid).
    if (shape.importedMesh || shapeHasShapeDeform(shape) || isTurnedCarriage(shape) || (shape.groupOperation !== "bundle" && !groupCutsAsParts(shape))) {
      return [shape];
    }
    return shape.groupedShapes?.length ? openedParts(shape) : [shape];
  }).flatMap(splitBoreTube).filter(shownInCut);
}

/**
 * A part hidden inside a group stays one of its parts, but it is not cut and not cut with (#1323): the group's
 * body is what is shown, as the plain group and the export already had it. A hidden ring came back on Done.
 * A group hidden as a whole stays out too, before it is taken apart into parts that are not hidden themselves.
 */
function shownInCut(shape: WorkplaneShape) {
  return !shape.hidden;
}

function expandGroupsForBoxBoolean(selection: WorkplaneShape[]): WorkplaneShape[] {
  // An intersection or a hull is not the sum of its parts: opened, a hull of four boxes would be cut as the four boxes (#863).
  // Nor is a group already cut (its holes would reach its neighbours, and a group with a hole set as a hole lost its
  // inner hole), a tapered, twisted or leaning group, or a bundle with holes (#646): those stay whole, as in
  // expandGroupsForBoolean, and the box path is then not taken.
  return selection.filter(shownInCut).flatMap((shape) => {
    if (
      !shape.groupedShapes?.length
      || shape.importedMesh
      || shapeHasShapeDeform(shape)
      || (shape.groupOperation !== "bundle" && !groupCutsAsParts(shape))
      || shape.groupOperation === "intersection"
      || shape.groupOperation === "hull"
      || shape.groupOperation === "blend"
      || shape.groupOperation === "loft"
      || ((shape.hole || shape.groupOperation === "bundle") && shape.groupedShapes.some((child) => !child.hidden && child.hole))
    ) {
      return [shape];
    }
    return openedParts(shape);
  }).flatMap(splitBoreTube).filter(shownInCut);
}

/** The solids hidden among the parts of a group, where they stand, also those hidden inside a group among them. */
function hiddenSolidsAmong(selection: WorkplaneShape[]): WorkplaneShape[] {
  return selection.flatMap((shape) => {
    if (shape.hidden) return shape.hole ? [] : [shape];
    if (shape.importedMesh || !shape.groupedShapes?.length) return [];
    return hiddenSolidsAmong(restoreGroupedChildren(shape));
  });
}

/**
 * A group with a hole is cut into one body, and its box was that body's box. A solid hidden in it stays out of the
 * body (shownInCut) but is still one of its parts, and in a plain group it keeps its room: a wide ring hidden on an
 * axle kept the group as wide as the ring, until the group had a hole (#1323). The box now takes in the hidden solids
 * there too, the body standing where it was inside it, and the alignment counts them (alignBounds). Not below the
 * body's foot: the view stands a body on the foot of its box. The same goes for a group with an imported mesh.
 */
function withRoomForHiddenParts(group: WorkplaneShape, selected: WorkplaneShape[]): WorkplaneShape {
  const mesh = group.importedMesh;
  if (!mesh || mesh.positions.length < 9 || mesh.assetId || mesh.storageResourceId || mesh.brepStep || group.cadBrep || !group.groupedShapes?.length) return group;
  if (group.rotation || group.rotationX || group.rotationZ) return group;
  const hidden = hiddenSolidsAmong(selected);
  if (!hidden.length) return group;
  const room = boundsForShapesOfVertices(hidden);
  if (![room.minX, room.maxX, room.maxY, room.minZ, room.maxZ].every(Number.isFinite)) return group;
  const width = shapeWidth(group);
  const depth = shapeDepth(group);
  const foot = group.elevation ?? 0;
  const minX = Math.min(group.x - width / 2, room.minX);
  const maxX = Math.max(group.x + width / 2, room.maxX);
  const minZ = Math.min(group.z - depth / 2, room.minZ);
  const maxZ = Math.max(group.z + depth / 2, room.maxZ);
  const nextWidth = cleanModelDimension(Math.max(width, maxX - minX));
  const nextDepth = cleanModelDimension(Math.max(depth, maxZ - minZ));
  const nextHeight = cleanModelDimension(Math.max(group.height, room.maxY - foot));
  const grows = (next: number, now: number) => next - now > POINT_TOLERANCE;
  if (!grows(nextWidth, width) && !grows(nextDepth, depth) && !grows(nextHeight, group.height)) return group;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const shiftX = centerX - group.x;
  const shiftZ = centerZ - group.z;
  // The body's points and the parts are kept at the size the group was built at, a hair from its size in the world.
  const meshX = mesh.baseWidth / Math.max(MIN_SHAPE_DIMENSION, width);
  const meshY = mesh.baseHeight / Math.max(MIN_SHAPE_DIMENSION, group.height);
  const meshZ = mesh.baseDepth / Math.max(MIN_SHAPE_DIMENSION, depth);
  const partsX = (group.groupedBaseWidth ?? width) / Math.max(MIN_SHAPE_DIMENSION, width);
  const partsY = (group.groupedBaseHeight ?? group.height) / Math.max(MIN_SHAPE_DIMENSION, group.height);
  const partsZ = (group.groupedBaseDepth ?? depth) / Math.max(MIN_SHAPE_DIMENSION, depth);
  const positions = mesh.positions.slice();
  for (let offset = 0; offset + 2 < positions.length; offset += 3) {
    positions[offset] -= shiftX * meshX;
    positions[offset + 2] -= shiftZ * meshZ;
  }
  return {
    ...group,
    x: centerX,
    z: centerZ,
    width: nextWidth,
    depth: nextDepth,
    height: nextHeight,
    size: Math.max(nextWidth, nextDepth),
    importedMesh: { ...mesh, positions, baseWidth: nextWidth * meshX, baseDepth: nextDepth * meshZ, baseHeight: nextHeight * meshY },
    groupedBaseWidth: nextWidth * partsX,
    groupedBaseDepth: nextDepth * partsZ,
    groupedBaseHeight: nextHeight * partsY,
    groupedShapes: group.groupedShapes.map((part) => ({ ...part, x: part.x - shiftX * partsX, z: part.z - shiftZ * partsZ })),
  };
}

function canUseBoxBoolean(selection: WorkplaneShape[]) {
  return selection.every(isAxisAlignedBoxCutter);
}

function hasNonZeroRotation(shape: WorkplaneShape) {
  const rotation = Math.abs(normalizeDegrees(shape.rotation));
  const rotationX = Math.abs(normalizeDegrees(shape.rotationX ?? 0));
  const rotationZ = Math.abs(normalizeDegrees(shape.rotationZ ?? 0));
  return [rotation, rotationX, rotationZ].some((value) => value > 0.001 && Math.abs(value - 360) > 0.001);
}

/**
 * Why a cut with an imported mesh did not come about. Above the kernel's limit
 * the triangle count alone is the reason; between the two limits the kernel
 * was tried and refused the mesh, and only the fallback stopped at the count.
 */
function importedCutFailureNotice(selection: WorkplaneShape[], succeeded: boolean, triangleLimit: number) {
  const fallback = t("status.cutNotClean", { tool: t("printCheck.title") });
  if (succeeded) return fallback;
  const triangleCount = selection
    .filter((shape) => !shape.locked || shape.hole)
    .reduce((total, shape) => total + (shape.importedMesh?.triangleCount ?? meshForShape(shape).faces.length), 0);
  if (triangleCount > triangleLimit) {
    return t("status.cutTooComplex", { triangles: formatTriangleCount(triangleCount), limit: formatTriangleCount(triangleLimit) });
  }
  if (triangleCount > IMPORTED_FALLBACK_BOOLEAN_TRIANGLE_LIMIT) {
    return t("status.cutNotWatertightTooComplex", { triangles: formatTriangleCount(triangleCount), limit: formatTriangleCount(IMPORTED_FALLBACK_BOOLEAN_TRIANGLE_LIMIT) });
  }
  return fallback;
}

/**
 * How many edges of the solids' surface belong to one triangle only: the gaps of a mesh that is not
 * closed. A STEP part's surface can have a few cracks, and the clean cut refuses such a mesh.
 */
export function openSurfaceEdgeCount(solids: WorkplaneShape[]) {
  return positionsBoundaryEdges(meshDataPositions(mergedSolidMeshData(solids))).length;
}

/** The fallback cut ("hollow subtraction") takes the material away but does not cap the cut face. */
const OPEN_CUT_ID = /^grouped-import-(?:rescue-)?hollow-cut/;

/**
 * The open solid that would spoil a closed one, if there is one. The cut that takes open meshes works on all solids
 * laid together and leaves a closed one that a hole reaches with gaps too, its walls hollow (#2164): such a selection
 * is refused and the open part named. Solids that are all open, such as one broken import, are still cut that way
 * (#346), and so is a mix in which no hole reaches a closed solid.
 */
export function openSolidAmongClosed(solids: WorkplaneShape[], holes: WorkplaneShape[]): { name: string; count: number } | null {
  if (solids.length < 2) return null;
  const counted = solids.map((solid) => ({ solid, name: displayShapeName(solid), count: openSurfaceEdgeCount([solid]) }));
  if (!counted.some((entry) => entry.count === 0 && hasSolidHoleOverlap([entry.solid], holes))) return null;
  const worst = counted.filter((entry) => entry.count > 0).sort((a, b) => b.count - a.count)[0];
  return worst ? { name: worst.name, count: worst.count } : null;
}

/**
 * The open edges a fillet or chamfer on a mesh body would bring into a surface that had none (#2164), or 0.
 * Exact bodies are not asked: their stored BREP is what a cut works from.
 */
export function openEdgesAddedByEdgeTreatment(base: WorkplaneShape, result: WorkplaneShape) {
  if (base.cadBrep || !base.importedMesh) return 0;
  if (openSurfaceEdgeCount([base]) > 0) return 0;
  return openSurfaceEdgeCount([result]);
}

/** An imported or baked mesh, or a bundle holding one. */
function carriesImportedMesh(shape: WorkplaneShape): boolean {
  return (Boolean(shape.importedMesh) && !stretchedTextBodies.has(shape)) || (shape.groupOperation === "bundle" && Boolean(shape.groupedShapes?.some(carriesImportedMesh)));
}

/**
 * A group of several colours that is brought into another group opens into its parts there, so the outer group can
 * show each part in its colour (#418): a group made of a red and a white part, grouped with a hole, used to
 * come out in one colour, as the outer group only knew the inner group as one body. A group of one colour, a hole,
 * a bundle and a group that does not show its parts in their colours stay as they are.
 */
/**
 * Whether the solids among these show two colours or more and a bundle, a group set to Multicolor or a painted body is
 * among them; with `paint` false, whether they would without their paint.
 */
function showsSeveralColors(shapes: WorkplaneShape[], paint = true): boolean {
  const colors = new Map<string, string>();
  const solids = shapes.filter((shape) => !shape.hole && !shape.locked && !shape.hidden);
  // Only a bundle, or a group that was told to, keeps its colours through a cut: a plain group of several colours shows
  // one colour when cut, until Multicolor is switched on for it. A body with another colour painted on keeps it too: a coloured
  // 3MF or OBJ comes in as one, and came out in one colour once a hole was cut into it.
  if (!solids.some((shape) => (paint && showsForeignPaint(shape))
    || (showsOwnPartColors(shape) && (shape.groupOperation === "bundle" || (shape.multicolor === true && (paint || !multicolorIsFromPaint(shape))))))) return false;
  // A locked or hidden part is no part of it, #d41721 is #D41721, and a colour painted on is a colour too.
  collectPartColors({ groupedShapes: solids } as WorkplaneShape, colors, paint);
  return colors.size >= 2;
}

function withMulticolorGroupsOpened(selection: WorkplaneShape[]): WorkplaneShape[] {
  return selection.flatMap((shape) => {
    if (shape.hole || (shape.groupOperation !== undefined && shape.groupOperation !== "group") || !shape.groupedShapes?.length || !groupShowsPartColors(shape)) return [shape];
    if (shape.locked || shape.shapeLocked || shape.hidden || !groupCutsAsParts(shape)) return [shape];
    // Only a group that is still nothing but its parts: opened, a twist, a fillet, a texture, a wrap, a vase, paint, a
    // generator card or a body link of the group was gone, and a hole among its parts reached into what it is grouped with now.
    if (
      shapeHasShapeDeform(shape)
      || shape.edgeTreatments?.length
      || shape.cadBrep
      || shape.surfaceTexture
      || shape.cylinderWrap
      || shape.vase
      || shape.paint?.length
      || shape.sbcBoard
      || shape.qrCode
      || shape.fan
      || shape.stepperMotor
      || shape.linearRail
      || shape.linearCarriage
      || shape.foldingHandle
      || shape.frenchCleat
      || shape.drawerCabinet
      || shape.energyChain
      || shape.toolInsert
      || shape.lightLetters
      || shape.lidFor
      || shape.insertFor
      || shape.moldOf
      || shape.supportRibFor
      || shape.vasePartOf
      || shape.surfaceFillOf
      || shape.gridfinityKeyOf
      || shape.gridfinityClipOf
      || shape.gridfinityLabelOf
    ) return [shape];
    if (shape.groupedShapes.some((part) => !part.hidden && (part.hole || part.tubeBoreHole === true))) return [shape];
    const parts = shape.groupedShapes.filter((part) => !part.hole && !part.hidden);
    if (new Set(parts.map((part) => exportColorKey(part.color) ?? part.color)).size < 2) return [shape];
    const restored = restoreGroupedChildren(shape);
    const opaque = toldOpaque(shape);
    if (shape.finish === undefined && !shape.transparent && !opaque) return restored;
    return restored.map((part) => ({
      ...part,
      ...(shape.finish !== undefined && part.finish === undefined ? { finish: shape.finish } : {}),
      ...(shape.transparent ? { transparent: true } : opaque ? { transparent: transparencySetting(part, false) } : {}),
    }));
  });
}

export async function buildGroupedShapeFromSelection(selected: WorkplaneShape[], triangleLimit: number): Promise<GroupBuildResult> {
  try {
    return await groupedShapeFromSelection(selected, triangleLimit);
  } catch (error) {
    // The kernel's memory gave out (or the engine could not be loaded): a refusal with its reason, as after a timeout (geometryWorker.ts), which every caller tells.
    if (isProgramLoadError(error)) return { group: null, booleanSelection: [], hasSolid: false, hasHole: false, hasImportedMesh: false, consumed: false, failureNotice: t("error.programPartLoadFailed") };
    if (!noteManifoldFault(error)) throw error;
    return { group: null, booleanSelection: [], hasSolid: false, hasHole: false, hasImportedMesh: false, consumed: false, failureNotice: localizedErrorDetail(error instanceof Error ? error.message : String(error ?? "")) };
  }
}

async function groupedShapeFromSelection(selected: WorkplaneShape[], triangleLimit: number): Promise<GroupBuildResult> {
  const holeTally: HoleFillTallyMap = new Map();
  // What the group carries as its parts; the cut itself is made from what was selected.
  const groupable = withMulticolorGroupsOpened(selected);
  const booleanSelection = expandGroupsForBoolean(selected);
  const hasSolid = booleanSelection.some((shape) => !shape.hole);
  // A bundle's hole can sit in a bundle inside it, one level deeper than the selection is opened here: then the group
  // was made as a plain one and cut nothing, while a second bundle with its hole on top made the same group cut (#1528).
  const hasHole = booleanSelection.some((shape) => shape.hole) || selected.some(isBundleWithHole);
  const hasImportedMesh = booleanSelection.some((shape) => (Boolean(shape.importedMesh) && !stretchedTextBodies.has(shape)) || isTurnedCarriage(shape));
  const boxBooleanSelection = hasSolid && hasHole ? expandGroupsForBoxBoolean(selected) : [];
  // Der Boolesche Kern rechnet auf der geflachten Auswahl, aber das Ergebnis
  // soll trotzdem die urspruenglichen, ungeflachten Formen als seine
  // "groupedShapes" tragen - sonst geht eine mitgebrachte Gruppe (z. B. vier
  // gruppierte Gewinde) beim Vereinigen verloren, weil sie ab da nur noch
  // als vier einzelne Kinder existiert (Forum: Gruppe verschwindet beim
  // Aufloesen einer Vereinigung, die eine Gewinde-Gruppe enthielt).
  // The limit is for imported meshes. Shapes of the library above it fell to the fallback without a word, which is
  // slower than the kernel and leaves the surface full of gaps (twelve tori of 512 sides, Discussion #1921).
  const cutLimit = [...booleanSelection, ...selected.filter((shape) => shape.groupOperation === "bundle")].some(carriesImportedMesh) ? triangleLimit : Number.POSITIVE_INFINITY;
  const manifoldOutcome: { consumed?: boolean } = {};
  const bundleCutGroup = hasSolid && hasHole ? await manifoldBundleCutShape(selected, cutLimit, groupable, holeTally, manifoldOutcome) : null;
  const cleanBoxGroup = !bundleCutGroup && !manifoldOutcome.consumed && canUseBoxBoolean(boxBooleanSelection) ? boxedBooleanMeshShape(boxBooleanSelection, groupable) : null;
  // Boxes cut by boxes are already done (cleanBoxGroup is what is taken below): the kernel is not asked for a result nobody reads.
  const manifoldCutGroup = hasSolid && hasHole && !cleanBoxGroup && !manifoldOutcome.consumed ? bundleCutGroup ?? await manifoldBooleanMeshShape(booleanSelection, cutLimit, { requireImported: false, outcome: manifoldOutcome }, groupable, holeTally) : null;
  const manifoldImportedMerge = hasImportedMesh && hasSolid && !hasHole ? await manifoldUnionMeshShape(booleanSelection, triangleLimit, groupable, {}, holeTally) : null;
  const exactImportedGroup = hasImportedMesh && hasSolid && hasHole && !cleanBoxGroup && !manifoldOutcome.consumed ? manifoldCutGroup ?? importedBooleanMeshShape(booleanSelection, groupable) : null;
  const bakedImportedMerge = hasImportedMesh && !(hasSolid && hasHole) ? manifoldImportedMerge ?? mergedMeshShape(booleanSelection, groupable) : null;
  const fallbackCutGroup = hasSolid && hasHole && !hasImportedMesh && !cleanBoxGroup && !manifoldCutGroup && !manifoldOutcome.consumed
    ? booleanMeshShape(booleanSelection, groupable)
    : null;
  const openPart = !cleanBoxGroup && exactImportedGroup && OPEN_CUT_ID.test(exactImportedGroup.id)
    ? openSolidAmongClosed(booleanSelection.filter((shape) => !shape.hole && !shape.locked), booleanSelection.filter((shape) => shape.hole))
    : null;
  const built = openPart ? null : hasSolid && hasHole
    ? cleanBoxGroup ??
      exactImportedGroup ??
      (hasImportedMesh ? null : manifoldCutGroup ?? fallbackCutGroup)
    : hasImportedMesh
      ? bakedImportedMerge ?? (groupable.some(showsForeignPaint) ? newPlainGroup(groupable) : groupedShape(groupable))
      : newPlainGroup(groupable);
  const roomy = built ? withRoomForHiddenParts(built, selected) : null;
  const inheritedFinish = roomy && !roomy.finish && (hasHole || built === bakedImportedMerge || built?.multicolor === false)
    ? sharedSolidFinish(selected)
    : undefined;
  const finished = roomy && inheritedFinish ? { ...roomy, finish: inheritedFinish } : roomy;
  // A cut makes one mesh, which shows one colour unless told otherwise. A name tag (a bundle of plate, letters and logo)
  // with a magnet pocket or a thread insert in it came out in the colour of its letters (Discussion #2604): when the
  // solids cut show two colours or more, the result keeps showing them. So does a group without holes that becomes one
  // mesh, as with imported bodies: a coloured board grouped to one object came out in one colour (Discussion #2959).
  const coloured = finished && finished.multicolor === undefined && hasSolid && (hasHole || finished.importedMesh) && showsSeveralColors(selected) ? { ...finished, multicolor: true } : finished;
  // Paint alone switched it on where the group would be in one colour without it: as one mesh of parts that show no
  // second colour, or drawn as one body. A group set to Multicolor by hand keeps that choice in the group it goes into.
  const byHand = (shape: WorkplaneShape) => showsOwnPartColors(shape) && shape.groupOperation !== "bundle" && shape.multicolor === true && !multicolorIsFromPaint(shape);
  const marked = coloured?.multicolor && selected.some(showsForeignPaint) && !selected.some(byHand)
    && (coloured.importedMesh ? !showsSeveralColors(selected, false) : groupStartsInOneColour(coloured))
    ? { ...coloured, multicolorFromPaint: true }
    : coloured;
  // A see-through body stays so with a hole in it, and so does a group of see-through bodies only.
  const group = marked && withSharedSeeThrough(marked, selected);
  const consumed = !group && hasSolid && hasHole && (Boolean(manifoldOutcome.consumed) || cutFullyConsumesSolids(booleanSelection));
  // The cut was made, but the fallback left its face open: say so when the cause is gaps in the surface (#346).
  const openGapEdges = group && hasImportedMesh && hasSolid && hasHole && OPEN_CUT_ID.test(group.id)
    ? openSurfaceEdgeCount(booleanSelection.filter((shape) => !shape.hole && !shape.locked))
    : 0;
  // Above the limit the solids are only laid together, they are kept overlapping when exported.
  const unmergedTriangles = group && built === bakedImportedMerge && !manifoldImportedMerge && hasSolid
    ? group.importedMesh?.triangleCount ?? 0
    : 0;
  const mergeWarning = unmergedTriangles > triangleLimit
    ? t("status.groupNotMerged", { triangles: formatTriangleCount(unmergedTriangles), limit: formatTriangleCount(triangleLimit) })
    : undefined;
  // The fallback cut of library shapes can leave gaps; a slicer may then fill the body, so say it (Discussion #1921).
  // So can that of an imported mesh that was closed before: its open cut face is then no fault of the import (gp52-17).
  const fallbackGapEdges = group?.importedMesh && (built === fallbackCutGroup || (!openGapEdges && OPEN_CUT_ID.test(group.id)))
    ? positionsBoundaryEdges(group.importedMesh.positions).length
    : 0;
  const openCutWarning = fallbackGapEdges ? tPlural(fallbackGapEdges, "status.groupCutOpenOne", "status.groupCutOpen") : undefined;
  const holes = summarizeHoleFillTally(holeTally);
  return {
    group,
    openGapEdges,
    mergeWarning: mergeWarning ?? openCutWarning,
    closedHoles: group ? holes.closed : 0,
    booleanSelection,
    hasSolid,
    hasHole,
    hasImportedMesh,
    consumed,
    failureNotice: openPart
      ? tPlural(openPart.count, "status.cutOpenPartOne", "status.cutOpenPart", { name: openPart.name })
      : holes.open > 0 && !group && !consumed
      ? t("status.holesTooLarge", { count: holes.open })
      : hasImportedMesh && hasSolid && hasHole
        ? importedCutFailureNotice(booleanSelection, Boolean(group) || consumed, triangleLimit)
        : hasSolid && hasHole ? t("status.cutNotClean", { tool: t("printCheck.title") }) : t("status.groupFailed"),
  };
}

/**
 * A body cut across at the heights where a slicer project changes filament (Discussion #2108), into one band per colour
 * from the bottom up: the first in `plan.startColor` (else the body's own colour), each next one in its change's colour.
 * The bands carry their own meshes and stand where the body stood. Null when the body cannot be cut (it is not closed,
 * or the kernel failed): it then stays as it is.
 */
export async function splitShapeIntoHeightBands(shape: WorkplaneShape, plan: HeightColourPlan): Promise<WorkplaneShape[] | null> {
  const created: ManifoldSolid[] = [];
  try {
    if (!plan.changes.length) return plan.startColor ? [{ ...shape, color: plan.startColor }] : null;
    const runtime = await getManifoldRuntime();
    const built = runWithHoleFillTally(new Map(), () => shapeToManifoldSolid(runtime, shape, created));
    if (!built || built.status() !== "NoError" || built.numTri() < 1) return null;
    created.push(built);
    const normalized = unionSplitManifoldComponents(runtime, built);
    created.push(...normalized.created);
    if (!normalized.solid) return null;
    const bottom = normalized.solid.boundingBox().min[1];
    const bands: Array<{ solid: ManifoldSolid; color: string }> = [];
    let rest: ManifoldSolid | null = normalized.solid;
    let color = plan.startColor ?? shape.color;
    for (const change of plan.changes) {
      if (!rest) break;
      const [above, below] = splitByPlaneClearOfFaces(rest, [0, 1, 0], bottom + change.height);
      created.push(above, below);
      const lower = dropSplitSlivers(runtime, below);
      // Kept for freeing before the upper half is worked on, which may fail (Antigravity round 25).
      created.push(...lower.created);
      const upper = dropSplitSlivers(runtime, above);
      created.push(...upper.created);
      if (lower.solid && lower.solid.status() === "NoError" && lower.solid.numTri() > 0) bands.push({ solid: lower.solid, color });
      rest = upper.solid && upper.solid.status() === "NoError" && upper.solid.numTri() > 0 ? upper.solid : null;
      color = change.color;
    }
    if (rest) bands.push({ solid: rest, color });
    if (!bands.length) return null;
    const parts: WorkplaneShape[] = [];
    for (const [index, band] of bands.entries()) {
      const mesh = band.solid.getMesh();
      try {
        const part = splitShapeFromWorldPositions(shape, manifoldMeshToPositions(mesh), createLocalId(`${shape.id}-band-${index + 1}`), bands.length > 1 ? `${displayShapeName(shape)} ${index + 1}` : shape.name);
        if (!part) return null;
        parts.push(canonicalizeShape(keepDefaultName(shape, { ...part, color: band.color })));
      } finally {
        disposeManifold(mesh);
      }
    }
    return parts;
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}
