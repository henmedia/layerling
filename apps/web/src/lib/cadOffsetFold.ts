import { JoinType, type BoundingBox, type OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/*
 * Guard and workaround for folded offset surfaces (Issue #3175): a smooth loft that closes to a tiny planar end cap
 * (such as the oval head's 0.8 % crown disc) meets that cap nearly tangentially. Under JoinType.Intersection (and
 * inside OCCT's thick-solid shell), BRepOffset_MakeOffset enlarges the underlying B-spline surface at both ends to
 * intersect neighboring planes, pushing the surface past the tiny cap and folding or detaching the crown seam by
 * several millimetres while OCCT still reports the solid as valid.
 *
 * `offsetSurfaceFolded` is deliberately narrow so it never rejects valid offset surfaces that carry coarse OCCT
 * edge tolerances on piecewise B-spline intersections (such as narrowBoth roundRoof/wedge shells). It only checks
 * offset faces bordering a tiny nearly-tangent planar end face, catching both symptoms cheaply without tessellation:
 *   1. A loose bounding box that shoots past `baseBox +/- distance` (EnLargeFace extension on the underlying B-spline).
 *   2. An edge on that offset face whose 3D curve ends far from its own vertices (detached seam).
 * Ordinary bodies of analytic faces, and free-surface bodies without a tiny tangent end cap, return false immediately.
 *
 * `offsetAroundTinyEndFace` builds sharp offsets cleanly around such a cap: JoinType.Arc leaves the cap unextended,
 * so when Arc adds no blend faces (inward offsets of convex bodies) it is already sharp; when Arc rounds an edge
 * away from the cap (the outward neck rim), the body is split safely below the cap, the lower part is offset with
 * JoinType.Intersection without the cap problem, and the two clean offset halves are fused where their surfaces match.
 */

const PLAIN_SURFACES = new Set(["plane", "cylinder", "cone", "sphere", "torus"]);

/** Maximum ratio of a tiny end cap's area to the bounding-box area of its neighboring free surface. */
const TINY_END_FACE_AREA_RATIO = 1e-3;
/** Minimum |dot(capNormal, freeFaceNormal)| along the shared edge to count as a nearly-tangent cap (~31 deg). */
const TINY_END_TANGENT_COSINE = 0.85;
/** Minimum endpoint-to-vertex gap on an offset face's edge that flags a detached seam (mm). */
const EDGE_VERTEX_GAP_MIN = 0.15;
/** Relative endpoint-to-vertex gap (share of offset distance) that flags a detached seam. */
const EDGE_VERTEX_GAP_RATIO = 0.1;
/** How far an offset face's loose box may exceed baseBox +/- distance before flagging an EnLargeFace extension (mm). */
const ENLARGED_SURFACE_OVERSHOOT_MM = 0.05;

export type TinyTangentEndFace = {
  center: Vec3;
  normal: Vec3;
  freeMin: number;
  freeMax: number;
  count: number;
  baseFaceCount: number;
  baseFreeCount: number;
};

function mustSurface(error: unknown) {
  if (isKernelMemoryFault(error)) return true;
  return error instanceof Error && /is not a function/.test(error.message);
}

function releaseAll(cad: OcctKernel, handles: ShapeHandle[]) {
  for (const handle of handles) {
    try {
      cad.release(handle);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  }
}

function faceNormalAt(cad: OcctKernel, face: ShapeHandle, point: Vec3): Vec3 {
  const uv = cad.uvFromPoint(face, point);
  const raw = cad.surfaceNormal(face, uv.u, uv.v);
  const length = Math.hypot(raw.x, raw.y, raw.z) || 1;
  return { x: raw.x / length, y: raw.y / length, z: raw.z / length };
}

function boxAreaApprox(box: BoundingBox) {
  const dx = Math.max(0, box.xmax - box.xmin);
  const dy = Math.max(0, box.ymax - box.ymin);
  const dz = Math.max(0, box.zmax - box.zmin);
  return 2 * (dx * dy + dy * dz + dz * dx);
}

function unionBoxes(boxes: readonly BoundingBox[]): BoundingBox {
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity, zmin = Infinity, zmax = -Infinity;
  for (const b of boxes) {
    if (b.xmin < xmin) xmin = b.xmin;
    if (b.xmax > xmax) xmax = b.xmax;
    if (b.ymin < ymin) ymin = b.ymin;
    if (b.ymax > ymax) ymax = b.ymax;
    if (b.zmin < zmin) zmin = b.zmin;
    if (b.zmax > zmax) zmax = b.zmax;
  }
  return { xmin, xmax, ymin, ymax, zmin, zmax };
}

function boxOvershoot(box: BoundingBox, base: BoundingBox, distance: number) {
  return Math.max(
    base.xmin - distance - box.xmin,
    box.xmax - (base.xmax + distance),
    base.ymin - distance - box.ymin,
    box.ymax - (base.ymax + distance),
    base.zmin - distance - box.zmin,
    box.zmax - (base.zmax + distance),
  );
}

/** Whether a planar face meets a neighboring curved face nearly tangentially along a shared edge. */
function meetsNearlyTangentially(cad: OcctKernel, planeFace: ShapeHandle, planeNormal: Vec3, otherFace: ShapeHandle) {
  const shared = cad.sharedEdges(planeFace, otherFace);
  try {
    for (const edge of shared) {
      try {
        const range = cad.curveParameters(edge);
        const mid = cad.curvePointAtParam(edge, (range.first + range.last) / 2);
        const normal = faceNormalAt(cad, otherFace, mid);
        if (Math.abs(normal.x * planeNormal.x + normal.y * planeNormal.y + normal.z * planeNormal.z) > TINY_END_TANGENT_COSINE) {
          return true;
        }
      } catch (error) {
        if (mustSurface(error)) throw error;
      }
    }
    return false;
  } finally {
    releaseAll(cad, shared);
  }
}

/** Projection span of a set of faces along `axis`, sampled along their boundary edges. */
function facesProjectionRange(cad: OcctKernel, faces: readonly ShapeHandle[], axis: Vec3) {
  let min = Infinity;
  let max = -Infinity;
  for (const face of faces) {
    const edges = cad.getSubShapes(face, "edge");
    try {
      for (const edge of edges) {
        try {
          const range = cad.curveParameters(edge);
          for (const share of [0, 0.25, 0.5, 0.75, 1]) {
            const point = cad.curvePointAtParam(edge, range.first + (range.last - range.first) * share);
            const proj = point.x * axis.x + point.y * axis.y + point.z * axis.z;
            if (proj < min) min = proj;
            if (proj > max) max = proj;
          }
        } catch (error) {
          if (mustSurface(error)) throw error;
        }
      }
    } finally {
      releaseAll(cad, edges);
    }
  }
  return { min, max };
}

function buildFaceAdjacency(faceCount: number, edgeToFace: { offsets: ArrayLike<number>; values: ArrayLike<number> }) {
  const adj = Array.from({ length: faceCount }, () => new Set<number>());
  for (let ei = 0; ei + 1 < edgeToFace.offsets.length; ei += 1) {
    const start = edgeToFace.offsets[ei];
    const end = edgeToFace.offsets[ei + 1];
    for (let i = start; i < end; i += 1) {
      for (let j = i + 1; j < end; j += 1) {
        adj[edgeToFace.values[i]].add(edgeToFace.values[j]);
        adj[edgeToFace.values[j]].add(edgeToFace.values[i]);
      }
    }
  }
  return adj;
}

/** Whether any edge on `face` has a 3D curve whose endpoints sit further than `gapLimit` from its vertices. */
function hasDetachedEdge(cad: OcctKernel, face: ShapeHandle, gapLimit: number): boolean {
  const edges = cad.getSubShapes(face, "edge");
  try {
    for (const edge of edges) {
      let p0: Vec3;
      let p1: Vec3;
      try {
        const range = cad.curveParameters(edge);
        p0 = cad.curvePointAtParam(edge, range.first);
        p1 = cad.curvePointAtParam(edge, range.last);
      } catch (error) {
        if (mustSurface(error)) throw error;
        continue;
      }
      const verts = cad.getSubShapes(edge, "vertex");
      try {
        for (const vert of verts) {
          const vp = cad.vertexPosition(vert);
          const d0 = Math.hypot(vp.x - p0.x, vp.y - p0.y, vp.z - p0.z);
          const d1 = Math.hypot(vp.x - p1.x, vp.y - p1.y, vp.z - p1.z);
          if (Math.min(d0, d1) > gapLimit) return true;
        }
      } finally {
        releaseAll(cad, verts);
      }
    }
    return false;
  } finally {
    releaseAll(cad, edges);
  }
}

/**
 * Whether an offset or shell candidate has a folded/corrupted offset surface where an offset face borders a tiny
 * nearly-tangent planar end face (Issue #3175). Narrow and cheap: returns false immediately when no face has an
 * offset surface or no planar end cap borders one.
 */
export function offsetSurfaceFolded(cad: OcctKernel, base: ShapeHandle, candidate: ShapeHandle, distance: number): boolean {
  const faces = cad.getSubShapes(candidate, "face");
  try {
    const types = faces.map((face) => cad.surfaceType(face));
    const isOffset = types.map((type) => type === "offset");
    if (!isOffset.some(Boolean) || !types.includes("plane")) return false;

    const anc = cad.ancestorsIndexed(candidate, "edge", "face");
    const adj = buildFaceAdjacency(faces.length, anc);
    const gapLimit = Math.max(EDGE_VERTEX_GAP_MIN, distance * EDGE_VERTEX_GAP_RATIO);
    let baseBox: BoundingBox | null = null;

    for (let i = 0; i < faces.length; i += 1) {
      if (types[i] !== "plane") continue;
      const neighbors = [...adj[i]];
      if (neighbors.length === 0 || !neighbors.every((n) => !PLAIN_SURFACES.has(types[n]))) continue;
      const offNeighbors = neighbors.filter((n) => isOffset[n]);
      if (offNeighbors.length === 0) continue;
      const tinyArea = cad.getSurfaceArea(faces[i]);
      const offBoxes = offNeighbors.map((n) => cad.getBoundingBox(faces[n], { precise: false }));
      const refArea = boxAreaApprox(unionBoxes(offBoxes));
      if (!(refArea > 0) || tinyArea / refArea > TINY_END_FACE_AREA_RATIO) continue;
      const center = cad.getSurfaceCenterOfMass(faces[i]);
      const normal = faceNormalAt(cad, faces[i], center);
      if (!offNeighbors.some((n) => meetsNearlyTangentially(cad, faces[i], normal, faces[n]))) continue;

      // 1. EnLargeFace loose-box overshoot: an unextended Geom_OffsetSurface stays within baseBox +/- distance.
      baseBox ??= cad.getBoundingBox(base, { precise: false });
      for (const offBox of offBoxes) {
        if (boxOvershoot(offBox, baseBox, distance) > ENLARGED_SURFACE_OVERSHOOT_MM) return true;
      }
      // 2. Detached seam edge on that offset face.
      for (const n of offNeighbors) {
        if (hasDetachedEdge(cad, faces[n], gapLimit)) return true;
      }
    }
    return false;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, faces);
  }
}

/**
 * Finds a tiny planar end cap meeting a free surface nearly tangentially (e.g. an oval head's crown disc).
 * Returns null immediately on bodies made of analytic faces only.
 */
export function findTinyTangentEndFace(cad: OcctKernel, solid: ShapeHandle): TinyTangentEndFace | null {
  const faces = cad.getSubShapes(solid, "face");
  try {
    const types = faces.map((face) => cad.surfaceType(face));
    const baseFreeCount = types.filter((type) => !PLAIN_SURFACES.has(type)).length;
    if (baseFreeCount === 0) return null;

    const anc = cad.ancestorsIndexed(solid, "edge", "face");
    const adj = buildFaceAdjacency(faces.length, anc);
    const found: Array<{ center: Vec3; normal: Vec3; freeMin: number; freeMax: number }> = [];

    for (let i = 0; i < faces.length; i += 1) {
      if (types[i] !== "plane") continue;
      const neighbors = [...adj[i]];
      if (neighbors.length === 0 || !neighbors.every((n) => !PLAIN_SURFACES.has(types[n]))) continue;
      const tinyArea = cad.getSurfaceArea(faces[i]);
      const freeFaces = neighbors.map((n) => faces[n]);
      const refArea = boxAreaApprox(unionBoxes(freeFaces.map((f) => cad.getBoundingBox(f, { precise: false }))));
      if (!(refArea > 0) || tinyArea / refArea > TINY_END_FACE_AREA_RATIO) continue;
      const center = cad.getSurfaceCenterOfMass(faces[i]);
      const normal = faceNormalAt(cad, faces[i], center);
      if (!freeFaces.some((f) => meetsNearlyTangentially(cad, faces[i], normal, f))) continue;
      const { min: freeMin, max: freeMax } = facesProjectionRange(cad, freeFaces, normal);
      if (freeMax > freeMin) found.push({ center, normal, freeMin, freeMax });
    }
    if (found.length === 0) return null;
    return {
      ...found[0],
      count: found.length,
      baseFaceCount: faces.length,
      baseFreeCount,
    };
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, faces);
  }
}

/**
 * Counts faces and non-plain faces on `arc`, and finds the lowest reach along `normal` of the offset face(s)
 * bordering the tiny end cap so the splice plane stays safely above any Arc blend face.
 */
function inspectArcOffset(cad: OcctKernel, arc: ShapeHandle, normal: Vec3, tinyCenter: Vec3, signedDistance: number) {
  const faces = cad.getSubShapes(arc, "face");
  try {
    const types = faces.map((face) => cad.surfaceType(face));
    const freeCount = types.filter((type) => !PLAIN_SURFACES.has(type)).length;
    const anc = cad.ancestorsIndexed(arc, "edge", "face");
    const adj = buildFaceAdjacency(faces.length, anc);
    const expectedTop = tinyCenter.x * normal.x + tinyCenter.y * normal.y + tinyCenter.z * normal.z;
    const distAbs = Math.abs(signedDistance);
    let bestCapOffMin: number | null = null;
    for (let i = 0; i < faces.length; i += 1) {
      if (types[i] !== "plane") continue;
      const neighbors = [...adj[i]];
      const offNeighbors = neighbors.filter((n) => types[n] === "offset");
      if (offNeighbors.length === 0) continue;
      const tinyArea = cad.getSurfaceArea(faces[i]);
      const offFaces = offNeighbors.map((n) => faces[n]);
      const refArea = boxAreaApprox(unionBoxes(offFaces.map((f) => cad.getBoundingBox(f, { precise: false }))));
      if (!(refArea > 0) || tinyArea / refArea > TINY_END_FACE_AREA_RATIO) continue;
      const c = cad.getSurfaceCenterOfMass(faces[i]);
      const along = c.x * normal.x + c.y * normal.y + c.z * normal.z;
      if (Math.abs((along - expectedTop) - signedDistance) > Math.max(0.5, distAbs * 0.2)) continue;
      const { min } = facesProjectionRange(cad, offFaces, normal);
      if (Number.isFinite(min)) bestCapOffMin = bestCapOffMin === null ? min : Math.min(bestCapOffMin, min);
    }
    return { faceCount: faces.length, freeCount, capOffMin: bestCapOffMin };
  } finally {
    releaseAll(cad, faces);
  }
}

function closeShell(cad: OcctKernel, shape: ShapeHandle) {
  if (cad.getShapeType(shape) !== "shell") return shape;
  try {
    return cad.makeSolid(shape);
  } finally {
    releaseAll(cad, [shape]);
  }
}

/**
 * Builds a sharp offset around a tiny tangent end cap without triggering OCCT's crown fold:
 * - Uses JoinType.Arc directly when it introduces no blend faces (e.g. inward offset of convex oval heads).
 * - Otherwise cuts the input safely below the cap, offsets that cap-free lower part with JoinType.Intersection,
 *   and fuses it with the smooth crown half from JoinType.Arc where both offset surfaces coincide.
 * `accept` validates a candidate and takes ownership of its handle when returning non-null.
 */
export function offsetAroundTinyEndFace<T>(
  cad: OcctKernel,
  solid: ShapeHandle,
  tiny: TinyTangentEndFace,
  distance: number,
  shrink: boolean,
  tolerances: readonly number[],
  accept: (candidate: ShapeHandle) => T | null,
): T | null {
  const signed = shrink ? -distance : distance;
  const n = tiny.normal;
  const negN: Vec3 = { x: -n.x, y: -n.y, z: -n.z };
  const topAlong = tiny.center.x * n.x + tiny.center.y * n.y + tiny.center.z * n.z;
  const pointAt = (along: number): Vec3 => ({
    x: tiny.center.x + n.x * (along - topAlong),
    y: tiny.center.y + n.y * (along - topAlong),
    z: tiny.center.z + n.z * (along - topAlong),
  });

  for (const tolerance of tolerances) {
    const owned: ShapeHandle[] = [];
    const own = (handle: ShapeHandle) => {
      owned.push(handle);
      return handle;
    };
    let handedOn: ShapeHandle | null = null;
    try {
      const arc = own(closeShell(cad, cad.offset(solid, signed, tolerance, JoinType.Arc)));
      if (!cad.isValid(arc) || offsetSurfaceFolded(cad, solid, arc, distance)) continue;

      const info = inspectArcOffset(cad, arc, n, tiny.center, signed);
      // When Arc added no blend faces, every edge is already sharp (such as inward offsets of oval heads).
      if (info.faceCount <= tiny.baseFaceCount && info.freeCount <= tiny.baseFreeCount) {
        const accepted = accept(arc);
        if (accepted !== null) {
          handedOn = arc;
          return accepted;
        }
        continue;
      }

      if (tiny.count !== 1) continue;
      const span = tiny.freeMax - tiny.freeMin;
      const arcMin = info.capOffMin ?? tiny.freeMin + distance * 1.5;
      const wantedCut = Math.max(tiny.freeMin + span * 0.48, arcMin + Math.max(2, distance * 0.5));
      const maxCut = tiny.freeMax - Math.max(distance * 2 + 5, 12);
      const cutAlong = Math.min(wantedCut, maxCut);
      if (!(cutAlong > arcMin + 0.5 && cutAlong < tiny.freeMax - 2)) continue;
      const margin = Math.min(Math.max(distance * 2 + 4, 15), (tiny.freeMax - cutAlong) * 0.5);
      if (!(margin > (shrink ? distance : 0) + 1 && cutAlong + margin < tiny.freeMax - 1)) continue;

      const lowerIn = own(cad.common(solid, own(cad.halfSpace(pointAt(cutAlong + margin), negN))));
      const sharpLow = own(closeShell(cad, cad.offset(lowerIn, signed, tolerance, JoinType.Intersection)));
      if (!cad.isValid(sharpLow) || offsetSurfaceFolded(cad, lowerIn, sharpLow, distance)) continue;

      const topHalf = own(cad.common(arc, own(cad.halfSpace(pointAt(cutAlong), n))));
      const botHalf = own(cad.common(sharpLow, own(cad.halfSpace(pointAt(cutAlong), negN))));
      const fused = own(cad.fuse(topHalf, botHalf));
      const solids = cad.isSolid(fused) ? [fused] : cad.getSubShapes(fused, "solid").map(own);
      if (solids.length !== 1) continue;

      const accepted = accept(solids[0]);
      if (accepted !== null) {
        handedOn = solids[0];
        return accepted;
      }
    } catch (error) {
      if (mustSurface(error)) throw error;
    } finally {
      releaseAll(cad, handedOn === null ? owned : owned.filter((handle) => handle !== handedOn));
    }
  }
  return null;
}
