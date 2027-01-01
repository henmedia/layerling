import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { checkedFuse, checkedHoleCut, cutLooksRight } from "@/lib/cadFuzzyCut";
import { offsetSolid } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

/*
 * Bodies with a free wall the kernel left as "that other one, moved" are measured by their meshes. A coarse mesh may be off by
 * a tenth of a millimetre times the surface, which is a fifth of a body with thin walls: a lost piece has to be seen all the same.
 */

const valid = (kernel: OcctKernel, shape: ShapeHandle) => kernel.isValid(shape);

/** An upright block, 40 x 30 x 30 mm, whose back wall is a free curve, grown by 2 mm with sharp corners. */
function grownBlock(cad: OcctKernel) {
  const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
  const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
  const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
  return offsetSolid(cad, cad.extrude(cad.makeFace(outline), 0, 30, 0), 2, false, "sharp");
}

const box = (cad: OcctKernel, from: [number, number, number], to: [number, number, number]) => cad.makeBoxFromCorners({ x: from[0], y: from[1], z: from[2] }, { x: to[0], y: to[1], z: to[2] });
/** The one solid a boolean gave, out of the compound round it. */
const solidOf = (cad: OcctKernel, shape: ShapeHandle) => cad.getSubShapes(shape, "solid")[0];

/** What a body holds by its mesh, in mm³. */
function meshed(cad: OcctKernel, shape: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(cad.copy(shape), { linearDeflection: 0.01, angularDeflection: 0.1 });
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return Math.abs(sum) / 6;
}

describe("a piece lost from a body with a moved free wall", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is seen after the cut of a hole, inside the body's box", async () => {
    const cad = await initOffsetSidewaysKernel();
    // Walls of 2 to 3 mm round a room open at the top.
    const body = solidOf(cad, cad.cut(grownBlock(cad), box(cad, [-20, 0, -15], [20, 40, 12])));
    const hole = box(cad, [-3, 10, -20], [3, 16, -10]);
    const right = cad.cut(cad.copy(body), cad.copy(hole));
    // 20 x 10 mm of the wall opposite the hole's place are gone as well: 400 mm³.
    const broken = solidOf(cad, cad.cut(cad.copy(right), box(cad, [-22.5, 5, -10], [-19.5, 15, 10])));
    expect(cutLooksRight(cad, body, hole, right, valid)).toBe(true);
    expect(cutLooksRight(cad, body, hole, broken, valid)).toBe(false);
    const first = vi.spyOn(cad, "booleanOp").mockImplementationOnce(() => ({ result: cad.copy(broken) }) as ReturnType<OcctKernel["booleanOp"]>);
    const cut = checkedHoleCut(cad, body, hole, valid);
    expect(first).toHaveBeenCalled();
    expect(Math.abs(meshed(cad, body) - meshed(cad, cut) - 72)).toBeLessThan(1);
  });

  it("does not pass as joined when the two bodies are only laid together", async () => {
    const cad = await initOffsetSidewaysKernel();
    const body = grownBlock(cad);
    // 1620 of 48600 mm³ of the post lie in the body.
    const post = box(cad, [-15, 30, -15], [15, 90, 12]);
    const before = meshed(cad, body);
    // Over the moved wall the kernel takes half a minute for each.
    const real = cad.getVolume.bind(cad);
    vi.spyOn(cad, "getVolume").mockImplementation((shape) => (cad.getSubShapes(shape, "face").some((face) => cad.surfaceType(face) === "offset") ? meshed(cad, shape) : real(shape)));
    const together = () => cad.makeCompound([cad.copy(body), cad.copy(post)]);
    vi.spyOn(cad, "fuse").mockImplementationOnce(together);
    vi.spyOn(cad, "booleanOp").mockImplementationOnce(() => ({ result: together() }) as ReturnType<OcctKernel["booleanOp"]>);
    const joined = checkedFuse(cad, body, post, valid);
    expect(cad.subShapeCount(joined, "solid")).toBe(1);
    expect(Math.abs(meshed(cad, joined) - before - 46980)).toBeLessThan(2);
  });

  it("needs no kernel reckoning over the moved wall where the body is itself the hole, as in a mold", async () => {
    const cad = await initOffsetSidewaysKernel();
    const tool = grownBlock(cad);
    const held = meshed(cad, tool);
    const block = box(cad, [-30, -10, -25], [30, 40, 30]);
    for (const asked of ["getVolume", "getSurfaceArea"] as const) {
      const real = cad[asked].bind(cad);
      vi.spyOn(cad, asked).mockImplementation((shape) => {
        if (cad.getSubShapes(shape, "face").some((face) => cad.surfaceType(face) === "offset")) throw new Error(`${asked} over the moved wall`);
        return real(shape);
      });
    }
    const mold = checkedHoleCut(cad, block, tool, valid);
    expect(Math.abs(60 * 50 * 55 - held - meshed(cad, mold))).toBeLessThan(5);
  });
});
