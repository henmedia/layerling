import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/*
 * A closed triangle mesh as a CAD solid with flat faces: triangles that share an edge and lie in one plane become one
 * face, so a cap is one face and a straight wall one, and the faces are sewn together. For meshes whose facets are
 * meant to stay as they are (the letter edge of a text, stepExport), not for finding cylinders or spheres in them.
 */

type Point = [number, number, number];

/**
 * A face for every flat patch of the mesh, each connected part sewn into a solid of its own (a thin stroke may be cut
 * apart by its edge). One solid, or a compound of them. Throws what the kernel throws, and where a part does not close
 * into a sound solid, so none is ever left out or left open.
 *
 * `careful` is for a mesh that did not close without it: a flat patch whose one face the kernel does not hold for sound
 * (a rim that touches itself) then keeps its triangles, and the solid must have the volume of the mesh.
 */
export function facetedSolid(kernel: OcctKernel, positions: ArrayLike<number>, indices: ArrayLike<number>, careful = false): ShapeHandle {
  const at = (vertex: number): Point => [positions[vertex * 3], positions[vertex * 3 + 1], positions[vertex * 3 + 2]];
  const triangles: { corners: [number, number, number]; normal: Point; offset: number }[] = [];
  for (let index = 0; index + 2 < indices.length; index += 3) {
    const corners: [number, number, number] = [indices[index], indices[index + 1], indices[index + 2]];
    const [a, b, c] = corners.map(at);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: Point = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n);
    // A triangle with no area (two corners on one spot, or three in a line) makes no face; sewing closes over it.
    if (length < 1e-9) continue;
    const normal: Point = [n[0] / length, n[1] / length, n[2] / length];
    triangles.push({ corners, normal, offset: normal[0] * a[0] + normal[1] * a[1] + normal[2] * a[2] });
  }
  const owner = new Map<string, number>();
  triangles.forEach(({ corners }, triangle) => corners.forEach((from, k) => owner.set(`${from}>${corners[(k + 1) % 3]}`, triangle)));
  // Group by shared edges rather than shared vertices so two valid shells meeting at a single pinch vertex sew separately.
  const parent = triangles.map((_, triangle) => triangle);
  const part = (triangle: number): number => (parent[triangle] === triangle ? triangle : (parent[triangle] = part(parent[triangle])));
  triangles.forEach(({ corners }, triangle) => corners.forEach((from, k) => {
    const other = owner.get(`${corners[(k + 1) % 3]}>${from}`);
    if (other !== undefined) parent[part(triangle)] = part(other);
  }));
  const patch = new Array<number>(triangles.length).fill(-1);
  const point = (vertex: number) => {
    const [x, y, z] = at(vertex);
    return { x, y, z };
  };
  const volumeOf = (root: number) => triangles.reduce((sum, { corners }, triangle) => {
    if (part(triangle) !== root) return sum;
    const [a, b, c] = corners.map(at);
    return sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }, 0);
  return withSolidHandles(kernel, (own) => {
    const parts = new Map<number, ShapeHandle[]>();
    const wire = (loop: number[]) => own(kernel.makeWire(loop.map((from, k) => own(kernel.makeLineEdge(point(from), point(loop[(k + 1) % loop.length]))))));
    for (let seed = 0; seed < triangles.length; seed += 1) {
      if (patch[seed] >= 0) continue;
      const { normal, offset } = triangles[seed];
      const root = part(seed);
      const faces = parts.get(root) ?? [];
      parts.set(root, faces);
      const flat = (other: number) => {
        const next = triangles[other];
        return next.normal[0] * normal[0] + next.normal[1] * normal[1] + next.normal[2] * normal[2] > 1 - 1e-9
          && next.corners.every((vertex) => Math.abs(at(vertex).reduce((sum, value, axis) => sum + value * normal[axis], 0) - offset) < 5e-8);
      };
      const members = [seed];
      patch[seed] = seed;
      for (let i = 0; i < members.length; i += 1) {
        const { corners } = triangles[members[i]];
        corners.forEach((from, k) => {
          const other = owner.get(`${corners[(k + 1) % 3]}>${from}`);
          if (other !== undefined && patch[other] < 0 && flat(other)) {
            patch[other] = seed;
            members.push(other);
          }
        });
      }
      // The patch's rim: every directed edge whose other side belongs elsewhere.
      const next = new Map<number, number>();
      let simple = true;
      for (const member of members) {
        const { corners } = triangles[member];
        corners.forEach((from, k) => {
          const to = corners[(k + 1) % 3];
          const other = owner.get(`${to}>${from}`);
          if (other !== undefined && patch[other] === seed) return;
          // Two rims through one point cannot be told apart: such a patch keeps its triangles.
          if (next.has(from)) simple = false;
          next.set(from, to);
        });
      }
      const loops: number[][] = [];
      while (simple && next.size) {
        const start = next.keys().next().value!;
        const loop: number[] = [];
        let vertex: number | undefined = start;
        while (vertex !== undefined && next.has(vertex)) {
          loop.push(vertex);
          const to: number = next.get(vertex)!;
          next.delete(vertex);
          vertex = to;
        }
        // An unclosed rim chain (e.g. from a skipped sliver) must not be closed with a jump edge: keep its triangles.
        if (vertex !== start || loop.length < 3) {
          simple = false;
          break;
        }
        loops.push(loop);
      }
      // Turning round the normal the outline runs one way and its holes the other.
      const turns = loops.map((loop) => loop.reduce((sum, from, k) => {
        const a = at(from);
        const b = at(loop[(k + 1) % loop.length]);
        return sum + (a[1] * b[2] - a[2] * b[1]) * normal[0] + (a[2] * b[0] - a[0] * b[2]) * normal[1] + (a[0] * b[1] - a[1] * b[0]) * normal[2];
      }, 0));
      const outlines = loops.filter((_loop, k) => turns[k] > 0);
      let merged: ShapeHandle | null = null;
      if (simple && members.length > 1 && outlines.length === 1) {
        try {
          const face = own(kernel.makeFace(wire(outlines[0])));
          const holes = loops.filter((loop) => loop !== outlines[0]).map(wire);
          merged = holes.length ? own(kernel.addHolesInFace(face, holes)) : face;
          if (careful && !kernel.isValid(merged)) merged = null;
        } catch (error) {
          if (isKernelMemoryFault(error)) throw error;
          // Not flat enough for the kernel: the patch keeps its triangles.
        }
      }
      if (merged !== null) faces.push(merged);
      else for (const member of members) faces.push(own(kernel.makeFace(wire(triangles[member].corners))));
    }
    const solids = [...parts].map(([root, faces]) => {
      const solid = own(kernel.sewAndSolidify(faces, 1e-6));
      if (kernel.getShapeType(solid) !== "solid" || !kernel.isValid(solid)) throw new Error("a letter did not close into a solid");
      const volume = kernel.getVolume(solid);
      if (!(volume > 0) || (careful && Math.abs(volume - volumeOf(root)) > volume * 1e-3)) throw new Error("a letter did not close into a solid");
      return solid;
    });
    if (solids.length === 0) throw new Error("a letter did not close into a solid");
    return solids.length === 1 ? solids[0] : own(kernel.makeCompound(solids));
  });
}
