import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";

export const OUTWARD_EDGE_FLAT_FACE_MESSAGE = "An outward fillet or chamfer needs a flat face beside each picked edge";
export const OUTWARD_EDGE_FAILED_MESSAGE = "The outward fillet or chamfer cannot be built on these edges at this size";

/**
 * The chamfer angle a stored edge feature was actually built with (Discussion #3214): before outward chamfers took an
 * angle, the window and MCP still saved `chamferAngle` on outward chamfers while building a 45 degree wedge. Saved
 * outward chamfers without `outwardAngle` therefore keep 45 degrees when rebuilt (history, edit, resize, copy).
 */
export function effectiveEdgeChamferAngle(feature: {
  kind: string;
  chamferAngle?: number;
  outward?: boolean;
  outwardAngle?: true;
}): number {
  if (feature.kind === "chamfer" && feature.outward && !feature.outwardAngle) return 45;
  return feature.chamferAngle ?? 45;
}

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
 * The plane of a flat face, its normal pointing out of the body. The kernel's normal already follows the face's
 * orientation (as orientedFaceNormal in cadShell.ts relies on); it is read at the picked edge's middle, a point that
 * lies on the face whatever its shape. The face's centre of mass could lie in its hole, on the rim of a tube or a
 * washer.
 */
function outwardPlane(cad: OcctKernel, face: ShapeHandle, point: Vec3): Plane {
  const { u, v } = cad.uvFromPoint(face, point);
  return { point, normal: unit(cad.surfaceNormal(face, u, v)) };
}

function samePlane(a: Plane, b: Plane, tolerance: number) {
  return dot(a.normal, b.normal) > 1 - 1e-9 && Math.abs(dot(add(b.point, a.point, -1), a.normal)) < tolerance;
}

/**
 * Whether `face` is flat: either an analytic plane, or a B-spline/Bezier surface whose control net lies in one plane
 * (as on the ruled bottom strips of a sectioned loft, #2764). Because a NURBS surface with positive weights stays
 * inside the convex hull of its poles, coplanar poles guarantee the whole surface is planar.
 */
export function isPlanarFace(cad: OcctKernel, face: ShapeHandle): boolean {
  const kind = cad.surfaceType(face);
  if (kind === "plane") return true;
  if (kind !== "bspline" && kind !== "bezier") return false;
  try {
    const data = cad.surfaceData(face);
    const bspline = data.kind === "bspline" ? data.bspline : data.kind === "bezier" ? data.bspline : undefined;
    if (!bspline || bspline.poles.length === 0) return false;
    const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
    const u = (uMin + uMax) / 2;
    const v = (vMin + vMax) / 2;
    const origin = cad.pointOnSurface(face, u, v);
    const normal = unit(cad.surfaceNormal(face, u, v));
    if (dot(normal, normal) < 0.5) return false;
    const off = bspline.poles.reduce((most, row) => row.reduce((far, pole) => Math.max(far, Math.abs(dot(add(pole, origin, -1), normal))), most), 0);
    const within = (box: ReturnType<OcctKernel["getBoundingBox"]>) => off <= 1e-6 * Math.max(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin, 1);
    // The rough box first, which holds the precise one: that takes seconds on a free wall the kernel wrote out after an offset.
    return within(cad.getBoundingBox(face, { precise: false })) && within(cad.getBoundingBox(face, false));
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return false;
  }
}

/**
 * The flat face each picked edge runs out along: of the two faces that meet at the edge, the flat one, and where both
 * are flat the one lying flattest (its normal nearest straight up or down), the bottom of a body on the plate or its
 * top. So the bottom edges of a box flare out into a foot over the plate, and its top edges into a brim, the way the
 * shape's Foot and Top Flare do (Discussion #2753); a wall's upright edge runs out along the first of its two walls.
 */
function runOutPlane(cad: OcctKernel, faces: ShapeHandle[], edge: ShapeHandle, own: OwnShape): Plane {
  const touching = faces.filter((face) => cad.getSubShapes(face, "edge").map(own).some((candidate) => cad.isSame(candidate, edge)));
  const middle = edgeMiddle(cad, edge);
  const flat = touching.filter((face) => isPlanarFace(cad, face)).map((face) => outwardPlane(cad, face, middle));
  if (flat.length === 0) throw new Error(OUTWARD_EDGE_FLAT_FACE_MESSAGE);
  return flat.reduce((best, plane) => (Math.abs(plane.normal.y) > Math.abs(best.normal.y) + 1e-9 ? plane : best), flat[0]);
}

/** An edge's two ends, each with the direction from there into the edge. */
function edgeEnds(cad: OcctKernel, edge: ShapeHandle) {
  const { first, last } = cad.curveParameters(edge);
  return [first, last].map((param, index) => {
    const tangent = unit(cad.curveTangent(edge, param));
    return { point: cad.curvePointAtParam(edge, param), direction: index === 0 ? tangent : add({ x: 0, y: 0, z: 0 }, tangent, -1) };
  });
}

/** The kernel carries a fillet or chamfer on across a bend up to 0.1 rad between two edges; a little over that. */
const CHAIN_BEND = Math.cos(0.11);

/**
 * Whether the kernel would carry the fillet on from a picked edge along an edge the body never had: where a wall goes on
 * flush above the face (a step or a boss on one side), the slab makes a corner along that whole wall, in one tangent
 * chain with the picked edge, and the run-out would follow it under the step. The chain is walked from the picked edges
 * along the edges on the plane, through the body's own ones too. `original` are those.
 */
function runsOnAlongWall(cad: OcctKernel, plane: Plane, targets: ShapeHandle[], others: ShapeHandle[], original: ShapeHandle[], tolerance: number, own: OwnShape) {
  const onPlane = others
    .filter((edge) => Math.abs(dot(add(edgeMiddle(cad, edge), plane.point, -1), plane.normal)) <= tolerance * 10)
    .map((edge) => ({ edge, ends: edgeEnds(cad, edge) }));
  const ends = targets.flatMap((target) => edgeEnds(cad, target));
  const reached = new Set<ShapeHandle>();
  for (let index = 0; index < ends.length; index += 1) {
    const from = ends[index];
    for (const next of onPlane) {
      if (reached.has(next.edge)) continue;
      const carriesOn = next.ends.some((end) =>
        Math.hypot(end.point.x - from.point.x, end.point.y - from.point.y, end.point.z - from.point.z) < tolerance * 10
        // Carried on: the next edge leaves the shared end the opposite way (a sharp tip leaves it the same way).
        && dot(end.direction, from.direction) < -CHAIN_BEND);
      if (!carriesOn) continue;
      const middle = edgeMiddle(cad, next.edge);
      const vertex = own(cad.makeVertex(middle.x, middle.y, middle.z));
      if (!original.some((candidate) => cad.distanceBetween(candidate, vertex) < tolerance * 10)) return true;
      reached.add(next.edge);
      ends.push(...next.ends);
    }
  }
  return false;
}

/**
 * A slab laid against the body beyond `plane`: a square far wider than the body, in the plane, pushed out along the
 * plane's outward normal.
 */
function slabBeyond(cad: OcctKernel, plane: Plane, centre: Vec3, half: number, thickness: number, own: OwnShape) {
  const n = plane.normal;
  const helper = Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const u = unit(cross(n, helper));
  const v = unit(cross(n, u));
  // The body's centre moved onto the plane, so the square is centred on the body.
  const origin = add(centre, n, dot(add(plane.point, centre, -1), n));
  const corner = (a: number, b: number) => add(add(origin, u, a * half), v, b * half);
  const points = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  const wire = own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
  return own(cad.extrude(own(cad.makeFace(wire)), n.x * thickness, n.y * thickness, n.z * thickness));
}

function onlySolid(cad: OcctKernel, shape: ShapeHandle, own: OwnShape) {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
  return solids[0];
}

/**
 * The slab's face in `plane` next to each target edge on `fused`: its outward normal points opposite to `plane.normal`
 * (into the body), so `chamferDistAngle` measures `size` outward along the continuation of the flat reference face and
 * `chamferAngle` up from it — the mirror of an inward chamfer.
 */
function slabReferenceFaces(cad: OcctKernel, fused: ShapeHandle, plane: Plane, targets: ShapeHandle[], own: OwnShape): ShapeHandle[] {
  const fusedFaces = cad.getSubShapes(fused, "face").map(own);
  const adjacent = cad.ancestorsIndexed(fused, "edge", "face");
  return targets.map((target) => {
    const index = cad.subShapesIndexed(fused, target, "edge")[0] ?? -1;
    if (index < 0 || index + 1 >= adjacent.offsets.length) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
    const middle = edgeMiddle(cad, target);
    let best: ShapeHandle | null = null;
    let bestDot = -0.99;
    for (let cursor = adjacent.offsets[index]; cursor < adjacent.offsets[index + 1]; cursor += 1) {
      const face = fusedFaces[adjacent.values[cursor]];
      if (!isPlanarFace(cad, face)) continue;
      const alignment = dot(outwardPlane(cad, face, middle).normal, plane.normal);
      if (alignment < bestDot) {
        bestDot = alignment;
        best = face;
      }
    }
    if (!best) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
    return best;
  });
}

/**
 * An outward fillet or chamfer (Discussion #2775, #3214): a "negative" size that runs the edge out into a foot instead
 * of cutting it back. The picked edge's flat face (see runOutPlane) is carried on past the edge by `size`, and the
 * corner between it and the other face is filled with a quarter round (a cove) or a wedge at `chamferAngle` (default 45°),
 * with `size` and `chamferAngle` measured from that flat face — the mirror of an inward chamfer.
 *
 * The kernel only rounds an edge where two faces meet, so the body is given that face for a moment, as the shape's
 * Foot and Top Flare do (cadFlare.ts): a slab far wider than the body laid against the flat face, fused with it, the
 * picked edges, now inner corners between the other face and the slab, filled by the kernel's own fillet or chamfer,
 * and the slab cut away again. Edges on one plane take one slab, so a ring of edges round a foot is filled as one
 * chain with its corners mitred.
 */
export function outwardEdgeSolid(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], size: number, chamfer: boolean, chamferAngle = 45): ShapeHandle {
  if (!(size > 0) || edges.length === 0) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
  if (chamfer && (!Number.isFinite(chamferAngle) || chamferAngle <= 0 || chamferAngle >= 90)) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
  return withSolidHandles(cad, (own) => {
    const box = cad.getBoundingBox(solid);
    const extent = Math.max(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin, size);
    const tolerance = 1e-6 * Math.max(1, extent);
    const centre = { x: (box.xmin + box.xmax) / 2, y: (box.ymin + box.ymax) / 2, z: (box.zmin + box.zmax) / 2 };
    // As with the flare, the slab reaches far past the body: at a sharp tip the mitred run-out goes many times its size
    // beyond it.
    const half = extent + size * 400 + 1;
    const thickness = Math.max(1, size);
    const faces = cad.getSubShapes(solid, "face").map(own);
    const groups: { plane: Plane; middles: Vec3[] }[] = [];
    for (const edge of edges) {
      const plane = runOutPlane(cad, faces, edge, own);
      const middle = edgeMiddle(cad, edge);
      const group = groups.find((candidate) => samePlane(candidate.plane, plane, tolerance));
      if (group) group.middles.push(middle);
      else groups.push({ plane, middles: [middle] });
    }
    let body = solid;
    for (const { plane, middles } of groups) {
      const slab = slabBeyond(cad, plane, centre, half, thickness, own);
      const fused = onlySolid(cad, own(cad.fuse(body, slab)), own);
      // The picked edges, found again on the fused body by their middles: the fuse keeps them where they were.
      const vertexAt = (point: Vec3) => own(cad.makeVertex(point.x, point.y, point.z));
      const probes = middles.map(vertexAt);
      const fusedEdges = cad.getSubShapes(fused, "edge").map(own);
      const targets = fusedEdges.filter((edge) => {
        const middle = edgeMiddle(cad, edge);
        if (Math.abs(dot(add(middle, plane.point, -1), plane.normal)) > tolerance * 10) return false;
        return probes.some((probe) => cad.distanceBetween(edge, probe) < tolerance * 10);
      });
      if (targets.length === 0) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
      const others = fusedEdges.filter((edge) => !targets.includes(edge));
      if (runsOnAlongWall(cad, plane, targets, others, cad.getSubShapes(body, "edge").map(own), tolerance, own)) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
      let filled: ShapeHandle;
      try {
        const angled = chamfer && Math.abs(chamferAngle - 45) >= 0.001;
        const shape = angled
          ? cad.chamferDistAngle(fused, targets, size, chamferAngle, slabReferenceFaces(cad, fused, plane, targets, own))
          : chamfer
            ? cad.chamfer(fused, targets, size)
            : cad.fillet(fused, targets, size);
        filled = onlySolid(cad, own(shape), own);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
      }
      // Cut the slab away again: a slab a little larger on every side.
      // Where the body itself stands beyond the plane (a boss beside the picked edge), that part is not the slab's to take.
      let cutter = slabBeyond(cad, plane, centre, half + 1, thickness + 1, own);
      // However small beside a large body: a shared volume there is a part of the body, never just the touching face.
      const overlap = own(cad.common(body, cutter));
      if (cad.getSubShapes(overlap, "solid").map(own).length > 0 && cad.getVolume(overlap) > 1e-6) cutter = own(cad.cut(cutter, body));
      const cut = onlySolid(cad, own(cad.cut(filled, cutter)), own);
      if (!cad.isValid(cut) || !(cad.getVolume(cut) > cad.getVolume(body))) throw new Error(OUTWARD_EDGE_FAILED_MESSAGE);
      body = cut;
    }
    return body;
  });
}
