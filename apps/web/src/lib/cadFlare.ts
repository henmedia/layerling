import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/**
 * A flare run out from a body's walls at its foot (y = 0) and its top (y = `height`), as shapeFlare.ts describes it.
 *
 * The kernel rounds the edge where a wall meets a face, so the body is given the face: a slab wider than the flare
 * laid against the end, fused with it, the edges where the walls now meet the slab rounded (or chamfered) by the
 * flare's size, and the slab cut away again. What stays is the body with the fillet the edge tool makes on the edge
 * between two grouped parts: the same quarter round, its corners mitred where the walls meet at an angle.
 */
export function flaredSolid(cad: OcctKernel, solid: ShapeHandle, height: number, flare: { bottom: number; top: number; chamfer: boolean }): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    let body = solid;
    if (flare.bottom > 1e-6) body = own(flaredEnd(cad, body, height, false, flare.bottom, flare.chamfer));
    if (flare.top > 1e-6) body = own(flaredEnd(cad, body, height, true, flare.top, flare.chamfer));
    return body;
  });
}

function onlySolid(cad: OcctKernel, shape: ShapeHandle, what: string, own: OwnShape) {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The flared body ${what} is not one solid`);
  return solids[0];
}

function isValid(cad: OcctKernel, candidate: ShapeHandle) {
  try {
    return Boolean(cad.isValid(candidate));
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return false;
  }
}

function flaredEnd(cad: OcctKernel, body: ShapeHandle, height: number, atTop: boolean, size: number, chamfer: boolean) {
  return withSolidHandles(cad, (own) => {
    const box = cad.getBoundingBox(body);
    // The slab reaches well past the flare on every side, so its own edges lie far from the ones to round. At a sharp
    // tip the mitred flare runs many times its size beyond the body (44 times on a triangle 1.8 mm wide and 40 mm deep),
    // hence the very wide margin.
    const spare = size * 400 + 1;
    const level = atTop ? height : 0;
    const thickness = Math.max(1, size);
    const slab = own(cad.makeBoxFromCorners(
      { x: box.xmin - spare, y: atTop ? level : level - thickness, z: box.zmin - spare },
      { x: box.xmax + spare, y: atTop ? level + thickness : level, z: box.zmax + spare },
    ));
    const fused = onlySolid(cad, own(cad.fuse(body, slab)), "with its slab", own);
    // The edges where the walls meet the slab: in the plane of the end, inside the body's own outline.
    const tolerance = 1e-6 * Math.max(1, box.xmax - box.xmin, box.zmax - box.zmin, height);
    const edges = cad.getSubShapes(fused, "edge").map(own).filter((edge) => {
      const edgeBox = cad.getBoundingBox(edge);
      return Math.abs(edgeBox.ymax - level) < 1e-6 && Math.abs(edgeBox.ymin - level) < 1e-6
        && edgeBox.xmin >= box.xmin - tolerance && edgeBox.xmax <= box.xmax + tolerance
        && edgeBox.zmin >= box.zmin - tolerance && edgeBox.zmax <= box.zmax + tolerance;
    });
    if (edges.length === 0) throw new Error("The flared body has no wall at its end to round");
    const rounded = own(chamfer ? cad.chamfer(fused, edges, size) : cad.fillet(fused, edges, size));
    const roundedSolid = onlySolid(cad, rounded, "with its rounded end", own);
    // Cut the slab away again: everything beyond the end plane.
    const beyond = own(cad.makeBoxFromCorners(
      { x: box.xmin - spare - 1, y: atTop ? level : level - thickness - 1, z: box.zmin - spare - 1 },
      { x: box.xmax + spare + 1, y: atTop ? level + thickness + 1 : level, z: box.zmax + spare + 1 },
    ));
    const flared = onlySolid(cad, own(cad.cut(roundedSolid, beyond)), "without its slab", own);
    // A flare that reached past the slab would leave the slab on: nothing may stand beyond the end plane.
    const left = cad.getBoundingBox(flared);
    const stillOn = atTop ? left.ymax > level + 1e-3 : left.ymin < level - 1e-3;
    if (stillOn || !isValid(cad, flared) || !(cad.getVolume(flared) > cad.getVolume(body))) throw new Error("The flared body is not valid");
    return flared;
  });
}
