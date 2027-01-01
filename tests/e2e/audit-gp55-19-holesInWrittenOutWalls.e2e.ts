import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { checkedHoleCut, cutTookNothing, knownToReach, type CutMerges } from "@/lib/cadFuzzyCut";
import { writtenOutWall } from "@/lib/cadQuickVolume";
import { offsetSolid } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

/*
 * Holes in a body whose free wall was written out after an offset, as a stretch or the kernel itself does it: a few thousand
 * control points. Stretched, its flat faces are written out as well, and the kernel takes most of a minute for each volume;
 * with planes beside it a precise box takes seconds, and each cut asked for the same ones again.
 */

const valid = (kernel: OcctKernel, shape: ShapeHandle) => kernel.isValid(shape);

/** An upright block, 40 x 30 x 30 mm, whose back wall is a free curve, grown by 2 mm with sharp corners. */
function grownBlock(cad: OcctKernel) {
  const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
  const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
  const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
  return offsetSolid(cad, cad.extrude(cad.makeFace(outline), 0, 30, 0), 2, false, "sharp");
}

/** Volume and area of a body by its mesh. */
function meshed(cad: OcctKernel, shape: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(cad.copy(shape), { linearDeflection: 0.01, angularDeflection: 0.1 });
  let volume = 0;
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    volume += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
    const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return { volume: Math.abs(volume) / 6, area };
}

/** What the kernel was asked over a slow wall; answered by the mesh, so that a step that does ask does not take minutes here. */
function askedOver(cad: OcctKernel, slow: (shape: ShapeHandle) => boolean) {
  const asked: string[] = [];
  const volume = cad.getVolume.bind(cad);
  vi.spyOn(cad, "getVolume").mockImplementation((shape) => (slow(shape) ? (asked.push("volume"), meshed(cad, shape).volume) : volume(shape)));
  const area = cad.getSurfaceArea.bind(cad);
  vi.spyOn(cad, "getSurfaceArea").mockImplementation((shape) => (slow(shape) ? (asked.push("area"), meshed(cad, shape).area) : area(shape)));
  const middle = cad.getSurfaceCenterOfMass.bind(cad);
  vi.spyOn(cad, "getSurfaceCenterOfMass").mockImplementation((face) => {
    if (!slow(face)) return middle(face);
    asked.push("middle");
    const box = cad.getBoundingBox(face, false);
    return { x: (box.xmin + box.xmax) / 2, y: (box.ymin + box.ymax) / 2, z: (box.zmin + box.zmax) / 2 };
  });
  return asked;
}

const hasMoved = (cad: OcctKernel) => (shape: ShapeHandle) => cad.getSubShapes(shape, "face").some((face) => cad.surfaceType(face) === "offset");

describe("holes in a body with a written-out free wall", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(["square", "round"])("cuts a %s hole into one with the wall written out without the kernel's volume or precise box of it", async (form) => {
    const cad = await initOffsetSidewaysKernel();
    const body = cad.generalTransform(grownBlock(cad), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    expect(hasMoved(cad)(body)).toBe(false);
    expect(writtenOutWall(cad, body)).toBe("all");
    const before = meshed(cad, body).volume;
    // A coarse mesh tells a round hole less closely: then a fine one is asked, not the kernel.
    const hole = form === "round" ? cad.translate(cad.makeCylinder(3, 18), 0, 13, -25) : cad.makeBoxFromCorners({ x: -3, y: 10, z: -25 }, { x: 3, y: 16, z: -7 });
    const slow = (shape: ShapeHandle) => writtenOutWall(cad, shape) !== null;
    const asked = askedOver(cad, slow);
    const box = cad.getBoundingBox.bind(cad);
    vi.spyOn(cad, "getBoundingBox").mockImplementation((shape, options) => {
      if (options === undefined && slow(shape)) asked.push("box");
      return box(shape, options);
    });
    const merges: CutMerges = {};
    expect(knownToReach(cad, body, hole, merges)).toBe(true);
    const cut = checkedHoleCut(cad, body, hole, valid, merges);
    expect(cutTookNothing(cad, body, cut, hole, merges)).toBe(false);
    expect(asked).toEqual([]);
    expect(Math.abs(before - meshed(cad, cut).volume - (form === "round" ? Math.PI * 9 : 36) * 10)).toBeLessThan(form === "round" ? 8 : 1);
  });

  it("asks for the precise box of a body only once over its holes", async () => {
    const cad = await initOffsetSidewaysKernel();
    const body = cad.makeBoxFromCorners({ x: 0, y: 0, z: 0 }, { x: 40, y: 20, z: 30 });
    const asked: ShapeHandle[] = [];
    const box = cad.getBoundingBox.bind(cad);
    vi.spyOn(cad, "getBoundingBox").mockImplementation((shape, options) => {
      if (options === undefined) asked.push(shape);
      return box(shape, options);
    });
    const merges: CutMerges = {};
    let current = body;
    for (const x of [5, 15, 25]) {
      const hole = cad.makeBoxFromCorners({ x, y: -1, z: 5 }, { x: x + 5, y: 21, z: 10 });
      expect(knownToReach(cad, current, hole, merges)).toBe(true);
      current = checkedHoleCut(cad, current, hole, valid, merges);
    }
    expect(Math.abs(cad.getVolume(current) - (40 * 20 * 30 - 3 * 5 * 20 * 5))).toBeLessThan(0.01);
    expect(asked.length).toBe(new Set(asked).size);
  });
});
