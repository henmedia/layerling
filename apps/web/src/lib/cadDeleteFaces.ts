import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { cadTriangleFaces } from "@/lib/cadFacePick";
import type { CadFaceInfo } from "@/lib/cadModifierTypes";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { orientedFaceNormal } from "@/lib/cadShell";
import { WALL_EDGE_ANGLE } from "@/lib/cadFaceWall";
import { isKernelMemoryFault } from "@/lib/kernelFault";

// Deleting faces of an exact body (#451) for the CAD modifier worker: the
// faces around the deleted ones grow until they close the gap. It lives
// outside the worker so the end-to-end tests can run it against the real
// OCCT kernel.

/** The raw message when the kernel cannot close the gap; the editor words it for the person (cadModifierUserErrorMessage). */
export const DELETE_FACES_UNCHANGED_MESSAGE = "These faces cannot be deleted: the faces around them do not close the gap.";

const DEFEATURE_TOLERANCE = 1e-4;
/** Tolerance for matching an undeleted face that OCCT merged into a coplanar or co-surface neighbour (tighter than DEFEATURE_TOLERANCE so genuinely flattened nearly-coplanar STL strips still pass). */
const MERGED_FACE_TOLERANCE = 1e-6;
/** The bound the kernel's face groups are hashed with (occt-wasm's meshShape); the faces are hashed alike to find them. */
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

function shapeIsValid(cad: OcctKernel, shape: ShapeHandle) {
  try {
    return Boolean(cad.isValid(shape));
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return false;
  }
}

/** A face's surface kind, area, middle and box: what makes two faces the same face to look at. */
function faceShape(cad: OcctKernel, face: ShapeHandle) {
  const { x, y, z } = cad.getSurfaceCenterOfMass(face);
  const box = cad.getBoundingBox(face);
  return { kind: cad.surfaceType(face), area: cad.getSurfaceArea(face), center: { x, y, z }, box: [box.xmin, box.ymin, box.zmin, box.xmax, box.ymax, box.zmax] };
}

// The box keeps apart faces that only share kind, area and middle, such as the bore and the hub of a spool.
function sameFaceShape(a: ReturnType<typeof faceShape>, b: ReturnType<typeof faceShape>) {
  return a.kind === b.kind && Math.abs(a.area - b.area) <= 1e-6 * Math.max(1, a.area) &&
    Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y, a.center.z - b.center.z) <= 1e-4 &&
    a.box.every((value, index) => Math.abs(value - b.box[index]) <= 1e-4);
}

/** An interior point strictly on `face` with its outward unit normal, or null when none can be sampled. */
function faceInteriorSample(cad: OcctKernel, face: ShapeHandle): { point: Vec3; normal: Vec3 } | null {
  try {
    const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
    if (!Number.isFinite(uMin) || !Number.isFinite(uMax) || !Number.isFinite(vMin) || !Number.isFinite(vMax) || uMax <= uMin || vMax <= vMin) {
      return null;
    }
    // Midpoint first (covers nearly every face in one call), then an interior grid for faces with holes or concavities.
    const probes: Array<[number, number]> = [[0.5, 0.5]];
    for (let i = 1; i <= 5; i += 1) {
      for (let j = 1; j <= 5; j += 1) {
        if (i === 3 && j === 3) continue;
        probes.push([i / 6, j / 6]);
      }
    }
    for (const [fu, fv] of probes) {
      const u = uMin + (uMax - uMin) * fu;
      const v = vMin + (vMax - vMin) * fv;
      if (cad.classifyPointOnFace(face, u, v) !== "in") continue;
      const point = cad.pointOnSurface(face, u, v);
      const raw = cad.surfaceNormal(face, u, v);
      const length = Math.hypot(raw.x, raw.y, raw.z);
      if (length > 0.5) {
        return { point, normal: { x: raw.x / length, y: raw.y / length, z: raw.z / length } };
      }
    }
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
  }
  return null;
}

/**
 * Whether an interior point of a picked face still lies on a remaining face of the same surface kind and outward
 * normal: catches undeleted faces that OCCT's defeature merged with a coplanar or co-cylindrical neighbour into a
 * larger face, which sameFaceShape alone misses because the merged face's area and bounding box changed.
 */
function faceStillOnBody(
  cad: OcctKernel,
  body: ShapeHandle,
  remaining: readonly ShapeHandle[],
  left: readonly ReturnType<typeof faceShape>[],
  kind: string,
  sample: { point: Vec3; normal: Vec3 },
  tolerance = MERGED_FACE_TOLERANCE,
): boolean {
  let vertex: ShapeHandle | null = null;
  try {
    if (cad.classifyPoint(body, sample.point, tolerance) !== "on") return false;
    vertex = cad.makeVertex(sample.point.x, sample.point.y, sample.point.z);
    for (let i = 0; i < remaining.length; i += 1) {
      const info = left[i];
      if (info.kind !== kind) continue;
      const [xmin, ymin, zmin, xmax, ymax, zmax] = info.box;
      if (
        sample.point.x < xmin - 1e-3 || sample.point.x > xmax + 1e-3 ||
        sample.point.y < ymin - 1e-3 || sample.point.y > ymax + 1e-3 ||
        sample.point.z < zmin - 1e-3 || sample.point.z > zmax + 1e-3
      ) continue;
      if (cad.distanceBetween(vertex, remaining[i]) > tolerance) continue;
      const normal = orientedFaceNormal(cad, remaining[i], sample.point);
      const dot = normal.x * sample.normal.x + normal.y * sample.normal.y + normal.z * sample.normal.z;
      if (dot > 0.999) return true;
    }
    return false;
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return false;
  } finally {
    if (vertex !== null) releaseAll(cad, [vertex]);
  }
}

/**
 * Whether a face that is not picked goes on from `face` in the same surface, edge to edge: the one the kernel puts it
 * together with when it cannot delete it. Without one, a face found where the picked one was has grown over the gap,
 * as the top of a plate does over the island of a filled ring groove, and the picked face is gone.
 */
function goesOnBeside(cad: OcctKernel, solid: ShapeHandle, picked: readonly ShapeHandle[], face: ShapeHandle, kind: string): boolean {
  const handles: ShapeHandle[] = [];
  try {
    const edges = cad.getSubShapes(face, "edge");
    handles.push(...edges);
    const edgeHashes = edges.map((edge) => cad.hashCode(edge, HASH_UPPER_BOUND));
    const faces = cad.getSubShapes(solid, "face");
    handles.push(...faces);
    return faces.some((other) => {
      if (cad.surfaceType(other) !== kind || picked.some((one) => cad.isSame(one, other))) return false;
      const shared = new Set(cad.subShapeHashes(other, "edge", HASH_UPPER_BOUND));
      return edges.some((edge, index) => {
        if (!shared.has(edgeHashes[index])) return false;
        const range = cad.curveParameters(edge);
        const point = cad.curvePointAtParam(edge, (range.first + range.last) / 2);
        const a = orientedFaceNormal(cad, face, point), b = orientedFaceNormal(cad, other, point);
        return a.x * b.x + a.y * b.y + a.z * b.z > 0.999;
      });
    });
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return true;
  } finally {
    releaseAll(cad, handles);
  }
}

/**
 * The body without the given faces. Where the faces around them cannot close
 * the gap the kernel does not say so: it hands the body back as it was, or it
 * removes what it can and keeps the rest - a hole picked together with a face
 * that has to stay comes back filled, the other face rebuilt where it was. So
 * the result is accepted only when it is one valid solid and none of the
 * picked faces is still in it, as itself, as a face of the same kind, size
 * and place, or put together with the face beside it; otherwise the plain sentence is thrown and nothing changes.
 *
 * A round wall that is only part of a ring stands as two faces where the
 * round's seam runs through it, and a hole across that seam cuts both. The
 * kernel does not close such a hole (Discussion #3168), but it does once the
 * two halves are one face, so a refused deletion is tried again on the body
 * with the faces of one surface merged.
 */
export function deleteFacesSolid(cad: OcctKernel, solid: ShapeHandle, faces: ShapeHandle[]) {
  try {
    return defeatured(cad, solid, faces);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    const merged = facesMerged(cad, solid, faces);
    if (merged === null) throw error;
    let result: ShapeHandle | null = null;
    try {
      result = defeatured(cad, merged.body, merged.faces);
      // Merging can open the mesh of a sound body (Issue #2646): then the refusal stands.
      if (meshIsOpen(cad, result) && !meshIsOpen(cad, solid)) throw error;
      return result;
    } catch (again) {
      if (result !== null) releaseAll(cad, [result]);
      throw isKernelMemoryFault(again) ? again : error;
    } finally {
      releaseAll(cad, merged.handles);
    }
  }
}

/** What the kernel's history calls a face among the kinds of shape. */
const FACE_KIND = 4;
/** A few stray open edges are the kernel's own (#2195), as in `withoutOpenedMesh`. */
const OPEN_MESH_EDGES = 4;

/** Asked of a copy: a body keeps the mesh made of it, and would later be drawn with that one. */
function meshIsOpen(cad: OcctKernel, body: ShapeHandle) {
  const copy = cad.copy(body);
  try {
    return openMeshEdges(cad, copy) > OPEN_MESH_EDGES;
  } finally {
    releaseAll(cad, [copy]);
  }
}

/**
 * The body with the faces of one surface merged, and the picked ones among them; null when nothing merges, when it is no
 * longer the same sound solid, or when a picked face became one with a face that was not picked.
 */
function facesMerged(cad: OcctKernel, solid: ShapeHandle, picked: ShapeHandle[]): { body: ShapeHandle; faces: ShapeHandle[]; handles: ShapeHandle[] } | null {
  const handles: ShapeHandle[] = [];
  const keep = (handle: ShapeHandle) => {
    handles.push(handle);
    return handle;
  };
  const nothing = () => {
    releaseAll(cad, handles);
    return null;
  };
  try {
    const before = cad.getSubShapes(solid, "face").map(keep);
    const evolution = cad.unifySameDomainWithHistory(solid, before.map((face) => cad.hashCode(face, HASH_UPPER_BOUND)), HASH_UPPER_BOUND);
    const unified = keep(evolution.result);
    const solids = cad.isSolid(unified) ? [unified] : cad.getSubShapes(unified, "solid").map(keep);
    if (solids.length !== 1) return nothing();
    const body = solids[0];
    const after = cad.getSubShapes(unified, "face").map(keep);
    const volume = Math.abs(cad.getVolume(solid));
    if (after.length >= before.length || !shapeIsValid(cad, body) || Math.abs(Math.abs(cad.getVolume(body)) - volume) > 1e-6 * Math.max(1, volume)) return nothing();
    // Where each face went, by position: hashes can repeat. A face left as it was is found in the result itself.
    const became = cad.subShapesIndexed(unified, solid, "face").map((position) => new Set(position >= 0 ? [position] : []));
    const { modifiedIndexed: moves } = evolution;
    for (let at = 0; at < moves.length; at += 3 + 2 * moves[at + 2]) {
      for (let entry = 0; entry < moves[at + 2]; entry += 1) {
        if (moves[at + 3 + 2 * entry] === FACE_KIND) became[moves[at + 1]].add(moves[at + 4 + 2 * entry]);
      }
    }
    const isPicked = before.map((face) => picked.some((other) => cad.isSame(face, other)));
    const wanted = new Set(became.flatMap((places, index) => (isPicked[index] ? [...places] : [])));
    // Every picked face has to be found again, and no other may have become one with it.
    if (isPicked.filter(Boolean).length !== picked.length || became.some((places, index) => (isPicked[index] ? places.size === 0 : [...places].some((place) => wanted.has(place))))) return nothing();
    return { body, faces: [...wanted].map((place) => after[place]), handles };
  } catch (error) {
    releaseAll(cad, handles);
    if (isKernelMemoryFault(error)) throw error;
    return null;
  }
}

function defeatured(cad: OcctKernel, solid: ShapeHandle, faces: ShapeHandle[]) {
  if (faces.length === 0) throw new Error(DELETE_FACES_UNCHANGED_MESSAGE);
  const picked = faces.map((face) => ({ face, shape: faceShape(cad, face), sample: faceInteriorSample(cad, face) }));
  let result: ShapeHandle;
  try {
    result = cad.defeature(solid, faces, DEFEATURE_TOLERANCE);
  } catch (error) {
    // A memory fault has to reach the worker, which restarts the kernel.
    if (isKernelMemoryFault(error)) throw error;
    throw new Error(DELETE_FACES_UNCHANGED_MESSAGE);
  }
  const solids: ShapeHandle[] = [];
  let remaining: ShapeHandle[] = [];
  try {
    if (!cad.isSolid(result)) solids.push(...cad.getSubShapes(result, "solid"));
    const body = cad.isSolid(result) ? result : solids.length === 1 ? solids[0] : null;
    if (body === null || !shapeIsValid(cad, body)) throw new Error(DELETE_FACES_UNCHANGED_MESSAGE);
    remaining = cad.getSubShapes(body, "face");
    const left = remaining.map((face) => faceShape(cad, face));
    if (picked.some(({ face, shape, sample }) => left.some((other) => sameFaceShape(shape, other)) ||
      (sample !== null && faceStillOnBody(cad, body, remaining, left, shape.kind, sample) && goesOnBeside(cad, solid, faces, face, shape.kind)))) {
      throw new Error(DELETE_FACES_UNCHANGED_MESSAGE);
    }
    releaseAll(cad, [...remaining, ...(body === result ? [] : [result]), ...solids.filter((other) => other !== body)]);
    return body;
  } catch (error) {
    releaseAll(cad, [...remaining, result, ...solids]);
    throw error;
  }
}

const round6 = (value: number) => Math.round(value * 1e6) / 1e6 || 0;

/** The angle (degrees) between two outward normals: how far the surface turns from one face to the other. */
function turn(a: Vec3, b: Vec3) {
  return (Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))) * 180) / Math.PI;
}

/** Where along a shared edge the turn is taken (share of its parameter range): it can change along the edge, as where a bore meets a slope. */
const BEND_SAMPLES = [1 / 4, 1 / 2, 3 / 4];

/**
 * The faces of a body, for the panel's check of the picked faces and the
 * MCP's face list, with each face's width and the faces it shares an edge
 * with, which say which thin faces go along when faces are deleted
 * (cadThinFaces). For each of them it also has how far the surface turns
 * there, which says how far the whole wall reaches (cadFaceWall).
 */
export function cadFaceList(cad: OcctKernel, solid: ShapeHandle): CadFaceInfo[] {
  const faces = cad.getSubShapes(solid, "face");
  // Each face's edges, fetched once for all its neighbours.
  const faceEdges = new Map<number, ShapeHandle[]>();
  try {
    // Each face's own edges, not the kernel's edge-to-face map: that one grows with the square of the faces.
    const facesByEdge = new Map<number, number[]>();
    const neighbours = faces.map(() => new Set<number>());
    const edgeCounts: number[] = [];
    faces.forEach((face, id) => {
      const hashes = cad.subShapeHashes(face, "edge", HASH_UPPER_BOUND);
      edgeCounts.push(hashes.length);
      hashes.forEach((hash) => {
        const others = facesByEdge.get(hash) ?? [];
        others.filter((other) => other !== id).forEach((other) => {
          neighbours[id].add(other);
          neighbours[other].add(id);
        });
        others.push(id);
        facesByEdge.set(hash, others);
      });
    });
    const list = faces.map((face, id) => {
      const kind = cad.surfaceType(face);
      const center = cad.getSurfaceCenterOfMass(face);
      const area = cad.getSurfaceArea(face);
      // getLength of a face is the length of its edges.
      const perimeter = cad.getLength(face);
      const width = perimeter > 0 ? (2 * area) / perimeter : 0;
      const info: CadFaceInfo = { id, kind, area, center: { x: center.x, y: center.y, z: center.z }, width, neighbours: [...neighbours[id]], bends: [] };
      if (kind === "plane") {
        const normal = orientedFaceNormal(cad, face, center);
        info.normal = { x: round6(normal.x), y: round6(normal.y), z: round6(normal.z) };
      }
      return info;
    });
    const edgesOf = (id: number) => {
      let edges = faceEdges.get(id);
      if (!edges) {
        edges = cad.getSubShapes(faces[id], "edge");
        faceEdges.set(id, edges);
      }
      return edges;
    };
    /*
     * How far two neighbouring faces turn at the edges they share: two flat
     * faces by their normals, else at points along each shared edge of the face
     * with fewer edges, so a plate's top is not walked for every hole in it.
     * The wall only asks whether the turn passes WALL_EDGE_ANGLE, so the first
     * turn past it is the answer. One that cannot be measured counts as sharp.
     */
    const bendBetween = (one: CadFaceInfo, other: CadFaceInfo) => {
      if (one.normal && other.normal) return turn(one.normal, other.normal);
      const [a, b] = edgeCounts[one.id] <= edgeCounts[other.id] ? [one, other] : [other, one];
      try {
        let bend = -1;
        for (const edge of edgesOf(a.id)) {
          if (!facesByEdge.get(cad.hashCode(edge, HASH_UPPER_BOUND))?.includes(b.id)) continue;
          const range = cad.curveParameters(edge);
          for (const share of BEND_SAMPLES) {
            const point = cad.curvePointAtParam(edge, range.first + (range.last - range.first) * share);
            bend = Math.max(bend, turn(a.normal ?? orientedFaceNormal(cad, faces[a.id], point), b.normal ?? orientedFaceNormal(cad, faces[b.id], point)));
            if (bend > WALL_EDGE_ANGLE) return bend;
          }
        }
        return bend < 0 ? 180 : bend;
      } catch (error) {
        // A memory fault has to reach the worker, which restarts the kernel; any other failure counts as a sharp edge.
        if (isKernelMemoryFault(error)) throw error;
        return 180;
      }
    };
    const bends = new Map<number, number>();
    list.forEach((info) => {
      info.bends = info.neighbours.map((other) => {
        const key = Math.min(info.id, other) * faces.length + Math.max(info.id, other);
        let bend = bends.get(key);
        if (bend === undefined) {
          bend = bendBetween(info, list[other]);
          bends.set(key, bend);
        }
        return bend;
      });
    });
    return list;
  } finally {
    faceEdges.forEach((edges) => releaseAll(cad, edges));
    releaseAll(cad, faces);
  }
}

/**
 * The body's tessellation for picking, with the face id (its place in
 * getSubShapes order) of every triangle.
 */
export function cadFaceTessellation(cad: OcctKernel, shape: ShapeHandle, options: { linearDeflection: number; angularDeflection: number }) {
  const mesh = cad.meshShape(shape, options);
  const faces = cad.getSubShapes(shape, "face");
  try {
    const hashes = faces.map((face) => cad.hashCode(face, HASH_UPPER_BOUND));
    return {
      positions: new Float32Array(mesh.positions),
      indices: new Uint32Array(mesh.indices),
      triangleFaces: cadTriangleFaces(mesh.faceGroups ?? [], hashes, mesh.triangleCount),
    };
  } finally {
    releaseAll(cad, faces);
  }
}
