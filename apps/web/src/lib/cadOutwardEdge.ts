import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

export const OUTWARD_EDGE_FLAT_FACE_MESSAGE = "An outward fillet or chamfer needs a flat face beside each picked edge";
export const OUTWARD_EDGE_FAILED_MESSAGE = "The outward fillet or chamfer cannot be built on these edges at this size";

type Plane = { point: Vec3; normal: Vec3 };

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const add = (a: Vec3, b: Vec3, scale = 1): Vec3 => ({ x: a.x + b.x * scale, y: a.y + b.y * scale, z: a.z + b.z * scale });
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(a.x, a.y, a.z);
  return length < 1e-12 ? { x: 0, y: 0, z: 0 } : { x: a.x / length, y: a.y / length, z: a.z / length };
};

function edgeMiddle(cad: OcctKernel, edge: ShapeHandle): Vec3 {
  const { first, last } = cad.curveParameters(edge);
  return cad.curvePointAtParam(edge, (first + last) / 2);
}

/**
 * The plane of a flat face, its normal turned to point out of the body: the kernel's normal follows the surface, which
 * a reversed face turns against the body's outside, so a point just off the face's middle tells which way is out.
 */
function outwardPlane(cad: OcctKernel, solid: ShapeHandle, face: ShapeHandle, size: number): Plane {
  const bounds = cad.uvBounds(face);
  const point = cad.getSurfaceCenterOfMass(face);
  const { u, v } = cad.uvFromPoint(face, point);
  const normal = unit(cad.surfaceNormal(face, Number.isFinite(u) ? u : (bounds.uMin + bounds.uMax) / 2, Number.isFinite(v) ? v : (bounds.vMin + bounds.vMax) / 2));
  const step = Math.max(1e-4, Math.min(size, 1) * 1e-2);
  const inside = cad.containsPoint(solid, add(point, normal, step), 1e-7);
  return { point, normal: inside ? { x: -normal.x, y: -normal.y, z: -normal.z } : normal };
}

function samePlane(a: Plane, b: Plane, tolerance: number) {
  return dot(a.normal, b.normal) > 1 - 1e-9 && Math.abs(dot(add(b.point, a.point, -1), a.normal)) < tolerance;
}

/**
 * The flat face each picked edge runs out along: of the two faces that meet at the edge, the flat one, and where both
 * are flat the one lying flattest (its normal nearest straight up or down), the bottom of a body on the plate or its
 * top. So the bottom edges of a box flare out into a foot over the plate, and its top edges into a brim, the way the
 * shape's Foot and Top Flare do (Discussion #2753); a wall's upright edge runs out along the first of its two walls.
 */
function runOutPlane(cad: OcctKernel, solid: ShapeHandle, faces: ShapeHandle[], edge: ShapeHandle, size: number): Plane {
  const touching = faces.filter((face) => cad.getSubShapes(face, "edge").some((candidate) => cad.isSame(candidate, edge)));
  const flat = touching.filter((face) => cad.surfaceType(face) === "plane").map((face) => outwardPlane(cad, solid, face, size));
  if (flat.length === 0) throw new Error(OUTWARD_EDGE_FLAT_FACE_MESSAGE);
  return flat.reduce((best, plane) => (Math.abs(plane.normal.y) > Math.abs(best.normal.y) + 1e-9 ? plane : best), flat[0]);
}

/**
 * A slab laid against the body beyond `plane`: a square far wider than the body, in the plane, pushed out along the
 * plane's outward normal.
 */
function slabBeyond(cad: OcctKernel, plane: Plane, centre: Vec3, half: number, thickness: number) {
  const n = plane.normal;
  const helper = Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const u = unit(cross(n, helper));
  const v = unit(cross(n, u));
  // The body's centre moved onto the plane, so the square is centred on the body.
  const origin = add(centre, n, dot(add(plane.point, centre, -1), n));
  const corner = (a: number, b: number) => add(add(origin, u, a * half), v, b * half);
  const points = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  const wire = cad.makeWire(points.map((point, index) => cad.makeLineEdge(point, points[(index + 1) % points.length])));
  return cad.extrude(cad.makeFace(wire), n.x * thickness, n.y * thickness, n.z * thickness);
}

function onlySolid(cad: OcctKernel, shape: ShapeHandle) {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid");
  if (solids.length !== 1) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
  return solids[0];
}

/**
 * An outward fillet or chamfer (Discussion #2775): a "negative" size that runs the edge out into a foot instead of
 * cutting it back. The picked edge's flat face (see runOutPlane) is carried on past the edge by `size`, and the corner
 * between it and the other face is filled with a quarter round (a cove) or a 45 degree wedge.
 *
 * The kernel only rounds an edge where two faces meet, so the body is given that face for a moment, as the shape's
 * Foot and Top Flare do (cadFlare.ts): a slab far wider than the body laid against the flat face, fused with it, the
 * picked edges, now inner corners between the other face and the slab, filled by the kernel's own fillet or chamfer,
 * and the slab cut away again. Edges on one plane take one slab, so a ring of edges round a foot is filled as one
 * chain with its corners mitred.
 */
export function outwardEdgeSolid(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], size: number, chamfer: boolean): ShapeHandle {
  if (!(size > 0) || edges.length === 0) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
  const box = cad.getBoundingBox(solid);
  const extent = Math.max(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin, size);
  const tolerance = 1e-6 * Math.max(1, extent);
  const centre = { x: (box.xmin + box.xmax) / 2, y: (box.ymin + box.ymax) / 2, z: (box.zmin + box.zmax) / 2 };
  // As with the flare, the slab reaches far past the body: at a sharp tip the mitred run-out goes many times its size
  // beyond it.
  const half = extent + size * 400 + 1;
  const thickness = Math.max(1, size);
  const faces = cad.getSubShapes(solid, "face");
  const groups: { plane: Plane; middles: Vec3[] }[] = [];
  for (const edge of edges) {
    const plane = runOutPlane(cad, solid, faces, edge, size);
    const middle = edgeMiddle(cad, edge);
    const group = groups.find((candidate) => samePlane(candidate.plane, plane, tolerance));
    if (group) group.middles.push(middle);
    else groups.push({ plane, middles: [middle] });
  }
  let body = solid;
  for (const { plane, middles } of groups) {
    const slab = slabBeyond(cad, plane, centre, half, thickness);
    const fused = onlySolid(cad, cad.fuse(body, slab));
    // The picked edges, found again on the fused body by their middles: the fuse keeps them where they were.
    const vertexAt = (point: Vec3) => cad.makeVertex(point.x, point.y, point.z);
    const probes = middles.map(vertexAt);
    const targets = cad.getSubShapes(fused, "edge").filter((edge) => {
      const middle = edgeMiddle(cad, edge);
      if (Math.abs(dot(add(middle, plane.point, -1), plane.normal)) > tolerance * 10) return false;
      return probes.some((probe) => cad.distanceBetween(edge, probe) < tolerance * 10);
    });
    if (targets.length === 0) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
    let filled: ShapeHandle;
    try {
      filled = onlySolid(cad, chamfer ? cad.chamfer(fused, targets, size) : cad.fillet(fused, targets, size));
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
    }
    // Cut the slab away again: a slab a little larger on every side.
    const cutter = slabBeyond(cad, plane, centre, half + 1, thickness + 1);
    const cut = onlySolid(cad, cad.cut(filled, cutter));
    if (!cad.isValid(cut) || !(cad.getVolume(cut) > cad.getVolume(body))) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
    body = cut;
  }
  return body;
}
