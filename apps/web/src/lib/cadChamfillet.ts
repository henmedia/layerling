import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { chamferDistAngleFromSharedFaces } from "@/lib/cadChamferReference";
import { edgeFaceMap } from "@/lib/cadEdgeFaces";
import { orientedFaceNormal } from "@/lib/cadShell";
import { isKernelMemoryFault } from "@/lib/kernelFault";

// Printable bottom-edge treatment ("chamfillet") for the CAD modifier worker:
// a self-supporting chamfer at the base whose upper transition edge into the
// wall is rounded with a tangent fillet. Lives outside the worker so end-to-end
// tests can run it against the real OCCT kernel.

const HASH_UPPER_BOUND = 2_147_483_647;

function releaseAll(cad: OcctKernel, handles: ShapeHandle[]) {
  handles.forEach((handle) => {
    try {
      cad.release(handle);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  });
}

function shapeIsValidSolid(cad: OcctKernel, shape: ShapeHandle) {
  try {
    if (!cad.isValid(shape)) return false;
    if (cad.isSolid(shape)) return true;
    return cad.subShapeCount(shape, "solid") > 0;
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return false;
  }
}

function edgeMidpoint(cad: OcctKernel, edge: ShapeHandle): Vec3 {
  try {
    const { first, last } = cad.curveParameters(edge);
    if (Number.isFinite(first) && Number.isFinite(last)) {
      return cad.curvePointAtParam(edge, (first + last) * 0.5);
    }
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    // Fall back to linear center of mass.
  }
  return cad.getLinearCenterOfMass(edge);
}

function faceSamplePoint(cad: OcctKernel, face: ShapeHandle): Vec3 {
  const center = cad.getSurfaceCenterOfMass(face);
  try {
    return cad.projectPointOnFace(face, center);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return center;
  }
}

function crossUnit(a: Vec3, b: Vec3): Vec3 {
  const x = a.y * b.z - a.z * b.y;
  const y = a.z * b.x - a.x * b.z;
  const z = a.x * b.y - a.y * b.x;
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length };
}

function dot(a: Vec3, b: Vec3) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function distance3(a: Vec3, b: Vec3) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** A picked edge before the chamfer: its middle and the way it runs there. */
type PickedEdgeRun = { midpoint: Vec3; direction: Vec3 };

function pickedEdgeRuns(cad: OcctKernel, edges: ShapeHandle[]): PickedEdgeRun[] {
  const runs: PickedEdgeRun[] = [];
  for (const edge of edges) {
    try {
      const { first, last } = cad.curveParameters(edge);
      const middle = (first + last) * 0.5;
      const tangent = cad.curveTangent(edge, middle);
      const length = Math.hypot(tangent.x, tangent.y, tangent.z);
      if (!(length > 0)) continue;
      runs.push({
        midpoint: cad.curvePointAtParam(edge, middle),
        direction: { x: tangent.x / length, y: tangent.y / length, z: tangent.z / length },
      });
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      // An edge without a direction has no say in telling the rails from the ends.
    }
  }
  return runs;
}

type OriginalFaceSnapshot = {
  handle: ShapeHandle;
  surfaceType: string;
};

/**
 * Points that lie on `face` itself. The centre of mass of a curved face is no such point (that of a cylinder wall is on
 * its axis, and projecting it back onto the wall picks any spot), so the midpoints of its edges serve instead (#570).
 */
function faceBoundaryPoints(cad: OcctKernel, face: ShapeHandle): Vec3[] {
  const edges = cad.getSubShapes(face, "edge");
  try {
    // The tip of a cone is an edge of no length; the wall has no normal there, so it would fail the comparison.
    const real = edges.filter((edge) => {
      const box = cad.getBoundingBox(edge, false);
      return Math.hypot(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin) > 1e-6;
    });
    const points = real.slice(0, 6).map((edge) => edgeMidpoint(cad, edge));
    return points.length ? points : [faceSamplePoint(cad, face)];
  } finally {
    releaseAll(cad, edges);
  }
}

function liesOnOriginal(cad: OcctKernel, face: ShapeHandle, surfaceType: string, samples: Vec3[], orig: OriginalFaceSnapshot, tolerance: number) {
  if (orig.surfaceType !== surfaceType) return false;
  try {
    return samples.every((sample) => {
      const projected = cad.projectPointOnFace(orig.handle, sample);
      if (distance3(sample, projected) > tolerance) return false;
      const normal = orientedFaceNormal(cad, face, sample);
      const origNormal = orientedFaceNormal(cad, orig.handle, projected);
      return dot(normal, origNormal) > 0.999;
    });
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    // Ignore faces whose projection fails.
    return false;
  }
}

function isOriginalFace(cad: OcctKernel, face: ShapeHandle, originals: OriginalFaceSnapshot[], tolerance: number) {
  for (const orig of originals) {
    if (cad.isSame(face, orig.handle)) return true;
  }
  const surfaceType = cad.surfaceType(face);
  const samples = faceBoundaryPoints(cad, face);
  return originals.some((orig) => liesOnOriginal(cad, face, surfaceType, samples, orig, tolerance));
}

/** Every original face `face` can have come from: more than one where two of them lie in the same plane. */
function originalIndicesOf(cad: OcctKernel, face: ShapeHandle, originals: OriginalFaceSnapshot[], tolerance: number): number[] {
  const same = originals.findIndex((orig) => cad.isSame(face, orig.handle));
  if (same >= 0) return [same];
  const surfaceType = cad.surfaceType(face);
  const samples = faceBoundaryPoints(cad, face);
  return originals.flatMap((orig, index) => (liesOnOriginal(cad, face, surfaceType, samples, orig, tolerance) ? [index] : []));
}

const facePairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** The two original faces each picked edge lies between; a chamfer's rails run on just these two. */
function pickedFacePairs(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[]): Set<string> {
  const pairs = new Set<string>();
  try {
    const adjacent = cad.ancestorsIndexed(solid, "edge", "face");
    for (const edge of edges) {
      const index = cad.subShapesIndexed(solid, edge, "edge")[0] ?? -1;
      if (index < 0 || index + 1 >= adjacent.offsets.length) continue;
      const faces = Array.from(adjacent.values.slice(adjacent.offsets[index], adjacent.offsets[index + 1]));
      if (faces.length === 2) pairs.add(facePairKey(faces[0], faces[1]));
    }
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    // Without the pairs the rails are told by their directions.
  }
  return pairs;
}

/**
 * Picks the upper transition edges of the chamfer bevel faces created on `chamfered`
 * so the upper wall transitions are smoothly rounded while leaving the lower
 * bed-side chamfer edges sharp.
 */
function findChamferTransitionEdges(
  cad: OcctKernel,
  chamfered: ShapeHandle,
  originals: OriginalFaceSnapshot[],
  tolerance: number,
  picked: { runs: PickedEdgeRun[]; facePairs: Set<string> },
): ShapeHandle[] {
  const faces = cad.getSubShapes(chamfered, "face");
  const edges = cad.getSubShapes(chamfered, "edge");
  const keepUpperHashes = new Set<number>();
  let edgesSettled = false;
  try {
    const faceByHash = new Map<number, ShapeHandle>();
    const bevelFaceHashes = new Set<number>();
    faces.forEach((face) => {
      const hash = cad.hashCode(face, HASH_UPPER_BOUND);
      faceByHash.set(hash, face);
      if (!isOriginalFace(cad, face, originals, tolerance)) {
        bevelFaceHashes.add(hash);
      }
    });

    if (bevelFaceHashes.size === 0) {
      releaseAll(cad, edges);
      edgesSettled = true;
      return [];
    }

    const edgeToFaces = edgeFaceMap(cad, faces);
    type BevelBoundaryEdge = {
      edge: ShapeHandle;
      edgeHash: number;
      otherFaceHash: number;
      midpoint: Vec3;
      crossDir: Vec3;
    };
    const byBevelFace = new Map<number, BevelBoundaryEdge[]>();

    edges.forEach((edge) => {
      const edgeHash = cad.hashCode(edge, HASH_UPPER_BOUND);
      const adjacent = edgeToFaces.get(edgeHash) ?? [];
      if (adjacent.length !== 2) return;
      const [hashA, hashB] = adjacent;
      const aIsBevel = bevelFaceHashes.has(hashA);
      const bIsBevel = bevelFaceHashes.has(hashB);
      if (aIsBevel === bIsBevel) return;
      const bevelHash = aIsBevel ? hashA : hashB;
      const otherHash = aIsBevel ? hashB : hashA;
      const bevelFace = faceByHash.get(bevelHash);
      const otherFace = faceByHash.get(otherHash);
      if (!bevelFace || !otherFace) return;

      const midpoint = edgeMidpoint(cad, edge);
      let crossDir: Vec3 = { x: 0, y: 1, z: 0 };
      try {
        const bevelNormal = orientedFaceNormal(cad, bevelFace, midpoint);
        const otherNormal = orientedFaceNormal(cad, otherFace, midpoint);
        crossDir = crossUnit(bevelNormal, otherNormal);
      } catch (error) {
        // Keep fallback direction when normal evaluation fails; a kernel out of memory is not gone on with.
        if (isKernelMemoryFault(error)) throw error;
      }
      const list = byBevelFace.get(bevelHash) ?? [];
      list.push({ edge, edgeHash, otherFaceHash: otherHash, midpoint, crossDir });
      byBevelFace.set(bevelHash, list);
    });

    const originalsByFace = new Map<number, number[]>();
    const originalsOf = (hash: number) => {
      let found = originalsByFace.get(hash);
      if (!found) {
        const face = faceByHash.get(hash);
        found = face ? originalIndicesOf(cad, face, originals, tolerance) : [];
        originalsByFace.set(hash, found);
      }
      return found;
    };

    byBevelFace.forEach((boundaryEdges, bevelHash) => {
      if (boundaryEdges.length === 0) return;
      if (boundaryEdges.length === 1) {
        keepUpperHashes.add(boundaryEdges[0].edgeHash);
        return;
      }

      // Group boundary edges of this bevel face by the original face they touch.
      const byOtherFace = new Map<number, BevelBoundaryEdge[]>();
      boundaryEdges.forEach((item) => {
        const group = byOtherFace.get(item.otherFaceHash) ?? [];
        group.push(item);
        byOtherFace.set(item.otherFaceHash, group);
      });
      const groups = [...byOtherFace.values()];

      let pair: [BevelBoundaryEdge[], BevelBoundaryEdge[]] | null = null;
      if (groups.length === 2) {
        pair = [groups[0], groups[1]];
      } else if (groups.length > 2) {
        // When an open edge is chamfered, the bevel face also touches end-cap faces.
        // The two main rails sit on opposite sides of the bevel strip, so their
        // (n_bevel x n_other) directions are anti-parallel (dot product near -1). So are those of two
        // opposite end caps, across the strip instead of along it, and rounding error used to settle it: a
        // single edge at 60 degrees had the end of the body rounded instead of the chamfer's upper rail. The
        // rails are the pair on the two faces the picked edge lay between. Where no pair is on such faces (the
        // chamfer ran on along a tangent edge that was not picked), the most anti-parallel pair is taken, and
        // on a tie the one that runs the way of the nearest picked edge.
        const alongPickedEdge = (a: BevelBoundaryEdge, b: BevelBoundaryEdge) => {
          const middle = {
            x: (a.midpoint.x + b.midpoint.x) / 2,
            y: (a.midpoint.y + b.midpoint.y) / 2,
            z: (a.midpoint.z + b.midpoint.z) / 2,
          };
          let nearest: PickedEdgeRun | null = null;
          let nearestDistance = Number.POSITIVE_INFINITY;
          for (const run of picked.runs) {
            const distance = distance3(run.midpoint, middle);
            if (distance < nearestDistance) {
              nearest = run;
              nearestDistance = distance;
            }
          }
          return nearest ? Math.abs(dot(a.crossDir, nearest.direction)) + Math.abs(dot(b.crossDir, nearest.direction)) : 0;
        };
        const origins = groups.map((group) => originalsOf(group[0].otherFaceHash));
        const onPickedFaces = (i: number, j: number) =>
          origins[i].some((a) => origins[j].some((b) => a !== b && picked.facePairs.has(facePairKey(a, b))));
        const ends = groups.map((group) => group.flatMap((item) => {
          const { first, last } = cad.curveParameters(item.edge);
          return [cad.curvePointAtParam(item.edge, first), cad.curvePointAtParam(item.edge, last)];
        }));
        const touching = (i: number, j: number) => ends[i].some((a) => ends[j].some((b) => distance3(a, b) < 1e-5));
        const candidates = groups.flatMap((first, i) => groups.slice(i + 1).map((second, offset) => ({
          pair: [first, second] as [BevelBoundaryEdge[], BevelBoundaryEdge[]],
          opposed: dot(first[0].crossDir, second[0].crossDir),
          // The rails run beside each other and never meet; a rail and an end cap always do, at a corner.
          onPicked: onPickedFaces(i, i + 1 + offset) && !touching(i, i + 1 + offset),
        })));
        // Faces alone can mislead: a rail and an end cap can lie on those of another picked edge, or in one plane with
        // them, where the chamfer ran on round a corner. So the pair has to be opposed too. On a flat bevel the rails
        // are exactly opposed; only on a curved one, measured at one place of each, they may fall short of it.
        const bevelFace = faceByHash.get(bevelHash);
        const slack = bevelFace && cad.surfaceType(bevelFace) === "plane" ? 1e-4 : 0.5;
        const limit = Math.min(...candidates.map((candidate) => candidate.opposed)) + slack;
        const onPicked = candidates.filter((candidate) => candidate.onPicked && candidate.opposed <= limit);
        const pool = onPicked.length > 0 ? onPicked : candidates;
        const mostOpposed = Math.min(...pool.map((candidate) => candidate.opposed));
        const tied = pool.filter((candidate) => candidate.opposed <= mostOpposed + 1e-6);
        let bestAlong = Number.NEGATIVE_INFINITY;
        for (const candidate of tied) {
          const along = tied.length > 1 ? alongPickedEdge(candidate.pair[0][0], candidate.pair[1][0]) : 0;
          if (along > bestAlong) {
            bestAlong = along;
            pair = candidate.pair;
          }
        }
      }

      if (!pair) return;
      const meanY = (items: BevelBoundaryEdge[]) =>
        items.reduce((sum, item) => sum + item.midpoint.y, 0) / items.length;
      const meanXZ = (items: BevelBoundaryEdge[]) =>
        items.reduce((sum, item) => sum + item.midpoint.x + item.midpoint.z, 0) / items.length;
      const yA = meanY(pair[0]);
      const yB = meanY(pair[1]);
      const chosen = Math.abs(yA - yB) > tolerance
        ? (yA >= yB ? pair[0] : pair[1])
        : (meanXZ(pair[0]) >= meanXZ(pair[1]) ? pair[0] : pair[1]);
      chosen.forEach((item) => keepUpperHashes.add(item.edgeHash));
    });

    const upperEdges: ShapeHandle[] = [];
    const unusedEdges: ShapeHandle[] = [];
    const seenHashes = new Set<number>();
    edges.forEach((edge) => {
      const hash = cad.hashCode(edge, HASH_UPPER_BOUND);
      if (keepUpperHashes.has(hash) && !seenHashes.has(hash)) {
        seenHashes.add(hash);
        upperEdges.push(edge);
      } else {
        unusedEdges.push(edge);
      }
    });
    releaseAll(cad, unusedEdges);
    edgesSettled = true;
    return upperEdges;
  } finally {
    if (!edgesSettled) releaseAll(cad, edges);
    releaseAll(cad, faces);
  }
}

/**
 * Applies a Chamfillet to `edges` of `solid`:
 * 1. Chamfers `edges` with a base setback of `0.5 * amount` at `chamferAngle` (default 45°).
 * 2. Fillets the upper transition edge of each chamfer bevel so ~70% of the bevel
 *    sweeps tangentially into a generous rounded fillet toward the vertical wall
 *    (giving a total vertical height of ~`amount` with ~85% curved fillet and a
 *    ~15% self-supporting build-plate chamfer starter).
 */
export function chamfilletSolid(
  cad: OcctKernel,
  solid: ShapeHandle,
  edges: ShapeHandle[],
  amount: number,
  chamferAngle = 45,
): ShapeHandle {
  const origFaces = cad.getSubShapes(solid, "face");
  let chamfered: ShapeHandle | null = null;
  let upperEdges: ShapeHandle[] = [];
  try {
    const originals: OriginalFaceSnapshot[] = origFaces.map((handle) => ({
      handle,
      surfaceType: cad.surfaceType(handle),
    }));
    const safeAngle = Math.min(75, Math.max(15, Number.isFinite(chamferAngle) ? chamferAngle : 45));
    const chamferDist = amount * 0.5;
    const picked = { runs: pickedEdgeRuns(cad, edges), facePairs: pickedFacePairs(cad, solid, edges) };
    const chamferedSolid = Math.abs(safeAngle - 45) < 0.001
      ? cad.chamfer(solid, edges, chamferDist)
      : chamferDistAngleFromSharedFaces(cad, solid, edges, chamferDist, safeAngle);
    chamfered = chamferedSolid;

    const tolerance = Math.max(1e-4, chamferDist * 1e-3);
    upperEdges = findChamferTransitionEdges(cad, chamferedSolid, originals, tolerance, picked);
    if (upperEdges.length === 0) {
      chamfered = null;
      return chamferedSolid;
    }

    const alphaRad = (safeAngle * Math.PI) / 180;
    const bevelLength = chamferDist / Math.max(Math.cos(alphaRad), Math.sin(alphaRad));
    const halfTurnRad = ((90 - safeAngle) * Math.PI) / 360;
    const targetRadius = (0.7 * bevelLength) / Math.max(0.1, Math.tan(halfTurnRad));

    for (const scale of [1, 0.85, 0.7, 0.5]) {
      const radius = targetRadius * scale;
      if (radius < 0.01) break;
      try {
        const result = cad.fillet(chamferedSolid, upperEdges, radius);
        if (shapeIsValidSolid(cad, result)) {
          cad.release(chamferedSolid);
          chamfered = null;
          return result;
        }
        cad.release(result);
      } catch (error) {
        // A kernel that has run out of memory is no case for a smaller radius; the worker restarts it.
        if (isKernelMemoryFault(error)) throw error;
        // Try a slightly smaller blend radius when adjacent geometry is tight.
      }
    }
    throw new Error("The CAD kernel could not complete this edge treatment");
  } catch (error) {
    if (chamfered !== null) {
      try {
        cad.release(chamfered);
      } catch (releaseError) {
        if (isKernelMemoryFault(releaseError)) throw releaseError;
        // already gone
      }
    }
    throw error;
  } finally {
    releaseAll(cad, upperEdges);
    releaseAll(cad, origFaces);
  }
}
