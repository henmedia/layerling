import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { latticeTowerLayout, type LatticeTowerFields, type LatticeTowerLayout, type LatticeTowerPoint, type LatticeTowerRod } from "@/lib/latticeTower";
import { latticeTowerRibOutline, latticeTowerRibSide } from "@/lib/latticeTowerGeometry";

/*
 * The exact body of a lattice tower part (latticeTower.ts), from the same rods, plates and holes as its display mesh,
 * with true cylinders for everything round and true arcs at the top plate's corners.
 *
 * Built in the part's own frame at the size its settings give, or stretched from it (y up, the foot at y = 0, centred on x and z).
 */

/** The part's exact solid. Throws when the kernel cannot build it. */
export function latticeTowerSolid(cad: OcctKernel, fields: LatticeTowerFields, stretch?: [number, number, number]): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const solid = buildLatticeTowerSolid(cad, own, latticeTowerLayout(fields));
    if (!stretch) return solid;
    const [x, y, z] = stretch;
    const stretched = applyCadTransform(cad, solid, [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]);
    return stretched === solid ? solid : own(stretched);
  });
}

function rodSolid(cad: OcctKernel, own: OwnShape, { from, to, radius, level }: LatticeTowerRod) {
  const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
  if (level) return own(cad.extrude(own(cad.makeFace(own(cad.makeWire([own(cad.makeCircleEdge(from, { x: 0, y: 1, z: 0 }, radius))])))), x, y, z));
  const length = Math.hypot(x, y, z);
  // The kernel's cylinder stands on z: laid along the rod about the axis square to both.
  let rod = own(cad.makeCylinder(radius, length));
  const turn = Math.acos(Math.max(-1, Math.min(1, z / length)));
  const across = Math.hypot(x, y);
  // A rod straight along -z has no such axis: any level one turns it over.
  const direction = across > 1e-12 ? { x: -y / across, y: x / across, z: 0 } : { x: 1, y: 0, z: 0 };
  if (turn > 1e-12) rod = own(cad.rotate(rod, { point: { x: 0, y: 0, z: 0 }, direction }, turn));
  return own(cad.translate(rod, from.x, from.y, from.z));
}

/** A closed outline of straight edges as a face. */
function outlineFace(cad: OcctKernel, own: OwnShape, points: LatticeTowerPoint[]) {
  return own(cad.makeFace(own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))))));
}

function plateSolid(cad: OcctKernel, own: OwnShape, { corners, radius, height }: NonNullable<LatticeTowerLayout["plate"]>) {
  if (radius <= 0) return own(cad.extrude(outlineFace(cad, own, corners.map(({ x, z }) => ({ x, y: 0, z }))), 0, height, 0));
  const edges: ShapeHandle[] = [];
  const beside = (corner: { x: number; z: number }, x: number, z: number) => {
    const length = Math.hypot(x, z);
    return { x: corner.x + (x / length) * radius, y: 0, z: corner.z + (z / length) * radius };
  };
  corners.forEach((corner, index) => {
    const before = corners[(index + corners.length - 1) % corners.length];
    const after = corners[(index + 1) % corners.length];
    // The corners run from the front left to the front right: an edge's outer side is (-dz, dx) from it.
    const [ax, az] = [-(corner.z - before.z), corner.x - before.x];
    const [bx, bz] = [-(after.z - corner.z), after.x - corner.x];
    edges.push(own(cad.makeArcEdge(beside(corner, ax, az), beside(corner, ax + bx, az + bz), beside(corner, bx, bz))));
    edges.push(own(cad.makeLineEdge(beside(corner, bx, bz), beside(after, bx, bz))));
  });
  return own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, height, 0));
}

function buildLatticeTowerSolid(cad: OcctKernel, own: OwnShape, layout: LatticeTowerLayout): ShapeHandle {
  const pieces = layout.rods.map((rod) => rodSolid(cad, own, rod));
  if (layout.plate) pieces.push(plateSolid(cad, own, layout.plate));
  for (const corners of layout.strips) pieces.push(plateSolid(cad, own, { corners, radius: 0, height: layout.height }));
  for (const rib of layout.ribs) {
    const side = latticeTowerRibSide(rib);
    const outline = latticeTowerRibOutline(rib, layout.plate!.height).map(({ x, y, z }) => ({ x: x - side.x, y, z: z - side.z }));
    pieces.push(own(cad.extrude(outlineFace(cad, own, outline), 2 * side.x, 0, 2 * side.z)));
  }
  let body = pieces.length === 1 ? pieces[0] : own(cad.fuseAll(pieces));
  for (const hole of layout.holes) body = own(cad.cut(body, rodSolid(cad, own, hole)));
  body = own(cad.unifySameDomain(body));
  const solids = cad.isSolid(body) ? [body] : cad.getSubShapes(body, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The lattice tower came out as ${solids.length} solids`);
  return solids[0];
}
