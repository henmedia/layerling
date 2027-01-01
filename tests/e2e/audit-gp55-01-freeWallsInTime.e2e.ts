import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { offsetSolid, offsetSolidSideways } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

/** An upright block, 40 x 30 x 30 mm, whose back wall is a free curve. */
function blockWithFreeWall(cad: OcctKernel) {
  const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
  const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
  const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
  return cad.extrude(cad.makeFace(outline), 0, 30, 0);
}

describe("free walls moved by the kernel (after Issue #3296)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // The kernel's own volume of these bodies takes half a minute and more, or never comes: it is not asked for.
  it("grows a block with a free wall with sharp corners without measuring the moved wall", () => {
    const body = blockWithFreeWall(cad);
    const ask = cad.getVolume.bind(cad);
    vi.spyOn(cad, "getVolume").mockImplementation((shape) => {
      if (cad.getBoundingBox(shape, { precise: false }).xmax > 20.5) throw new Error("asked for the volume of the grown body");
      return ask(shape);
    });
    const grown = offsetSolid(cad, body, 2, false, "sharp");
    const sideways = offsetSolidSideways(cad, body, 2, false, "sharp");
    expect(cad.isValid(grown)).toBe(true);
    expect(cad.isValid(sideways)).toBe(true);
    const box = cad.getBoundingBox(grown, false);
    expect(box.ymin).toBeCloseTo(-2, 3);
    expect(box.ymax).toBeCloseTo(32, 3);
    const level = cad.getBoundingBox(sideways, false);
    expect(level.ymin).toBeCloseTo(0, 3);
    expect(level.ymax).toBeCloseTo(30, 3);
    expect(level.xmax - level.xmin).toBeCloseTo(44, 3);
  });
});
