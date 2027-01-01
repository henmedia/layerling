import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { latticeTowerLayout } from "@/lib/latticeTower";
import { latticeTowerTriangles } from "@/lib/latticeTowerGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { mcpShapeWarning } from "@/lib/mcpShapeWarning";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

const towerBase = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "latticeTower")!);

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("audit gp54-04: latticeTower MCP warning", () => {
  it("uses the wall bracket bolt warning when a wall bracket has no room for bolts", () => {
    const bracket = {
      ...towerBase,
      towerPart: "wallBracket" as const,
      towerBracketHeight: 2,
      towerBolt: 4,
      towerMargin: 20,
    };
    const warning = mcpShapeWarning(bracket, DEFAULT_WORKPLANE_WORKSPACE);
    expect(warning).toContain("wider plate edge or a higher bracket");

    const basePlate = {
      ...towerBase,
      towerPart: "basePlate" as const,
      towerBolt: 4,
      towerMargin: 2,
    };
    const plateWarning = mcpShapeWarning(basePlate, DEFAULT_WORKPLANE_WORKSPACE);
    expect(plateWarning).toBe("There is no room for the bolt holes: they need a wider plate edge.");
  });

  it("keeps wall bracket bolt holes clear of the rings at small towerReach", () => {
    const cases = [
      { towerPart: "wallBracket" as const, towerFace: 30, towerLeg: 4, towerPlate: 4, towerMargin: 8, towerBolt: 4, towerReach: 6.15, towerBracketHeight: 8 },
      { towerPart: "wallBracket" as const, towerFace: 20, towerLeg: 8, towerPlate: 3, towerMargin: 6, towerBolt: 3.2, towerReach: 1, towerBracketHeight: 6 },
      { towerPart: "wallBracket" as const, towerFace: 30, towerLeg: 4, towerPlate: 4, towerMargin: 16, towerBolt: 4, towerReach: 6.15, towerBracketHeight: 8 },
      { towerPart: "wallBracket" as const, towerFace: 30, towerLeg: 4, towerPlate: 3, towerMargin: 8, towerBolt: 3.2, towerReach: 8.3, towerBracketHeight: 6 },
    ];
    for (const fields of cases) {
      const layout = latticeTowerLayout(fields);
      const rings = layout.rods;
      const bolts = layout.holes.slice(2);
      for (const bolt of bolts) {
        const bx = bolt.from.x;
        const bz0 = Math.min(bolt.from.z, bolt.to.z);
        const bz1 = Math.max(bolt.from.z, bolt.to.z);
        for (const ring of rings) {
          const cz = Math.max(bz0, Math.min(bz1, ring.from.z));
          const dist = Math.hypot(bx - ring.from.x, cz - ring.from.z);
          expect(dist).toBeGreaterThanOrEqual(ring.radius + bolt.radius - 1e-6);
        }
      }
    }
    // Narrow margin with overlapping wall strip warns noBolts instead of cutting the ring.
    expect(latticeTowerLayout(cases[0]).warnings).toContain("noBolts");
    // Wide margin still places both bolts cleanly outside the rings.
    expect(latticeTowerLayout(cases[2]).holes.length).toBe(4);
    expect(latticeTowerLayout(cases[2]).warnings).not.toContain("noBolts");
  });

  it("keeps a clamped top sleeve clear of tangent leg contact (one closed solid)", () => {
    const fields = {
      towerPart: "top" as const,
      towerPlan: "triangle" as const,
      towerBracing: "zigzag" as const,
      towerFace: 1.2326656631852406,
      towerFaceTop: 49.99413307685157,
      towerLeg: 93.34060759195415,
      towerBrace: 0.06708712884979688,
      towerHeight: 4.546282589451554,
      towerBay: 0.366427827272359,
      towerEnd: 0,
      towerTaper: 0.5522580218151951,
      towerPlate: 0.3971927621615234,
      towerMargin: 17.17753028953647,
      towerBolt: 15.164096425102635,
      towerPipe: 143.7173081453032,
      towerPipeWall: 0.20786534823807412,
      towerPipeLength: 6.342742939601723,
      towerPin: 0,
      towerPinLength: 0.2538424543080093,
      towerPlay: 0.12663057431777117,
      towerReach: 30.494074843154717,
      towerBracketHeight: 0.31176279072972657,
      towerScale: 270.9078379165799,
      towerMinRod: 0.9107140006705446,
    };
    const tris = latticeTowerTriangles(fields);
    const triVerts = Uint32Array.from({ length: tris.length / 3 }, (_, i) => i);
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: tris, triVerts });
    mesh.merge();
    const solid = runtime.Manifold.ofMesh(mesh);
    try {
      expect(solid.status()).toBe("NoError");
      expect(solid.decompose().length).toBe(1);
    } finally {
      solid.delete();
    }
  });
});
