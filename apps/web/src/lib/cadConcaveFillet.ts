import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

export const CONCAVE_FILLET_STRAIGHT_MESSAGE = "A concave fillet works on straight edges only";

// The 3x4 row-major matrix that turns the Z axis onto `dir` and moves the origin to `origin` (Rodrigues, axis Z x dir).
function zToDirectionMatrix(dir: [number, number, number], origin: Vec3): number[] | null {
  const length = Math.hypot(dir[0], dir[1], dir[2]);
  if (length < 1e-9) return null;
  const [x, y, z] = [dir[0] / length, dir[1] / length, dir[2] / length];
  // For a turn from (0,0,1) onto (x,y,z): R = I + K + K^2 / (1 + z), K the cross-product matrix of Z x d = (-y, x, 0).
  if (z < -1 + 1e-9) return [1, 0, 0, origin.x, 0, -1, 0, origin.y, 0, 0, -1, origin.z];
  const k = 1 / (1 + z);
  return [
    1 - x * x * k, -x * y * k, x, origin.x,
    -x * y * k, 1 - y * y * k, y, origin.y,
    -x, -y, 1 - (x * x + y * y) * k, origin.z,
  ];
}

/**
 * Whether two picked straight edges meet at a corner the body wraps round, as the rim of a pocket does at its corners or
 * an L at its inner corner: there the body goes on past both edges' ends, and the cylinders, each ending square where its
 * edge ends, leave a block of the radius standing in the corner. Found by asking whether the body holds a point just past
 * the shared end, away from both edges, a little to either side of their plane. At an outer corner that point is outside.
 */
function meetsAtInnerCorner(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], radius: number): boolean {
  if (edges.length < 2) return false;
  const ends = edges.map((edge) => {
    const { first, last } = cad.curveParameters(edge);
    const a = cad.curvePointAtParam(edge, first);
    const b = cad.curvePointAtParam(edge, last);
    return { a, b, length: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) };
  });
  const same = (p: Vec3, q: Vec3) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) <= 1e-4;
  for (let i = 0; i < ends.length; i += 1) {
    for (let j = i + 1; j < ends.length; j += 1) {
      const [e, f] = [ends[i], ends[j]];
      if (e.length < 1e-6 || f.length < 1e-6) continue;
      // The shared end, and the other end of each edge.
      const meeting = same(e.a, f.a) ? [e.a, e.b, f.b] : same(e.a, f.b) ? [e.a, e.b, f.a] : same(e.b, f.a) ? [e.b, e.a, f.b] : same(e.b, f.b) ? [e.b, e.a, f.a] : null;
      if (!meeting) continue;
      const [corner, alongE, alongF] = meeting;
      const u = { x: (alongE.x - corner.x) / e.length, y: (alongE.y - corner.y) / e.length, z: (alongE.z - corner.z) / e.length };
      const v = { x: (alongF.x - corner.x) / f.length, y: (alongF.y - corner.y) / f.length, z: (alongF.z - corner.z) / f.length };
      const into = { x: u.x + v.x, y: u.y + v.y, z: u.z + v.z };
      const normal = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
      const intoLength = Math.hypot(into.x, into.y, into.z);
      const normalLength = Math.hypot(normal.x, normal.y, normal.z);
      // Edges in one line, or turning straight back, make no corner.
      if (intoLength < 1e-5 || normalLength < 1e-5) continue;
      const step = Math.max(1e-3, Math.min(radius * 0.25, e.length * 0.25, f.length * 0.25, 0.2));
      for (const side of [1, -1]) {
        const probe = {
          x: corner.x - (into.x / intoLength) * step + (normal.x / normalLength) * step * side,
          y: corner.y - (into.y / intoLength) * step + (normal.y / normalLength) * step * side,
          z: corner.z - (into.z / intoLength) * step + (normal.z / normalLength) * step * side,
        };
        if (cad.containsPoint(solid, probe, 1e-6)) return true;
      }
    }
  }
  return false;
}

/**
 * A "negative" fillet (Discussion #1160): instead of rounding an outer edge off, a quarter-round scoop is cut out of it.
 *
 * Straight edges only keep the way they were built before occt-wasm 5.23: a cylinder of the given radius on each edge
 * as its axis, cut one after the other. A design saved with such a scoop must come out the same when it is built again,
 * edge for edge, or a fillet made on it later would land on another edge. As soon as one edge is curved (the rim of a
 * cylinder or a hole, a slot's end), the kernel's `filletConcave` (andymai/occt-wasm#540) cuts the scoop along all the
 * picked edges as one chain, mitred where they meet; it throws where the scoop would cross itself. Straight edges that
 * meet at a corner the body wraps round (a pocket's rim, an L's inner corner) go to `filletConcave` as well: the
 * cylinders left a block standing there, so such a scoop was never right to keep.
 */
export function concaveFilletSolid(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], radius: number): ShapeHandle {
  const allStraight = edges.every((edge) => cad.curveType(edge) === "line");
  if (!allStraight && typeof cad.filletConcave === "function") return cad.filletConcave(solid, edges, radius);
  if (typeof cad.filletConcave === "function" && meetsAtInnerCorner(cad, solid, edges, radius)) {
    try {
      return cad.filletConcave(solid, edges, radius);
    } catch (error) {
      // Where the kernel cannot mitre the corner (an edge too short for it), the cylinders still cut the edges themselves.
      if (isKernelMemoryFault(error)) throw error;
    }
  }
  return straightConcaveFilletSolid(cad, solid, edges, radius);
}

/** The scoop on straight edges, a cylinder cut along each; see concaveFilletSolid. */
function straightConcaveFilletSolid(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], radius: number): ShapeHandle {
  let current = cad.copy(solid);
  try {
    for (const edge of edges) {
      if (cad.curveType(edge) !== "line") throw new Error(CONCAVE_FILLET_STRAIGHT_MESSAGE);
      const { first, last } = cad.curveParameters(edge);
      const start = cad.curvePointAtParam(edge, first);
      const end = cad.curvePointAtParam(edge, last);
      const dir: [number, number, number] = [end.x - start.x, end.y - start.y, end.z - start.z];
      const length = Math.hypot(dir[0], dir[1], dir[2]);
      const matrix = zToDirectionMatrix(dir, start);
      if (!matrix) continue;
      const raw = cad.makeCylinder(radius, length);
      let placed: ShapeHandle | null = null;
      try {
        placed = cad.transform(raw, matrix);
        const next = cad.cut(current, placed);
        cad.release(current);
        current = next;
      } finally {
        cad.release(raw);
        if (placed !== null) cad.release(placed);
      }
    }
    return current;
  } catch (error) {
    try {
      cad.release(current);
    } catch (releaseError) {
      if (isKernelMemoryFault(releaseError)) throw releaseError;
      // already gone
    }
    throw error;
  }
}
