import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { buildRevolvedSketchSolid, revolveProfileFitsAxis } from "@/lib/cadSketchRevolve";
import type { SketchProfile } from "@/types/layerling";

// Antigravity round 34, 28.1: a dome whose two ends sit on the axis and whose curve bulges left of it is built as an
// exact solid; before, no point lay left of the axis and it fell back to a mesh.
describe("a dome with both ends on the revolve axis, with the real OCCT kernel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  const dome = (): SketchProfile => ({
    points: [
      { id: "top", x: 0, z: 0, handleOut: { x: -40 / 3, z: 0 } },
      { id: "bottom", x: 0, z: 20, handleIn: { x: -40 / 3, z: 20 } },
    ],
    segments: [
      { id: "curve", kind: "bezier", startId: "top", endId: "bottom" },
      { id: "axis", kind: "line", startId: "bottom", endId: "top" },
    ],
  });

  it("counts as standing left of the axis", () => {
    expect(revolveProfileFitsAxis(dome())).toBe(true);
  });

  it("turns into a round solid of about a sphere's volume", () => {
    const solid = buildRevolvedSketchSolid(kernel, dome(), 0, 360);
    expect(kernel.isValid(solid)).toBe(true);
    const volume = kernel.getVolume(solid);
    // The curve reaches 10 mm from the axis at its middle: near a 10 mm sphere (4,189 mm³).
    expect(volume).toBeGreaterThan(3500);
    expect(volume).toBeLessThan(4600);
    const bounds = kernel.getBoundingBox(solid, false);
    expect(bounds.xmax - bounds.xmin).toBeCloseTo(20, 1);
    expect(bounds.ymax - bounds.ymin).toBeCloseTo(20, 3);
  });
});
