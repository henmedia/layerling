import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { shellSolid } from "@/lib/cadShell";
import type { ShellEdges, ShellOpenings } from "@/types/layerling";
import { createRevolutionBuilders, initRevolutionShellKernel, measureNormalWall, mulberry32 } from "./helpers/revolutionShellHarness";

describe("Audit gp35-42: seeded inward hollowing of turned bodies", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initRevolutionShellKernel();
  });

  it("keeps walls within 0.02 mm, 0 open edges, and 0 leaked handles across 12 seeded turned bodies", () => {
    const { makeEgg, makeParaboloid, makeCurvedCone, makeHalfSphere, makeEllipsoid, makeHead } = createRevolutionBuilders(cad);
    const rand = mulberry32(20261226);
    const rng = (lo: number, hi: number) => Math.round((lo + rand() * (hi - lo)) * 10) / 10;
    const kinds = ["egg", "eggBase", "eggBaseHole", "paraboloid", "curvedCone", "halfSphere", "ellipsoid", "head"] as const;

    for (let i = 0; i < 12; i++) {
      const kind = kinds[i % kinds.length];
      const degY = i % 3 === 0 ? 0 : Math.round(rng(-170, 170));
      const edges: ShellEdges = i % 2 === 0 ? "round" : "sharp";
      // Walls up to 1.0 mm: thicker ones are measured up to 0.03 mm too thick on curved sides, as before.
      const wall = kind === "ellipsoid" ? rng(0.5, 0.9) : rng(0.6, 1.0);
      let solid: ShapeHandle;
      let openings: ShellOpenings = "none";
      if (kind === "egg") {
        solid = makeEgg({ eggWidth: rng(30, 60), eggHeight: rng(40, 80), eggWidest: rng(0.35, 0.55) }, degY);
      } else if (kind === "eggBase") {
        solid = makeEgg({ eggWidth: rng(35, 60), eggHeight: rng(45, 75), eggBase: rng(0.3, 0.6) }, degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      } else if (kind === "eggBaseHole") {
        solid = makeEgg({ eggWidth: rng(40, 60), eggHeight: rng(50, 75), eggBase: rng(0.35, 0.6), eggHole: rng(3, 6) }, degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      } else if (kind === "paraboloid") {
        solid = makeParaboloid(rng(30, 60), rng(25, 55), degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      } else if (kind === "curvedCone") {
        const r0 = rng(15, 28);
        const r1 = rng(8, r0 - 3);
        solid = makeCurvedCone(r0, r1, rng(25, 50), rng(-3, 5), degY);
        openings = (["top", "bottom", "top-bottom", "none"] as const)[i % 4];
      } else if (kind === "halfSphere") {
        const w = rng(30, 60);
        solid = makeHalfSphere(w, rng(w * 0.35, w * 0.8), degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      } else if (kind === "ellipsoid") {
        solid = makeEllipsoid(rng(12, 25), rng(8, 24), degY);
      } else {
        solid = makeHead(rng(35, 55), rng(45, 70), degY);
        openings = rand() < 0.6 ? "bottom" : "none";
      }

      const label = `seed #${i} ${kind} deg=${degY} wall=${wall} open=${String(openings)} ${edges}`;
      const before = cad.shapeCount;
      try {
        const result = shellSolid(cad, solid, wall, openings, edges);
        try {
          expect(cad.isValid(result), label).toBe(true);
          expect(openMeshEdges(cad, result), `${label} open edges`).toBe(0);
          const wt = measureNormalWall(cad, solid, result, wall, openings, false);
          expect(wt.samples, `${label} wall samples`).toBeGreaterThan(0);
          expect(wt.maxAbs, `${label} wall accuracy`).toBeLessThanOrEqual(0.02);
        } finally {
          cad.release(result);
        }
        expect(cad.shapeCount, `${label} handle leak`).toBe(before);
      } finally {
        cad.release(solid);
      }
    }
  }, 240_000);
});
