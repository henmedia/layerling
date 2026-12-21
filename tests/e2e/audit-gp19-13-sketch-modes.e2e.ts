import { beforeAll, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel } from "occt-wasm";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { cadSketchRegions, sketchFinishProblems } from "@/lib/sketchCadProfile";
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

  it("extrudes a touching hole as one valid pinched wire and revolves it cleanly in Manifold", () => {
    const touchingHole: SketchProfile = {
      points: [
        { id: "A", x: 0, z: 0 },
        { id: "B", x: 20, z: 0 },
        { id: "T", x: 20, z: 10 },
        { id: "C", x: 20, z: 20 },
        { id: "D", x: 0, z: 20 },
        { id: "E", x: 12, z: 6 },
        { id: "F", x: 12, z: 14 },
      ],
      segments: ["AB", "BT", "TE", "EF", "FT", "TC", "CD", "DA"].map((l, i) => ({
        id: `t${i}`,
        startId: l[0],
        endId: l[1],
        kind: "line" as const,
      })),
    };
    expect(sketchFinishProblems(touchingHole)).toEqual({ ambiguous: [], leftOut: 0 });
    cad.releaseAll();
    try {
      const regions = cadSketchRegions(touchingHole);
      expect(regions).toHaveLength(1);
      expect(regions[0].holes).toHaveLength(0);
      const face = cad.makeFace(pathWire(cad, regions[0].outer));
      const solid = cad.extrude(face, 0, 5, 0);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getVolume(solid)).toBeCloseTo(1840, 1);
      expect(cad.getSubShapes(solid, "face")).toHaveLength(10);
      expect(cad.getSubShapes(solid, "edge")).toHaveLength(23);
      const solidMesh = tessellateCappingFlatGaps(cad, solid, { linearDeflection: 0.05, angularDeflection: 0.35 });
      const solidSoup = analyzeTriangleSoup(unindex(solidMesh.positions, solidMesh.indices));
      expect(solidSoup.boundaryEdges).toBe(0);
      // A pinched single-wire hole touches the outer wall along one vertical seam edge at T (4 faces share that edge, matching main).
      expect(solidSoup.nonManifoldEdges).toBe(1);
    } finally {
      cad.releaseAll();
    }

    const shifted: SketchProfile = {
      ...touchingHole,
      points: touchingHole.points.map((point) => ({ ...point, x: point.x - 25 })),
    };
    const revMesh = buildSketchRevolveMesh(mf, shifted, { sweepAngle: 360, sides: 64, quality: 6 });
    expect(revMesh.triangleCount).toBeGreaterThan(0);
  });

  it("allows and validly extrudes a single closed walk formed by four paths between two points", () => {
    const fourPaths: SketchProfile = {
      points: [
        { id: "u", x: 0, z: 0 },
        { id: "v", x: 20, z: 0 },
        { id: "a", x: 10, z: 12 },
        { id: "b", x: 10, z: 4 },
        { id: "c", x: 10, z: -4 },
        { id: "d", x: 10, z: -12 },
      ],
      segments: ["dv", "va", "au", "uc", "cv", "vb", "bu", "ud"].map((l, i) => ({
        id: `fp${i}`,
        startId: l[0],
        endId: l[1],
        kind: "line" as const,
      })),
    };
    expect(sketchFinishProblems(fourPaths)).toEqual({ ambiguous: [], leftOut: 0 });
    cad.releaseAll();
    try {
      const regions = cadSketchRegions(fourPaths);
      expect(regions).toHaveLength(1);
      const face = cad.makeFace(pathWire(cad, regions[0].outer));
      const solid = cad.extrude(face, 0, 5, 0);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getVolume(solid)).toBeCloseTo(1600, 1);
      expect(cad.getSubShapes(solid, "face")).toHaveLength(10);
      expect(cad.getSubShapes(solid, "edge")).toHaveLength(22);
    } finally {
      cad.releaseAll();
    }
  });

  it("extrudes a figure-8 hole inside a separate outer outline as one valid pinched hole wire", () => {
    // Geometry where OCCT accepts a single pinched hole wire (main / round 2) but rejects split touching hole wires (round 1).
    const fig8Hole: SketchProfile = {
      points: [
        { id: "A", x: 0, z: 0 },
        { id: "B", x: 50, z: 0 },
        { id: "C", x: 50, z: 50 },
        { id: "D", x: 0, z: 50 },
        { id: "p", x: 22.75985872838646, z: 26.210547203663737 },
        { id: "a", x: 16.692943862639368, z: 22.288336857687682 },
        { id: "b", x: 20.639451044611633, z: 34.02670798636973 },
        { id: "c", x: 31.20310025755316, z: 28.225709894206375 },
        { id: "d", x: 28.381606104783714, z: 19.21659291256219 },
      ],
      segments: ["AB", "BC", "CD", "DA", "ab", "bp", "pc", "cd", "dp", "pa"].map((l, i) => ({
        id: `fh${i}`,
        startId: l[0],
        endId: l[1],
        kind: "line" as const,
      })),
    };
    expect(sketchFinishProblems(fig8Hole)).toEqual({ ambiguous: [], leftOut: 0 });
    cad.releaseAll();
    try {
      const regions = cadSketchRegions(fig8Hole);
      expect(regions).toHaveLength(1);
      expect(regions[0].holes).toHaveLength(1);
      let face = cad.makeFace(pathWire(cad, regions[0].outer));
      face = cad.addHolesInFace(face, regions[0].holes.map((hole) => pathWire(cad, hole)));
      const solid = cad.extrude(face, 0, 5, 0);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getVolume(solid)).toBeCloseTo(12184.71, 1);
      expect(cad.getSubShapes(solid, "face")).toHaveLength(12);
      expect(cad.getSubShapes(solid, "edge")).toHaveLength(29);
    } finally {
      cad.releaseAll();
    }
  });

  it("keeps a figure-8 with a hole touching an outer lobe corner valid in OCCT (matching main)", () => {
    const sharedCorner: SketchProfile = {
      points: [
        { id: "a1", x: 0, z: 0 },
        { id: "a2", x: 50, z: 0 },
        { id: "a3", x: 50, z: 50 },
        { id: "a4", x: 0, z: 50 },
        { id: "b1", x: 100, z: 50 },
        { id: "b2", x: 100, z: 100 },
        { id: "b3", x: 50, z: 100 },
        { id: "h1", x: 66.199, z: 68.627 },
        { id: "h2", x: 87.506, z: 87.876 },
      ],
      segments: [
        ["a2", "a1"],
        ["a3", "b1"],
        ["a2", "a3"],
        ["a1", "a4"],
        ["b1", "b2"],
        ["h2", "b1"],
        ["a3", "a4"],
        ["b2", "b3"],
        ["b1", "h1"],
        ["a3", "b3"],
        ["h1", "h2"],
      ].map(([startId, endId], i) => ({ id: `lc${i}`, startId, endId, kind: "line" as const })),
    };

    const dupCorner: SketchProfile = {
      points: [
        ...sharedCorner.points,
        { id: "h0", x: 100, z: 50 },
      ],
      segments: sharedCorner.segments.map((segment) => ({
        ...segment,
        startId: segment.id === "lc8" ? "h0" : segment.startId,
        endId: segment.id === "lc5" ? "h0" : segment.endId,
      })),
    };

    for (const profile of [sharedCorner, dupCorner]) {
      expect(sketchFinishProblems(profile)).toEqual({ ambiguous: [], leftOut: 0 });
      cad.releaseAll();
      try {
        const regions = cadSketchRegions(profile);
        expect(regions).toHaveLength(1);
        expect(regions[0].holes).toHaveLength(0);
        const solids = regions.map((region) => {
          let face = cad.makeFace(pathWire(cad, region.outer));
          if (region.holes.length > 0) face = cad.addHolesInFace(face, region.holes.map((hole) => pathWire(cad, hole)));
          return cad.extrude(face, 0, 10, 0);
        });
        const result = solids.length === 1 ? solids[0] : cad.makeCompound(solids);
        expect(cad.isValid(result)).toBe(true);
        // Triangle (100,50)-(66.199,68.627)-(87.506,87.876) area = 523.760469; extruded height 10 -> 5237.605.
        expect(cad.getVolume(result)).toBeCloseTo(5237.605, 1);
      } finally {
        cad.releaseAll();
      }
    }
  });
});
