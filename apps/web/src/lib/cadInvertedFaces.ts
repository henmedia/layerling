import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { smoothlyContinuedEdgesIndexed } from "@/lib/cadLostFaces";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/*
 * A fillet or chamfer wider than half the flat face between two of its edges leaves nothing of that face (#3017): the
 * top of a capsule 6.2 mm wide has room for 3.1 mm. From about 1.3 times that on the kernel gives back a "valid" body all
 * the same, with the face turned inside out: the line where the rounding of one side ends lies beyond the one of the
 * other side, and a lid is left standing out over the body. Its mesh is closed and its volume fits, so the other checks
 * let it pass.
 *
 * Two things tell it. A face turned over whole looks the other way than before: that also finds an ellipse with its one
 * closed edge, and any chamfer angle. A face folded only in part does not, so its lines are measured: each treated edge
 * sets the flat face back by a known way, and a line where one treatment ends on the face has to keep at least that way
 * from every other treated edge as well, since nearer than that the other treatment has taken the face away. Only lines
 * that are such an end count, so an edge nobody treated, or the cut a treatment leaves where it runs out, says nothing.
 */

export type EdgeTreatmentSize = { kind: string; amount: number; endAmount?: number; chamferAngle?: number };

type FlatFace = { normal: Vec3; at: number };
type TreatedEdge = { points: Vec3[]; box: PointBox; closed: boolean; slack: number; setbacks: number[] };
/** The space some points take, from the lowest corner to the highest. */
export type PointBox = { min: Vec3; max: Vec3 };

/** Segments an edge that is not straight is measured in; what they miss of the curve is taken off the comparison. */
const CURVE_SEGMENTS = 32;
/** Points asked on a line of the treated face, its ends left out: there two treatments meet. */
const LINE_SAMPLES = 7;
const SAME_DIRECTION = 1 - 1e-7;
const SAME_PLANE_MM = 1e-3;
/** Below this angle between its two faces (about 5.7 degrees, measured) the kernel passes an edge over: nothing is taken off there. */
const PASSED_OVER_TURN = Math.asin(0.1);
/** Above this many comparisons of a point with a piece of an edge the check is left out. */
const MAX_COMPARISONS = 20_000_000;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const length = (a: Vec3) => Math.hypot(a.x, a.y, a.z);

/** How far from `point` the edge is, and whether its nearest place lies along it and is not one of its ends. */
export function distanceToPolyline(point: Vec3, line: readonly Vec3[], closed: boolean) {
  let nearest = Infinity;
  let along = false;
  // Plain numbers: this runs up to millions of times.
  for (let index = 0; index + 1 < line.length; index += 1) {
    const from = line[index];
    const to = line[index + 1];
    const [wx, wy, wz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const [px, py, pz] = [point.x - from.x, point.y - from.y, point.z - from.z];
    const square = wx * wx + wy * wy + wz * wz;
    const share = square > 0 ? Math.min(1, Math.max(0, (px * wx + py * wy + pz * wz) / square)) : 0;
    const [dx, dy, dz] = [px - wx * share, py - wy * share, pz - wz * share];
    const distance = dx * dx + dy * dy + dz * dz;
    if (distance >= nearest) continue;
    nearest = distance;
    along = closed || !((index === 0 && share <= 0) || (index + 2 === line.length && share >= 1));
  }
  return { distance: Math.sqrt(nearest), along };
}

export function boxOfPoints(points: readonly Vec3[]): PointBox {
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const { x, y, z } of points) {
    min.x = Math.min(min.x, x); min.y = Math.min(min.y, y); min.z = Math.min(min.z, z);
    max.x = Math.max(max.x, x); max.y = Math.max(max.y, y); max.z = Math.max(max.z, z);
  }
  return { min, max };
}

/** What a box has to be further away than the distance asked about: far more than the rounding of the two sums. */
const BOX_MARGIN_MM = 1e-6;

/**
 * Whether every point in the box is further than `reach` from `point`, and with it the line drawn through them. On a plate
 * with hundreds of holes nearly every treated edge is, and only a few are left to measure piece by piece.
 */
export function boxBeyond(point: Vec3, { min, max }: PointBox, reach: number) {
  const dx = Math.max(min.x - point.x, point.x - max.x, 0);
  const dy = Math.max(min.y - point.y, point.y - max.y, 0);
  const dz = Math.max(min.z - point.z, point.z - max.z, 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz) > Math.max(0, reach) + BOX_MARGIN_MM;
}

function flatFace(cad: OcctKernel, face: ShapeHandle): FlatFace | null {
  if (cad.surfaceType(face) !== "plane") return null;
  const bounds = cad.uvBounds(face);
  const [u, v] = [(bounds.uMin + bounds.uMax) / 2, (bounds.vMin + bounds.vMax) / 2];
  const normal = cad.surfaceNormal(face, u, v);
  return { normal, at: dot(normal, cad.pointOnSurface(face, u, v)) };
}

/** Whether two flat faces lie in one plane, whichever way they look. */
function inPlane(one: FlatFace, other: FlatFace) {
  const facing = dot(one.normal, other.normal);
  return Math.abs(facing) >= SAME_DIRECTION && Math.abs(one.at - Math.sign(facing) * other.at) <= SAME_PLANE_MM;
}

/** Whether two flat faces lie in one plane and look opposite ways. */
function facesAcross(one: FlatFace, other: FlatFace) {
  return dot(one.normal, other.normal) < 0 && inPlane(one, other);
}

function edgePoints(cad: OcctKernel, edge: ShapeHandle, pieces: number, inner = false) {
  const { first, last } = cad.curveParameters(edge);
  const points: Vec3[] = [];
  for (let index = inner ? 1 : 0; index <= (inner ? pieces - 1 : pieces); index += 1) points.push(cad.curvePointAtParam(edge, first + ((last - first) * index) / pieces));
  return points;
}

/** The ways the treatment sets a flat face back from an edge whose other face stands at `turn` (the angle between the normals). */
export function treatmentSetbacks(size: EdgeTreatmentSize, turn: number): number[] {
  if (size.kind === "fillet") return [size.amount * Math.tan(turn / 2)];
  const angle = size.chamferAngle ?? 45;
  // Which of the two faces takes the length and which the angle is the kernel's choice.
  if (Math.abs(angle - 45) < 0.001) return [size.amount];
  const slope = (angle * Math.PI) / 180;
  // At a right angle this is amount * tan(angle). A chamfer as steep as the other face never meets it.
  return turn - slope > 1e-3 ? [size.amount, (size.amount * Math.sin(slope)) / Math.sin(turn - slope)] : [];
}

/** Whether a fillet or chamfer of `before` left one of its flat faces turned inside out. A body it cannot measure is not judged. */
export function cadTreatmentInvertsFace(cad: OcctKernel, before: ShapeHandle, edges: ShapeHandle[], body: ShapeHandle, size: EdgeTreatmentSize, isFatal: (error: unknown) => boolean = isKernelMemoryFault) {
  if (size.kind !== "fillet" && size.kind !== "chamfer") return false;
  const owned: ShapeHandle[] = [];
  const subShapes = (shape: ShapeHandle, type: "edge" | "face") => {
    const found = cad.getSubShapes(shape, type);
    for (const handle of found) owned.push(handle);
    return found;
  };
  try {
    const beforeEdges = subShapes(before, "edge");
    const beforeFaces = subShapes(before, "face");
    // The kernel takes the edges that run on smoothly with the picked one.
    const treated = smoothlyContinuedEdgesIndexed(cad, before, edges, beforeEdges, owned, true);
    if (!treated) return false;
    const edgeFaces = cad.ancestorsIndexed(before, "edge", "face");
    const planes = new Map<number, FlatFace | null>();
    const planeOf = (face: number) => {
      if (!planes.has(face)) planes.set(face, flatFace(cad, beforeFaces[face]));
      return planes.get(face)!;
    };
    const treatedOnFace = new Map<number, TreatedEdge[]>();
    const facesOf = (edge: number) => [...edgeFaces.values.slice(edgeFaces.offsets[edge], edgeFaces.offsets[edge + 1])];
    const flat = new Set(treated.indices.flatMap(facesOf).filter((face) => planeOf(face)));
    if (flat.size === 0) return false;
    // Only faces the treatment made or changed: the others are the very same as before.
    const kept = cad.subShapesIndexed(before, body, "face");
    const resultPlanes = subShapes(body, "face").flatMap((face, index) => {
      if ((kept[index] ?? -1) >= 0) return [];
      const plane = flatFace(cad, face);
      return plane ? [{ face, plane }] : [];
    });
    const keptBefore = new Set(kept);
    for (const face of flat) {
      const plane = planeOf(face)!;
      if (!resultPlanes.some((left) => facesAcross(plane, left.plane))) continue;
      // A body can have had a face looking the other way at that height already, and the treatment changed that one.
      if (!beforeFaces.some((_, index) => index !== face && !keptBefore.has(index) && planeOf(index) && facesAcross(plane, planeOf(index)!))) return true;
    }
    if (size.endAmount !== undefined || treated.indices.length < 2) return false;
    const isTreated = new Set(treated.indices);
    for (const index of treated.indices) {
      const faces = facesOf(index);
      if (faces.length !== 2 || !faces.some((face) => planeOf(face))) continue;
      const edge = beforeEdges[index];
      const straight = cad.curveType(edge) === "line";
      // Twice as fine as it is used: the points between say how far the curve leaves its pieces.
      const fine = edgePoints(cad, edge, straight ? 2 : CURVE_SEGMENTS * 2);
      const points = straight ? [fine[0], fine[2]] : fine.filter((_, at) => at % 2 === 0);
      const slack = straight ? 0 : Math.max(...fine.map((point, at) => (at % 2 ? distanceToPolyline(point, [fine[at - 1], fine[at + 1]], false).distance : 0)));
      const turns = [fine[Math.floor(fine.length / 4)], fine[Math.floor(fine.length / 2)], fine[Math.floor((fine.length * 3) / 4)]].map((point) => {
        const [one, other] = faces.map((face) => {
          const plane = planeOf(face);
          if (plane) return plane.normal;
          const { u, v } = cad.uvFromPoint(beforeFaces[face], point);
          return cad.surfaceNormal(beforeFaces[face], u, v);
        });
        return Math.acos(Math.min(1, Math.max(-1, dot(one, other))));
      });
      // The seam where a rounding runs into its flat side, picked with "all edges" or running on from a picked edge.
      if (Math.max(...turns) < PASSED_OVER_TURN) {
        isTreated.delete(index);
        continue;
      }
      // Where the angle changes along the edge there is no one way to compare with.
      if (Math.max(...turns) - Math.min(...turns) > 0.01) continue;
      const entry: TreatedEdge = { points, box: boxOfPoints(points), closed: !straight && cad.curveIsClosed(edge), slack, setbacks: treatmentSetbacks(size, turns[1]) };
      for (const face of faces) {
        if (!planeOf(face)) continue;
        const list = treatedOnFace.get(face);
        if (list) list.push(entry);
        else treatedOnFace.set(face, [entry]);
      }
    }
    const candidates = [...treatedOnFace].filter(([, list]) => list.length > 1);
    if (candidates.length === 0) return false;
    // An edge nobody treated can lie just that far from a treated one: the rib between two slots.
    const wasThereBefore = (plane: FlatFace, samples: Vec3[]) => beforeEdges.some((edge, index) => {
      if (isTreated.has(index) || !facesOf(index).some((face) => planeOf(face) && inPlane(plane, planeOf(face)!))) return false;
      const straight = cad.curveType(edge) === "line";
      const fine = edgePoints(cad, edge, straight ? 1 : CURVE_SEGMENTS * 2);
      const slack = straight ? 0 : cad.curveLength(edge) / CURVE_SEGMENTS / 8;
      return samples.every((point) => distanceToPolyline(point, fine, false).distance <= slack + 1e-3);
    });
    let comparisons = 0;
    for (const [face, list] of candidates) {
      const plane = planeOf(face)!;
      const pieces = list.reduce((sum, entry) => sum + entry.points.length, 0);
      for (const left of resultPlanes) {
        if (!inPlane(plane, left.plane)) continue;
        for (const line of subShapes(left.face, "edge")) {
          comparisons += pieces * LINE_SAMPLES;
          if (comparisons > MAX_COMPARISONS) return false;
          const samples = edgePoints(cad, line, LINE_SAMPLES + 1, true);
          if (length(sub(samples[0], samples[samples.length - 1])) < 1e-6 && cad.curveLength(line) < 1e-6) continue;
          const endsAt = (entry: TreatedEdge, setback: number) => {
            const tolerance = setback * 0.002 + entry.slack + 1e-3;
            return samples.every((point) => {
              if (boxBeyond(point, entry.box, setback + tolerance)) return false;
              const spot = distanceToPolyline(point, entry.points, entry.closed);
              return spot.along && Math.abs(spot.distance - setback) <= tolerance;
            });
          };
          const end = list.find((entry) => entry.setbacks.some((setback) => endsAt(entry, setback)));
          if (!end) continue;
          const tooNear = list.some((entry) => {
            if (entry === end || entry.setbacks.length === 0) return false;
            const least = Math.min(...entry.setbacks) * 0.995 - entry.slack - 2e-3;
            let near = 0;
            for (const point of samples) {
              if (boxBeyond(point, entry.box, least)) continue;
              const spot = distanceToPolyline(point, entry.points, entry.closed);
              if (spot.along && spot.distance < least) near += 1;
            }
            return near > LINE_SAMPLES / 2;
          });
          if (tooNear && !wasThereBefore(plane, samples)) return true;
        }
      }
    }
    return false;
  } catch (error) {
    if (isFatal(error)) throw error;
    return false;
  } finally {
    for (const handle of owned) {
      try {
        cad.release(handle);
      } catch (error) {
        if (isFatal(error)) throw error;
      }
    }
  }
}
