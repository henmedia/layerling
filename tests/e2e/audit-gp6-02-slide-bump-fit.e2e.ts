import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

type Solid = { delete?: () => void };
function dispose(values: Solid[]) {
  Array.from(new Set(values)).forEach((value) => value?.delete?.());
}

describe("Audit gp6-02: slideSolids click bump fits inside opening", () => {
  it("omits the click bump instead of overlapping the back wall on a short box, and keeps it on a normal box", async () => {
    const kernel = await Module();
    kernel.setup();

    const makeBox = (w: number, d: number, h: number, wall: number) => {
      const outer = kernel.Manifold.cube([w, h, d], true).translate([0, h / 2, 0]);
      const cavity = kernel.Manifold.cube([w - 2 * wall, h, d - 2 * wall], true).translate([0, h / 2 + wall, 0]);
      const box = outer.subtract(cavity);
      outer.delete();
      cavity.delete();
      return box;
    };

    // Short box: 14x7x12 with 2.5 mm walls -> 9x2 mm opening; bump with gap=0.5, height=0.8 would protrude into back wall.
    const shortBox = makeBox(14, 7, 12, 2.5);
    const shortOpts = normalizeLidOptions({ type: "slide", thickness: 3.5, gap: 0.5, clickBumps: true, clickBumpHeight: 0.8 });
    const shortRes = lidForSolid(kernel, shortBox, shortOpts);
    expect("error" in shortRes).toBe(false);
    if (!("error" in shortRes)) {
      const clean: Solid[] = [shortBox, shortRes.lid, shortRes.slide!.cuts];
      try {
        expect(shortRes.slide?.bumps).toBe(0);
        const mod = shortBox.subtract(shortRes.slide!.cuts);
        const turned = shortRes.lid.rotate([180, 0, 0]);
        const bBox = shortBox.boundingBox();
        const lBox = turned.boundingBox();
        const placed = turned.translate([
          (bBox.min[0] + bBox.max[0]) / 2 - (lBox.min[0] + lBox.max[0]) / 2,
          bBox.max[1] - lBox.max[1],
          bBox.max[2] - lBox.max[2],
        ]);
        const common = mod.intersect(placed);
        clean.push(mod, turned, placed, common);
        expect(common.volume()).toBeLessThan(1e-4);
      } finally {
        dispose(clean);
      }
    } else {
      shortBox.delete();
    }

    // Normal box: 40x30x20 with 2.5 mm walls -> bump fits with plenty of room and must still be placed.
    const normalBox = makeBox(40, 30, 20, 2.5);
    const normalOpts = normalizeLidOptions({ type: "slide", thickness: 3, gap: 0.2, clickBumps: true, clickBumpHeight: 0.4 });
    const normalRes = lidForSolid(kernel, normalBox, normalOpts);
    expect("error" in normalRes).toBe(false);
    if (!("error" in normalRes)) {
      const clean: Solid[] = [normalBox, normalRes.lid, normalRes.slide!.cuts];
      try {
        expect(normalRes.slide?.bumps).toBe(1);
        const mod = normalBox.subtract(normalRes.slide!.cuts);
        const turned = normalRes.lid.rotate([180, 0, 0]);
        const bBox = normalBox.boundingBox();
        const lBox = turned.boundingBox();
        const placed = turned.translate([
          (bBox.min[0] + bBox.max[0]) / 2 - (lBox.min[0] + lBox.max[0]) / 2,
          bBox.max[1] - lBox.max[1],
          bBox.max[2] - lBox.max[2],
        ]);
        const common = mod.intersect(placed);
        clean.push(mod, turned, placed, common);
        expect(common.volume()).toBeLessThan(1e-4);
      } finally {
        dispose(clean);
      }
    } else {
      normalBox.delete();
    }
  });
});
