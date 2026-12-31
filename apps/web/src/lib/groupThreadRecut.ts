import * as THREE from "three";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { groupPartAxes, restoreGroupedChildren } from "@/lib/editorBooleans";
import { localGroupBounds, meshForShape } from "@/lib/editorMeshCore";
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
import { tubeBellPlan, tubePipeOuterDiameter } from "@/lib/tubeBell";
import { tubeProfileInnerSize, tubeProfileIsRegular, tubeProfileSize, tubeProfilesOf } from "@/lib/tubeProfile";
import { meshYawDegrees, mirrorSign, preservesEdgeTreatmentSize, resizedImportedCoordinates, resizedShapeSize, shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** A group stretched by less than this along every axis counts as its own size. */
const STRETCH_TOLERANCE = 1e-6;

/**
 * Relative tolerance for treating a round body's resize across the axis as equal in both directions,
 * the same 1% as `isRoundCrossSection`. A group with a thread standing out of it is not exactly square
 * (the helix reaches 25.78 by 25.83 mm), so the same size typed into width and depth stretches the body
 * inside by about 0.2% more one way than the other; an oval stretch is far past 1%.
 */
const UNIFORM_CROSS_SECTION_TOLERANCE = 1e-2;

/**
 * Maximum angle deviation (in cos(angle) from 1) for two parts to count as sharing an axis (~0.8 deg),
 * absorbing floating-point drift from quarter turns and composed rotations.
 */
const PARALLEL_AXIS_DOT = 1 - 1e-4;

/** Maximum perpendicular distance (mm) between a thread's axis and a coaxial companion's axis. */
const MAX_AXIS_OFFSET = 0.25;

/** Minimum axial overlap (mm) between a thread and a companion so end-to-end contact does not match. */
const MIN_AXIAL_OVERLAP = 0.05;

/** Number of equal angular sectors around the thread axis that a mesh wall must span (30° each). */
const MESH_WALL_SECTORS = 12;
const ALL_MESH_SECTORS = (1 << MESH_WALL_SECTORS) - 1;

/** Maximum |n · axis| for a triangle to count as facing across the axis (~20.5°, allows draft/cones, rejects caps and 45° chamfers). */
const MAX_AXIAL_NORMAL_DOT = 0.35;

/** Minimum |n · radialDir| for a triangle to count as radially facing (rejects ribs and flat plate edges). */
const MIN_RADIAL_NORMAL_DOT = 0.9;

/**
 * How far the outside of a solid round body may lie from the crest of a threaded hole cut straight into it, as a ratio
 * of the two radii, for the body to count as a thin ring round the thread (a collar, a cap). Beyond that the hole is a
 * screw hole in something bigger and keeps its size: an M6 in an 8 mm boss is past it. A ratio, not millimetres: ring
 * and thread grow alike, so the next resize decides the same way.
 */
const THIN_RING_RATIO = 1.2;

/**
 * Where a companion's wall is looked for: `wall` at the thread itself, or `ring` for the outside of a thin solid ring
 * that a threaded hole is cut straight into, with no bore of its own (#3213).
 */
type WallSearch = "wall" | "ring";

/**
 * `solidOutside` marks the outer wall of a solid body: the only one that can be a ring round a threaded hole.
 * `span` is the part of the body's height the wall covers, from 0 at its start to 1 at its end; without it, all of it.
 */
type CompanionWall =
  | { kind: "constant"; radius: number; scale: number; solidOutside?: boolean; span?: [number, number] }
  | { kind: "cone"; baseRadius: number; topRadius: number; scale: number; solidOutside?: boolean };

/** A round sibling body (or outer-group companion) whose wall changed uniformly in a group resize. */
export type ThreadCompanion =
  | {
      kind: "exact";
      sourceIndex: number;
      center: THREE.Vector3;
      axis: THREE.Vector3;
      height: number;
      walls: CompanionWall[];
    }
  | {
      kind: "mesh";
      sourceIndex: number;
      before: WorkplaneShape;
      after: WorkplaneShape;
      /** Rigid transform from `before`'s frame into the thread's frame (set when passed down from an outer group). */
      toThreadFrame?: THREE.Matrix4;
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
    const bell = tubeBellPlan(shape);
    if (bell.active) return bell.pipeInnerDiameter / 2;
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
function companionFromPart(before: WorkplaneShape, after: WorkplaneShape | undefined, sourceIndex: number): Extract<ThreadCompanion, { kind: "exact" }> | null {
  if (!after || before.hidden || before.importedMesh || before.cadBrep || before.groupedShapes?.length) return null;
  if (shapeHasShapeDeform(before)) return null;

  const w0 = shapeWidth(before);
  const d0 = shapeDepth(before);
  const w1 = shapeWidth(after);
  const d1 = shapeDepth(after);
  if (w0 <= STRETCH_TOLERANCE || d0 <= STRETCH_TOLERANCE) return null;
  const sx = w1 / w0;
  const sz = d1 / d0;
  if (Math.abs(sx - sz) > UNIFORM_CROSS_SECTION_TOLERANCE * Math.max(sx, sz)) return null;
  const scale = (sx + sz) / 2;
  if (Math.abs(scale - 1) <= STRETCH_TOLERANCE) return null;

  const walls: CompanionWall[] = [];
  const solidOutside = !before.hole;
  if (before.kind === "cylinder") {
    if (!isRoundCrossSection(w0, d0)) return null;
    walls.push({ kind: "constant", radius: (w0 + d0) / 4, scale, solidOutside });
  } else if (before.kind === "tube" || before.kind === "ring") {
    const { profile } = tubeProfilesOf(before);
    if (profile === "round" && isRoundCrossSection(w0, d0)) {
      const pipeBefore = tubePipeOuterDiameter(before);
      const pipeAfter = tubePipeOuterDiameter(after);
      const pipeScale = pipeBefore > STRETCH_TOLERANCE ? pipeAfter / pipeBefore : scale;
      if (Math.abs(pipeScale - 1) > STRETCH_TOLERANCE) {
        walls.push({ kind: "constant", radius: pipeBefore / 2, scale: pipeScale, solidOutside });
      }
      const bell = tubeBellPlan(before);
      if (bell.active) {
        // The bell is only as wide as this at its own end; at the other one the pipe is the outer wall.
        const share = bell.depth / Math.max(STRETCH_TOLERANCE, before.height);
        const spans: [number, number][] = [];
        if (bell.effectiveBellEnd !== "end") spans.push([0, share]);
        if (bell.effectiveBellEnd !== "start") spans.push([1 - share, 1]);
        for (const [from, to] of spans) {
          const span: [number, number] = before.mirrorY ? [1 - to, 1 - from] : [from, to];
          walls.push({ kind: "constant", radius: (w0 + d0) / 4, scale, solidOutside, span });
        }
      }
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
    walls.push({ kind: "cone", baseRadius, topRadius, scale, solidOutside });
  } else {
    return null;
  }

  if (walls.length === 0) return null;
  return {
    kind: "exact",
    sourceIndex,
    center: shapeCenter(before),
    axis: shapeAxis(before),
    height: before.height,
    walls,
  };
}

function threadRadialLimits(bounds: ReturnType<typeof threadWallBounds>, search: WallSearch) {
  const axisTol = Math.min(MAX_AXIS_OFFSET, bounds.major * 0.1);
  if (search === "ring") return { minRadius: bounds.major, maxRadius: bounds.major * THIN_RING_RATIO, axisTol };
  const threadDepth = Math.max(0.01, bounds.major - bounds.minor);
  const tolHigh = Math.min(0.5, threadDepth * 0.5);
  const tolLow = Math.min(2.5, Math.max(0.5, threadDepth, bounds.major * 0.04));
  const taperDrop = bounds.taper ? bounds.height / 32 : 0;
  return {
    minRadius: Math.max(0.05, bounds.minor - taperDrop - tolLow),
    maxRadius: bounds.major + tolHigh,
    axisTol,
  };
}

type ThreadAxisFrame = {
  center: THREE.Vector3;
  axis: THREE.Vector3;
  uAxis: THREE.Vector3;
  vAxis: THREE.Vector3;
  tMin: number;
  tMax: number;
  minRadius: number;
  maxRadius: number;
  axisTol: number;
  search: WallSearch;
};

function threadAxisFrame(thread: WorkplaneShape, search: WallSearch, invToThreadFrame?: THREE.Matrix4): ThreadAxisFrame {
  const bounds = threadWallBounds(thread);
  const center = shapeCenter(thread);
  const axis = shapeAxis(thread);
  if (invToThreadFrame) {
    center.applyMatrix4(invToThreadFrame);
    axis.transformDirection(invToThreadFrame).normalize();
  }
  const ref = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const uAxis = new THREE.Vector3().crossVectors(ref, axis).normalize();
  const vAxis = new THREE.Vector3().crossVectors(axis, uAxis).normalize();
  const halfH = bounds.height / 2;
  const tMin = thread.mirrorY ? -halfH : -halfH + bounds.shaftBottom;
  const tMax = thread.mirrorY ? halfH - bounds.shaftBottom : halfH;
  const { minRadius, maxRadius, axisTol } = threadRadialLimits(bounds, search);
  return { center, axis, uAxis, vAxis, tMin, tMax, minRadius, maxRadius, axisTol, search };
}

const INV_SQRT2 = Math.SQRT1_2;

/**
 * Returns the uniform scale factor of `before -> after` across the plane spanned by `uAxis` and `vAxis`,
 * or null if the resize was oval, zero, or did not change cross-section size.
 * Checks 0°, 45°, 90° and 135° so a 45°-turned part cannot hide an oval stretch.
 */
function uniformCrossSectionScale(
  before: WorkplaneShape,
  after: WorkplaneShape,
  uAxis: THREE.Vector3,
  vAxis: THREE.Vector3,
): number | null {
  const w0 = shapeWidth(before);
  const h0 = before.height;
  const d0 = shapeDepth(before);
  if (w0 <= STRETCH_TOLERANCE || h0 <= STRETCH_TOLERANCE || d0 <= STRETCH_TOLERANCE) return null;
  const lx = shapeWidth(after) / w0;
  const ly = after.height / h0;
  const lz = shapeDepth(after) / d0;
  const [ax, ay, az] = groupPartAxes(before);
  const scaleAlong = (dx: number, dy: number, dz: number) => Math.hypot(
    (dx * ax[0] + dy * ax[1] + dz * ax[2]) * lx,
    (dx * ay[0] + dy * ay[1] + dz * ay[2]) * ly,
    (dx * az[0] + dy * az[1] + dz * az[2]) * lz,
  );
  const s0 = scaleAlong(uAxis.x, uAxis.y, uAxis.z);
  const s1 = scaleAlong(vAxis.x, vAxis.y, vAxis.z);
  const s2 = scaleAlong((uAxis.x + vAxis.x) * INV_SQRT2, (uAxis.y + vAxis.y) * INV_SQRT2, (uAxis.z + vAxis.z) * INV_SQRT2);
  const s3 = scaleAlong((uAxis.x - vAxis.x) * INV_SQRT2, (uAxis.y - vAxis.y) * INV_SQRT2, (uAxis.z - vAxis.z) * INV_SQRT2);
  const sMin = Math.min(s0, s1, s2, s3);
  const sMax = Math.max(s0, s1, s2, s3);
  if (sMax - sMin > UNIFORM_CROSS_SECTION_TOLERANCE * sMax) return null;
  const scale = (s0 + s1 + s2 + s3) / 4;
  return Math.abs(scale - 1) > STRETCH_TOLERANCE ? scale : null;
}

/**
 * Checks whether 12 sector centroids lie on a coaxial circle (or linear cone r(t) = r0 + k*t):
 * Kåsa center within `maxCenterOffset` of the thread axis and detrended radius spread within 1 %.
 */
function isRoundWallSectors(uArr: Float64Array, vArr: Float64Array, tArr: Float64Array, maxCenterOffset: number): boolean {
  let meanU = 0;
  let meanV = 0;
  let meanT = 0;
  for (let i = 0; i < MESH_WALL_SECTORS; i += 1) {
    meanU += uArr[i];
    meanV += vArr[i];
    meanT += tArr[i];
  }
  meanU /= MESH_WALL_SECTORS;
  meanV /= MESH_WALL_SECTORS;
  meanT /= MESH_WALL_SECTORS;
  let suu = 0;
  let svv = 0;
  let suv = 0;
  let suuu = 0;
  let svvv = 0;
  for (let i = 0; i < MESH_WALL_SECTORS; i += 1) {
    const du = uArr[i] - meanU;
    const dv = vArr[i] - meanV;
    const r2 = du * du + dv * dv;
    suu += du * du;
    svv += dv * dv;
    suv += du * dv;
    suuu += du * r2 * 0.5;
    svvv += dv * r2 * 0.5;
  }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-12) return false;
  const cx = meanU + (suuu * svv - svvv * suv) / det;
  const cz = meanV + (suu * svvv - suv * suuu) / det;
  if (Math.hypot(cx, cz) > maxCenterOffset) return false;

  // Allow conical/drafted walls (radius linear in t) while rejecting oval cross-sections.
  let meanR = 0;
  const radii = new Float64Array(MESH_WALL_SECTORS);
  for (let i = 0; i < MESH_WALL_SECTORS; i += 1) {
    const r = Math.hypot(uArr[i] - cx, vArr[i] - cz);
    radii[i] = r;
    meanR += r;
  }
  meanR /= MESH_WALL_SECTORS;
  let stt = 0;
  let str = 0;
  for (let i = 0; i < MESH_WALL_SECTORS; i += 1) {
    const dt = tArr[i] - meanT;
    stt += dt * dt;
    str += dt * (radii[i] - meanR);
  }
  const slope = stt > 1e-9 ? str / stt : 0;
  let minAdj = Number.POSITIVE_INFINITY;
  let maxAdj = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < MESH_WALL_SECTORS; i += 1) {
    const adj = radii[i] - slope * (tArr[i] - meanT);
    if (adj < minAdj) minAdj = adj;
    if (adj > maxAdj) maxAdj = adj;
  }
  return maxAdj - minAdj <= Math.max(0.05, UNIFORM_CROSS_SECTION_TOLERANCE * maxAdj);
}

/**
 * Tests whether a sibling body's surface mesh has a coaxial round wall overlapping `frame` along
 * the thread's axis, within `[minRadius, maxRadius]`, facing across the axis, and spanning all 12
 * angular sectors around the axis. Stops as soon as all 12 sectors of either an inward- or
 * outward-facing coaxial wall are covered. Looking for a thin ring, only the outside of a solid body counts.
 */
function meshHasRoundWall(
  before: WorkplaneShape,
  frame: ThreadAxisFrame,
  meshCache?: Map<WorkplaneShape, ReturnType<typeof meshForShape>>,
): boolean {
  const sCenter = shapeCenter(before);
  const w = shapeWidth(before);
  const h = before.height;
  const d = shapeDepth(before);
  const boundRadius = Math.hypot(w, h, d) * 0.5;
  const cdx = sCenter.x - frame.center.x;
  const cdy = sCenter.y - frame.center.y;
  const cdz = sCenter.z - frame.center.z;
  const along = cdx * frame.axis.x + cdy * frame.axis.y + cdz * frame.axis.z;
  if (along + boundRadius < frame.tMin + MIN_AXIAL_OVERLAP || along - boundRadius > frame.tMax - MIN_AXIAL_OVERLAP) {
    return false;
  }
  const perp = Math.hypot(
    cdx * frame.uAxis.x + cdy * frame.uAxis.y + cdz * frame.uAxis.z,
    cdx * frame.vAxis.x + cdy * frame.vAxis.y + cdz * frame.vAxis.z,
  );
  if (perp - boundRadius > frame.maxRadius) return false;

  const { tMin, tMax, minRadius, maxRadius, axisTol, search } = frame;
  if (search === "ring" && before.hole) return false;
  const minR2 = minRadius * minRadius;
  const maxR2 = maxRadius * maxRadius;
  const maxAxial2 = MAX_AXIAL_NORMAL_DOT * MAX_AXIAL_NORMAL_DOT;
  const minRadial2 = MIN_RADIAL_NORMAL_DOT * MIN_RADIAL_NORMAL_DOT;
  const maxCenterOffset = axisTol + 0.05;
  const sectorFactor = MESH_WALL_SECTORS / (2 * Math.PI);

  // The corners of an odd number of mirrored axes run the other way round, so its faces look the other way.
  const facing = before.importedMesh?.positions.length
    ? mirrorSign(before.mirrorX) * mirrorSign(before.mirrorY) * mirrorSign(before.mirrorZ)
    : 1;
  let inMask = 0;
  let outMask = 0;
  const inU = new Float64Array(MESH_WALL_SECTORS);
  const inV = new Float64Array(MESH_WALL_SECTORS);
  const inT = new Float64Array(MESH_WALL_SECTORS);
  const outU = new Float64Array(MESH_WALL_SECTORS);
  const outV = new Float64Array(MESH_WALL_SECTORS);
  const outT = new Float64Array(MESH_WALL_SECTORS);

  const checkFace = (
    au: number, av: number, at: number,
    bu: number, bv: number, bt: number,
    cu: number, cv: number, ct: number,
  ): boolean => {
    const mu = (au + bu + cu) / 3;
    const mv = (av + bv + cv) / 3;
    const mt = (at + bt + ct) / 3;
    const mr2 = mu * mu + mv * mv;
    if (mr2 < minR2 || mr2 > maxR2) return false;
    const e1u = bu - au;
    const e1v = bv - av;
    const e1t = bt - at;
    const e2u = cu - au;
    const e2v = cv - av;
    const e2t = ct - at;
    const nu = e1v * e2t - e1t * e2v;
    const nv = e1t * e2u - e1u * e2t;
    const nt = e1u * e2v - e1v * e2u;
    const nLen2 = nu * nu + nv * nv + nt * nt;
    if (nLen2 <= 1e-18) return false;
    if (nt * nt > maxAxial2 * nLen2) return false;
    const radialNum = (nu * mu + nv * mv) * facing;
    if (radialNum * radialNum < minRadial2 * nLen2 * mr2) return false;

    let sector = Math.floor((Math.atan2(mv, mu) + Math.PI) * sectorFactor);
    if (sector < 0) sector = 0;
    else if (sector >= MESH_WALL_SECTORS) sector = MESH_WALL_SECTORS - 1;
    const bit = 1 << sector;
    if (radialNum >= 0) {
      if ((outMask & bit) === 0) {
        outMask |= bit;
        outU[sector] = mu;
        outV[sector] = mv;
        outT[sector] = mt;
        if (outMask === ALL_MESH_SECTORS && isRoundWallSectors(outU, outV, outT, maxCenterOffset)) return true;
      }
    } else if (search === "wall" && (inMask & bit) === 0) {
      inMask |= bit;
      inU[sector] = mu;
      inV[sector] = mv;
      inT[sector] = mt;
      if (inMask === ALL_MESH_SECTORS && isRoundWallSectors(inU, inV, inT, maxCenterOffset)) return true;
    }
    return false;
  };

  const imported = before.importedMesh;
  if (imported && imported.positions.length >= 9) {
    const preserve = preservesEdgeTreatmentSize(before)
      && (Math.abs(w - imported.baseWidth) > 1e-9 || Math.abs(h - imported.baseHeight) > 1e-9 || Math.abs(d - imported.baseDepth) > 1e-9);
    const positions = preserve ? resizedImportedCoordinates(before, imported.positions) : imported.positions;
    const sx = preserve ? 1 : w / Math.max(0.001, imported.baseWidth);
    const sy = preserve ? 1 : h / Math.max(0.001, imported.baseHeight);
    const sz = preserve ? 1 : d / Math.max(0.001, imported.baseDepth);
    const mx = mirrorSign(before.mirrorX);
    const my = mirrorSign(before.mirrorY);
    const mz = mirrorSign(before.mirrorZ);
    const centerY = h * 0.5;
    const rot = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(before.rotationX ?? 0),
        THREE.MathUtils.degToRad(meshYawDegrees(before)),
        THREE.MathUtils.degToRad(before.rotationZ ?? 0),
        "XYZ",
      ),
    ).elements;
    const c0x = rot[0] * sx * mx, c0y = rot[1] * sx * mx, c0z = rot[2] * sx * mx;
    const c1x = rot[4] * sy * my, c1y = rot[5] * sy * my, c1z = rot[6] * sy * my;
    const c2x = rot[8] * sz * mz, c2y = rot[9] * sz * mz, c2z = rot[10] * sz * mz;
    const offY = centerY * my;
    const tx = before.x - rot[4] * offY - frame.center.x;
    const ty = (before.elevation ?? 0) + centerY - rot[5] * offY - frame.center.y;
    const tz = before.z - rot[6] * offY - frame.center.z;

    const ux = frame.uAxis.x, uy = frame.uAxis.y, uz = frame.uAxis.z;
    const vx = frame.vAxis.x, vy = frame.vAxis.y, vz = frame.vAxis.z;
    const ax = frame.axis.x, ay = frame.axis.y, az = frame.axis.z;

    const a00 = ux * c0x + uy * c0y + uz * c0z;
    const a01 = ux * c1x + uy * c1y + uz * c1z;
    const a02 = ux * c2x + uy * c2y + uz * c2z;
    const a03 = ux * tx + uy * ty + uz * tz;

    const a10 = vx * c0x + vy * c0y + vz * c0z;
    const a11 = vx * c1x + vy * c1y + vz * c1z;
    const a12 = vx * c2x + vy * c2y + vz * c2z;
    const a13 = vx * tx + vy * ty + vz * tz;

    const a20 = ax * c0x + ay * c0y + az * c0z;
    const a21 = ax * c1x + ay * c1y + az * c1z;
    const a22 = ax * c2x + ay * c2y + az * c2z;
    const a23 = ax * tx + ay * ty + az * tz;

    const len = positions.length;
    for (let i = 0; i + 8 < len; i += 9) {
      const px0 = positions[i], py0 = positions[i + 1], pz0 = positions[i + 2];
      const px1 = positions[i + 3], py1 = positions[i + 4], pz1 = positions[i + 5];
      const px2 = positions[i + 6], py2 = positions[i + 7], pz2 = positions[i + 8];

      const at = a20 * px0 + a21 * py0 + a22 * pz0 + a23;
      const bt = a20 * px1 + a21 * py1 + a22 * pz1 + a23;
      const ct = a20 * px2 + a21 * py2 + a22 * pz2 + a23;
      const triMinT = at < bt ? (at < ct ? at : ct) : (bt < ct ? bt : ct);
      const triMaxT = at > bt ? (at > ct ? at : ct) : (bt > ct ? bt : ct);
      const ovMin = triMinT > tMin ? triMinT : tMin;
      const ovMax = triMaxT < tMax ? triMaxT : tMax;
      if (ovMax - ovMin <= MIN_AXIAL_OVERLAP) continue;

      const au = a00 * px0 + a01 * py0 + a02 * pz0 + a03;
      const av = a10 * px0 + a11 * py0 + a12 * pz0 + a13;
      const ra2 = au * au + av * av;
      if (ra2 < minR2 || ra2 > maxR2) continue;

      const bu = a00 * px1 + a01 * py1 + a02 * pz1 + a03;
      const bv = a10 * px1 + a11 * py1 + a12 * pz1 + a13;
      const rb2 = bu * bu + bv * bv;
      if (rb2 < minR2 || rb2 > maxR2) continue;

      const cu = a00 * px2 + a01 * py2 + a02 * pz2 + a03;
      const cv = a10 * px2 + a11 * py2 + a12 * pz2 + a13;
      const rc2 = cu * cu + cv * cv;
      if (rc2 < minR2 || rc2 > maxR2) continue;

      if (checkFace(au, av, at, bu, bv, bt, cu, cv, ct)) return true;
    }
    return false;
  }

  // Fallback for procedural shapes without an importedMesh (e.g. torus, polygon, shaped cylinder).
  let mesh = meshCache?.get(before);
  if (!mesh) {
    mesh = meshForShape(before);
    meshCache?.set(before, mesh);
  }
  const verts = mesh.vertices;
  const faces = mesh.faces;
  const cx = frame.center.x, cy = frame.center.y, cz = frame.center.z;
  const ux = frame.uAxis.x, uy = frame.uAxis.y, uz = frame.uAxis.z;
  const vx = frame.vAxis.x, vy = frame.vAxis.y, vz = frame.vAxis.z;
  const ax = frame.axis.x, ay = frame.axis.y, az = frame.axis.z;
  for (let i = 0; i < faces.length; i += 1) {
    const [ia, ib, ic] = faces[i];
    const va = verts[ia], vb = verts[ib], vc = verts[ic];
    const dax = va[0] - cx, day = va[1] - cy, daz = va[2] - cz;
    const dbx = vb[0] - cx, dby = vb[1] - cy, dbz = vb[2] - cz;
    const dcx = vc[0] - cx, dcy = vc[1] - cy, dcz = vc[2] - cz;

    const at = ax * dax + ay * day + az * daz;
    const bt = ax * dbx + ay * dby + az * dbz;
    const ct = ax * dcx + ay * dcy + az * dcz;
    const triMinT = at < bt ? (at < ct ? at : ct) : (bt < ct ? bt : ct);
    const triMaxT = at > bt ? (at > ct ? at : ct) : (bt > ct ? bt : ct);
    const ovMin = triMinT > tMin ? triMinT : tMin;
    const ovMax = triMaxT < tMax ? triMaxT : tMax;
    if (ovMax - ovMin <= MIN_AXIAL_OVERLAP) continue;

    const au = ux * dax + uy * day + uz * daz;
    const av = vx * dax + vy * day + vz * daz;
    const ra2 = au * au + av * av;
    if (ra2 < minR2 || ra2 > maxR2) continue;

    const bu = ux * dbx + uy * dby + uz * dbz;
    const bv = vx * dbx + vy * dby + vz * dbz;
    const rb2 = bu * bu + bv * bv;
    if (rb2 < minR2 || rb2 > maxR2) continue;

    const cu = ux * dcx + uy * dcy + uz * dcz;
    const cv = vx * dcx + vy * dcy + vz * dcz;
    const rc2 = cu * cu + cv * cv;
    if (rc2 < minR2 || rc2 > maxR2) continue;

    if (checkFace(au, av, at, bu, bv, bt, cu, cv, ct)) return true;
  }
  return false;
}

/**
 * Tests a non-exact sibling (hollowed mesh, filleted/chamfered body, sketch body, imported mesh,
 * or nested group) against `thread`. For a nested group that contains a thread of its own, inspects
 * its non-thread children instead of its cut mesh so the companion's own thread turns never pass
 * for a round wall.
 */
function matchingMeshCompanionScale(
  thread: WorkplaneShape,
  before: WorkplaneShape,
  after: WorkplaneShape | undefined,
  search: WallSearch,
  toThreadFrame?: THREE.Matrix4,
  meshCache?: Map<WorkplaneShape, ReturnType<typeof meshForShape>>,
): number | null {
  if (!after || before.hidden || before.kind === "thread" || shapeHasShapeDeform(before)) return null;
  // A hole is no ring, whatever solid parts it was made of.
  if (search === "ring" && before.hole) return null;
  const invFrame = toThreadFrame ? toThreadFrame.clone().invert() : undefined;
  const frame = threadAxisFrame(thread, search, invFrame);
  const scale = uniformCrossSectionScale(before, after, frame.uAxis, frame.vAxis);
  if (scale === null) return null;

  if (before.groupedShapes?.length && (!before.importedMesh || holdsThread(before.groupedShapes))) {
    const beforeChildren = restoreGroupedChildren(before);
    const afterChildren = restoreGroupedChildren(after);
    for (let i = 0; i < beforeChildren.length; i += 1) {
      const childBefore = beforeChildren[i];
      const childAfter = afterChildren[i];
      if (!childAfter || childBefore.hidden || childBefore.kind === "thread") continue;
      const exact = companionFromPart(childBefore, childAfter, -1);
      if (exact) {
        const exactInThreadFrame = toThreadFrame ? transformExactCompanion(exact, toThreadFrame) : exact;
        const exactScale = matchingExactCompanionScale(thread, exactInThreadFrame, search);
        if (exactScale !== null) return exactScale;
        continue;
      }
      const nestedScale = matchingMeshCompanionScale(thread, childBefore, childAfter, search, toThreadFrame, meshCache);
      if (nestedScale !== null) return nestedScale;
    }
    return null;
  }

  return meshHasRoundWall(before, frame, meshCache) ? scale : null;
}

/**
 * Tests whether `thread` (before resize) sits on a wall of an exact-kind `companion` (Discussion #3213):
 * coaxial, overlapping along the axis, with the companion's wall radius between the thread's
 * root and crest plus a small tolerance:
 * - Above crest (`tolHigh`): at most 0.5 mm (or half a thread depth for small threads) so printing
 *   clearance passes, while a wider boss or plate (e.g. an M6 hole in an 8+ mm cylinder) does not.
 * - Below root (`tolLow`): up to 2.5 mm (at least 0.5 mm, one thread depth, or 4% of crest radius)
 *   because outer threads are routinely placed over a slightly narrower cylinder (e.g. 90 mm under
 *   a 97 mm thread) to overlap cleanly without coplanar faces, while an inner bore (e.g. 80 mm) stays excluded.
 * With `search` "ring" the radius lies outside the crest instead, up to THIN_RING_RATIO, on the outside of a solid body.
 * Returns the matched wall's diameter scale factor, or null if this companion does not match.
 */
function matchingExactCompanionScale(
  thread: WorkplaneShape,
  companion: Extract<ThreadCompanion, { kind: "exact" }>,
  search: WallSearch,
): number | null {
  const bounds = threadWallBounds(thread);
  const tCenter = shapeCenter(thread);
  const tAxis = shapeAxis(thread);
  const dot = tAxis.dot(companion.axis);
  if (Math.abs(dot) < PARALLEL_AXIS_DOT) return null;

  const delta = companion.center.clone().sub(tCenter);
  const along = delta.dot(tAxis);
  const perp = delta.clone().addScaledVector(tAxis, -along).length();
  const { minRadius, maxRadius, axisTol } = threadRadialLimits(bounds, search);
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

  const cSign = dot >= 0 ? 1 : -1;
  const shareAt = (t: number) => companion.height > STRETCH_TOLERANCE
    ? Math.min(1, Math.max(0, 0.5 + ((t - along) * cSign) / companion.height))
    : 0.5;
  const shareMin = shareAt(overlapMin);
  const shareMax = shareAt(overlapMax);
  for (const wall of companion.walls) {
    if (search === "ring" && !wall.solidOutside) continue;
    let radius: number;
    if (wall.kind === "constant") {
      if (wall.span) {
        const shared = Math.min(wall.span[1], Math.max(shareMin, shareMax)) - Math.max(wall.span[0], Math.min(shareMin, shareMax));
        if (shared * companion.height <= MIN_AXIAL_OVERLAP) continue;
      }
      radius = wall.radius;
    } else {
      const radiusAt = (u: number) => wall.baseRadius + (wall.topRadius - wall.baseRadius) * u;
      radius = radiusAt(shareAt((overlapMin + overlapMax) / 2));
      // Thin all the way along the thread, not just where a pointed cone happens to pass by its size.
      if (search === "ring" && Math.max(radiusAt(shareMin), radiusAt(shareMax)) > maxRadius) continue;
    }
    if (radius >= minRadius && radius <= maxRadius) return wall.scale;
  }
  return null;
}

function matchingCompanionScale(
  thread: WorkplaneShape,
  companion: ThreadCompanion,
  search: WallSearch,
  meshCache?: Map<WorkplaneShape, ReturnType<typeof meshForShape>>,
): number | null {
  return companion.kind === "exact"
    ? matchingExactCompanionScale(thread, companion, search)
    : matchingMeshCompanionScale(thread, companion.before, companion.after, search, companion.toThreadFrame, meshCache);
}

function transformExactCompanion(
  entry: Extract<ThreadCompanion, { kind: "exact" }>,
  matrix: THREE.Matrix4,
): Extract<ThreadCompanion, { kind: "exact" }> {
  return {
    kind: "exact",
    sourceIndex: -1,
    center: entry.center.clone().applyMatrix4(matrix),
    axis: entry.axis.clone().transformDirection(matrix).normalize(),
    height: entry.height,
    walls: entry.walls,
  };
}

function collectCompanions(
  children: readonly WorkplaneShape[],
  restored: readonly WorkplaneShape[],
  outerCompanions?: readonly ThreadCompanion[],
): ThreadCompanion[] {
  const exact: ThreadCompanion[] = [];
  const mesh: ThreadCompanion[] = [];
  if (outerCompanions) {
    for (const entry of outerCompanions) {
      if (entry.kind === "exact") exact.push(entry);
      else mesh.push(entry);
    }
  }
  for (let index = 0; index < children.length; index += 1) {
    const before = children[index];
    const after = restored[index];
    if (!after || before.hidden || before.kind === "thread") continue;
    const exactCandidate = companionFromPart(before, after, index);
    if (exactCandidate) {
      exact.push(exactCandidate);
    } else if (!shapeHasShapeDeform(before)) {
      mesh.push({ kind: "mesh", sourceIndex: index, before, after });
    }
  }
  // Exact kinds always stay the first choice before falling back to mesh scanning.
  return [...exact, ...mesh];
}

/**
 * Builds the rigid transform mapping a point in the outer group's frame into the local unturned
 * frame of `inner` (matching `outerCompanionsForChild`).
 */
function outerToInnerMatrix(inner: WorkplaneShape): THREE.Matrix4 {
  const innerCenter = shapeCenter(inner);
  const invQuat = quaternionForShape(inner).invert();
  const mx = mirrorSign(inner.mirrorX);
  const my = mirrorSign(inner.mirrorY);
  const mz = mirrorSign(inner.mirrorZ);
  const translateToCenter = new THREE.Matrix4().makeTranslation(-innerCenter.x, -innerCenter.y, -innerCenter.z);
  const rotate = new THREE.Matrix4().makeRotationFromQuaternion(invQuat);
  const mirror = new THREE.Matrix4().makeScale(mx, my, mz);
  const translateToLocal = new THREE.Matrix4().makeTranslation(0, inner.height / 2, 0);
  return translateToLocal.multiply(mirror).multiply(rotate).multiply(translateToCenter);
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

  const toInner = outerToInnerMatrix(inner);
  return all.map((entry) => (
    entry.kind === "exact"
      ? transformExactCompanion(entry, toInner)
      : {
          kind: "mesh" as const,
          sourceIndex: -1,
          before: entry.before,
          after: entry.after,
          toThreadFrame: entry.toThreadFrame ? toInner.clone().multiply(entry.toThreadFrame) : toInner.clone(),
        }
  ));
}

/**
 * Adjusts each thread in `restored` against its `children` counterpart: a thread sitting on the wall
 * of a round companion whose diameter changed uniformly grows or shrinks in diameter with the resize
 * while keeping its pitch, profile, depth, clearances, hand, starts and chamfers as chosen (#3213). So does a
 * threaded hole cut straight into a thin solid ring, unless the group keeps its parts and this one kept its width;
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
  const meshCache = new Map<WorkplaneShape, ReturnType<typeof meshForShape>>();
  return restored.map((part, index) => {
    const original = children[index];
    if (part.kind !== "thread" || original?.kind !== "thread") return part;
    let matchedScale: number | null = null;
    // A wall at the thread itself always comes first; the outside of a thin ring only counts when there is none.
    const stretched = Math.abs(shapeWidth(part) - shapeWidth(original)) > STRETCH_TOLERANCE * Math.max(1, shapeWidth(original));
    const searches: WallSearch[] = original.hole && stretched ? ["wall", "ring"] : ["wall"];
    for (const search of searches) {
      for (const companion of companions) {
        if (companion.sourceIndex === index) continue;
        matchedScale = matchingCompanionScale(original, companion, search, meshCache);
        if (matchedScale !== null) break;
      }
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
