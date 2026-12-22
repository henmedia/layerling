import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

let kernel: Kernel;
const created: { delete?: () => void }[] = [];
const keep = <T extends { delete?: () => void }>(value: T): T => {
  created.push(value);
  return value;
};

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

afterAll(() => {
  new Set(created).forEach((value) => value.delete?.());
});

function openBox(dividers: number[] = []): Body {
  const outer = keep(kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]));
  const inner = keep(kernel.Manifold.cube([86, 30, 36], true).translate([0, 17, 0]));
  let body = keep(outer.subtract(inner));
  for (const x of dividers) {
    body = keep(body.add(keep(kernel.Manifold.cube([1.6, 30, 36.2], true).translate([x, 15, 0]))));
  }
  return body;
}

function run(body: Body, given: Partial<LidOptions>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions(given));
  if (!("error" in result)) {
    [result.lid, result.hinge?.knuckles, result.hinge?.pin, result.clickBumps?.dimples, result.magnets?.posts].forEach((s) => s && keep(s));
  }
  return result;
}

function doorHeights(solid: Body) {
  return solid.decompose().map((piece) => {
    const bounds = piece.boundingBox();
    piece.delete();
    return bounds.max[1] - bounds.min[1];
  }).sort((a, b) => a - b);
}

describe("audit gp30-02: double doors over an open middle keep their full lip depth", () => {
  it("gives 1-compartment, 3-compartment, and off-centre-divider double doors the full plug lip depth without falsely flagging leaning walls", () => {
    const one = openBox();
    for (const depth of [4, 8]) {
      const res = run(one, { split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth });
      expect("error" in res).toBe(false);
      if ("error" in res) continue;
      expect(res.leaning).toBeUndefined();
      const heights = doorHeights(res.lid);
      expect(heights).toHaveLength(2);
      heights.forEach((h) => expect(h).toBeCloseTo(2 + depth, 4));
    }

    // Asymmetric divider (+20 mm, outside LID_DOORS_DIVIDER_REACH): left door meets over the open middle.
    const asym = openBox([20]);
    const resAsym = run(asym, { split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 6 });
    expect("error" in resAsym).toBe(false);
    if (!("error" in resAsym)) {
      expect(resAsym.leaning).toBeUndefined();
      doorHeights(resAsym.lid).forEach((h) => expect(h).toBeCloseTo(8, 4));
    }

    // 3 compartments: doors meet over the open middle compartment.
    const three = openBox([-15, 15]);
    const resThree = run(three, { split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 6 });
    expect("error" in resThree).toBe(false);
    if (!("error" in resThree)) {
      expect(resThree.leaning).toBeUndefined();
      doorHeights(resThree.lid).forEach((h) => expect(h).toBeCloseTo(8, 4));
    }
  });

  it("allows click bumps on 1-compartment double doors (on the real front and back walls)", () => {
    const one = openBox();
    const res = run(one, { split: "doors", hinge: true, hingeSide: "left", clickBumps: true, thickness: 2, depth: 4 });
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    expect(res.clickBumps?.count).toBeGreaterThanOrEqual(4);
    expect(res.leaning).toBeUndefined();
    doorHeights(res.lid).forEach((h) => expect(h).toBeCloseTo(6, 4));
    // Dimples stay on the front/back outer walls (|z| > 16), never floating in thin air at the middle cut.
    const dimpleBox = res.clickBumps!.dimples.boundingBox();
    expect(Math.abs(dimpleBox.min[2])).toBeGreaterThan(16);
    expect(Math.abs(dimpleBox.max[2])).toBeGreaterThan(16);
  });

  it("keeps 2-compartment middle-divider double doors and tapered-wall detection working", () => {
    const two = openBox([0]);
    const res = run(two, { split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4 });
    expect("error" in res).toBe(false);
    if (!("error" in res)) {
      expect(res.leaning).toBeUndefined();
      doorHeights(res.lid).forEach((h) => expect(h).toBeCloseTo(6, 4));
    }

    // Genuinely inward-tapered 1-compartment box still flags leaning: true and follows the tapered walls.
    const outer = keep(kernel.Manifold.hull([
      keep(kernel.Manifold.cube([76, 0.1, 30], true)),
      keep(kernel.Manifold.cube([90, 0.1, 40], true).translate([0, 30, 0])),
    ]));
    const inner = keep(kernel.Manifold.hull([
      keep(kernel.Manifold.cube([72, 0.1, 26], true).translate([0, 2, 0])),
      keep(kernel.Manifold.cube([86, 0.1, 36], true).translate([0, 30.1, 0])),
    ]));
    const tapered = keep(outer.subtract(inner));
    const resTapered = run(tapered, { split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 6 });
    expect("error" in resTapered).toBe(false);
    if (!("error" in resTapered)) {
      expect(resTapered.leaning).toBe(true);
      doorHeights(resTapered.lid).forEach((h) => expect(h).toBeCloseTo(8, 2));
    }
  });
});
