import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import type { OcctKernel, ShapeHandle } from "occt-wasm";

type Point = { x: number; y: number; z: number };
export type ArchSolidPlan = {
  prisms: { base: Point[]; vector: Point; top?: Point[]; bore?: { radius: number; height: number; matrix: number[] } }[];
  trim: boolean;
};

function area2D(pts: readonly [number, number][]) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return a * 0.5;
}

function segIntersect2D(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): number | null {
  const rx = b[0] - a[0], ry = b[1] - a[1];
  const sx = d[0] - c[0], sy = d[1] - c[1];
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / denom;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / denom;
  return t > 1e-7 && t < 1 - 1e-7 && u > 1e-7 && u < 1 - 1e-7 ? t : null;
}

/** Split a self-intersecting quad at its crossing into the positive-orientation triangle matching the mesh winding. */
function splitBowtieQuad(base: Point[], vector: Point): Point[][] {
  if (base.length !== 4) return [];
  const vLen = Math.hypot(vector.x, vector.y, vector.z);
  if (vLen < 1e-9) return [];
  const nx = vector.x / vLen, ny = vector.y / vLen, nz = vector.z / vLen;
  const up = Math.abs(ny) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const ux0 = up.y * nz - up.z * ny, uy0 = up.z * nx - up.x * nz, uz0 = up.x * ny - up.y * nx;
  const uLen = Math.hypot(ux0, uy0, uz0);
  const ux = ux0 / uLen, uy = uy0 / uLen, uz = uz0 / uLen;
  const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
  const proj = (p: Point): [number, number] => [p.x * ux + p.y * uy + p.z * uz, p.x * vx + p.y * vy + p.z * vz];
  const p2 = base.map(proj);
  const quadArea = area2D(p2);
  if (Math.abs(quadArea) < 1e-9) return [];
  const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  const t02 = segIntersect2D(p2[0], p2[1], p2[2], p2[3]);
  const tris = t02 !== null
    ? (() => {
        const x = lerp(base[0], base[1], t02);
        return [[base[0], x, base[3]], [base[1], base[2], x]];
      })()
    : (() => {
        const t13 = segIntersect2D(p2[1], p2[2], p2[3], p2[0]);
        if (t13 === null) return null;
        const x = lerp(base[1], base[2], t13);
        return [[base[0], base[1], x], [x, base[2], base[3]]];
      })();
  if (!tris) return [];
  return tris.filter((tri) => area2D(tri.map(proj)) * quadArea > 0);
}

function extrudePrism(cad: OcctKernel, own: OwnShape, pts: Point[], vector: Point, bore?: { radius: number; height: number; matrix: number[] }) {
  const edges: ShapeHandle[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length];
    if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 1e-7) edges.push(own(cad.makeLineEdge(a, b)));
  }
  if (edges.length < 3) return null;
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  const body = own(cad.extrude(face, vector.x, vector.y, vector.z));
  if (!bore) return body;
  const drill = own(cad.makeCylinder(bore.radius, bore.height));
  return own(cad.cut(body, own(applyCadTransform(cad, drill, bore.matrix))));
}

export function archPartSolid(cad: OcctKernel, plan: ArchSolidPlan) {
  return withSolidHandles(cad, (own) => buildArchPartSolid(cad, own, plan));
}

function buildArchPartSolid(cad: OcctKernel, own: OwnShape, plan: ArchSolidPlan) {
  const elements: ShapeHandle[] = [];
  for (const { base, vector, bore, top } of plan.prisms) {
    if (top) {
      const apex = top.length === 1;
      const faces = base.map((a, i) => {
        const j = (i + 1) % base.length;
        return apex ? [a, base[j], top[0]] : [a, base[j], top[j], top[i]];
      });
      faces.push([...base].reverse());
      if (!apex) faces.push(top);
      elements.push(own(profileExtrusionSolid(cad, { kind: "polyhedron", faces, loops: [], height: 1 })));
      continue;
    }
    const body = extrudePrism(cad, own, base, vector, bore);
    if (body && cad.isValid(body)) {
      elements.push(body);
    } else {
      for (const tri of splitBowtieQuad(base, vector)) {
        const sub = extrudePrism(cad, own, tri, vector, bore);
        if (sub && cad.isValid(sub) && cad.getVolume(sub) > 1e-6) elements.push(sub);
      }
    }
  }
  if (!elements.length) throw new Error("The building part is not a valid solid");
  const joined = elements.length === 1 ? elements[0] : own(cad.fuseAll(elements));
  let mounted = joined;
  if (plan.trim) {
    const above = own(cad.halfSpace({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }));
    mounted = own(cad.common(joined, above));
  }
  const body = own(cad.unifySameDomain(mounted));
  const solids = cad.isSolid(body) ? [body] : cad.getSubShapes(body, "solid").map(own);
  if (!solids.length) throw new Error("The building part is not a valid solid");
  const result = solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
  if (!cad.isValid(result)) throw new Error("The building part is not a valid solid");
  return result;
}
