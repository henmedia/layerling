import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { shellSolid } from "@/lib/cadShell";
import type { ShellOpenings } from "@/types/layerling";
import { createRevolutionBuilders, initRevolutionShellKernel } from "./helpers/revolutionShellHarness";

describe("Audit gp35-42: fast accurate inward hollowing of eggs and turned bodies", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initRevolutionShellKernel();
  });

  it("hollows rotated 20-degree turned bodies inward consistently with their unrotated counterparts", () => {
    const { makeEgg, makeParaboloid, makeCurvedCone, makeHalfSphere } = createRevolutionBuilders(cad);
    const pairs: Array<[string, ShapeHandle, ShapeHandle, number, ShellOpenings]> = [
      ["egg-whole closed", makeEgg({}, 0), makeEgg({}, 20), 1.5, "none"],
      ["egg-base closed", makeEgg({ eggBase: 0.4 }, 0), makeEgg({ eggBase: 0.4 }, 20), 1.5, "none"],
      ["egg-base bottom", makeEgg({ eggBase: 0.4 }, 0), makeEgg({ eggBase: 0.4 }, 20), 1.5, "bottom"],
      ["paraboloid bottom", makeParaboloid(40, 40, 0), makeParaboloid(40, 40, 20), 1.5, "bottom"],
      ["curvedCone bottom", makeCurvedCone(20, 10, 40, 5, 0), makeCurvedCone(20, 10, 40, 5, 20), 1.5, "bottom"],
      ["halfSphere-tall bottom", makeHalfSphere(40, 30, 0), makeHalfSphere(40, 30, 20), 1.5, "bottom"],
    ];

    for (const [label, upright, rotated, wall, openings] of pairs) {
      const before = cad.shapeCount;
      try {
        const res0 = shellSolid(cad, upright, wall, openings, "round");
        const res20 = shellSolid(cad, rotated, wall, openings, "round");
        try {
          expect(cad.isValid(res20), label).toBe(true);
          expect(openMeshEdges(cad, res20), `${label} open edges`).toBe(0);
          expect(cad.subShapeCount(res20, "face"), `${label} faces`).toBe(cad.subShapeCount(res0, "face"));
          expect(Math.abs(cad.getVolume(res20) - cad.getVolume(res0)), `${label} volume`).toBeLessThan(1e-3);
        } finally {
          cad.release(res0);
          cad.release(res20);
        }
        expect(cad.shapeCount, `${label} handle leak`).toBe(before);
      } finally {
        cad.release(upright);
        cad.release(rotated);
      }
    }
  }, 120_000);
});
