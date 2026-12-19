import { beforeAll, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel } from "occt-wasm";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { pathWire } from "@/lib/sketchCadWire";
import { sketchProfileWithoutPoint } from "@/lib/sketchPointRemoval";
import { sketchPrimitiveGeometry } from "@/lib/sketchPrimitives";
import { buildRevolvedSketchSolid } from "@/lib/cadSketchRevolve";
import { buildSketchRevolveMesh } from "@/lib/sketchRevolve";
import { tessellateCappingFlatGaps } from "@/lib/cadRuledStrips";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { SketchProfile } from "@/types/layerling";

let cad: OcctKernel;
let mf: ManifoldToplevel;

function makeIdGen(tag: string) {
  let n = 0;
  return (prefix: string) => `${tag}-${prefix}-${++n}`;
}

function unindex(positions: Float32Array | number[], indices: Uint32Array | number[]) {
  const out = new Float32Array(indices.length * 3);
  for (let i = 0; i < indices.length; i += 1) {
    const v = indices[i] * 3;
    out[i * 3] = positions[v];
    out[i * 3 + 1] = positions[v + 1];
    out[i * 3 + 2] = positions[v + 2];
  }
  return out;
}

function extrudeCheck(profile: SketchProfile, height: number) {
  cad.releaseAll();
  try {
    const regions = cadSketchRegions(profile);
    expect(regions.length).toBeGreaterThan(0);
    const solids = regions.map((region) => {
      let face = cad.makeFace(pathWire(cad, region.outer));
      if (region.holes.length > 0) face = cad.addHolesInFace(face, region.holes.map((hole) => pathWire(cad, hole)));
      const solid = cad.extrude(face, 0, height, 0);
      expect(cad.isValid(solid)).toBe(true);
      const solidMesh = tessellateCappingFlatGaps(cad, solid, { linearDeflection: 0.05, angularDeflection: 0.35 });
      const solidSoup = analyzeTriangleSoup(unindex(solidMesh.positions, solidMesh.indices));
      expect(solidSoup.boundaryEdges).toBe(0);
      expect(solidSoup.nonManifoldEdges).toBe(0);
      return solid;
    });
    const result = solids.length === 1 ? solids[0] : cad.makeCompound(solids);
    expect(cad.isValid(result)).toBe(true);
    return cad.getVolume(result);
  } finally {
    cad.releaseAll();
  }
}

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
  mf = await manifoldModule();
  mf.setup();
});

describe("Audit gp19-13: sketch mode fixes on real OCCT and Manifold kernels", () => {
  it("extrudes continuous-order figure-8 and opposite-winding bow-tie as valid watertight solids with exact area", () => {
    const fig8: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 0 },
        { id: "c", x: 10, z: 10 },
        { id: "d", x: 0, z: 10 },
        { id: "e", x: 20, z: 10 },
        { id: "f", x: 20, z: 20 },
      ],
      segments: ["ab", "bc", "ce", "ef", "fc", "cd", "da"].map((l, i) => ({ id: `f${i}`, startId: l[0], endId: l[1], kind: "line" })),
    };
    // Square 10x10 (area 100) + right triangle 10x10/2 (area 50) -> 150 * 10 = 1500.
    expect(extrudeCheck(fig8, 10)).toBeCloseTo(1500, 1);

    const bowtie: SketchProfile = {
      points: [
        { id: "o", x: 0, z: 0 },
        { id: "a", x: 10, z: 0 },
        { id: "b", x: 10, z: 10 },
        { id: "c", x: 0, z: 10 },
        { id: "d", x: 0, z: -10 },
        { id: "e", x: -10, z: -10 },
        { id: "f", x: -10, z: 0 },
      ],
      segments: ["ab", "bc", "co", "od", "de", "ef", "fo", "oa"].map((l, i) => ({ id: `b${i}`, startId: l[0], endId: l[1], kind: "line" })),
    };
    // Two 10x10 squares -> 200 * 10 = 2000.
    expect(extrudeCheck(bowtie, 10)).toBeCloseTo(2000, 1);
  });

  it("extrudes 2-segment curved loops produced by sketchPointRemoval as valid watertight solids", () => {
    const genId = makeIdGen("pr");
    const hc = sketchPrimitiveGeometry("halfCircle", { x: 0, z: 0 }, genId, 40);
    const hc2 = sketchProfileWithoutPoint(hc, hc.points[1].id);
    const hcVol = extrudeCheck(hc2, 10);
    // True semicircle area = pi * 20^2 / 2 ≈ 628.32; cubic approximation is within 3%.
    expect(Math.abs(hcVol / 10 - (Math.PI * 20 * 20) / 2) / ((Math.PI * 20 * 20) / 2)).toBeLessThan(0.03);

    const ps = sketchPrimitiveGeometry("pieSlice", { x: 0, z: 0 }, genId, 40);
    const ps2 = sketchProfileWithoutPoint(ps, ps.points[2].id);
    const psVol = extrudeCheck(ps2, 10);
    const segArea = 20 * 20 * (Math.PI / 4 - 0.5);
    expect(Math.abs(psVol / 10 - segArea) / segArea).toBeLessThan(0.01);

    const c4 = sketchPrimitiveGeometry("circle", { x: 0, z: 0 }, genId, 40);
    const c3 = sketchProfileWithoutPoint(c4, c4.points[0].id);
    const c2 = sketchProfileWithoutPoint(c3, c4.points[2].id);
    const cVol = extrudeCheck(c2, 10);
    expect(Math.abs(cVol / 10 - Math.PI * 20 * 20) / (Math.PI * 20 * 20)).toBeLessThan(0.03);
  });

  it("matches Manifold and OCCT revolve volumes on a profile with a T-junction loose tail", () => {
    const revTail: SketchProfile = {
      points: [
        { id: "a", x: -20, z: 0 },
        { id: "b", x: -10, z: 0 },
        { id: "c", x: -10, z: 20 },
        { id: "d", x: -20, z: 20 },
        { id: "e", x: -5, z: 0 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "b", endId: "c", kind: "line" },
        { id: "s3", startId: "c", endId: "d", kind: "line" },
        { id: "s4", startId: "d", endId: "a", kind: "line" },
        { id: "tail", startId: "b", endId: "e", kind: "line" },
      ],
    };
    cad.releaseAll();
    let occtVol = 0;
    try {
      const solid = buildRevolvedSketchSolid(cad, revTail, 0, 360);
      occtVol = cad.getVolume(solid);
    } finally {
      cad.releaseAll();
    }
    const mesh = buildSketchRevolveMesh(mf, revTail, { sweepAngle: 360, sides: 64, quality: 6 });
    let mv = 0;
    const p = mesh.positions;
    for (let i = 0; i < p.length; i += 9) {
      mv += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6;
    }
    expect(Math.abs(Math.abs(mv) - occtVol) / occtVol).toBeLessThan(0.01);
  });
});
