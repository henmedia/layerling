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

function openBox(columns = 1): Body {
  const outer = keep(kernel.Manifold.cube([90, 30, 50], true).translate([0, 15, 0]));
  const inner = keep(kernel.Manifold.cube([86, 30, 46], true).translate([0, 17, 0]));
  let body = keep(outer.subtract(inner));
  for (let index = 1; index < columns; index += 1) {
    const x = -43 + (86 * index) / columns;
    body = keep(body.add(keep(kernel.Manifold.cube([1.6, 30, 46.2], true).translate([x, 15, 0]))));
  }
  return body;
}

function run(body: Body, given: Partial<LidOptions>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions(given));
  if (!("error" in result)) {
    [result.lid, result.gasket?.groove, result.gasket?.rim, result.gasket?.ring, result.hinge?.knuckles, result.hinge?.pin].forEach((s) => s && keep(s));
  }
  return result;
}

describe("audit gp30-02: split lids refuse gasket with gasketType", () => {
  it("refuses gasket: true for doors, multi-compartment each, single-compartment each, and custom splits", () => {
    const one = openBox(1);
    const two = openBox(2);
    expect(run(one, { split: "doors", hinge: true, hingeSide: "left", gasket: true })).toEqual({ error: { code: "gasketType" } });
    expect(run(two, { split: "doors", hinge: true, hingeSide: "left", gasket: true })).toEqual({ error: { code: "gasketType" } });
    expect(run(two, { split: "each", gasket: true })).toEqual({ error: { code: "gasketType" } });
    expect(run(one, { split: "each", gasket: true })).toEqual({ error: { code: "gasketType" } });
    expect(run(two, { split: "custom", splitCounts: [1, 1], gasket: true })).toEqual({ error: { code: "gasketType" } });
  });

  it("still builds split lids without gasket and unsplit lids with gasket", () => {
    const two = openBox(2);
    const doors = run(two, { split: "doors", hinge: true, hingeSide: "left" });
    expect("error" in doors).toBe(false);
    if (!("error" in doors)) expect(doors.lids).toBe(2);
    const each = run(two, { split: "each" });
    expect("error" in each).toBe(false);
    if (!("error" in each)) expect(each.lids).toBe(2);
    const gasket = run(two, { gasket: true });
    expect("error" in gasket).toBe(false);
    if (!("error" in gasket)) expect(gasket.gasket?.ring.volume()).toBeGreaterThan(0);
  });
});
