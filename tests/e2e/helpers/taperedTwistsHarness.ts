import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { expect } from "vitest";
import { body, cad, shape } from "./taperedBodiesHarness";

export const TWIST_PLACEMENT = { x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, mirrorX: true };

// A circle or an ellipse has no corner the loft through closed sections could hold on to. Measured on occt-wasm
// 5.22.1 before these were lofted in quarters: the ellipse 20 x 10 x 30 twisted 30 degrees had 1035 instead of
// 4712 mm³ (a valid solid, and so it went into a STEP file), twisted 180 degrees the loft failed, and a twisted
// round tube was never a valid solid.
export const ROUND_TWIST_CASES: Array<[string, WorkplaneShape, number]> = [
  // [name, shape, area of the undeformed section]
  ["an ellipse twisted 30 degrees", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 30 }), Math.PI * 10 * 5],
  ["an ellipse twisted 45 degrees", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 45 }), Math.PI * 10 * 5],
  ["an ellipse twisted half a turn", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 180 }), Math.PI * 10 * 5],
  ["an ellipse twisted the other way", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: -90 }), Math.PI * 10 * 5],
  ["a round cylinder twisted", shape("cylinder", { width: 20, depth: 20, height: 30, extrudeTwist: 90 }), Math.PI * 10 * 10],
  ["an ellipse twisted, tapered and leaning", shape("ellipse", { width: 20, depth: 10, height: 30, extrudeTwist: 45, taperTopWidth: 12, taperTopDepth: 8, extrudeTopOffsetX: 4 }), Math.PI * 10 * 5],
  ["a cylinder twisted and tapered to an oval long across", shape("cylinder", { width: 20, depth: 20, height: 20, extrudeTwist: 45, taperTopWidth: 14, taperTopDepth: 4, extrudeTopOffsetZ: -6 }), Math.PI * 10 * 10],
  ["a twisted round tube", shape("tube", { width: 30, depth: 30, height: 20, bevel: 3, extrudeTwist: 90 }), Math.PI * (15 * 15 - 12 * 12)],
  ["a twisted oval tube", shape("tube", { width: 20, depth: 10, height: 30, bevel: 2, extrudeTwist: 45 }), Math.PI * (10 * 5 - 8 * 3)],
];

// Share the unplaced 45° twisted ellipse loft within each worker file (OCCT ops do not mutate the input solid).
let cachedTwistedEllipse45: ReturnType<typeof body> | null = null;
export const twistedEllipse45 = () => (cachedTwistedEllipse45 ??= body(ROUND_TWIST_CASES[1][1]));

export function twistedEllipseTopRim(solid: ShapeHandle) {
  const top = cad.getSubShapes(solid, "face").reduce((best, face) => (cad.getBoundingBox(face).ymin > cad.getBoundingBox(best).ymin ? face : best));
  const rim = cad.getSubShapes(top, "edge");
  expect(rim).toHaveLength(4);
  return rim;
}
