import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { CadModifierBoreFlat } from "@/lib/cadModifierTypes";
import { shaftBoreLoop } from "@/lib/shaftBore";

/** z up to y up: (x, y, z) -> (x, z, -y). x stays, so a flat on +x stays on +x. */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

/**
 * The body a pulley's, gear's or Hirth joint's bore is cut with (shaftBore.ts, Discussion #2436), stood up on
 * y from 1 below the foot to 1 above `height`: a cylinder of the bore's radius, and for a motor shaft the
 * part beyond each flat taken off it - the same radius and flat offset the display mesh draws its ring from.
 * A round bore is the plain cylinder, as before; a splined one (Discussion #1681) its outline pushed up, as is one with a keyway.
 */
export function shaftBoreCutter(cad: OcctKernel, radius: number, flat: CadModifierBoreFlat | undefined, height: number): ShapeHandle {
  return withSolidHandles(cad, (own) => buildShaftBoreCutter(cad, own, radius, flat, height));
}

function buildShaftBoreCutter(cad: OcctKernel, own: OwnShape, radius: number, flat: CadModifierBoreFlat | undefined, height: number): ShapeHandle {
  if (flat?.spline || flat?.keyway) {
    if (flat.spline && !(flat.offset > 0 && flat.offset < radius)) throw new Error("The bore's splines lie outside it");
    if (flat.keyway && !(flat.offset > radius && flat.keyway.half > 0 && flat.keyway.half < radius)) throw new Error("The bore's keyway does not leave it");
    const loop = shaftBoreLoop({ radius, flat });
    let from = { x: loop.x, y: -1, z: loop.z };
    const edges = loop.segments.map((segment) => {
      const to = { x: segment.x, y: -1, z: segment.z };
      const middle = segment.kind === "arc" ? (segment.start + segment.end) / 2 : 0;
      const edge = own(segment.kind === "arc"
        ? cad.makeArcEdge(from, { x: segment.rx * Math.cos(middle), y: -1, z: segment.rx * Math.sin(middle) }, to)
        : cad.makeLineEdge(from, to));
      from = to;
      return edge;
    });
    const solid = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, height + 2, 0));
    if (!cad.isValid(solid)) throw new Error("The splined or keyed bore did not close into a valid solid");
    return solid;
  }
  let cutter = own(cad.translate(own(cad.makeCylinder(radius, height + 2)), 0, 0, -1));
  if (flat) {
    if (!(flat.offset < radius && flat.offset > -radius)) throw new Error("The bore's flat lies outside it");
    const reach = radius + 1;
    // Everything at x beyond the flat, the whole length of the cylinder and more.
    const beyond = (sign: 1 | -1) => own(cad.translate(own(cad.makeBox(reach, 2 * reach, height + 4)), sign > 0 ? flat.offset : -flat.offset - reach, -reach, -2));
    cutter = own(cad.cut(cutter, beyond(1)));
    if (flat.double) cutter = own(cad.cut(cutter, beyond(-1)));
    const solids = cad.isSolid(cutter) ? [cutter] : cad.getSubShapes(cutter, "solid").map(own);
    if (solids.length !== 1) throw new Error(`The bore came out as ${solids.length} solids`);
    cutter = solids[0];
    // Turn counter-clockwise from +x towards +z after Z_TO_Y_UP, which maps angle -phi in z-up to +phi in y-up.
    if (flat.rotation) cutter = own(cad.rotate(cutter, { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, -flat.rotation));
  }
  return own(cad.transform(cutter, Z_TO_Y_UP));
}
