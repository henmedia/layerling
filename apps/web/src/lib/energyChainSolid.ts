import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { CadModifierEnergyChainPart, ChainFigure, ChainSolidPrim } from "@/lib/cadModifierTypes";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";

/*
 * The exact body of an energy chain piece, in the piece's own frame, y up (see CadModifierEnergyChainPart): every
 * layer is its figure (lib/energyChainShapes.ts) built with true arcs - each outline pushed up the layer's height,
 * joined, cut away and taken in common as the figure says - and the layers, the pins on theirs and the boxes and
 * cylinders are fused into one solid, and the cuts taken away. A chain repeats one link many times, so a piece built once is kept - as its BREP text,
 * since the worker lets go of every shape after each job - and read back.
 */

const BUILT_CACHE_SIZE = 12;
const BUILT_CACHE_BYTES = 96 * 1024 * 1024;
const built = new Map<string, string>();

export function clearEnergyChainSolidCache() {
  built.clear();
}
registerSessionCacheCleanup(clearEnergyChainSolidCache);

export function energyChainPartSolid(cad: OcctKernel, part: CadModifierEnergyChainPart): ShapeHandle {
  const known = built.get(part.key);
  if (known) {
    built.delete(part.key);
    built.set(part.key, known);
    try {
      return withSolidHandles(cad, (own) => {
        const restored = own(cad.fromBREP(known));
        const solids = cad.isSolid(restored) ? [restored] : cad.getSubShapes(restored, "solid").map(own);
        if (solids.length !== 1) throw new Error("Cached energy chain BREP is not a single solid");
        return solids[0];
      });
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      // Built afresh below.
    }
  }
  const solid = withSolidHandles(cad, (own) => buildPiece(cad, own, part));
  try {
    const brep = cad.toBREP(solid);
    // A handful of sizes at most stay, capped by UTF-16 bytes too.
    built.delete(part.key);
    built.set(part.key, brep);
    trimByteLru(built, BUILT_CACHE_SIZE, BUILT_CACHE_BYTES, (entry) => entry.length * 2);
  } catch (error) {
    try {
      cad.release(solid);
    } catch {
      // Kernel already faulted or handle already released.
    }
    throw error;
  }
  return solid;
}

/** A figure pushed up `height` from y = 0; null when nothing is left of it. */
function figureSolid(cad: OcctKernel, own: OwnShape, figure: ChainFigure, height: number): ShapeHandle | null {
  switch (figure.kind) {
    case "outline":
      return own(profileExtrusionSolid(cad, { kind: "extrusion", loops: [figure.loop], height }));
    case "union": {
      const parts = figure.of.map((part) => figureSolid(cad, own, part, height)).filter((part): part is ShapeHandle => part !== null);
      if (!parts.length) return null;
      return parts.length === 1 ? parts[0] : own(cad.fuseAll(parts));
    }
    case "common": {
      let result: ShapeHandle | null = null;
      for (const part of figure.of) {
        const solid = figureSolid(cad, own, part, height);
        if (!solid) return null;
        result = result ? own(cad.common(result, solid)) : solid;
      }
      return result && cad.getVolume(result) > 1e-9 ? result : null;
    }
    case "cut": {
      const from = figureSolid(cad, own, figure.from, height);
      if (!from) return null;
      const minus = figure.minus.map((part) => figureSolid(cad, own, part, height)).filter((part): part is ShapeHandle => part !== null);
      if (!minus.length) return from;
      const result = own(cad.cut(from, minus.length === 1 ? minus[0] : own(cad.fuseAll(minus))));
      return cad.getVolume(result) > 1e-9 ? result : null;
    }
  }
}

/** A box or cylinder of the print frame (x, y, z) in the piece's own frame (x, z up as y, -y as z). */
function primShape(cad: OcctKernel, own: OwnShape, prim: ChainSolidPrim): ShapeHandle {
  if (prim.kind === "box") return own(cad.makeBoxFromCorners({ x: prim.min[0], y: prim.min[2], z: -prim.max[1] }, { x: prim.max[0], y: prim.max[2], z: -prim.min[1] }));
  // Made along the kernel's z, then turned onto its axis: print x stays x, print y is -z, print z is y.
  const length = prim.length;
  const made = own(Math.abs(prim.r0 - prim.r1) < 1e-9 ? cad.makeCylinder(prim.r0, length) : cad.makeCone(prim.r0, prim.r1, length));
  const origin = { x: 0, y: 0, z: 0 };
  const turned = own(prim.axis === "x"
    ? cad.rotate(made, { point: origin, direction: { x: 0, y: 1, z: 0 } }, Math.PI / 2)
    : prim.axis === "y"
      ? cad.rotate(made, { point: origin, direction: { x: 1, y: 0, z: 0 } }, Math.PI)
      : cad.rotate(made, { point: origin, direction: { x: 1, y: 0, z: 0 } }, -Math.PI / 2));
  return own(cad.translate(turned, prim.base[0], prim.base[2], -prim.base[1]));
}

function buildPiece(cad: OcctKernel, own: OwnShape, part: CadModifierEnergyChainPart): ShapeHandle {
  const solids: ShapeHandle[] = [];
  for (const layer of part.layers) {
    const height = layer.y1 - layer.y0;
    if (!(height > 0)) throw new Error("An energy chain layer has no height");
    const solid = figureSolid(cad, own, layer.figure, height);
    if (solid) solids.push(own(cad.translate(solid, 0, layer.y0, 0)));
  }
  for (const pin of part.pins) {
    // Made with its free end at the top (z up turned to y up): a cylinder and the cone of the chamfer round its end,
    // cut flat on its front (+x) by a plane through the end face at flatAngle; turned end down about x if its end is below.
    const height = pin.y1 - pin.y0;
    const t = pin.tipChamferAlong;
    const upright = (shape: ShapeHandle) => own(cad.rotate(shape, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, -Math.PI / 2));
    const body = own(cad.fuse(upright(own(cad.makeCylinder(pin.radius, height - t))), own(cad.translate(upright(own(cad.makeCone(pin.radius, pin.radius - pin.tipChamfer, t))), 0, height - t, 0))));
    const slope = Math.tan((pin.flatAngle * Math.PI) / 180);
    const x0 = pin.radius - pin.flatDepth / slope;
    let shaped = own(cad.unifySameDomain(own(cad.cut(body, own(cad.halfSpace({ x: x0, y: height, z: 0 }, { x: slope, y: 1, z: 0 }))))));
    if (pin.tip < 0) shaped = own(cad.rotate(shaped, { point: { x: 0, y: height / 2, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI));
    solids.push(own(cad.translate(shaped, pin.x, pin.y0, 0)));
  }
  const all = (prims: ChainSolidPrim[]) => {
    const shapes = prims.map((prim) => primShape(cad, own, prim));
    return shapes.length === 1 ? shapes[0] : own(cad.fuseAll(shapes));
  };
  if (part.add.length) solids.push(part.addCut.length ? own(cad.cut(all(part.add), all(part.addCut))) : all(part.add));
  let body = solids.length === 1 ? solids[0] : own(cad.fuseAll(solids));
  if (part.cut.length) body = own(cad.cut(body, all(part.cut)));
  if (part.last.length) body = own(cad.fuse(body, all(part.last)));
  body = own(cad.unifySameDomain(body));
  const pieces = cad.isSolid(body) ? [body] : cad.getSubShapes(body, "solid").map(own);
  if (pieces.length !== 1) throw new Error(`The energy chain piece came out as ${pieces.length} solids (${pieces.map((piece) => cad.getVolume(piece).toFixed(1)).join(", ")} mm³)`);
  if (!cad.isValid(pieces[0]) || !(cad.getVolume(pieces[0]) > 0)) throw new Error("The energy chain piece is not a valid solid");
  return pieces[0];
}
