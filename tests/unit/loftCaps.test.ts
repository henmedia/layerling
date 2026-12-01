import Module, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import type * as THREE from "three";
import { createLoftGeometry, loftFrameSize, loftStoredMeasures, type LoftShapeFields } from "@/lib/loftGeometry";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

function loft(fields: Partial<LoftShapeFields>): LoftShapeFields {
  const base = { size: 40, height: 30, loftBottomOutline: "rectangle", loftTopOutline: "round", loftBottomWidth: 40, loftBottomDepth: 40, loftTopWidth: 30, loftTopDepth: 30, loftBottomCorner: 0, loftTopCorner: 0, loftOffsetX: 0, loftOffsetZ: 0, loftWall: 0, ...fields } as LoftShapeFields;
  const { width, depth } = loftFrameSize(loftStoredMeasures(base));
  return { width, depth, ...base, ...fields };
}
/** "ok" when the kernel takes the mesh as a closed body facing outwards, its trouble otherwise. */
function status(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position").array as Float32Array;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(position), triVerts: Uint32Array.from({ length: position.length / 3 }, (_, i) => i) });
  mesh.merge();
  try {
    const solid = runtime.Manifold.ofMesh(mesh);
    return solid.status() === "NoError" && solid.volume() > 0 ? "ok" : solid.status();
  } catch (error) {
    return String(error).slice(0, 40);
  }
}
/*
 * The ends of a transition are cut as a fan or as a band between the two rims (addLoftCap). The general triangulation
 * before dropped rim points lying in a straight line and gave triangles of no area: of these 196 transitions 63 were no
 * closed body, the plain hollow one of 20 x 20 mm with corners of 3 and a wall of 3 among them.
 */
describe("the ends of a transition", () => {
  const ends: Array<Partial<LoftShapeFields>> = [
    { loftBottomOutline: "rectangle", loftTopOutline: "rectangle", loftBottomWidth: 20, loftBottomDepth: 20, loftTopWidth: 20, loftTopDepth: 20, loftBottomCorner: 3, loftTopCorner: 3 },
    { loftBottomOutline: "rectangle", loftTopOutline: "rectangle", loftBottomWidth: 40, loftBottomDepth: 20, loftTopWidth: 40, loftTopDepth: 20, loftBottomCorner: 3, loftTopCorner: 3 },
    { loftBottomOutline: "rectangle", loftTopOutline: "round" },
    { loftBottomOutline: "polygon", loftTopOutline: "polygon", loftBottomSides: 3, loftTopSides: 3 },
    { loftBottomOutline: "polygon", loftTopOutline: "round", loftBottomSides: 6 },
    { loftBottomOutline: "rectangle", loftTopOutline: "rectangle", loftBottomWidth: 200, loftBottomDepth: 6, loftTopWidth: 6, loftTopDepth: 200 },
    { loftBottomOutline: "round", loftTopOutline: "rectangle", loftTopCorner: 5, loftOffsetX: 8 },
  ];
  const turns: Array<[string, Partial<LoftShapeFields>]> = [
    ["straight", {}],
    ["twisted", { loftTwist: 40 }],
    ["tilted", { loftTiltX: 20 }],
    ["tilted both ways and twisted", { loftTiltX: 15, loftTiltZ: 10, loftTwist: 30 }],
    ["smooth", { loftSmooth: 1 }],
    ["through a section, straight", { loftSections: [{ at: 0.5 }] as LoftShapeFields["loftSections"], loftThrough: "straight" }],
    ["through two sections, smooth", { loftSections: [{ at: 0.4 }, { at: 0.7 }] as LoftShapeFields["loftSections"], loftThrough: "smooth" }],
  ];
  for (const [name, turn] of turns) {
    it(`are closed and face outwards, solid and hollow: ${name}`, () => {
      const bad: string[] = [];
      for (const end of ends) {
        for (const wall of [0, 1, 3, 5]) {
          const found = status(createLoftGeometry(loft({ ...end, ...turn, loftWall: wall })));
          if (found !== "ok") bad.push(`${JSON.stringify({ ...end, loftWall: wall })}: ${found}`);
        }
      }
      expect(bad).toEqual([]);
    }, 20000);
  }
});
