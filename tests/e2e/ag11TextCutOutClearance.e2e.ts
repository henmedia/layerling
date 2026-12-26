import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { loadTextFonts } from "@/lib/textFonts";
import { textOffsetAsFill } from "@/lib/textFillChoice";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Cut out with a clearance grows a text through its letters' outlines first (1.188.0). What that way takes must
 * leave the clearance all round the part; what it cannot grow with the letters goes through the kernel instead.
 */
let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

function text(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "t", name: "Text", kind: "text", color: "#cf101b", x: 0, z: 0, elevation: 0, rotation: 0,
    width: 40, depth: 14, size: 40, height: 3, text: "Name", ...extra,
  } as WorkplaneShape;
}

const CLEARANCE = 0.5;
const CURVED: Partial<WorkplaneShape> = { textCurved: true, textRadius: 40, textSize: 10 };

/** The room between the part and the cavity its grown copy cuts into a block round it; null when the quick way refuses the text. */
function roomInCavity(part: WorkplaneShape) {
  const grown = textOffsetAsFill(part, CLEARANCE, false, "round");
  if (!grown) return null;
  const body = shapeToManifoldSolid(runtime, part, [])!;
  const cutter = shapeToManifoldSolid(runtime, grown, [])!;
  expect(body.status()).toBe("NoError");
  expect(cutter.status()).toBe("NoError");
  const { min, max } = cutter.boundingBox();
  const block = runtime.Manifold.cube([max[0] - min[0] + 20, max[1] - min[1] + 20, max[2] - min[2] + 20], false).translate([min[0] - 10, min[1] - 10, min[2] - 10]);
  const host = block.subtract(cutter);
  const room = body.minGap(host, 2);
  [body, cutter, block, host].forEach((solid) => solid.delete());
  return room;
}

describe("a text cut out with a clearance through its outlines (real manifold kernel)", () => {
  const kept: [string, Partial<WorkplaneShape>][] = [
    ["plain letters", {}],
    ["a script lettering", { font: "Script" }],
    ["curved text", CURVED],
    ["curved text with a rounded edge", { ...CURVED, textEdge: { kind: "round", size: 0.4 } }],
    ["the silhouette", { textSilhouette: true }],
    ["a rounded top edge", { textEdge: { kind: "round", size: 0.6 } }],
    ["a chamfer on both edges", { textEdge: { kind: "chamfer", size: 0.6, side: "both" } }],
    ["a flush layer without a pocket", { textFlush: { depth: 0.6, height: 3 } }],
    ["stretched letters", { textStretch: true, depth: 25 }],
    ["a column of letters", { textVertical: true, width: 12, depth: 50 }],
    ["two lines", { text: "Na\nme", depth: 30 }],
    ["a text standing up and turned", { rotationX: 90, rotation: 30 }],
  ];
  it.each(kept)("%s: the clearance all round", (_name, extra) => {
    const room = roomInCavity(text(extra));
    expect(room).not.toBeNull();
    // The outlines are polygons: a hair under the clearance at a round corner.
    expect(room!).toBeGreaterThan(CLEARANCE - 0.01);
    expect(room!).toBeLessThan(CLEARANCE + 0.01);
  });

  // Measured before they were refused: 0 mm of room (the part touched its cavity) with a taper, a twist, a key ring
  // hole or a back text, 0.1 mm with a lean, 0.24 and 0.37 mm with a tapered and a twisted curved text.
  const refused: [string, Partial<WorkplaneShape>][] = [
    ["a taper at the top", { taperTopWidth: 20 }],
    ["a taper at the bottom", { taperBottomWidth: 30 }],
    ["a twist", { extrudeTwist: 20 }],
    ["a lean", { extrudeTopOffsetX: 3 }],
    ["a tapered curved text", { ...CURVED, taperTopWidth: 20 }],
    ["a twisted curved text", { ...CURVED, extrudeTwist: 20 }],
    ["a key ring ear", { textKeyring: { side: "left", diameter: 4, offset: 2, ear: true } }],
    ["a key ring hole in the letters", { textKeyring: { side: "left", diameter: 3, offset: -6 } }],
    ["a text on the back", { textBack: { text: "back", size: 5, depth: 0.8 } }],
    ["the fill of a back text", { textBackFill: true, textBack: { text: "back", size: 5, depth: 0.8 } }],
    ["a cable channel", { textCable: { diameter: 4, grip: 1, play: 0.2 }, height: 8 }],
    ["a flush layer with its pocket", { textFlush: { depth: 0.6, height: 3, pocket: { grow: 1 } } }],
  ];
  it.each(refused)("%s goes through the kernel", (_name, extra) => {
    expect(roomInCavity(text(extra))).toBeNull();
  });
});
