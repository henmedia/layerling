import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { orientedFaceNormal } from "@/lib/cadShell";
import { isKernelMemoryFault } from "@/lib/kernelFault";

function releaseAll(cad: OcctKernel, handles: ShapeHandle[]) {
  for (const handle of handles) {
    try {
      cad.release(handle);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  }
}

/**
 * The face each edge's chamfer is measured from: the setback lies on it and the angle is taken from it. Left to itself,
 * the kernel takes each edge's first face, and on a box that is the top for two of its top edges and a side for the other
 * two, so a 60 degree chamfer round the top came out 3.46 mm deep on two sides and 2 mm on the others. Picked here, for
 * each edge, from its own faces: the one most of the picked edges share (the top round its top edges, a cookie cutter's
 * rim, a rounded box's bottom), then the more level one, so the angle is the steepness from the top or the plate as the
 * guide says, then the upper one, then by the axes, so the same pick gives the same faces every time.
 * Null where an edge is not found in the solid or has no face; the kernel then takes its own.
 */
export function chamferReferenceFaces(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], solidFaces: ShapeHandle[]): ShapeHandle[] | null {
  const adjacent = cad.ancestorsIndexed(solid, "edge", "face");
  const facesOfEdge: number[][] = [];
  for (const edge of edges) {
    const index = cad.subShapesIndexed(solid, edge, "edge")[0] ?? -1;
    if (index < 0 || index + 1 >= adjacent.offsets.length) return null;
    const faces = Array.from(adjacent.values.slice(adjacent.offsets[index], adjacent.offsets[index + 1]));
    if (faces.length === 0) return null;
    facesOfEdge.push(faces);
  }
  const shared = new Map<number, number>();
  for (const faces of facesOfEdge) for (const face of faces) shared.set(face, (shared.get(face) ?? 0) + 1);

  return facesOfEdge.map((faces, at) => {
    if (faces.length === 1) return solidFaces[faces[0]];
    const edge = edges[at];
    const { first, last } = cad.curveParameters(edge);
    const middle = cad.curvePointAtParam(edge, (first + last) / 2);
    const score = (face: number) => {
      let normal = { x: 0, y: 0, z: 0 };
      try {
        normal = orientedFaceNormal(cad, solidFaces[face], middle);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
      }
      return [shared.get(face) ?? 0, Math.abs(normal.y), normal.y, Math.abs(normal.x), normal.x + normal.z * 1e-3];
    };
    let best = faces[0];
    let bestScore = score(best);
    for (const candidate of faces.slice(1)) {
      const candidateScore = score(candidate);
      for (let d = 0; d < candidateScore.length; d += 1) {
        if (Math.abs(candidateScore[d] - bestScore[d]) <= 1e-4) continue;
        if (candidateScore[d] > bestScore[d]) {
          best = candidate;
          bestScore = candidateScore;
        }
        break;
      }
    }
    return solidFaces[best];
  });
}

/**
 * `chamferDistAngle` with each edge measured from the face `chamferReferenceFaces` picks. Should the kernel refuse those
 * faces where it takes its own, it gets its own: a chamfer that was built before is never refused now.
 */
export function chamferDistAngleFromSharedFaces(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], distance: number, angle: number): ShapeHandle {
  const solidFaces = cad.getSubShapes(solid, "face");
  try {
    const referenceFaces = chamferReferenceFaces(cad, solid, edges, solidFaces);
    if (!referenceFaces) return cad.chamferDistAngle(solid, edges, distance, angle);
    try {
      return cad.chamferDistAngle(solid, edges, distance, angle, referenceFaces);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      try {
        return cad.chamferDistAngle(solid, edges, distance, angle);
      } catch (second) {
        if (isKernelMemoryFault(second)) throw second;
        throw error;
      }
    }
  } finally {
    releaseAll(cad, solidFaces);
  }
}
