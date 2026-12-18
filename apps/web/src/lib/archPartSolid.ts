import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import type { OcctKernel, ShapeHandle } from "occt-wasm";

type Point = { x: number; y: number; z: number };
export type ArchSolidPlan = {
  prisms: { base: Point[]; vector: Point; top?: Point[]; bore?: { radius: number; height: number; matrix: number[] } }[];
  trim: boolean;
};

export function archPartSolid(cad: OcctKernel, plan: ArchSolidPlan) {
  const elements = plan.prisms.map(({ base, vector, bore, top }) => {
    if (top) {
      const apex = top.length === 1;
      const faces = base.map((a, i) => {
        const j = (i + 1) % base.length;
        return apex ? [a, base[j], top[0]] : [a, base[j], top[j], top[i]];
      });
      faces.push([...base].reverse());
      if (!apex) faces.push(top);
      return profileExtrusionSolid(cad, { kind: "polyhedron", faces, loops: [], height: 1 });
    }
    const edges: ShapeHandle[] = [];
    for (let i = 0; i < base.length; i++) {
      const a = base[i],
        b = base[(i + 1) % base.length];
      if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 1e-7) edges.push(cad.makeLineEdge(a, b));
    }
    const face = cad.makeFace(cad.makeWire(edges));
    const body = cad.extrude(face, vector.x, vector.y, vector.z);
    if (!bore) return body;
    const drill = cad.makeCylinder(bore.radius, bore.height);
    return cad.cut(body, applyCadTransform(cad, drill, bore.matrix));
  });
  const joined = elements.length === 1 ? elements[0] : cad.fuseAll(elements);
  const body = cad.unifySameDomain(plan.trim ? cad.common(joined, cad.halfSpace({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })) : joined);
  const solids = cad.isSolid(body) ? [body] : cad.getSubShapes(body, "solid");
  if (!solids.length) throw new Error("The building part is not a valid solid");
  return solids.length === 1 ? solids[0] : cad.makeCompound(solids);
}
