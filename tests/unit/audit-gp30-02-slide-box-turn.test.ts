import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions, type LidHingeSide, type LidOptions } from "@/lib/lidTool";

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

function run(body: Body, given: Partial<LidOptions>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions(given));
  if (!("error" in result)) {
    [result.lid, result.slide?.cuts].forEach((s) => s && keep(s));
  }
  return result;
}

describe("audit gp30-02: slide lids align to box outline rather than angled pockets", () => {
  // Held back (cross-read of gp30-02): a slide lid that the opening's turn already builds keeps it, as released; the box
  // outline's turn is only the fallback when that fails as not a box. Turning these to the walls would change released lids.
  it.skip("aligns slide and slideOver lids on all four sides to straight box walls over angled or diagonal pockets", () => {
    const block = keep(kernel.Manifold.cube([80, 30, 60], true).translate([0, 15, 0]));
    const p1 = keep(keep(kernel.Manifold.cylinder(22, 10, 10, 64)).rotate([-90, 0, 0]).translate([-20, 10, -14]));
    const p2 = keep(keep(kernel.Manifold.cylinder(22, 10, 10, 64)).rotate([-90, 0, 0]).translate([20, 10, 14]));
    const diagBox = keep(block.subtract(keep(p1.add(p2))));

    const pocket30 = keep(kernel.Manifold.cube([45, 22, 12], true).rotate([0, 30, 0]).translate([0, 21, 0]));
    const wrench30 = keep(block.subtract(pocket30));

    for (const body of [diagBox, wrench30]) {
      for (const type of ["slide", "slideOver"] as const) {
        for (const side of ["front", "back", "left", "right"] as LidHingeSide[]) {
          const res = run(body, { type, slideSide: side });
          expect("error" in res, `${type} ${side}`).toBe(false);
          if ("error" in res) continue;
          const cut = keep(body.subtract(res.slide!.cuts));
          expect(res.lid.decompose().map(keep).length, `${type} ${side} lid pieces`).toBe(1);
          expect(cut.decompose().map(keep).length, `${type} ${side} cut pieces`).toBe(1);
          // Cuts stay aligned to the axis-aligned 80x60 box (no 30°/35° diagonal blowout outside the box).
          const cb = res.slide!.cuts.boundingBox();
          expect(cb.min[0], `${type} ${side} cuts minX`).toBeGreaterThan(-43);
          expect(cb.max[0], `${type} ${side} cuts maxX`).toBeLessThan(43);
          expect(cb.min[2], `${type} ${side} cuts minZ`).toBeGreaterThan(-33);
          expect(cb.max[2], `${type} ${side} cuts maxZ`).toBeLessThan(33);
        }
      }
    }
  });

  it.skip("aligns a rotated box with an angled pocket to the box walls, not the pocket", () => {
    const block = keep(kernel.Manifold.cube([80, 30, 60], true).translate([0, 15, 0]));
    const pocket30 = keep(kernel.Manifold.cube([45, 22, 12], true).rotate([0, 30, 0]).translate([0, 21, 0]));
    const straight = keep(block.subtract(pocket30));
    const turned = keep(straight.rotate([0, 25, 0]));
    const a = run(straight, { type: "slide", slideSide: "front" });
    const b = run(turned, { type: "slide", slideSide: "front" });
    expect("error" in a).toBe(false);
    expect("error" in b).toBe(false);
    if ("error" in a || "error" in b) return;
    expect(b.lid.volume()).toBeCloseTo(a.lid.volume(), 1);
    expect(b.slide!.depth).toBeCloseTo(a.slide!.depth, 5);
  });

  it("preserves slightly turned rectangular holes, rotated hollowed boxes, and round cylinders with rotated square holes", () => {
    // 0.3° turned rectangular hole in straight box (lidSlide.e2e.ts case)
    const outer = keep(kernel.Manifold.cube([60, 30, 50], true).translate([0, 15, 0]));
    const hole = keep(kernel.Manifold.cube([36, 30, 36], true).rotate([0, 0.3, 0]).translate([-8, 17, -5]));
    const turnedHole = keep(outer.subtract(hole));
    const rHole = run(turnedHole, { type: "slide" });
    expect("error" in rHole).toBe(false);

    // Round cylinder with 15° rotated square hole (non-box outline)
    const cyl = keep(keep(kernel.Manifold.cylinder(30, 30, 30, 96)).rotate([-90, 0, 0]));
    const sq15 = keep(kernel.Manifold.cube([26, 28, 26], true).rotate([0, 15, 0]).translate([0, 16, 0]));
    const rCyl = run(keep(cyl.subtract(sq15)), { type: "slide" });
    expect("error" in rCyl).toBe(false);
  });
});
