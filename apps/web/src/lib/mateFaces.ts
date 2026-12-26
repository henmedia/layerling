import * as THREE from "three";
import { quaternionForShape, rotatedGeometryShapePatch } from "@/lib/geometryRotation";
import { joinedOverEdges } from "@/lib/rotationPivot";
import type { RoundFaceAxis } from "@/lib/roundFaceAxis";
import { convexHull } from "@/lib/screenHull";
import { canonicalizeShape, cleanNearZero } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type Vec = { x: number; y: number; z: number };

/**
 * A face clicked for "Align faces": the body, its outward normal and a point
 * on it, in world space. A round face (a hole, a pin) also brings its axis.
 */
export type FacePick = { shapeId: string; normal: Vec; point: Vec; axis?: RoundFaceAxis | null };

/**
 * How the moved face meets the other: "against" puts them face to face (back
 * to back, touching), "flush" lays them in one plane, side by side, and
 * "concentric" puts two round faces on one axis (#794). "point" moves the body
 * so a point on it - a corner, a spot on an edge, the centre of a round edge
 * or a reference point - lands on a point of another body (Discussion #1491).
 */
export type MateMode = "against" | "flush" | "concentric" | "point";

/**
 * A point clicked for "Point to point": the body it lies on, or null for a
 * reference point, and where it is in world space.
 */
export type PointPick = { shapeId: string | null; point: Vec };

/**
 * The axes "Point to point" moves along, named as the editor shows them: X and
 * Y across the plate, Z up. Only X and Y on puts one point straight above or
 * below the other.
 */
export type MateAxes = { x: boolean; y: boolean; z: boolean };

export const ALL_MATE_AXES: MateAxes = { x: true, y: true, z: true };

/**
 * Whether a body a spot was picked on is another by now (`prints`: each body as it was when picked, `printNow`: as it is,
 * null when gone): the spots are places in the world, so on a moved body they lie where it was (Audit gp35-27).
 */
export function matePicksMoved(
  tool: { sourceId: string; source: FacePick | null; target: FacePick | null; sourcePoint: PointPick | null; targetPoint: PointPick | null; pivot: Vec | null; prints?: Record<string, string> },
  printNow: (id: string) => string | null,
) {
  const picked = [tool.source?.shapeId, tool.target?.shapeId, tool.sourcePoint?.shapeId, tool.targetPoint?.shapeId, tool.pivot ? tool.sourceId : null];
  return picked.some((id) => {
    const print = id ? tool.prints?.[id] : undefined;
    const now = id && print !== undefined ? printNow(id) : null;
    return now !== null && now !== print;
  });
}

/**
 * How far "Point to point" moves the body, in world space: the step from the
 * source point to the target point, along the axes switched on only. The
 * editor's Y runs along world z and its Z along world y, the height.
 */
export function pointMotion(source: Vec, target: Vec, axes: MateAxes) {
  return new THREE.Vector3(
    axes.x ? target.x - source.x : 0,
    axes.z ? target.y - source.y : 0,
    axes.y ? target.z - source.z : 0,
  );
}

const vector = (value: Vec) => new THREE.Vector3(value.x, value.y, value.z);

/**
 * The shortest turn that points `from` along `to`. Opposite directions are
 * turned over about an axis across them.
 */
export function shortestTurn(from: Vec, to: Vec): THREE.Quaternion {
  const a = vector(from).normalize();
  const b = vector(to).normalize();
  if (a.dot(b) < -1 + 1e-9) {
    const helper = Math.abs(a.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    return new THREE.Quaternion().setFromAxisAngle(helper.cross(a).normalize(), Math.PI);
  }
  return new THREE.Quaternion().setFromUnitVectors(a, b);
}

/** Triangles whose normal strays further than this from the picked face's belong to another face. */
const FACE_NORMAL_COS = Math.cos(THREE.MathUtils.degToRad(1));
/** How far, in mm, a corner of the face may lie off its plane. */
const FACE_PLANE_TOLERANCE = 0.02;

/**
 * The middle of the flat face of a mesh that a point lies on, for "Centre the faces" (Discussion #2168): the
 * triangles of that plane joined to the one nearest the point, and the centre of area of the convex outline
 * round their corners. Holes in the face and the way it is cut into triangles do not move the middle; a face
 * apart from it in the same plane, a second foot, is not counted. Null when no triangle lies there.
 */
export function faceCentre(
  vertices: ReadonlyArray<readonly [number, number, number]>,
  faces: ReadonlyArray<readonly [number, number, number]>,
  point: Vec,
  normal: Vec,
): THREE.Vector3 | null {
  const along = vector(normal).normalize();
  const at = vector(point);
  const level = at.dot(along);
  const corner = (index: number) => new THREE.Vector3(...(vertices[index] as [number, number, number]));
  // Asked of every triangle of the body, so with plain numbers: only those in the plane get corners made for them.
  const offPlane = (index: number) => {
    const vertex = vertices[index];
    return Math.abs(vertex[0] * along.x + vertex[1] * along.y + vertex[2] * along.z - level) > FACE_PLANE_TOLERANCE;
  };
  const flat: Array<{ corners: THREE.Vector3[]; keys: string[] }> = [];
  let seed = -1;
  let nearest = Number.POSITIVE_INFINITY;
  const triangle = new THREE.Triangle();
  for (const face of faces) {
    if (offPlane(face[0]) || offPlane(face[1]) || offPlane(face[2])) continue;
    const corners = face.map(corner);
    triangle.set(corners[0], corners[1], corners[2]);
    if (triangle.getNormal(new THREE.Vector3()).dot(along) < FACE_NORMAL_COS) continue;
    const distance = triangle.closestPointToPoint(at, new THREE.Vector3()).distanceTo(at);
    if (distance < nearest) {
      nearest = distance;
      seed = flat.length;
    }
    // Corners are told apart by where they are: a mesh may give each triangle corners of its own.
    flat.push({ corners, keys: corners.map((entry) => `${Math.round(entry.x * 1000)},${Math.round(entry.y * 1000)},${Math.round(entry.z * 1000)}`) });
  }
  // The click lies on the face it names; a face that is not in the mesh (a hole of a bundle) has none to take the middle of.
  if (seed < 0 || nearest > FACE_PLANE_TOLERANCE * 2.5) return null;
  // Joined along a side, two corners in common, or along the stretch of one that a corner of the other splits (#2173):
  // two faces of the plane that only meet in a corner stay two faces.
  const ids = new Map<string, number>();
  const coords: number[] = [];
  const cornersOf = flat.flatMap((entry) => entry.keys.map((key, at) => {
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
      coords.push(entry.corners[at].x, entry.corners[at].y, entry.corners[at].z);
    }
    return id;
  }));
  const faceOf = joinedOverEdges(cornersOf, coords, [along.x, along.y, along.z], FACE_PLANE_TOLERANCE);
  const seen = new Set<string>();
  const outline: THREE.Vector3[] = [];
  flat.forEach((entry, index) => {
    if (faceOf[index] !== faceOf[seed]) return;
    entry.keys.forEach((key, at) => {
      if (seen.has(key)) return;
      seen.add(key);
      outline.push(entry.corners[at]);
    });
  });
  const helper = Math.abs(along.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = helper.cross(along).normalize();
  const v = new THREE.Vector3().crossVectors(along, u);
  const origin = outline[0];
  const hull = convexHull(outline.map((entry) => ({ x: entry.clone().sub(origin).dot(u), y: entry.clone().sub(origin).dot(v) })));
  let area = 0;
  let cx = 0;
  let cy = 0;
  hull.forEach((a, index) => {
    const b = hull[(index + 1) % hull.length];
    const piece = a.x * b.y - b.x * a.y;
    area += piece;
    cx += (a.x + b.x) * piece;
    cy += (a.y + b.y) * piece;
  });
  if (Math.abs(area) < 1e-9) return null;
  const middle = origin.clone().addScaledVector(u, cx / (3 * area)).addScaledVector(v, cy / (3 * area));
  // Onto the face's plane, off which the first corner may lie by a hair.
  return middle.addScaledVector(along, level - middle.dot(along));
}

/** Whether `from` points straight against `to`, so the shortest turn between them is a half turn. */
function source_pointsAgainst(from: Vec, to: Vec) {
  // Within a degree, as faces are told apart: the angles a body keeps are rounded, which leaves opposite normals a hair off.
  return vector(from).normalize().dot(vector(to).normalize()) < -FACE_NORMAL_COS;
}

/** Whether Align faces turns the body right over to meet the faces: they point the same way for "face to face", against each other for "flush". */
export function mateTurnsOver(source: Pick<FacePick, "normal">, target: Pick<FacePick, "normal">, mode: MateMode) {
  const targetNormal = vector(target.normal).normalize();
  return source_pointsAgainst(source.normal, mode === "against" ? targetNormal.clone().negate() : targetNormal);
}

/**
 * Moves the body of `source` so its face meets the face of `target`: first the
 * shortest turn about the clicked point that makes the faces parallel (none if
 * they already are), then a slide along the target face's normal only, so the
 * body keeps its place sideways. `gap` leaves that much room between the two
 * planes, measured out of the target face. With `centres`, the middles of the
 * two faces, it also slides sideways until they lie over each other.
 */
export function mateMotion(source: Omit<FacePick, "shapeId">, target: Omit<FacePick, "shapeId">, mode: MateMode, gap = 0, centres: { source: Vec; target: Vec } | null = null, turnOverAbout: Vec | null = null) {
  const targetNormal = vector(target.normal).normalize();
  const wanted = mode === "against" ? targetNormal.clone().negate() : targetNormal.clone();
  const rotation = shortestTurn(source.normal, wanted);
  const turned = Math.abs(rotation.w) < 1 - 1e-12;
  // The turn is about the clicked point, so that point stays where it is. A body turned right over, its face pointing
  // the same way as the other's (a hole to drop onto the bottom of a hub), turns about the middle of its face when that
  // is known: about a click near the rim it jumped to the rim (Discussion #2616).
  const pivot = vector(turned && turnOverAbout && source_pointsAgainst(source.normal, wanted) ? turnOverAbout : source.point);
  const distance = vector(target.point).dot(targetNormal) + gap - pivot.dot(targetNormal);
  const translation = targetNormal.clone().multiplyScalar(distance);
  if (centres) {
    const landed = (turned ? turnedAbout(centres.source, rotation, pivot) : vector(centres.source)).add(translation);
    const sideways = vector(centres.target).sub(landed);
    translation.add(sideways.addScaledVector(targetNormal, -sideways.dot(targetNormal)));
  }
  return { rotation: turned ? rotation : null, pivot, translation };
}

/**
 * Moves the body of `source` so its round face shares the axis of the round
 * face of `target` - a hole over a hole, a pin into a hole: the shortest turn
 * about the source axis's point that makes the axes parallel (either way
 * round, so a body never flips over), then a slide straight across onto the
 * target axis. The body keeps its depth along the axis.
 */
export function concentricMotion(source: Pick<RoundFaceAxis, "point" | "direction">, target: Pick<RoundFaceAxis, "point" | "direction">) {
  const targetDirection = vector(target.direction).normalize();
  const sourceDirection = vector(source.direction).normalize();
  const wanted = sourceDirection.dot(targetDirection) < 0 ? targetDirection.clone().negate() : targetDirection;
  const rotation = shortestTurn(sourceDirection, wanted);
  const turned = Math.abs(rotation.w) < 1 - 1e-12;
  const pivot = vector(source.point);
  const offset = vector(target.point).sub(pivot);
  const translation = offset.addScaledVector(targetDirection, -offset.dot(targetDirection));
  return { rotation: turned ? rotation : null, pivot, translation };
}

/** Closer than this to the pivot or the axis, a point gives no direction to turn by. */
const POINT_TURN_MIN_DISTANCE = 1e-4;

/**
 * "Point to point", second pair (Discussion #1491): the first point already
 * lies where it should, at `pivot`. The body turns about it - the shortest
 * turn - so the line from the pivot through `source` runs through `target`.
 * Null when either point lies on the pivot and gives no direction.
 */
export function pointTurnAboutPivot(pivot: Vec, source: Vec, target: Vec): THREE.Quaternion | null {
  const from = vector(source).sub(vector(pivot));
  const to = vector(target).sub(vector(pivot));
  if (from.length() < POINT_TURN_MIN_DISTANCE || to.length() < POINT_TURN_MIN_DISTANCE) return null;
  return shortestTurn(from, to);
}

/**
 * "Point to point", third pair: the first two pairs fixed a line, from `pivot`
 * towards `axisPoint`. The body turns about that line only, so `source` comes
 * into the plane through the line and `target` - on the same side. Null when
 * either point lies on the line.
 */
export function pointTurnAboutAxis(pivot: Vec, axisPoint: Vec, source: Vec, target: Vec): THREE.Quaternion | null {
  const origin = vector(pivot);
  const axis = vector(axisPoint).sub(origin);
  if (axis.length() < POINT_TURN_MIN_DISTANCE) return null;
  axis.normalize();
  const across = (value: Vec) => {
    const offset = vector(value).sub(origin);
    return offset.addScaledVector(axis, -offset.dot(axis));
  };
  const from = across(source);
  const to = across(target);
  if (from.length() < POINT_TURN_MIN_DISTANCE || to.length() < POINT_TURN_MIN_DISTANCE) return null;
  from.normalize();
  to.normalize();
  const angle = Math.atan2(new THREE.Vector3().crossVectors(from, to).dot(axis), from.dot(to));
  return new THREE.Quaternion().setFromAxisAngle(axis, angle);
}

/** Where a point lands when the body turns by `rotation` about `pivot`. */
export function turnedAbout(point: Vec, rotation: THREE.Quaternion, pivot: Vec): THREE.Vector3 {
  const origin = vector(pivot);
  return vector(point).sub(origin).applyQuaternion(rotation).add(origin);
}

/**
 * Applies a face or concentric mate motion to `shape`: turns it by the shortest rotation, then
 * recomputes the final translation from the actual rounded Euler angles of the turned body so
 * the mated face centre / picked point (or cylinder axis) lands on the target within sub-micron
 * precision instead of drifting from 0.01° angle rounding or 0.005 mm near-zero snapping.
 */
export function applyMateFaceMotion(
  shape: WorkplaneShape,
  source: FacePick,
  target: FacePick,
  mode: MateMode,
  gap = 0,
  centres: { source: Vec; target: Vec } | null = null,
  turnOverAbout: Vec | null = null,
): WorkplaneShape {
  if (mode === "concentric" && (!source.axis || !target.axis)) return shape;
  const motion = mode === "concentric" && source.axis && target.axis
    ? concentricMotion(source.axis, target.axis)
    : mateMotion(source, target, mode, gap, centres, turnOverAbout);
  const turned = motion.rotation
    ? canonicalizeShape({ ...shape, ...rotatedGeometryShapePatch(shape, motion.rotation, motion.pivot) })
    : shape;
  let translation = motion.translation;
  if (motion.rotation) {
    const c0 = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
    const c1 = new THREE.Vector3(turned.x, (turned.elevation ?? 0) + turned.height / 2, turned.z);
    const actualTurn = quaternionForShape(turned).multiply(quaternionForShape(shape).invert());
    const landedOf = (point: Vec) => vector(point).sub(c0).applyQuaternion(actualTurn).add(c1);
    if (mode === "concentric" && source.axis && target.axis) {
      const targetDir = vector(target.axis.direction).normalize();
      const landed = landedOf(source.axis.point);
      const offset = vector(target.axis.point).sub(landed);
      translation = offset.addScaledVector(targetDir, -offset.dot(targetDir));
    } else {
      const targetNormal = vector(target.normal).normalize();
      const anchor = centres ? centres.source : motion.pivot;
      const landed = landedOf(anchor);
      const distance = vector(target.point).dot(targetNormal) + gap - landed.dot(targetNormal);
      translation = targetNormal.clone().multiplyScalar(distance);
      if (centres) {
        const sideways = vector(centres.target).sub(landed.clone().add(translation));
        translation.add(sideways.addScaledVector(targetNormal, -sideways.dot(targetNormal)));
      }
    }
  }
  return canonicalizeShape({
    ...turned,
    x: cleanNearZero(turned.x + translation.x, 1e-6),
    z: cleanNearZero(turned.z + translation.z, 1e-6),
    elevation: cleanNearZero((turned.elevation ?? 0) + translation.y, 1e-6),
  });
}
