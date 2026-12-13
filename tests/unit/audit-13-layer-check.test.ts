import Module from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { checkLayersOfSolid } from "@/lib/layerCheck";
import type { ManifoldToplevel } from "manifold-3d";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

describe("audit 13: layerCheck overhang precision, lowestLayer, and corner thinWall", () => {
  it("measures a 48-deg overhang on a wide 200x200 base accurately as hint, not false-positive problem", () => {
    // 200x200 base (y in [0, 2]), flaring outward at 48 deg from vertical over height 1 mm (y in [2, 3]).
    // tan(48 deg) ~= 1.1106 mm per 1 mm height => half-width grows from 100 to 101.1106.
    // Built in Z-up then rotated to scene Y-up (rotate [-90, 0, 0] turns Z-up into Y-up: x'=x, y'=z, z'=-y).
    const base = runtime.CrossSection.circle(100, 64).extrude(2);
    const flare = runtime.CrossSection.circle(100, 64).extrude(1, 5, 0, [101.1106 / 100, 101.1106 / 100]).translate([0, 0, 2]);
    const zUp = runtime.Manifold.union([base, flare]);
    const scene = zUp.rotate([-90, 0, 0]);
    try {
      const res = checkLayersOfSolid(runtime, scene, { layerHeight: 0.2 }, []);
      const overhangs = res.findings.filter((f) => f.kind === "overhang");
      expect(overhangs.length).toBeGreaterThan(0);
      for (const f of overhangs) {
        expect(f.level).toBe("hint");
        expect(f.value).toBeGreaterThan(46);
        expect(f.value).toBeLessThan(51);
      }
      expect(res.findings.filter((f) => f.kind === "unsupported")).toHaveLength(0);
    } finally {
      base.delete();
      flare.delete();
      zUp.delete();
      scene.delete();
    }
  });

  it("does not emit spurious unsupported on a floating box whose bottom is in the upper half of a layer", () => {
    // 20x20x20 cube floating at y = 10.15 mm with layerHeight = 0.2 mm.
    const box = runtime.Manifold.cube([20, 20, 20], false).translate([0, 10.15, 0]);
    try {
      const res = checkLayersOfSolid(runtime, box, { layerHeight: 0.2 }, []);
      expect(res.findings.filter((f) => f.kind === "floatsAbove")).toHaveLength(1);
      expect(res.findings.filter((f) => f.kind === "unsupported")).toHaveLength(0);
    } finally {
      box.delete();
    }
  });

  it("does not emit spurious unsupported on a grounded box at y = 0.04 with layerHeight = 0.06", () => {
    const box = runtime.Manifold.cube([20, 10, 20], false).translate([0, 0.04, 0]);
    try {
      const res = checkLayersOfSolid(runtime, box, { layerHeight: 0.06 }, []);
      expect(res.findings.filter((f) => f.kind === "unsupported")).toHaveLength(0);
    } finally {
      box.delete();
    }
  });

  it("does not report false-positive thinWall on 90-deg corners of a solid 20 mm cube with a 1.0 mm nozzle", () => {
    const box = runtime.Manifold.cube([20, 4, 20], false);
    try {
      const res = checkLayersOfSolid(runtime, box, { layerHeight: 0.4, nozzle: 1.0 }, []);
      expect(res.findings.filter((f) => f.kind === "thinWall")).toHaveLength(0);
    } finally {
      box.delete();
    }
  });
});
