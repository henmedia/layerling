import { describe, expect, it } from "vitest";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import {
  GRIDFINITY_GRID,
  GRIDFINITY_HEIGHT_UNIT,
  gridfinityGrowth,
  gridfinityLabelledTriangles,
  gridfinityPlan,
  gridfinitySize,
  type GridfinityWall,
} from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { cad, overlap, runtime, trianglesVolume } from "./helpers/gridfinityHarness";

const WALLS: readonly GridfinityWall[] = ["back", "front", "left", "right"];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(rng: () => number, lo: number, hi: number) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function randFloat(rng: () => number, lo: number, hi: number, decimals = 2) {
  const p = 10 ** decimals;
  return Math.round((lo + rng() * (hi - lo)) * p) / p;
}

function triBoundsOffset(triangles: number[][][], ox: number, oz: number) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const tri of triangles) {
    for (const v of tri) {
      const x = v[0] + ox;
      const y = v[1];
      const z = v[2] + oz;
      if (x < min[0]) min[0] = x;
      if (y < min[1]) min[1] = y;
      if (z < min[2]) min[2] = z;
      if (x > max[0]) max[0] = x;
      if (y > max[1]) max[1] = y;
      if (z > max[2]) max[2] = z;
    }
  }
  return { min, max };
}

describe("Audit gp15-25: Gridfinity OCCT solids under seeded random settings", () => {
  it("seeded random bins and baseplates build valid single solids matching the Manifold mesh", () => {
    const rng = mulberry32(20261225);
    for (let i = 0; i < 12; i++) {
      const isPlate = i % 3 === 0;
      let part: CadModifierGridfinityPart;
      if (isPlate) {
        const ux = randInt(rng, 1, 2);
        const uz = randInt(rng, 1, 2);
        const swallowtail = rng() < 0.4;
        const magnets = rng() < 0.5;
        const raw: CadModifierGridfinityPart = {
          width: 42,
          depth: 42,
          height: 5,
          gridfinityType: "baseplate",
          gridfinityLip: false,
          gridfinityMagnets: magnets,
          gridfinitySwallowtail: swallowtail || undefined,
          gridfinityPaddingLeft: rng() < 0.4 ? randFloat(rng, 4, 25, 1) : undefined,
        };
        const sz = gridfinitySize("baseplate", { x: ux, z: uz, y: 1 }, false, GRIDFINITY_GRID, gridfinityGrowth(raw), swallowtail, magnets);
        part = { ...raw, ...sz };
      } else {
        const halfGrid = rng() < 0.25;
        const ux = randInt(rng, 1, 2);
        const uz = randInt(rng, 1, 2);
        const uy = randInt(rng, 2, 5);
        const pitch = halfGrid ? 21 : GRIDFINITY_GRID;
        const lip = rng() < 0.8;
        const labelSide = uy >= 3 && rng() < 0.5 ? pick(rng, WALLS) : null;
        const scoopSide = rng() < 0.4 ? pick(rng, WALLS) : null;
        const raw: CadModifierGridfinityPart = {
          width: 41.5,
          depth: 41.5,
          height: 21,
          gridfinityType: "bin",
          gridfinityHalfGrid: halfGrid || undefined,
          gridfinityLip: lip,
          gridfinityMagnets: rng() < 0.4,
          gridfinityLipStoppers: lip && rng() < 0.35 ? true : undefined,
          gridfinityWallThickness: rng() < 0.35 ? randFloat(rng, 0.8, 3.0, 2) : undefined,
          gridfinityCompartmentsX: rng() < 0.4 ? 2 : undefined,
          ...(labelSide === "back" ? { gridfinityLabelBack: true } : {}),
          ...(labelSide === "front" ? { gridfinityLabelFront: true } : {}),
          ...(labelSide === "left" ? { gridfinityLabelLeft: true } : {}),
          ...(labelSide === "right" ? { gridfinityLabelRight: true } : {}),
          ...(scoopSide === "back" ? { gridfinityScoopBack: true } : {}),
          ...(scoopSide === "front" ? { gridfinityScoopFront: true } : {}),
          ...(scoopSide === "left" ? { gridfinityScoopLeft: true } : {}),
          ...(scoopSide === "right" ? { gridfinityScoopRight: true } : {}),
        };
        const sz = gridfinitySize("bin", { x: ux, z: uz, y: uy }, lip, pitch, gridfinityGrowth(raw));
        part = { ...raw, ...sz };
      }

      const plan = gridfinityPlan(part);
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length).toBe(1);
      const exactVol = Math.abs(cad.getVolume(solid));
      const tris = gridfinityLabelledTriangles(runtime, part);
      const meshVol = trianglesVolume(tris);
      expect(Math.abs(exactVol - meshVol) / exactVol).toBeLessThan(0.005);
      const box = cad.getBoundingBox(solid);
      const { min, max } = triBoundsOffset(tris, plan.offset.x, plan.offset.z);
      expect(Math.abs(box.xmin - min[0])).toBeLessThan(0.03);
      expect(Math.abs(box.ymin - min[1])).toBeLessThan(0.03);
      expect(Math.abs(box.zmin - min[2])).toBeLessThan(0.03);
      expect(Math.abs(box.xmax - max[0])).toBeLessThan(0.03);
      expect(Math.abs(box.ymax - max[1])).toBeLessThan(0.03);
      expect(Math.abs(box.zmax - max[2])).toBeLessThan(0.03);
    }
  });

  it("seeded random bins seat cleanly on matching baseplates and stack cleanly on matching lips (OCCT)", () => {
    const rng = mulberry32(20261226);
    for (let i = 0; i < 4; i++) {
      const ux = randInt(rng, 1, 2);
      const uz = randInt(rng, 1, 2);
      const uy = randInt(rng, 2, 4);
      const magnets = rng() < 0.5;
      const binPart: CadModifierGridfinityPart = {
        ...gridfinitySize("bin", { x: ux, z: uz, y: uy }, true, GRIDFINITY_GRID),
        gridfinityType: "bin",
        gridfinityLip: true,
        gridfinityMagnets: magnets,
        gridfinityLipStoppers: i % 2 === 0 ? true : undefined,
        gridfinityLabelBack: uy >= 3 ? true : undefined,
      };
      const plateSz = gridfinitySize("baseplate", { x: ux, z: uz, y: 1 }, false, GRIDFINITY_GRID, undefined, false, magnets);
      const platePart: CadModifierGridfinityPart = { ...plateSz, gridfinityType: "baseplate", gridfinityLip: false, gridfinityMagnets: magnets };
      const topPart: CadModifierGridfinityPart = { ...gridfinitySize("bin", { x: ux, z: uz, y: 2 }, true, GRIDFINITY_GRID), gridfinityType: "bin", gridfinityLip: true, gridfinityMagnets: false };

      const binSolid = gridfinityPartSolid(cad, binPart);
      const plateSolid = gridfinityPartSolid(cad, platePart);
      const topSolid = gridfinityPartSolid(cad, topPart);

      expect(overlap(cad.translate(binSolid, 0, plateSz.height - 5 + 0.25, 0), plateSolid)).toBeLessThan(0.01);
      expect(overlap(cad.translate(topSolid, 0, uy * GRIDFINITY_HEIGHT_UNIT - 0.35, 0), binSolid)).toBeLessThan(0.01);
    }
  });
});
