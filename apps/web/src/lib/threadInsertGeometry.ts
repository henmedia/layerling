import * as THREE from "three";
import { t } from "@/lib/i18n";
import { convexHull, outlineBox } from "@/lib/holePattern";
import { HOLE_OVERSHOOT, isRoundWallFace, type HolePatternFace, type PerforableFace, type RoundWall } from "@/lib/holePatternShapes";
import { placementPatchForNewShape } from "@/lib/placementWorkplane";
import { rayTriangleDistance } from "@/lib/rayTriangle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { checkThreadInsert, wallWanted, CUSTOM_THREAD_INSERT, type ThreadInsertResult, type ThreadInsertSpec } from "@/lib/threadInsert";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The hole for a threaded insert: an ordinary round hole shape (a cylinder in hole mode) standing on the picked spot,
 * the length of the insert deep and a little out of the face, just as the hole pattern's holes stand. Grouped with the
 * body the CAD kernel cuts it exactly, so the bore is a true cylinder face. What is measured here is only the check
 * whether the part is thick enough around and behind the spot; it reads the display mesh, the kernel does not offer
 * the distance to an edge or the depth behind a point.
 */

export type ThreadInsertFace = HolePatternFace;
export type ThreadInsertMeasured = ThreadInsertResult;

/**
 * A place on a face, in mm from the picked spot: on a flat face along its frame's two directions (`v` grows downwards as
 * the face is looked at), on a round wall `u` round it to the right and `v` along its axis.
 */
export type FacePlace = { u: number; v: number };
const PICKED_SPOT: FacePlace = { u: 0, v: 0 };

type Vec = { x: number; y: number; z: number };
const vec3 = (v: Vec) => new THREE.Vector3(v.x, v.y, v.z);

/** Whether the point (u, v) of a face lies on its material: inside an outer loop and outside every opening. */
export function insideLoops(loops: PerforableFace["outline"]["loops"], u: number, v: number) {
  let hit = false;
  for (const polygon of loops) {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i];
      const b = polygon[j];
      if (a.v > v !== b.v > v && u < ((b.u - a.u) * (v - a.v)) / (b.v - a.v) + a.u) hit = !hit;
    }
  }
  return hit;
}

/** The distance from a place on the face to the nearest edge of the face or of an opening in it; -1 off the material. */
function distanceToEdge(face: PerforableFace, at: FacePlace) {
  const { loops } = face.outline;
  if (!insideLoops(loops, at.u, at.v)) return -1;
  let closest = Infinity;
  for (const loop of loops) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      const au = a.u - at.u;
      const av = a.v - at.v;
      const du = b.u - a.u;
      const dv = b.v - a.v;
      const along = Math.max(0, Math.min(1, -(au * du + av * dv) / (du * du + dv * dv || 1)));
      closest = Math.min(closest, Math.hypot(au + along * du, av + along * dv));
    }
  }
  return Number.isFinite(closest) ? closest : -1;
}

/**
 * How far each triangle of a body reaches along a flat face's two directions, counted from the world's origin: four
 * numbers a triangle. A ray straight into the face can only meet those it lies within, so a row of spots on a large body
 * is measured without going through every triangle for every ray. Kept with the body's triangles for the faces last asked.
 */
const bodyShadows = new WeakMap<Float64Array, Map<string, Float64Array>>();
const KEPT_SHADOWS = 6;

function bodyShadow(body: Float64Array, { xAxis: x, zAxis: z }: PlacementWorkplane) {
  const key = [x.x, x.y, x.z, z.x, z.y, z.z].join(",");
  let kept = bodyShadows.get(body);
  if (!kept) bodyShadows.set(body, kept = new Map());
  const known = kept.get(key);
  if (known) return known;
  const count = Math.floor(body.length / 9);
  const shadow = new Float64Array(count * 4);
  for (let triangle = 0; triangle < count; triangle++) {
    let lowU = Infinity, highU = -Infinity, lowV = Infinity, highV = -Infinity;
    for (let o = triangle * 9; o < triangle * 9 + 9; o += 3) {
      const u = body[o] * x.x + body[o + 1] * x.y + body[o + 2] * x.z;
      const v = body[o] * z.x + body[o + 1] * z.y + body[o + 2] * z.z;
      lowU = Math.min(lowU, u);
      highU = Math.max(highU, u);
      lowV = Math.min(lowV, v);
      highV = Math.max(highV, v);
    }
    shadow[triangle * 4] = lowU;
    shadow[triangle * 4 + 1] = highU;
    shadow[triangle * 4 + 2] = lowV;
    shadow[triangle * 4 + 3] = highV;
  }
  if (kept.size >= KEPT_SHADOWS) kept.clear();
  kept.set(key, shadow);
  return shadow;
}

/** Room for rounding round the triangles taken for a ray, in mm. */
const SHADOW_ROOM = 1e-3;

/** Where the triangles of a flat face's body start in its list that lie under or over a circle of `radius` round a place of the face. */
export function trianglesBehind(face: PerforableFace & { body: Float64Array }, at: FacePlace, radius: number) {
  const shadow = bodyShadow(face.body, face.workplane);
  const { origin, xAxis, zAxis } = face.workplane;
  const u = origin.x * xAxis.x + origin.y * xAxis.y + origin.z * xAxis.z + at.u;
  const v = origin.x * zAxis.x + origin.y * zAxis.y + origin.z * zAxis.z + at.v;
  const reach = radius + SHADOW_ROOM;
  const found: number[] = [];
  for (let i = 0; i < shadow.length; i += 4) {
    if (shadow[i] <= u + reach && shadow[i + 1] >= u - reach && shadow[i + 2] <= v + reach && shadow[i + 3] >= v - reach) found.push((i / 4) * 9);
  }
  return found;
}

/** How far the material reaches into the body from a point of a flat face (u, v in the face's frame), of the triangles `among`; null where nothing is behind it. */
function depthBehind(face: PerforableFace & { body: Float64Array }, among: readonly number[], u: number, v: number) {
  const { workplane: w } = face;
  const origin = vec3(w.origin).addScaledVector(vec3(w.xAxis), u).addScaledVector(vec3(w.zAxis), v);
  const normal = vec3(w.normal).normalize();
  // Starts a hair inside the face so that it does not measure the face's own triangles.
  const start = 0.0005;
  const from = origin.clone().addScaledVector(normal, -start);
  let nearest = Infinity;
  for (const i of among) {
    const met = rayTriangleDistance(face.body, i, from.x, from.y, from.z, -normal.x, -normal.y, -normal.z);
    if (met >= 0 && met + start > 0.001 && met + start < nearest) nearest = met + start;
  }
  return Number.isFinite(nearest) ? nearest : null;
}

/** The spots under the hole's footprint that are tested: its middle and two rings. */
function footprintSpots(radius: number): [number, number][] {
  const spots: [number, number][] = [[0, 0]];
  for (const ring of [radius * 0.5, radius * 0.98]) {
    for (let k = 0; k < 16; k++) {
      const turn = (k * Math.PI) / 8;
      spots.push([ring * Math.cos(turn), ring * Math.sin(turn)]);
    }
  }
  return spots;
}

/**
 * How far the outside of a round wall falls away from the picked spot (on the crown) at a hole's rim, in mm: the hole
 * shapes reach that much deeper, so the hole is as deep as asked at its rim, not only in its middle. 0 on a flat face.
 */
export function roundWallRimSag(face: ThreadInsertFace, holeRadius: number) {
  if (!isRoundWallFace(face) || !face.round.outside) return 0;
  const radius = face.round.radius;
  if (!(holeRadius > 0) || holeRadius >= radius) return 0;
  return radius - Math.sqrt(radius * radius - holeRadius * holeRadius);
}

/** Where a point of a round wall lies on it laid flat: round it from its own start, and along its axis. */
export function placeOnWall(wall: RoundWall, point: Vec): FacePlace {
  const relative = vec3(point).sub(vec3(wall.axisPoint));
  return {
    u: Math.atan2(relative.dot(vec3(wall.around).normalize()), relative.dot(vec3(wall.reference).normalize())) * wall.radius,
    v: relative.dot(vec3(wall.axis).normalize()),
  };
}

/** Whether a place lies on a round wall's material: on one of its facets laid flat, whichever way round it is counted. */
function onWall(wall: RoundWall, u: number, v: number) {
  const { triangles, circumference } = wall.outline;
  const room = 1e-6 * Math.max(1, circumference);
  return triangles.some(([a, b, c]) => {
    if (Math.max(a.v, b.v, c.v) < v - room || Math.min(a.v, b.v, c.v) > v + room) return false;
    return [u - circumference, u, u + circumference].some((at) => {
      if (Math.max(a.u, b.u, c.u) < at - room || Math.min(a.u, b.u, c.u) > at + room) return false;
      const side = (p: FacePlace, q: FacePlace) => ((q.u - p.u) * (v - p.v) - (q.v - p.v) * (at - p.u)) / (Math.hypot(q.u - p.u, q.v - p.v) || 1);
      const sides = [side(a, b), side(b, c), side(c, a)];
      return sides.every((value) => value > -room) || sides.every((value) => value < room);
    });
  });
}

/**
 * A round wall (cylinder, tube): the wall is flattened to (u, v) round the axis for the distance to its rim and
 * openings; the depth is the chord through the wall at the hole's footprint or the next surface behind it, the
 * smaller one. Only the outside of a cylinder wide enough for the hole and its wall counts; anything else is blocked.
 */
function measureRoundWall(face: Extract<HolePatternFace, { round: unknown }>, spec: ThreadInsertSpec): ThreadInsertResult {
  const wall = face.round;
  const holeRadius = spec.d3 / 2;
  const origin = vec3(face.workplane.origin);
  const { u: u0, v: v0 } = placeOnWall(wall, face.workplane.origin);
  const nearEdge = (u: number, v: number) => {
    let distance = Infinity;
    for (const [a, b] of wall.outline.edges) {
      const du = b.u - a.u;
      const dv = b.v - a.v;
      const denominator = du * du + dv * dv;
      const offsets = wall.outline.closed ? [-wall.outline.circumference, 0, wall.outline.circumference] : [0];
      for (const offset of offsets) {
        const au = a.u + offset;
        const along = denominator > 0 ? Math.max(0, Math.min(1, ((u - au) * du + (v - a.v) * dv) / denominator)) : 0;
        distance = Math.min(distance, Math.hypot(u - (au + along * du), v - (a.v + along * dv)));
      }
    }
    return distance;
  };
  const rim = Math.min(...[u0, u0 + wall.outline.circumference, u0 - wall.outline.circumference].map((u) => nearEdge(u, v0)));
  // A spot of a pattern can lie past the end of the wall or in an opening of it, where a click never lands.
  const edgeDistance = onWall(wall, u0, v0) ? Math.min(rim, wall.radius) : -1;
  const normal = vec3(face.workplane.normal).normalize();
  const tangent = vec3(face.workplane.xAxis).normalize();
  const vertical = vec3(face.workplane.zAxis).normalize();
  // Every ray goes in straight under the hole: only the triangles that lie there can be met.
  const triangles = wall.others;
  const under: number[] = [];
  const reach = holeRadius + SHADOW_ROOM;
  const along = (o: number, direction: THREE.Vector3) => (triangles[o] - origin.x) * direction.x + (triangles[o + 1] - origin.y) * direction.y + (triangles[o + 2] - origin.z) * direction.z;
  const misses = (i: number, direction: THREE.Vector3) => {
    const a = along(i, direction), b = along(i + 3, direction), c = along(i + 6, direction);
    return Math.min(a, b, c) > reach || Math.max(a, b, c) < -reach;
  };
  for (let i = 0; i + 8 < triangles.length; i += 9) if (!misses(i, tangent) && !misses(i, vertical)) under.push(i);
  /** The next surface behind a point of the wall, looking into the body. */
  const nextSurface = (start: THREE.Vector3) => {
    const inside = 0.001;
    const from = start.clone().addScaledVector(normal, -inside);
    let nearest = Infinity;
    for (const i of under) {
      const met = rayTriangleDistance(triangles, i, from.x, from.y, from.z, -normal.x, -normal.y, -normal.z);
      if (met >= 0 && met + inside > 0.002 && met + inside < nearest) nearest = met + inside;
    }
    return nearest;
  };
  const wanted = wallWanted(spec, roundWallRimSag(face, holeRadius));
  let available = !wall.outside || wall.radius - (holeRadius + wanted) < 0 ? 0 : Infinity;
  // The hole reaches its length below the wall at its rim (roundWallRimSag), so nearer its middle it goes deeper by
  // what the wall bends away less there: that part of the material behind a spot is used up by the hole itself.
  const rimSag = roundWallRimSag(face, holeRadius);
  if (available !== 0) {
    for (const [u, v] of footprintSpots(holeRadius)) {
      if (Math.abs(u) >= wall.radius) {
        available = 0;
        break;
      }
      // The wall bends away from the tangent plane: the chord is the depth to the far side of a solid cylinder.
      const sag = wall.radius - Math.sqrt(wall.radius * wall.radius - u * u);
      const chord = 2 * Math.sqrt(wall.radius * wall.radius - u * u);
      const surface = origin.clone().addScaledVector(tangent, u).addScaledVector(vertical, v).addScaledVector(normal, -sag);
      available = Math.min(available, Math.min(chord, nextSurface(surface)) - (rimSag - sag));
    }
  }
  return checkThreadInsert({ ...spec, W: wanted }, {
    edgeDistance: Number.isFinite(edgeDistance) ? edgeDistance : 0,
    materialDepth: Number.isFinite(available) ? Math.max(0, available) : 0,
  });
}

/** Whether a hole of this size may be made at the face's spot, or `at` another place of the face, and what the part offers there. */
export function measureThreadInsert(face: ThreadInsertFace, spec: ThreadInsertSpec, at: FacePlace = PICKED_SPOT): ThreadInsertResult {
  if (isRoundWallFace(face)) return measureRoundWall(at.u === 0 && at.v === 0 ? face : faceWithSpotAt(face, at) as typeof face, spec);
  let available = Infinity;
  const { body } = face;
  const solid = body ? { ...face, body } : null;
  const among = solid ? trianglesBehind(solid, at, spec.d3 / 2) : [];
  for (const [u, v] of footprintSpots(spec.d3 / 2)) {
    const depth = solid && depthBehind(solid, among, at.u + u, at.v + v);
    if (depth === null) {
      available = 0;
      break;
    }
    available = Math.min(available, depth);
  }
  return checkThreadInsert({ ...spec, W: wallWanted(spec) }, { edgeDistance: distanceToEdge(face, at), materialDepth: Number.isFinite(available) ? available : 0 });
}

/**
 * The hole shape for the insert on the face: a cylinder in hole mode, its foot the insert's length inside the body (on a
 * round wall counted from the wall at the hole's rim), its top a little (`HOLE_OVERSHOOT`) outside. Nothing is cut here: grouping it with the body does that.
 */
export function makeThreadInsertHole(face: ThreadInsertFace, spec: ThreadInsertSpec): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "cylinder");
  if (!asset) throw new Error("The cylinder shape is missing");
  const { workplane } = face;
  const normal = vec3(workplane.normal).normalize();
  // On a round wall the length counts from the wall at the hole's rim, which lies below the picked spot on the crown.
  const length = spec.L + roundWallRimSag(face, spec.d3 / 2);
  const base = vec3(workplane.origin).addScaledVector(normal, -length);
  const height = length + HOLE_OVERSHOOT;
  const sizeName = spec.name === CUSTOM_THREAD_INSERT ? `Ø${spec.d3}` : spec.name;
  const made = makeShapeFromAsset(
    { ...asset, name: t("threadInsert.holeName", { size: sizeName }) },
    { x: 0, z: 0, elevation: 0 },
    { width: spec.d3, depth: spec.d3, height },
  );
  const sized = { ...made, width: spec.d3, depth: spec.d3, size: spec.d3, height };
  return canonicalizeShape(withHoleMode({ ...sized, ...placementPatchForNewShape(sized, workplane, base) }, true));
}

/** The four corners of a flat face's extent a spot can be measured from. */
export type SpotCorner = "bottomLeft" | "bottomRight" | "topLeft" | "topRight";
export const SPOT_CORNERS: readonly SpotCorner[] = ["bottomLeft", "bottomRight", "topLeft", "topRight"];

/** The extent of a flat face in its own frame, with the spot at (0, 0); null on a round wall or without an outline. */
export function flatFaceExtent(face: ThreadInsertFace) {
  if (isRoundWallFace(face)) return null;
  const points = face.outline.loops.flat();
  if (!points.length) return null;
  const us = points.map((p) => p.u);
  const vs = points.map((p) => p.v);
  const extent = { minU: Math.min(...us), maxU: Math.max(...us), minV: Math.min(...vs), maxV: Math.max(...vs) };
  return Object.values(extent).every(Number.isFinite) ? extent : null;
}

/** The frame of a hole at a place of the face: on it, standing straight out of it. */
export function spotWorkplane(face: ThreadInsertFace, at: FacePlace): PlacementWorkplane {
  const { workplane: w } = face;
  const moved = (from: Vec, first: Vec, a: number, second: Vec, b: number): Vec => ({
    x: from.x + first.x * a + second.x * b,
    y: from.y + first.y * a + second.y * b,
    z: from.z + first.z * a + second.z * b,
  });
  if (!isRoundWallFace(face)) return { ...w, origin: moved(w.origin, w.xAxis, at.u, w.zAxis, at.v) };
  // Round the wall: the frame turned about the axis by as much, then moved along it.
  const { axis, axisPoint, radius } = face.round;
  const up = vec3(axis).normalize();
  const turn = new THREE.Quaternion().setFromAxisAngle(up, at.u / radius);
  const origin = vec3(w.origin).sub(vec3(axisPoint)).applyQuaternion(turn).add(vec3(axisPoint)).addScaledVector(up, at.v);
  const turned = (value: Vec): Vec => {
    const { x, y, z } = vec3(value).applyQuaternion(turn);
    return { x, y, z };
  };
  return { ...w, origin: { x: origin.x, y: origin.y, z: origin.z }, normal: turned(w.normal), xAxis: turned(w.xAxis) };
}

/** The face with its spot moved to another place on it; a flat face's outline is counted from the new spot. */
export function faceWithSpotAt(face: ThreadInsertFace, at: FacePlace): ThreadInsertFace {
  if (Math.hypot(at.u, at.v) < 0.000001) return face;
  const workplane = spotWorkplane(face, at);
  if (isRoundWallFace(face)) return { ...face, workplane };
  return { ...face, workplane, outline: { ...face.outline, loops: face.outline.loops.map((loop) => loop.map((p) => ({ ...p, u: p.u - at.u, v: p.v - at.v }))) } };
}

/** From this share of the smallest rectangle round it on, a face counts as a rectangle with four corners, rounded or not. */
const FILLS_ITS_RECTANGLE = 0.85;

/**
 * The rectangle a face's corners are counted on, along its own sides, and how far those are turned in the face's frame:
 * a rectangle turned in its plane is measured along its edges, any other face by its extent. Null on a round wall.
 */
function cornerExtent(face: ThreadInsertFace) {
  const extent = flatFaceExtent(face);
  if (!extent || isRoundWallFace(face)) return null;
  const level = { ...extent, cos: 1, sin: 0 };
  const hull = convexHull(face.outline.loops.flat());
  const box = hull.length >= 3 ? outlineBox(hull) : null;
  if (!box || Math.abs(box.angle) < 1e-6) return level;
  const area = Math.abs(hull.reduce((sum, a, index) => {
    const b = hull[(index + 1) % hull.length];
    return sum + a.u * b.v - a.v * b.u;
  }, 0)) / 2;
  if (area < box.area * FILLS_ITS_RECTANGLE) return level;
  return { minU: box.minA, maxU: box.maxA, minV: box.minB, maxV: box.maxB, cos: Math.cos(box.angle), sin: Math.sin(box.angle) };
}

/** How far the spot lies from a corner of the face, along the two sides that meet there (Discussion #2520). */
export function spotFromCorner(face: ThreadInsertFace, corner: SpotCorner): { x: number; y: number } | null {
  const extent = cornerExtent(face);
  if (!extent) return null;
  // The face's "up" is -zAxis (see placementWorkplaneFromSurface): v grows downwards, so the lower edge is at maxV.
  return { x: corner.endsWith("Left") ? -extent.minU : extent.maxU, y: corner.startsWith("bottom") ? extent.maxV : -extent.minV };
}

/** The face with its spot moved to a distance x and y from a corner; the frame and the outline stay where they were. */
export function faceWithSpotFromCorner(face: ThreadInsertFace, corner: SpotCorner, x: number, y: number): ThreadInsertFace {
  const extent = cornerExtent(face);
  if (isRoundWallFace(face) || !extent || !Number.isFinite(x) || !Number.isFinite(y)) return face;
  // The spot's new place counted from the left edge and, as v grows downwards, from the top edge (minV); then the shift from where it is now.
  const left = corner.endsWith("Left") ? x : extent.maxU - extent.minU - x;
  const fromTop = corner.startsWith("top") ? y : extent.maxV - extent.minV - y;
  const along = left + extent.minU;
  const down = fromTop + extent.minV;
  return faceWithSpotAt(face, { u: along * extent.cos - down * extent.sin, v: along * extent.sin + down * extent.cos });
}

/**
 * One spot in each of the four corners of the face, all the same distance from the two sides they meet at the
 * distance the picked spot has from the chosen corner (Discussion #2520). Empty on a round wall.
 */
export function faceSpotsInCorners(face: ThreadInsertFace, corner: SpotCorner): ThreadInsertFace[] {
  const distance = spotFromCorner(face, corner);
  if (!distance) return [];
  return SPOT_CORNERS.map((target) => faceWithSpotFromCorner(face, target, distance.x, distance.y));
}

/** The smallest distance between the spots of the four corners; they would run into each other below the hole's width. */
export function cornerSpotsApart(face: ThreadInsertFace): number {
  const extent = cornerExtent(face);
  const distance = spotFromCorner(face, "bottomLeft");
  if (!extent || !distance) return 0;
  const width = extent.maxU - extent.minU;
  const height = extent.maxV - extent.minV;
  return Math.min(Math.abs(width - 2 * distance.x), Math.abs(height - 2 * distance.y));
}

/**
 * The middle of the picked face as the purple mark shows it: on a flat face the middle of its extent, if that lies on
 * the material; on a round wall the same angle at half the wall's height. Null where there is none.
 */
export function threadInsertSurfaceCenter(face: ThreadInsertFace): { point: Vec; normal: Vec } | null {
  const { workplane: w } = face;
  if (isRoundWallFace(face)) {
    const values = face.round.outline.edges.flatMap(([a, b]) => [a.v, b.v]);
    if (values.length === 0 || values.some((value) => !Number.isFinite(value))) return null;
    const low = Math.min(...values);
    const high = Math.max(...values);
    if (!(high > low)) return null;
    const { axis, axisPoint } = face.round;
    const currentV = (w.origin.x - axisPoint.x) * axis.x + (w.origin.y - axisPoint.y) * axis.y + (w.origin.z - axisPoint.z) * axis.z;
    const shift = (low + high) / 2 - currentV;
    return { point: { x: w.origin.x + axis.x * shift, y: w.origin.y + axis.y * shift, z: w.origin.z + axis.z * shift }, normal: { ...w.normal } };
  }
  const { loops } = face.outline;
  const points = loops.flat();
  if (points.length < 3) return null;
  const us = points.map((p) => p.u);
  const vs = points.map((p) => p.v);
  const u = (Math.min(...us) + Math.max(...us)) / 2;
  const v = (Math.min(...vs) + Math.max(...vs)) / 2;
  if (![u, v].every(Number.isFinite) || !insideLoops(loops, u, v)) return null;
  return {
    point: {
      x: w.origin.x + w.xAxis.x * u + w.zAxis.x * v,
      y: w.origin.y + w.xAxis.y * u + w.zAxis.y * v,
      z: w.origin.z + w.xAxis.z * u + w.zAxis.z * v,
    },
    normal: { ...w.normal },
  };
}
