import { BooleanGlue, BooleanOp, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { brailleLayout, type BrailleFields } from "@/lib/braille";

/*
 * Exact OCCT B-Rep solid for the Braille shape (braille.ts).
 * Each braille dot is an exact spherical cap built by revolving a circular arc of radius
 * R = (r² + h²) / (2h) around the Y axis, producing true spherical ("sphere") faces.
 * With plate on: fused onto a planar box (6 planar faces + N spherical faces).
 * With plate off: domes stand directly on y = 0 as one compound body (each dome a solid with
 * 1 spherical face + 1 planar bottom face; overlapping domes are fused).
 */

const Y_AXIS = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } };

/** Maximum number of dots built as an exact OCCT body before falling back to mesh (same cap as bricks). */
export const BRAILLE_EXACT_MAX_DOTS = 1200;

export function brailleDotCount(fields: BrailleFields): number {
  return brailleLayout(fields).dots.length;
}

/** One exact spherical-cap dome centred at (0, 0, 0), standing on y = 0 with base radius `r` and height `h`. */
function makeDomeTemplate(cad: OcctKernel, own: OwnShape, r: number, h: number, sphereR: number): ShapeHandle {
  const yc = h - sphereR;
  const a0 = Math.atan2(-yc, r);
  const a1 = Math.PI / 2;
  const aMid = (a0 + a1) / 2;
  const origin = { x: 0, y: 0, z: 0 };
  const rim = { x: r, y: 0, z: 0 };
  const mid = { x: sphereR * Math.cos(aMid), y: yc + sphereR * Math.sin(aMid), z: 0 };
  const apex = { x: 0, y: h, z: 0 };
  const wire = own(cad.makeWire([
    own(cad.makeLineEdge(origin, rim)),
    own(cad.makeArcEdge(rim, mid, apex)),
    own(cad.makeLineEdge(apex, origin)),
  ]));
  return own(cad.revolve(own(cad.makeFace(wire)), Y_AXIS, 2 * Math.PI));
}

function buildBrailleSolid(cad: OcctKernel, own: OwnShape, fields: BrailleFields): ShapeHandle {
  const layout = brailleLayout(fields);
  const { settings, dots, dotBaseRadius, sphereRadius, width, depth, baseY, dotsOverlap } = layout;

  if (!settings.braillePlate && dots.length === 0) {
    throw new Error("The braille text has no dots and no plate");
  }

  const domes: ShapeHandle[] = [];
  if (dots.length > 0) {
    const template = makeDomeTemplate(cad, own, dotBaseRadius, settings.brailleDotHeight, sphereRadius);
    for (const dot of dots) {
      domes.push(own(cad.translate(template, dot.x, baseY, dot.z)));
    }
  }

  if (!settings.braillePlate) {
    if (domes.length === 1) return domes[0];
    if (!dotsOverlap) return own(cad.makeCompound(domes));
    const fused = own(cad.unifySameDomain(own(cad.fuseAll(domes))));
    const solids = cad.isSolid(fused) ? [fused] : cad.getSubShapes(fused, "solid").map(own);
    if (!solids.length) throw new Error("The braille dots came out as no solid");
    return solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
  }

  const plate = own(cad.makeBoxFromCorners(
    { x: -width / 2, y: 0, z: -depth / 2 },
    { x: width / 2, y: settings.braillePlateThickness, z: depth / 2 },
  ));
  if (domes.length === 0) return plate;

  const joined = dotsOverlap
    ? own(cad.fuseAll([plate, ...domes]))
    : own(cad.booleanOp(BooleanOp.Fuse, [plate], domes, { glue: BooleanGlue.Shift }).result);
  const unified = own(cad.unifySameDomain(joined));
  const solids = cad.isSolid(unified) ? [unified] : cad.getSubShapes(unified, "solid").map(own);
  if (!solids.length) throw new Error("The braille plate came out as no solid");
  return solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
}

/** Exact B-Rep body of the braille shape in its own Y-up frame. Throws if the kernel cannot build it. */
export function brailleSolid(cad: OcctKernel, fields: BrailleFields): ShapeHandle {
  return withSolidHandles(cad, (own) => buildBrailleSolid(cad, own, fields));
}
