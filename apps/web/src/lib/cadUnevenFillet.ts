import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { isPlanarFace } from "@/lib/cadOutwardEdge";
import { orientedFaceNormal } from "@/lib/cadShell";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { UNEVEN_FILLET_FAILED_MESSAGE, UNEVEN_FILLET_FLAT_FACE_MESSAGE } from "@/lib/cadUnevenFilletMessages";
import { isKernelMemoryFault } from "@/lib/kernelFault";

const PARALLEL = 1 - 1e-6;
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const lengthOf = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: Vec3): Vec3 => {
  const length = lengthOf(a) || 1;
  return { x: a.x / length, y: a.y / length, z: a.z / length };
};

type PickedEdge = { middle: Vec3; normals: Vec3[]; along: Vec3 | null };

/** An edge's middle, the normals of the flat faces beside it, and its direction where it is straight. */
function pickedEdges(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], own: OwnShape): PickedEdge[] {
  const faces = cad.getSubShapes(solid, "face").map(own);
  const adjacent = cad.ancestorsIndexed(solid, "edge", "face");
  return edges.map((edge) => {
    const index = cad.subShapesIndexed(solid, edge, "edge")[0] ?? -1;
    if (index < 0 || index + 1 >= adjacent.offsets.length) throw new Error(UNEVEN_FILLET_FAILED_MESSAGE);
    const { first, last } = cad.curveParameters(edge);
    const middle = cad.curvePointAtParam(edge, (first + last) / 2);
    const normals = Array.from(adjacent.values.slice(adjacent.offsets[index], adjacent.offsets[index + 1]))
      .filter((face) => isPlanarFace(cad, faces[face]))
      .map((face) => unit(orientedFaceNormal(cad, faces[face], middle)));
    const along = cad.curveType(edge) === "line" ? unit(cad.curveTangent(edge, (first + last) / 2)) : null;
    return { middle, normals, along };
  });
}

/**
 * The normal of the flat face the first size is measured on: the one every picked edge has a face square to, as the top
 * round its top edges, or the top and the bottom together. A straight edge that runs along it (a box's upright edges with
 * its top edges) has no such face and gets a round fillet of the first size. Among several, one face that all picked edges
 * lie on comes first (the edges of a front face measure on the front), then parallel faces that leave no edge out, then the
 * most level face, then by the axes, so the same pick measures the same way every time.
 */
export function unevenFilletAxis(picked: readonly PickedEdge[]): Vec3 | null {
  let best: { axis: Vec3; score: number[] } | null = null;
  for (const { normals } of picked) for (const axis of normals) {
    const flat = picked.filter((edge) => edge.normals.some((normal) => Math.abs(dot(normal, axis)) >= PARALLEL));
    if (!picked.every((edge) => flat.includes(edge) || (edge.along !== null && Math.abs(dot(edge.along, axis)) >= PARALLEL))) continue;
    const all = flat.length === picked.length;
    const level = dot(picked[0].middle, axis);
    const oneFace = all && picked.every((edge) => Math.abs(dot(edge.middle, axis) - level) < 1e-4);
    const score = [oneFace ? 1 : 0, all ? 1 : 0, Math.abs(axis.y), flat.length, Math.abs(axis.x), Math.abs(axis.z)];
    const at = best ? score.findIndex((value, index) => Math.abs(value - best!.score[index]) > 1e-4) : 0;
    if (!best || (at >= 0 && score[at] > best.score[at])) best = { axis, score };
  }
  return best?.axis ?? null;
}

/** A stretch by `factor` along `axis` that leaves the plane through `origin` where it is, as the kernel takes it. */
export function stretchAlong(axis: Vec3, origin: Vec3, factor: number): number[] {
  const k = factor - 1;
  const shift = -k * dot(axis, origin);
  return [
    1 + k * axis.x * axis.x, k * axis.x * axis.y, k * axis.x * axis.z, shift * axis.x,
    k * axis.y * axis.x, 1 + k * axis.y * axis.y, k * axis.y * axis.z, shift * axis.y,
    k * axis.z * axis.x, k * axis.z * axis.y, 1 + k * axis.z * axis.z, shift * axis.z,
  ];
}

/**
 * A fillet with an oval cross-section (Issue #198): it reaches `amount` along the flat face and `sideAmount` down the
 * faces beside it. The kernel only rounds with circles, so the body is stretched square to the flat face until the two
 * sizes are one, filleted, and squeezed back. The stretch turns every face into a free-form one; so only what the
 * fillet took away or filled in is squeezed back and cut from or joined to the body as it is, which keeps its planes and
 * cylinders. Where that does not give the volume it must have, the whole filleted body is squeezed back instead.
 *
 * `check` looks at the fillet on the stretched body, where it is an ordinary one, and throws where it went wrong.
 */
export function unevenFilletSolid(
  cad: OcctKernel,
  solid: ShapeHandle,
  edges: ShapeHandle[],
  amount: number,
  sideAmount: number,
  check?: (stretched: ShapeHandle, edges: ShapeHandle[], filleted: ShapeHandle) => void,
): ShapeHandle {
  if (Math.abs(amount - sideAmount) < 1e-9) {
    return withSolidHandles(cad, (own) => {
      const filleted = own(cad.fillet(solid, edges, amount));
      check?.(solid, edges, filleted);
      return filleted;
    });
  }
  return withSolidHandles(cad, (own) => {
    const picked = pickedEdges(cad, solid, edges, own);
    const axis = unevenFilletAxis(picked);
    if (!axis) throw new Error(UNEVEN_FILLET_FLAT_FACE_MESSAGE);
    const factor = amount / sideAmount;
    const origin = picked[0].middle;
    const back = stretchAlong(axis, origin, 1 / factor);
    // The kernel cannot stretch every body, one of a mesh's facets for example: refused like a size that does not fit.
    const stretch = (shape: ShapeHandle, matrix: number[]) => {
      try {
        return own(cad.generalTransform(shape, matrix));
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        throw new Error(UNEVEN_FILLET_FAILED_MESSAGE);
      }
    };
    const stretched = stretch(solid, stretchAlong(axis, origin, factor));
    const stretchedEdges = cad.getSubShapes(stretched, "edge").map(own);
    // The stretch keeps the order of the edges.
    if (stretchedEdges.length !== cad.subShapeCount(solid, "edge")) throw new Error(UNEVEN_FILLET_FAILED_MESSAGE);
    const wanted = edges.map((edge) => stretchedEdges[cad.subShapesIndexed(solid, edge, "edge")[0]]);
    const filleted = own(cad.fillet(stretched, wanted, amount));
    check?.(stretched, wanted, filleted);

    const stretchedVolume = cad.getVolume(stretched);
    const filletedVolume = cad.getVolume(filleted);
    const volume = filletedVolume / factor;
    const changed = Math.abs(volume - cad.getVolume(solid));
    const sound = (body: ShapeHandle) => cad.isValid(body)
      && cad.subShapeCount(body, "solid") === 1
      && Math.abs(cad.getVolume(body) - volume) <= Math.max(1e-6 * volume, 0.002 * changed);
    const single = (shape: ShapeHandle) => {
      if (cad.isSolid(shape)) return shape;
      const solids = cad.getSubShapes(shape, "solid").map(own);
      if (solids.length !== 1) throw new Error(UNEVEN_FILLET_FAILED_MESSAGE);
      return solids[0];
    };
    try {
      // Exact set-difference identity: vol(stretched) - vol(filleted) === vol(taken) - vol(filled).
      // Pure outer fillets have empty `filled`; pure inner fillets have empty `taken`. Skipping the
      // provably empty boolean cut avoids an expensive OCCT general-fuse pass with identical output.
      const netRemoved = stretchedVolume - filletedVolume;
      const emptyTol = Math.max(1e-6, 1e-6 * Math.abs(netRemoved));
      let body = solid;
      if (netRemoved >= 0) {
        const taken = own(cad.cut(stretched, filleted));
        const hasTaken = cad.subShapeCount(taken, "solid") > 0;
        if (hasTaken) body = own(cad.cut(body, own(cad.generalTransform(taken, back))));
        const needFilled = !hasTaken || cad.getVolume(taken) - netRemoved > emptyTol;
        if (needFilled) {
          const filled = own(cad.cut(filleted, stretched));
          if (cad.subShapeCount(filled, "solid") > 0) {
            body = own(cad.fuse(body, own(cad.generalTransform(filled, back))));
            // What was filled in ends level with the faces beside it: one face each, not two.
            body = own(cad.unifySameDomain(body));
          }
        }
      } else {
        const filled = own(cad.cut(filleted, stretched));
        const hasFilled = cad.subShapeCount(filled, "solid") > 0;
        const needTaken = !hasFilled || cad.getVolume(filled) + netRemoved > emptyTol;
        if (needTaken) {
          const taken = own(cad.cut(stretched, filleted));
          if (cad.subShapeCount(taken, "solid") > 0) body = own(cad.cut(body, own(cad.generalTransform(taken, back))));
        }
        if (hasFilled) {
          body = own(cad.fuse(body, own(cad.generalTransform(filled, back))));
          // What was filled in ends level with the faces beside it: one face each, not two.
          body = own(cad.unifySameDomain(body));
        }
      }
      if (body !== solid) {
        body = single(body);
        if (sound(body)) return body;
      }
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
    const whole = single(stretch(filleted, back));
    if (!sound(whole)) throw new Error(UNEVEN_FILLET_FAILED_MESSAGE);
    return whole;
  });
}
