import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { checkedFuse, checkedHoleCut } from "@/lib/cadFuzzyCut";
import { buildRevolvedSketchSolid } from "@/lib/cadSketchRevolve";
import type { SketchProfile } from "@/types/layerling";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

/*
 * A free curve turned about its axis and not cut by another wall: the kernel says in a few milliseconds what such a body holds.
 * It was measured by fine meshes all the same, as a cut one has to be, and a small dome joined to the inside of a large one took
 * three seconds instead of a tenth. Counted here are the meshes, not the time.
 */

const dome = (width: number, height: number): SketchProfile => ({
  points: [
    { id: "a", x: 0, z: 0, mode: "corner", handleIn: { x: -width, z: 0 } },
    { id: "b", x: 0, z: height, mode: "corner", handleOut: { x: -width, z: height } },
  ],
  segments: [
    { id: "s", startId: "a", endId: "b", kind: "line" },
    { id: "t", startId: "b", endId: "a", kind: "bezier" },
  ],
});
const isValid = (kernel: OcctKernel, shape: ShapeHandle) => kernel.isValid(shape);

describe("a turned free curve no other wall cuts", () => {
  afterEach(() => vi.restoreAllMocks());

  async function bodies() {
    const cad = await initOffsetSidewaysKernel();
    const large = buildRevolvedSketchSolid(cad, dome(30, 20), 0, 360);
    const small = cad.translate(buildRevolvedSketchSolid(cad, dome(8, 5), 0, 360), 3, 5, 1);
    const held = [large, small].map((shape) => cad.getVolume(shape));
    return { cad, large, small, held, meshed: vi.spyOn(cad, "tessellate") };
  }

  it("is joined without a mesh of it", async () => {
    const { cad, large, small, held, meshed } = await bodies();
    const joined = checkedFuse(cad, large, small, isValid);
    expect(meshed).not.toHaveBeenCalled();
    expect(cad.getVolume(joined)).toBeCloseTo(held[0], 2);
  });

  it("is hollowed by a hole of its kind without a mesh of it", async () => {
    const { cad, large, small, held, meshed } = await bodies();
    const cut = checkedHoleCut(cad, large, small, isValid);
    expect(meshed).not.toHaveBeenCalled();
    expect(cad.getVolume(cut)).toBeCloseTo(held[0] - held[1], 2);
  });
});
