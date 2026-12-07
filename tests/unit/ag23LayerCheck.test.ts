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

type Owner = { id: string; name: string; box: { min: [number, number, number]; max: [number, number, number] } };
const EVERYTHING: Owner[] = [{ id: "part", name: "Teil", box: { min: [-1000, -1000, -1000], max: [1000, 1000, 1000] } }];

/** The part a box [size] at [at], built z up, takes in the scene (y up, the kernel's y is the scene's -z). */
const owner = (id: string, size: [number, number, number], at: [number, number, number]): Owner =>
  ({ id, name: id, box: { min: [at[0], at[2], -(at[1] + size[1])], max: [at[0] + size[0], at[2] + size[2], -at[1]] } });

async function check(build: (kernel: Kernel, keep: Keep) => Body, owners: Owner[] = EVERYTHING) {
  const kernel = await kernelPromise;
  const created: Solid[] = [];
  const keep: Keep = (value) => (created.push(value), value);
  try {
    const body = keep(build(kernel, keep).rotate([-90, 0, 0]));
    return checkLayersOfSolid(kernel, body as never, {}, owners);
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

  it("measures the part on the plate on its own when another floats (review round 1)", async () => {
    // A cube of 10 on the plate and one 200 up: the cube holds well for its own 10 mm.
    const high = await check((kernel, keep) => keep(kernel.Manifold.union([
      box(kernel, keep, [10, 10, 10], [0, 0, 0]),
      box(kernel, keep, [10, 10, 10], [40, 0, 200]),
    ])));
    expect(high.findings.filter((finding) => finding.kind === "adhesion")).toHaveLength(0);
    // A pin on the plate and a wide plate just above it, inside the first layer: the pin's 16 mm² count, not the plate's.
    const low = await check((kernel, keep) => keep(kernel.Manifold.union([
      box(kernel, keep, [4, 4, 60], [0, 0, 0]),
      box(kernel, keep, [50, 50, 2], [20, 0, 0.07]),
    ])));
    const adhesion = low.findings.filter((finding) => finding.kind === "adhesion");
    expect(adhesion).toHaveLength(1);
    expect(adhesion[0].areaMm2).toBeCloseTo(16, 3);
  });

  it("keeps the hollow of a closed part beside another one (review round 1)", async () => {
    // A closed box 20 x 20 x 160 with a floor of 0.05 mm: the cut of the first layer meets its hollow, a ring of 76 mm².
    const hollow = (kernel: Kernel, keep: Keep) => keep(box(kernel, keep, [20, 20, 160], [0, 0, 0]).subtract(box(kernel, keep, [18, 18, 156], [1, 1, 0.05])));
    const alone = await check((kernel, keep) => hollow(kernel, keep));
    const beside = await check((kernel, keep) => keep(kernel.Manifold.union([hollow(kernel, keep), box(kernel, keep, [10, 10, 10], [40, 0, 0])])));
    const area = (result: typeof alone) => result.findings.filter((finding) => finding.kind === "adhesion").map((finding) => Number(finding.areaMm2.toFixed(3)));
    expect(area(alone)).toEqual([76]);
    expect(area(beside)).toEqual([76]);
  });

  it("does not report a floating part's first layer once more when a layer's middle meets its bottom (review round 1)", async () => {
    for (const z of [20, 20.1, 20.2]) {
      const result = await check((kernel, keep) => keep(kernel.Manifold.union([
        box(kernel, keep, [20, 20, 10], [0, 0, 0]),
        box(kernel, keep, [10, 10, 10], [40, 0, z]),
      ])));
      expect(result.findings.filter((finding) => finding.kind === "floatsAbove"), `at ${z}`).toHaveLength(1);
      expect(result.findings.filter((finding) => finding.kind === "unsupported"), `at ${z}`).toHaveLength(0);
    }
  });

  it("names the part a finding lies on, not a neighbour printed a gap apart (review round 1)", async () => {
    const plate: [number, number, number] = [50, 50, 2];
    const pin: [number, number, number] = [4, 4, 60];
    const result = await check((kernel, keep) => keep(kernel.Manifold.union([
      box(kernel, keep, plate, [0, 0, 0]),
      box(kernel, keep, pin, [50.4, 0, 0]),
    ])), [owner("plate", plate, [0, 0, 0]), owner("pin", pin, [50.4, 0, 0])]);
    const adhesion = result.findings.filter((finding) => finding.kind === "adhesion");
    expect(adhesion.map((finding) => finding.partIds)).toEqual([["pin"]]);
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

describe("Round 23: the layer check of a design on several build plates", () => {
  const volume: [number, number, number] = [220, 220, 250];
  // Two plates of 220 in a row, their middles at x 0 and 240.
  const plates: Array<[number, number]> = [[0, 0], [240, 0]];
  const two = (kernel: Kernel, keep: Keep) => keep(kernel.Manifold.union([
    box(kernel, keep, [100, 100, 10], [-50, -50, 0]),
    box(kernel, keep, [100, 100, 10], [190, -50, 0]),
  ]));

  it("holds what stands on each plate against the build volume, not both plates side by side", async () => {
    const kernel = await kernelPromise;
    const created: Solid[] = [];
    const keep: Keep = (value) => (created.push(value), value);
    try {
      const body = keep(two(kernel, keep).rotate([-90, 0, 0]));
      const parts = [owner("a", [100, 100, 10], [-50, -50, 0]), owner("b", [100, 100, 10], [190, -50, 0])];
      const result = checkLayersOfSolid(kernel, body as never, { buildVolume: volume, plateCenters: plates }, parts);
      expect(result.findings.filter((finding) => finding.kind === "tooLarge")).toHaveLength(0);
      // On one plate the two parts are 340 wide: too large, as before.
      const one = checkLayersOfSolid(kernel, body as never, { buildVolume: volume }, EVERYTHING);
      expect(one.findings.filter((finding) => finding.kind === "tooLarge")).toHaveLength(1);
    } finally {
      created.forEach((value) => value.delete?.());
    }
  });

  it("keeps a part whose pieces lie apart whole on its plate (review round 1)", async () => {
    // A group 240 wide (two pieces, x -80 to 120 and 142 to 160) on plate 1, a body on plate 2.
    const kernel = await kernelPromise;
    const created: Solid[] = [];
    const keep: Keep = (value) => (created.push(value), value);
    try {
      const body = keep(keep(kernel.Manifold.union([
        box(kernel, keep, [200, 50, 10], [-80, -25, 0]),
        box(kernel, keep, [18, 50, 10], [142, -25, 0]),
        box(kernel, keep, [40, 40, 10], [260, -20, 0]),
      ])).rotate([-90, 0, 0]));
      const parts = [owner("group", [240, 50, 10], [-80, -25, 0]), owner("other", [40, 40, 10], [260, -20, 0])];
      const result = checkLayersOfSolid(kernel, body as never, { buildVolume: volume, plateCenters: plates }, parts);
      const large = result.findings.filter((finding) => finding.kind === "tooLarge");
      expect(large).toHaveLength(1);
      expect(large[0].value).toBeCloseTo((240 / 220) * 100, 6);
    } finally {
      created.forEach((value) => value.delete?.());
    }
  });

  it("still finds a part larger than its own plate", async () => {
    const kernel = await kernelPromise;
    const created: Solid[] = [];
    const keep: Keep = (value) => (created.push(value), value);
    try {
      const body = keep(keep(kernel.Manifold.union([
        box(kernel, keep, [100, 100, 10], [-50, -50, 0]),
        box(kernel, keep, [100, 100, 300], [190, -50, 0]),
      ])).rotate([-90, 0, 0]));
      const parts = [owner("a", [100, 100, 10], [-50, -50, 0]), owner("b", [100, 100, 300], [190, -50, 0])];
      const result = checkLayersOfSolid(kernel, body as never, { buildVolume: volume, plateCenters: plates }, parts);
      const large = result.findings.filter((finding) => finding.kind === "tooLarge");
      expect(large).toHaveLength(1);
      expect(large[0].point[0]).toBeCloseTo(240, 6);
      expect(large[0].value).toBeCloseTo(120, 6);
    } finally {
      created.forEach((value) => value.delete?.());
    }
  });
});
