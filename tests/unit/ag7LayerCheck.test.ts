import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { checkLayersOfSolid, type LayerCheckOptions } from "@/lib/layerCheck";

/*
 * The overhang places of the layer check: a place that begins in the air, a nose held by the layer below, and several
 * parts on one plate, where each place is measured against the part of the layer below that lies near it. Bodies are
 * built z up with Manifold and turned into the scene's frame (y up) as the editor hands them over.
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

async function check(build: (kernel: Kernel, keep: Keep) => Body, options: Partial<LayerCheckOptions> = {}) {
  const kernel = await kernelPromise;
  const created: Solid[] = [];
  const keep: Keep = (value) => (created.push(value), value);
  try {
    const body = keep(build(kernel, keep).rotate([-90, 0, 0]));
    return checkLayersOfSolid(kernel, body as never, options, [{ id: "part", name: "Teil", box: { min: [-1000, -1000, -1000], max: [1000, 1000, 1000] } }]);
  } finally {
    created.forEach((value) => value.delete?.());
  }
}

const box = (kernel: Kernel, keep: Keep, size: [number, number, number], at: [number, number, number]) => keep(keep(kernel.Manifold.cube(size, false)).translate(at));

/** A prism 10 wide, 10 high, 20 deep whose right side leans out by `angle` degrees from the vertical, its foot at `at`. */
function nose(kernel: Kernel, keep: Keep, angle: number, at: [number, number, number]) {
  const lean = 10 * Math.tan((angle * Math.PI) / 180);
  const profile = keep(kernel.CrossSection.ofPolygons([[[0, 0], [10, 0], [10 + lean, 10], [0, 10]]]));
  return keep(keep(keep(profile.extrude(20)).rotate([90, 0, 0])).translate([at[0], at[1] + 20, at[2]]));
}

/** A pillar with a block 3 mm beside it that begins 4 mm up in the air and is joined to the pillar from 8 mm up. */
function island(kernel: Kernel, keep: Keep, at: [number, number, number]) {
  return [
    box(kernel, keep, [10, 10, 10], at),
    box(kernel, keep, [4, 4, 6], [at[0] + 13, at[1] + 3, at[2] + 4]),
    box(kernel, keep, [5, 4, 2], [at[0] + 9, at[1] + 3, at[2] + 8]),
  ];
}

type Expected = { kind: string; level: string; from: number; to: number; value: number; area: number; point: [number, number, number] };

/** The findings are these, in this order: kind, level and layers exactly, the numbers to the sixth decimal. */
function expectFindings(result: Awaited<ReturnType<typeof check>>, expected: Expected[]) {
  expect(result.findings.map((finding) => [finding.kind, finding.level, finding.layerFrom, finding.layerTo])).toEqual(expected.map((one) => [one.kind, one.level, one.from, one.to]));
  result.findings.forEach((finding, at) => {
    expect(finding.value).toBeCloseTo(expected[at].value, 6);
    expect(finding.areaMm2).toBeCloseTo(expected[at].area, 6);
    finding.point.forEach((value, axis) => expect(value).toBeCloseTo(expected[at].point[axis], 6));
  });
}

describe("layer check: overhang places", () => {
  it("reports a block that begins in the air as unsupported, 90 degrees, on its first layer only", async () => {
    const result = await check((kernel, keep) => keep(kernel.Manifold.union(island(kernel, keep, [0, 0, 0]))));
    // The arm that joins it to the pillar higher up is held on two sides and short: no finding.
    expectFindings(result, [{ kind: "unsupported", level: "problem", from: 21, to: 21, value: 90, area: 16, point: [15, 4.1, -5] }]);
    expect(result.findings[0].unit).toBe("deg");
    expect(result.findings[0].action).toBe("supportRib");
  });

  it("reports a nose leaning 60 degrees as one overhang over all its layers", async () => {
    const result = await check((kernel, keep) => nose(kernel, keep, 60, [0, 0, 0]));
    // Full horizontal overhang step area over layers 2..50: 20 * 10 * tan(60°) * 49/50 ≈ 339.48 mm² (previously pinned the sliver past hintReach only, 140.03 mm²).
    expectFindings(result, [{ kind: "overhang", level: "problem", from: 2, to: 50, value: 60.002800864005195, area: 339.48195844888687, point: [18.76201477094339, 5.1, -10] }]);
    expect(result.findings[0].action).toBe("layFlat");
  });

  it("reports a nose leaning 40 degrees not at all", async () => {
    const result = await check((kernel, keep) => nose(kernel, keep, 40, [0, 0, 0]));
    expect(result.findings).toEqual([]);
  });

  it("reports each part of a plate on its own, measured against what lies under it and not against its neighbours", async () => {
    const result = await check((kernel, keep) => keep(kernel.Manifold.union([
      nose(kernel, keep, 65, [0, 0, 0]), ...island(kernel, keep, [45, 0, 0]), ...island(kernel, keep, [0, 45, 0]), nose(kernel, keep, 50, [45, 45, 0]),
    ])));
    // Full horizontal overhang step areas over layers 2..50: 65° ≈ 420.32 mm², 50° ≈ 233.58 mm² (previously pinned only the sliver past hintReach, 220.87 and 34.13 mm²).
    expectFindings(result, [
      { kind: "overhang", level: "problem", from: 2, to: 50, value: 65.00166023903408, area: 420.3233563899994, point: [20.824295343609332, 5.1, -10] },
      { kind: "unsupported", level: "problem", from: 21, to: 21, value: 90, area: 16, point: [15, 4.1, -50] },
      { kind: "unsupported", level: "problem", from: 21, to: 21, value: 90, area: 16, point: [60, 4.1, -5] },
      { kind: "overhang", level: "hint", from: 2, to: 50, value: 50.005988021198505, area: 233.58370393514635, point: [61.06052869973722, 5.1, -55] },
    ]);
    // Each part alone gives the same angle: a neighbour on the plate changes nothing.
    const alone = await check((kernel, keep) => nose(kernel, keep, 65, [0, 0, 0]));
    expect(alone.findings).toHaveLength(1);
    expect(alone.findings[0].value).toBeCloseTo(65.00166023903408, 6);
  });
});

