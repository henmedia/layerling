import type { OcctKernel, ShapeHandle } from "occt-wasm";

/** z up to y up: (x, y, z) -> (x, z, -y). x stays, so a flat on +x stays on +x. */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

/**
 * The body a pulley's, gear's or Hirth joint's bore is cut with (shaftBore.ts, Discussion #2436), stood up on
 * y from 1 below the foot to 1 above `height`: a cylinder of the bore's radius, and for a motor shaft the
 * part beyond each flat taken off it - the same radius and flat offset the display mesh draws its ring from.
 * A round bore is the plain cylinder, as before.
 */
export function shaftBoreCutter(cad: OcctKernel, radius: number, flat: { offset: number; double: boolean } | undefined, height: number): ShapeHandle {
  let cutter = cad.translate(cad.makeCylinder(radius, height + 2), 0, 0, -1);
  if (flat) {
    if (!(flat.offset < radius && flat.offset > -radius)) throw new Error("The bore's flat lies outside it");
    const reach = radius + 1;
    // Everything at x beyond the flat, the whole length of the cylinder and more.
    const beyond = (sign: 1 | -1) => cad.translate(cad.makeBox(reach, 2 * reach, height + 4), sign > 0 ? flat.offset : -flat.offset - reach, -reach, -2);
    cutter = cad.cut(cutter, beyond(1));
    if (flat.double) cutter = cad.cut(cutter, beyond(-1));
    const solids = cad.isSolid(cutter) ? [cutter] : cad.getSubShapes(cutter, "solid");
    if (solids.length !== 1) throw new Error(`The bore came out as ${solids.length} solids`);
    cutter = solids[0];
  }
  return cad.transform(cutter, Z_TO_Y_UP);
}
