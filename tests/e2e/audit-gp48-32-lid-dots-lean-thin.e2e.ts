import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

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
  Array.from(new Set(created)).forEach((value) => value.delete?.());
});

function openBox(w: number, h: number, d: number, wall = 1.6) {
  const outer = keep(keep(kernel.Manifold.cube([w, h, d], true)).translate([0, h / 2, 0]));
  return keep(outer.subtract(keep(keep(kernel.Manifold.cube([w - 2 * wall, h, d - 2 * wall], true)).translate([0, h / 2 + wall, 0]))));
}

function leaningBox(w: number, h: number, d: number, more: number, wall = 1.6) {
  const slab = (x: number, z: number, y: number) => keep(keep(kernel.Manifold.cube([x, 0.01, z], true)).translate([0, y, 0]));
  const solid = keep(kernel.Manifold.hull([slab(w, d, 0.005), slab(w + 2 * more, d + 2 * more, h - 0.005)]));
  return keep(solid.subtract(keep(kernel.Manifold.hull([slab(w - 2 * wall, d - 2 * wall, wall), slab(w + 2 * more - 2 * wall, d + 2 * more - 2 * wall, h + 0.01)]))));
}

const shared = (a: Body, b: Body) => keep(a.intersect(b)).volume();

describe("lid hinge on two dots on outward-leaning and thin-walled boxes (GP48-32)", () => {
  it("anchors both outer stops cleanly to the wall on outward-leaning boxes without tunnels or floating parts", () => {
    const cases: [string, Body, Record<string, unknown>][] = [
      ["cap lean +4", leaningBox(40, 30, 30, 4, 1.6), { type: "cap", depth: 5 }],
      ["cap lean +6", leaningBox(40, 30, 30, 6, 1.6), { type: "cap", depth: 5 }],
      ["plug lean +8", leaningBox(40, 25, 30, 8, 1.6), { type: "plug" }],
      ["flat lean +6", leaningBox(40, 25, 30, 6, 1.6), { type: "flat" }],
    ];
    for (const [name, body, extra] of cases) {
      const result = lidForSolid(kernel, body, normalizeLidOptions({ hinge: true, hingeDots: true, ...extra }));
      if ("error" in result) throw new Error(`${name}: ${JSON.stringify(result.error)}`);
      const { lid, hinge, closed } = result;
      keep(lid);
      keep(hinge!.knuckles);
      const whole = keep(body.add(hinge!.knuckles));
      expect(whole.genus(), name).toBe(0);
      expect(whole.decompose().map(keep).length, name).toBe(1);
      // Both outer stops stay joined to the wall (only box + 2 free leaves = 3 pieces above root, never 5).
      const kb = hinge!.knuckles.boundingBox();
      const dots = hinge!.dots!;
      const axisY = kb.max[1] - dots.radius;
      const root = axisY - dots.length;
      for (const y of [root + 0.5, (root + axisY) / 2]) {
        const pieces = keep(keep(whole.rotate([90, 0, 0])).slice(y)).decompose().map(keep);
        expect(pieces.length, `${name} at y=${y.toFixed(1)}`).toBe(3);
      }
      // Below the root, the base of the outer parts is joined to the box (1 piece, never floating).
      const lowSlice = keep(keep(whole.rotate([90, 0, 0])).slice(kb.min[1] + 0.5)).decompose().map(keep);
      expect(lowSlice.length, `${name} at bottom`).toBe(1);
      // Still swings 0..180 degrees with 0 collision.
      const closedLid = keep(lid.transform(closed as unknown as Parameters<Body["transform"]>[0]));
      const axisZ = kb.min[2] + dots.radius;
      for (const deg of [0, 30, 90, 150, 180]) {
        const swung = keep(keep(keep(closedLid.translate([0, -axisY, -axisZ])).rotate([-deg, 0, 0])).translate([0, axisY, axisZ]));
        expect(shared(swung, whole), `${name} open ${deg}`).toBeLessThan(1e-3);
      }
    }
  });

  it("does not poke through a thin straight wall (< 0.4 mm) into the opening", () => {
    const wall = 0.3;
    const body = openBox(30, 18, 25, wall);
    const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "flat", hinge: true, hingeDots: true }));
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    keep(result.lid);
    keep(result.hinge!.knuckles);
    const innerVoid = keep(keep(kernel.Manifold.cube([30 - 2 * wall - 0.02, 18 - wall - 0.02, 25 - 2 * wall - 0.02], true)).translate([0, (18 + wall) / 2, 0]));
    expect(shared(result.hinge!.knuckles, innerVoid)).toBeLessThan(1e-4);
    expect(keep(body.add(result.hinge!.knuckles)).decompose().map(keep).length).toBe(1);
  });
});
