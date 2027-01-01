import * as THREE from "three";
import { forEachShapeWorldPoint } from "@/lib/editorMeshCore";
import { quaternionForShape, rotatedGeometryShapePatch } from "@/lib/geometryRotation";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { madeToKeep, manifoldRevision } from "@/lib/manifoldHandle";
import { placementWorkplaneFromSurface, placementWorkplaneQuaternion, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { fontChangeCount, textFontsLoaded } from "@/lib/textFonts";
import { cleanNearZero, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type Vec = { x: number; y: number; z: number };
type CarryExtent = { up: number; upMax: number; uMin: number; uMax: number; vMin: number; vMax: number };
type NormalSpan = { min: number; max: number };

const carryExtentCache = new WeakMap<WorkplaneShape, Map<string, CarryExtent>>();
const rotatedNormalSpanCache = new WeakMap<WorkplaneShape, Map<string, NormalSpan>>();
const MAX_CACHE_ENTRIES = 16;

function visitRealOrFramePoints(shape: WorkplaneShape, visit: (x: number, y: number, z: number) => void) {
  let any = false;
  try {
    madeToKeep(() => forEachShapeWorldPoint(shape, (x, y, z) => {
      any = true;
      visit(x, y, z);
    }));
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    any = false;
  }
  if (!any) {
    frameCorners(shape).forEach((corner) => visit(corner.x, corner.y, corner.z));
  }
}

function shapeExtentInBasis(shape: WorkplaneShape, up: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3): CarryExtent {
  const key = `${manifoldRevision()}|${textFontsLoaded() ? 1 : 0}|${fontChangeCount()}|${up.x.toFixed(6)},${up.y.toFixed(6)},${up.z.toFixed(6)}|${u.x.toFixed(6)},${u.y.toFixed(6)},${u.z.toFixed(6)}`;
  let byKey = carryExtentCache.get(shape);
  const cached = byKey?.get(key);
  if (cached) return cached;
  const extent: CarryExtent = { up: Infinity, upMax: -Infinity, uMin: Infinity, uMax: -Infinity, vMin: Infinity, vMax: -Infinity };
  visitRealOrFramePoints(shape, (x, y, z) => {
    const a = x * up.x + y * up.y + z * up.z;
    const b = x * u.x + y * u.y + z * u.z;
    const c = x * v.x + y * v.y + z * v.z;
    if (a < extent.up) extent.up = a;
    if (a > extent.upMax) extent.upMax = a;
    if (b < extent.uMin) extent.uMin = b;
    if (b > extent.uMax) extent.uMax = b;
    if (c < extent.vMin) extent.vMin = c;
    if (c > extent.vMax) extent.vMax = c;
  });
  if (!byKey) {
    byKey = new Map();
    carryExtentCache.set(shape, byKey);
  }
  if (byKey.size >= MAX_CACHE_ENTRIES) byKey.clear();
  byKey.set(key, extent);
  return extent;
}

function rotatedShapeNormalSpan(
  original: WorkplaneShape,
  rotated: Partial<WorkplaneShape>,
  x: number,
  z: number,
  elevation: number,
  faceUp: THREE.Vector3,
): NormalSpan {
  const rx = rotated.rotationX ?? original.rotationX ?? 0;
  const ry = rotated.rotation ?? original.rotation;
  const rz = rotated.rotationZ ?? original.rotationZ ?? 0;
  const key = `${manifoldRevision()}|${textFontsLoaded() ? 1 : 0}|${fontChangeCount()}|${rx},${ry},${rz}|${faceUp.x.toFixed(6)},${faceUp.y.toFixed(6)},${faceUp.z.toFixed(6)}`;
  let byKey = rotatedNormalSpanCache.get(original);
  let base = byKey?.get(key);
  if (!base) {
    const atOrigin: WorkplaneShape = { ...original, ...rotated, x: 0, z: 0, elevation: 0 };
    let min = Infinity;
    let max = -Infinity;
    visitRealOrFramePoints(atOrigin, (px, py, pz) => {
      const h = px * faceUp.x + py * faceUp.y + pz * faceUp.z;
      if (h < min) min = h;
      if (h > max) max = h;
    });
    base = { min, max };
    if (!byKey) {
      byKey = new Map();
      rotatedNormalSpanCache.set(original, byKey);
    }
    if (byKey.size >= MAX_CACHE_ENTRIES) byKey.clear();
    byKey.set(key, base);
  }
  const offset = x * faceUp.x + elevation * faceUp.y + z * faceUp.z;
  return { min: base.min + offset, max: base.max + offset };
}

/**
 * the usual Cruise for parts already placed (#195): the selection is set down on a face - its
 * underside (the bottom of the leading part, as that part stands) turned onto the face and its
 * foot, the middle of that underside, on the point. The leading part lines up with the face as a
 * new shape dropped there would, keeping only its own turn about its up axis - so its edges run
 * along the face's edges instead of standing askew after a shortest turn. Only the angles and
 * the place of each part change: nothing is baked.
 *
 * A lead turned upside down on purpose, such as a lid flipped to print on its top (Discussion
 * #2388), stays upside down: its top, which now faces down, is the side that goes onto the face.
 * A part that is only tilted or lies on its side still stands upright again, as before.
 */
export function carriedOntoFace(
  shapes: readonly WorkplaneShape[],
  ids: readonly string[],
  /** `on`: the body the face belongs to, where no workplane on it says which way it lies. */
  target: { point: Vec; normal: Vec; workplane?: PlacementWorkplane; on?: WorkplaneShape },
  leadId?: string,
  /** Sunk into the face: the top of the selection, as it stands, on the point, so the parts go below it (#940). */
  sunk = false,
): Map<string, Partial<WorkplaneShape>> {
  const moving = shapes.filter((shape) => ids.includes(shape.id) && !shape.locked);
  const patches = new Map<string, Partial<WorkplaneShape>>();
  if (!moving.length) return patches;
  // A hidden part of the selection comes along, but what is seen is what is set down.
  const shown = moving.filter((shape) => !shape.hidden);
  const measured = new Set((shown.length ? shown : moving).map((shape) => shape.id));
  const led = leadId !== undefined && measured.has(leadId) ? leadId : ids.find((id) => measured.has(id));
  const lead = moving.find((shape) => shape.id === led) ?? moving[0];
  // The lead as it would stand before its resting turn: a roof's "up" is its corner, not its polygon axis (#1956).
  const standing = quaternionForShape(lead).multiply(restingTurn(lead).invert());
  // The way the face's frame points: a part resting on a face has its own up axis along it.
  const faceFrame = target.workplane ? placementWorkplaneQuaternion(target.workplane) : frameFacing(target.normal, target.on);
  const faceUp = new THREE.Vector3(0, 1, 0).applyQuaternion(faceFrame).normalize();
  const standingUp = new THREE.Vector3(0, 1, 0).applyQuaternion(standing).normalize();
  // Upside down on purpose: the frame is counted from the top, turned half about the part's own X axis. Only on a face
  // that is level or leans at most 45 degrees from level: on a steeper wall or an underside a part rests on its
  // underside, so carrying it again turns it over no more (repeat carries stay put). A part already lying top-down
  // on such a slope counts as flipped too, because its up axis is then only 45 degrees from straight down.
  const flipped = faceUp.y >= Math.SQRT1_2 - 1e-6 && (upsideDown(standing) || standingUp.dot(faceUp) < -1 + 1e-3);
  const leadTurn = flipped ? standing.multiply(HALF_TURN_X) : standing;
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(leadTurn).normalize();
  // The lead's own spin about its up axis, measured against the frame a face facing `up` has.
  const spin = frameFacing(up).invert().multiply(leadTurn);
  const wanted = faceFrame.clone().multiply(spin);
  const turn = wanted.multiply(leadTurn.clone().invert()).normalize();
  const turned = Math.abs(Math.abs(turn.w) - 1) > 1e-12;

  // The foot: the lowest level of the selection's real triangles along `up`, in the middle of what it covers there.
  const side = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(up, side).normalize();
  const v = new THREE.Vector3().crossVectors(up, u).normalize();
  const low: CarryExtent = { up: Infinity, upMax: -Infinity, uMin: Infinity, uMax: -Infinity, vMin: Infinity, vMax: -Infinity };
  moving.forEach((shape) => {
    if (!measured.has(shape.id)) return;
    const ext = shapeExtentInBasis(shape, up, u, v);
    if (ext.up < low.up) low.up = ext.up;
    if (ext.upMax > low.upMax) low.upMax = ext.upMax;
    if (ext.uMin < low.uMin) low.uMin = ext.uMin;
    if (ext.uMax > low.uMax) low.uMax = ext.uMax;
    if (ext.vMin < low.vMin) low.vMin = ext.vMin;
    if (ext.vMax > low.vMax) low.vMax = ext.vMax;
  });
  const foot = up.clone().multiplyScalar(sunk ? low.upMax : low.up)
    .addScaledVector(u, (low.uMin + low.uMax) / 2)
    .addScaledVector(v, (low.vMin + low.vMax) / 2);
  const shift = new THREE.Vector3(target.point.x, target.point.y, target.point.z).sub(foot);

  const placed = moving.map((shape) => {
    const rotated: Partial<WorkplaneShape> = turned ? rotatedGeometryShapePatch(shape, turn, foot) : {};
    return {
      shape,
      rotated,
      x: (rotated.x ?? shape.x) + shift.x,
      z: (rotated.z ?? shape.z) + shift.z,
      elevation: (rotated.elevation ?? shape.elevation ?? 0) + shift.y,
    };
  });

  // After angle rounding (0.01°), re-seat the selection along the face normal so the real triangles touch the plane.
  let actualExtreme = sunk ? -Infinity : Infinity;
  placed.forEach(({ shape, rotated, x, z, elevation }) => {
    if (!measured.has(shape.id)) return;
    const span = rotatedShapeNormalSpan(shape, rotated, x, z, elevation, faceUp);
    actualExtreme = sunk ? Math.max(actualExtreme, span.max) : Math.min(actualExtreme, span.min);
  });
  const targetPlane = target.point.x * faceUp.x + target.point.y * faceUp.y + target.point.z * faceUp.z;
  const normalFix = Number.isFinite(actualExtreme) ? targetPlane - actualExtreme : 0;

  placed.forEach(({ shape, rotated, x, z, elevation }) => {
    patches.set(shape.id, {
      ...rotated,
      x: cleanNearZero(x + faceUp.x * normalFix, 1e-6),
      z: cleanNearZero(z + faceUp.z * normalFix, 1e-6),
      elevation: cleanNearZero(elevation + faceUp.y * normalFix, 1e-6),
    });
  });
  return patches;
}

const HALF_TURN_X = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);

/**
 * Whether a part stands upside down: its own up axis points closer to straight down than to the side
 * (more than 135 degrees from up). A part on its side, as it lies after being set on a wall, is not.
 */
export function upsideDown(turn: THREE.Quaternion) {
  return new THREE.Vector3(0, 1, 0).applyQuaternion(turn).y < -Math.SQRT1_2 - 1e-6;
}

/**
 * The turn about its own X axis a part rests in when it is put in (libraryAssetTurnX): the roof (#1931) is a
 * three-sided polygon laid on one flat side, so carried onto a face it lies down again instead of standing on
 * its triangle (#1956). Every other part stands as it is made.
 */
function restingTurn(shape: WorkplaneShape) {
  return shape.kind === "polygon" && shape.polygonRoof
    ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(270))
    : new THREE.Quaternion();
}

/**
 * The frame a face pointing along `normal` gets when nothing else decides it: on a lying face
 * x along the plate's x, on a standing or sloped one x level and "up" up the slope - the same
 * rules the workplane follows on a face, so a part carried from face to face keeps its edges in line. On a lying face of
 * the body `on`, x runs along that body, as the view has it for the face under the pointer (pickPlacementSurface).
 */
function frameFacing(normal: Vec, on?: WorkplaneShape) {
  const origin = { x: 0, y: 0, z: 0 };
  const n = new THREE.Vector3(normal.x, normal.y, normal.z).normalize();
  if (on && Math.abs(n.y) > 0.999) {
    const along = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternionForShape(on)).projectOnPlane(n);
    if (along.lengthSq() < 1e-8) along.set(0, 0, 1).applyQuaternion(quaternionForShape(on)).projectOnPlane(n);
    if (along.x < 0) along.negate();
    return placementWorkplaneQuaternion(placementWorkplaneFromSurface(origin, n, along));
  }
  return placementWorkplaneQuaternion(faceFrameWorkplane(origin, normal));
}

/** The workplane frame a face pointing along `normal` gets (see frameFacing), with its origin at `origin`. */
export function faceFrameWorkplane(origin: Vec, normal: Vec): PlacementWorkplane {
  const n = new THREE.Vector3(normal.x, normal.y, normal.z).normalize();
  const level = new THREE.Vector3(1, 0, 0).projectOnPlane(n);
  if (level.lengthSq() < 1e-8) level.set(0, 0, 1).projectOnPlane(n);
  return placementWorkplaneFromSurface(origin, n, level, false, true);
}

/** The eight corners of a part's frame in the world, as the view places it. */
function frameCorners(shape: WorkplaneShape) {
  const hw = shapeWidth(shape) / 2;
  const hh = shape.height / 2;
  const hd = shapeDepth(shape) / 2;
  const center = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + hh, shape.z);
  const rotation = quaternionForShape(shape);
  const corners: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    corners.push(new THREE.Vector3(sx * hw, sy * hh, sz * hd).applyQuaternion(rotation).add(center));
  }
  return corners;
}
