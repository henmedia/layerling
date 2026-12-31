/**
 * Mirrored painting (Discussion #3232): a stroke made in the view is laid on the other side of the body too, across the
 * middle of the body's box along its own axes - x across its width, y up its height, z along its depth - one of them or
 * several at once, as the paint and sculpt tools of other programs do it. With two axes on there are three more strokes
 * (each side and the corner across), with all three seven.
 *
 * The mirrored strokes are strokes like any (paint.ts): they are kept with the body in its own frame, so they turn,
 * move and stretch with it, and nothing tells them apart from one made by hand later. The mirror is the body's own:
 * turned, mirrored or scaled, the body is painted across the same middle of itself.
 *
 * A body need not be the same on both sides. A point of a stroke is mirrored and then put onto the surface nearest to
 * it that faces the mirrored way (within PAINT_MIRROR_TURN) and lies within reach (PAINT_MIRROR_REACH and a share of the
 * body's size): on a body that is nearly the same on both sides the paint lands where the eye expects it, and where the
 * other side has no such surface nothing is painted there.
 */
import * as THREE from "three";
import { normalizePaintStroke, PAINT_MIRROR_AXES, type PaintMirrorAxis, type PaintStroke, type PaintVec3 } from "@/lib/paint";
import { paintBodyMatrix, paintBodySurface } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

/** A mirrored point must lie this close to the surface, in mm and as a share of the body's size, to be put onto it. */
export const PAINT_MIRROR_REACH = 0.05;
export const PAINT_MIRROR_SHARE = 0.03;
/** ... and the surface there must face within this many degrees of the mirrored direction. */
export const PAINT_MIRROR_TURN = 60;

const AXIS_INDEX: Record<PaintMirrorAxis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

/** The axes given, each once and in the order x, y, z; anything else is left out. */
export function normalizePaintMirror(value: unknown): PaintMirrorAxis[] {
  if (!Array.isArray(value)) return [];
  return PAINT_MIRROR_AXES.filter((axis) => value.includes(axis));
}

/** The mirrors a stroke is laid across with these axes on: each axis alone and every combination of them. */
export function paintMirrorSets(axes: readonly PaintMirrorAxis[]): PaintMirrorAxis[][] {
  const own = PAINT_MIRROR_AXES.filter((axis) => axes.includes(axis));
  const sets: PaintMirrorAxis[][] = [];
  for (let mask = 1; mask < 1 << own.length; mask += 1) sets.push(own.filter((_, index) => mask & (1 << index)));
  return sets;
}

type Surface = NonNullable<ReturnType<typeof paintBodySurface>>;

/** The point of a body's surface nearest to `point` that faces within PAINT_MIRROR_TURN of `normal`, no further than `reach`; null where there is none. */
function surfaceNear(surface: Surface, point: THREE.Vector3, normal: THREE.Vector3 | null, reach: number): { point: THREE.Vector3; normal: THREE.Vector3 } | null {
  const limit = Math.cos(THREE.MathUtils.degToRad(PAINT_MIRROR_TURN));
  let best = reach;
  let found: { point: THREE.Vector3; normal: THREE.Vector3 } | null = null;
  const closest = new THREE.Vector3();
  const facing = new THREE.Vector3();
  surface.bvh.shapecast({
    intersectsBounds: (box) => box.distanceToPoint(point) <= best,
    intersectsTriangle: (triangle) => {
      triangle.getNormal(facing);
      if (facing.lengthSq() < 1e-12 || (normal && facing.dot(normal) < limit)) return false;
      const distance = triangle.closestPointToPoint(point, closest).distanceTo(point);
      if (distance <= best && (distance < best || !found)) {
        best = distance;
        found = { point: closest.clone(), normal: facing.clone() };
      }
      return false;
    },
  });
  return found;
}

/** What mirroring a body's strokes needs of it: its surface, the middle of its box and how far a mirrored point may lie from the surface. */
function mirrorOf(shape: WorkplaneShape) {
  const surface = paintBodySurface(shape);
  if (!surface) return null;
  const centre = surface.box.getCenter(new THREE.Vector3());
  const reach = PAINT_MIRROR_REACH + PAINT_MIRROR_SHARE * surface.box.getSize(new THREE.Vector3()).length();
  return { surface, centre, reach };
}

function mirroredPoint(point: THREE.Vector3, centre: THREE.Vector3, axes: readonly PaintMirrorAxis[]) {
  const out = point.clone();
  for (const axis of axes) out.setComponent(AXIS_INDEX[axis], 2 * centre.getComponent(AXIS_INDEX[axis]) - point.getComponent(AXIS_INDEX[axis]));
  return out;
}

function mirroredWay(way: THREE.Vector3, axes: readonly PaintMirrorAxis[]) {
  const out = way.clone();
  for (const axis of axes) out.setComponent(AXIS_INDEX[axis], -way.getComponent(AXIS_INDEX[axis]));
  return out;
}

const vector = (value: PaintVec3) => new THREE.Vector3(value[0], value[1], value[2]);

/**
 * A stroke laid across one mirror (`axes`: the axes of it, one or several): the strokes it becomes on the other side,
 * most often one; none where the other side has no surface for it, or where it would paint what the stroke itself paints
 * (a band level with the mirror); several for a brush line that finds the other side's surface only in stretches.
 */
function mirroredAcross(shape: WorkplaneShape, mirror: NonNullable<ReturnType<typeof mirrorOf>>, stroke: PaintStroke, axes: readonly PaintMirrorAxis[]): PaintStroke[] {
  const { surface, centre, reach } = mirror;
  const made = (raw: Record<string, unknown>) => {
    const next = normalizePaintStroke({ ...stroke, ...raw });
    return next ? [next] : [];
  };
  if (stroke.mode === "fill" || stroke.mode === "circle") {
    if (!stroke.point || !stroke.normal) return [];
    const point = mirroredPoint(vector(stroke.point), centre, axes);
    const normal = mirroredWay(vector(stroke.normal), axes);
    const on = surfaceNear(surface, point, normal, reach);
    if (!on) return [];
    // A fill starts from the face it lands on; a circle keeps the mirrored direction, so the two patches are each other's mirror.
    return made({ point: on.point.toArray(), normal: (stroke.mode === "fill" ? on.normal : normal).toArray() });
  }
  if (stroke.mode === "height") {
    if (!stroke.point || !stroke.normal) return [];
    const from = vector(stroke.point);
    const up = vector(stroke.normal).normalize();
    const point = mirroredPoint(from, centre, axes);
    const normal = mirroredWay(up, axes);
    // A band that the mirror lays onto itself is painted already.
    if (Math.abs(normal.dot(up)) > 1 - 1e-9 && Math.abs(point.clone().sub(from).dot(up)) < 1e-6) return [];
    return made({ point: point.toArray(), normal: normal.toArray() });
  }
  if (stroke.mode === "brush") {
    const path = stroke.path ?? [];
    const runs: Array<{ path: PaintVec3[]; normals: PaintVec3[]; diameters: number[] }> = [];
    let run: (typeof runs)[number] | null = null;
    path.forEach((entry, index) => {
      const normal = stroke.normals?.[index] ? mirroredWay(vector(stroke.normals[index]), axes) : null;
      const on = surfaceNear(surface, mirroredPoint(vector(entry), centre, axes), normal, reach);
      if (!on) {
        run = null;
        return;
      }
      if (!run) runs.push(run = { path: [], normals: [], diameters: [] });
      run.path.push(on.point.toArray());
      run.normals.push((normal ?? on.normal).toArray());
      run.diameters.push(stroke.diameters?.[index] ?? stroke.diameter ?? 0);
    });
    return runs.flatMap((entry) => made({ path: entry.path, normals: entry.normals, ...(stroke.diameters ? { diameters: entry.diameters } : {}) }));
  }
  if (stroke.mode === "lasso") {
    if (!stroke.origin || !stroke.right || !stroke.up || !stroke.forward || !stroke.outline) return [];
    // A mirror turns right into left: the shape is drawn the other way round across the view, which stays right-handed.
    const right = mirroredWay(vector(stroke.right), axes);
    const flipped = axes.length % 2 === 1;
    let seen: { path: PaintVec3[]; normals: PaintVec3[] } | null = null;
    if (stroke.path?.length) {
      // The surfaces other bodies left in sight: those that have their like on the other side.
      seen = { path: [], normals: [] };
      for (const [index, entry] of stroke.path.entries()) {
        const normal = stroke.normals?.[index] ? mirroredWay(vector(stroke.normals[index]), axes) : null;
        const on = surfaceNear(surface, mirroredPoint(vector(entry), centre, axes), normal, reach);
        if (!on) continue;
        seen.path.push(on.point.toArray());
        seen.normals.push((normal ?? on.normal).toArray());
      }
      if (!seen.path.length) return [];
    }
    return made({
      origin: mirroredPoint(vector(stroke.origin), centre, axes).toArray(),
      right: (flipped ? right.negate() : right).toArray(),
      up: mirroredWay(vector(stroke.up), axes).toArray(),
      forward: mirroredWay(vector(stroke.forward), axes).toArray(),
      outline: flipped ? stroke.outline.map(([x, y]) => [-x, y]).reverse() : stroke.outline,
      ...(seen ?? {}),
    });
  }
  if (stroke.mode === "smooth" && stroke.path?.length) {
    // The brush that smooths goes where the mirror puts it: it only says where, and needs no surface under it.
    return made({ path: stroke.path.map((entry) => mirroredPoint(vector(entry), centre, axes).toArray()) });
  }
  return [];
}

/**
 * The strokes a stroke of the body becomes across the mirrors of `axes` (the stroke itself is not among them), in the
 * order of paintMirrorSets. None for a stroke that names no place (fill gaps, smoothing every border, faces read from a file).
 */
export function mirroredPaintStrokes(shape: WorkplaneShape, stroke: PaintStroke | null, axes: readonly PaintMirrorAxis[]): PaintStroke[] {
  if (!stroke || !axes.length) return [];
  let mirror: ReturnType<typeof mirrorOf>;
  try {
    mirror = mirrorOf(shape);
  } catch {
    return [];
  }
  if (!mirror) return [];
  const seen = new Set([sameStrokeKey(stroke)]);
  return paintMirrorSets(axes).flatMap((set) => mirroredAcross(shape, mirror, stroke, set)).filter((entry) => {
    // A stroke on the mirror itself is its own mirror image: it is not laid twice.
    const key = sameStrokeKey(entry);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * What two strokes have in common when they paint the same: all they are made of. A band is the room between two
 * levels, wherever on them its point lies and whichever way up its direction is said: mirrored left to right it is the
 * band it was, though its point went to the other side.
 */
function sameStrokeKey(stroke: PaintStroke) {
  if (stroke.mode !== "height" || !stroke.point || !stroke.normal) return JSON.stringify(stroke);
  const up = vector(stroke.normal).normalize();
  // The direction said one way round: its first part that is not nothing counts upwards.
  const first = [up.x, up.y, up.z].find((part) => Math.abs(part) > 1e-9) ?? 1;
  if (first < 0) up.negate();
  const level = vector(stroke.point).dot(up);
  const round = (value: number) => Math.round(value * 1e4) / 1e4 + 0;
  return JSON.stringify(["height", stroke.color ?? null, stroke.size, stroke.band, round(up.x), round(up.y), round(up.z), round(level)]);
}

/** A mirror of a body as the view draws it: a flat square, one unit across, lying in x and y, is taken by `matrix` to the mirror in the world. */
export type PaintMirrorPlane = { axis: PaintMirrorAxis; matrix: THREE.Matrix4 };

/** The mirrors of a body for these axes, each a little larger than the body's box, where the body stands in the world. */
export function paintMirrorPlanes(shape: WorkplaneShape, axes: readonly PaintMirrorAxis[]): PaintMirrorPlane[] {
  if (!axes.length) return [];
  let mirror: ReturnType<typeof mirrorOf>;
  try {
    mirror = mirrorOf(shape);
  } catch {
    return [];
  }
  if (!mirror) return [];
  const size = mirror.surface.box.getSize(new THREE.Vector3());
  const world = paintBodyMatrix(shape);
  const grow = 1.12;
  return PAINT_MIRROR_AXES.filter((axis) => axes.includes(axis)).map((axis) => {
    // The square's own x and y along the two other axes of the body, its normal along the mirror's axis.
    const [u, v] = axis === "x" ? [2, 1] : axis === "y" ? [0, 2] : [0, 1];
    const basis = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    basis[0].setComponent(u, Math.max(1e-6, size.getComponent(u)) * grow);
    basis[1].setComponent(v, Math.max(1e-6, size.getComponent(v)) * grow);
    basis[2].setComponent(AXIS_INDEX[axis], 1);
    const local = new THREE.Matrix4().makeBasis(basis[0], basis[1], basis[2]).setPosition(mirror.centre);
    return { axis, matrix: world.clone().multiply(local) };
  });
}

/**
 * Where a point of a body's surface (`point` and the surface's `normal` there, in the world) is painted too with these
 * axes on: the mirrored points in the world, each on the surface it would be painted on. A mirror that finds no surface
 * gives no point.
 */
export function paintMirrorPoints(shape: WorkplaneShape, point: THREE.Vector3Like, normal: THREE.Vector3Like, axes: readonly PaintMirrorAxis[]): THREE.Vector3[] {
  if (!axes.length) return [];
  let mirror: ReturnType<typeof mirrorOf>;
  try {
    mirror = mirrorOf(shape);
  } catch {
    return [];
  }
  if (!mirror) return [];
  const world = paintBodyMatrix(shape);
  const inverse = world.clone().invert();
  const local = new THREE.Vector3(point.x, point.y, point.z).applyMatrix4(inverse);
  const way = new THREE.Vector3(normal.x, normal.y, normal.z).transformDirection(inverse);
  const points: THREE.Vector3[] = [];
  for (const set of paintMirrorSets(axes)) {
    const on = surfaceNear(mirror.surface, mirroredPoint(local, mirror.centre, set), mirroredWay(way, set), mirror.reach);
    if (on && on.point.distanceTo(local) > 1e-6) points.push(on.point.applyMatrix4(world));
  }
  return points;
}
