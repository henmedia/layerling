import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { checkLayersOfSolid } from "@/lib/layerCheck";

/*
 * Round 23: the layer check of a design with several parts that do not touch. Each part that stands on the plate
 * is measured for its own hold, and a part floating above the plate is found though another one stands on it.
 * Bodies are built z up with Manifold and turned into the scene's frame (y up) as the editor hands them over.
 */

type Solid = { delete?: () => void };
async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}
type Kernel = Awaited<ReturnType<typeof runtime>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;
type Keep = <T extends Solid>(value: T) => T;

const kernelPromise = runtime();

async function check(build: (kernel: Kernel, keep: Keep) => Body) {
  const kernel = await kernelPromise;
  const created: Solid[] = [];
  const keep: Keep = (value) => (created.push(value), value);
  try {
    const body = keep(build(kernel, keep).rotate([-90, 0, 0]));
    return checkLayersOfSolid(kernel, body as never, {}, [{ id: "part", name: "Teil", box: { min: [-1000, -1000, -1000], max: [1000, 1000, 1000] } }]);
  } finally {
    created.forEach((value) => value.delete?.());
  }
}

const box = (kernel: Kernel, keep: Keep, size: [number, number, number], at: [number, number, number]) => keep(keep(kernel.Manifold.cube(size, false)).translate(at));

describe("Round 23: the layer check of parts that do not touch", () => {
  it("finds a thin, tall pin beside a wide plate holding badly, measured on its own", async () => {
    const result = await check((kernel, keep) => keep(kernel.Manifold.union([
      box(kernel, keep, [50, 50, 2], [0, 0, 0]),
      box(kernel, keep, [4, 4, 60], [70, 0, 0]),
    ])));
    const adhesion = result.findings.filter((finding) => finding.kind === "adhesion");
    expect(adhesion).toHaveLength(1);
    // 16 mm² under 60 mm of height.
    expect(adhesion[0].areaMm2).toBeCloseTo(16, 3);
    expect(adhesion[0].value).toBeCloseTo(16 / 60, 3);
    // It points at the pin, not at the plate: x 70 to 74.
    expect(adhesion[0].point[0]).toBeCloseTo(72, 3);
  });

  it("measures a single part as before", async () => {
    const result = await check((kernel, keep) => box(kernel, keep, [4, 4, 60], [0, 0, 0]));
    const adhesion = result.findings.filter((finding) => finding.kind === "adhesion");
    expect(adhesion).toHaveLength(1);
    expect(adhesion[0].areaMm2).toBeCloseTo(16, 3);
  });

  it("finds a part floating above the plate while another stands on it, once", async () => {
    const result = await check((kernel, keep) => keep(kernel.Manifold.union([
      box(kernel, keep, [20, 20, 10], [0, 0, 0]),
      box(kernel, keep, [10, 10, 10], [40, 0, 20]),
    ])));
    const floating = result.findings.filter((finding) => finding.kind === "floatsAbove");
    expect(floating).toHaveLength(1);
    expect(floating[0].value).toBeCloseTo(20, 6);
    expect(floating[0].action).toBe("dropToPlate");
    expect(floating[0].point[0]).toBeCloseTo(45, 6);
    // Its first layer is said by the floating finding already, not once more as a place in the air.
    expect(result.findings.filter((finding) => finding.kind === "unsupported")).toHaveLength(0);
  });

  it("leaves a part held over another part to the layers: it does not float above the plate", async () => {
    // A roof 2 mm above a block, wider than it: the layers find it begins in the air.
    const result = await check((kernel, keep) => keep(kernel.Manifold.union([
      box(kernel, keep, [20, 20, 10], [0, 0, 0]),
      box(kernel, keep, [30, 30, 2], [-5, -5, 12]),
    ])));
    expect(result.findings.filter((finding) => finding.kind === "floatsAbove")).toHaveLength(0);
    expect(result.findings.some((finding) => finding.kind === "unsupported")).toBe(true);
  });
});
