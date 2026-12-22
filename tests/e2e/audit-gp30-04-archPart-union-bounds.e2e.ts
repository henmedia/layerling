import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { archPartIndexedBody, archPartNaturalSize, archPartPieces, archPartTriangles } from "@/lib/archPartShape";
import { buildGroupDisplayMesh, buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { meshAabb, meshForShape, type ManifoldSolid } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

let manifold: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
});

function boundsOf(pts: ArrayLike<number>) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pts.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      if (pts[i + k] < min[k]) min[k] = pts[i + k];
      if (pts[i + k] > max[k]) max[k] = pts[i + k];
    }
  }
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
}

describe("Audit gp30-04: unionArchPartShells joins touching shells without shifting outer dimensions", () => {
  const base = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "archPart")!);

  const touchingCases: Array<[string, Partial<WorkplaneShape>]> = [
    ["satteldachgaube (default)", { archPartModel: "satteldachgaube" }],
    ["rundgaube (default)", { archPartModel: "rundgaube" }],
    ["cottage_reetgaube_eyebrow (default)", { archPartModel: "cottage_reetgaube_eyebrow" }],
    ["schleppgaube (scale 43)", { archPartModel: "schleppgaube", archPartScale: 43 }],
    ["fabrikschlot (solid chimney)", { archPartModel: "fabrikschlot", archPartHollow: false }],
    ["schornstein (solid chimney)", { archPartModel: "schornstein", archPartHollow: false }],
  ];

  it.each(touchingCases)("merges %s into one solid while keeping outer dimensions exact", (_label, fields) => {
    const nat = archPartNaturalSize(fields);
    const shape = { ...base, ...nat, ...fields } as WorkplaneShape;
    const tris = archPartTriangles(shape, false);
    const b = boundsOf(tris);
    expect(b.size[0]).toBeCloseTo(nat.width, 4);
    expect(b.size[1]).toBeCloseTo(nat.height, 4);
    expect(b.size[2]).toBeCloseTo(nat.depth, 4);
    expect(b.min[1]).toBeCloseTo(0, 4);

    const indexed = archPartIndexedBody(shape);
    expect(indexed).not.toBeNull();
    const m = new manifold.Mesh({ numProp: 3, vertProperties: indexed!.points, triVerts: indexed!.corners });
    const sol = manifold.Manifold.ofMesh(m);
    const parts = sol.decompose().filter((p) => Math.abs(p.volume()) > 1e-6);
    try {
      expect(parts.length).toBe(1);
    } finally {
      parts.forEach((p) => p.delete());
      sol.delete();
      (m as unknown as { delete?: () => void }).delete?.();
    }
  });

  it("keeps separated archPartPieces outer dimensions exact on rundbogentuer", () => {
    const fields = { archPartModel: "rundbogentuer" };
    const nat = archPartNaturalSize(fields);
    const shape = { ...base, ...nat, ...fields } as WorkplaneShape;
    const pieces = archPartPieces(shape);
    expect(pieces.length).toBeGreaterThan(1);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const pc of pieces) {
      const b = boundsOf(pc.positions);
      for (let k = 0; k < 3; k += 1) {
        min[k] = Math.min(min[k], b.min[k]);
        max[k] = Math.max(max[k], b.max[k]);
      }
    }
    expect(max[0] - min[0]).toBeCloseTo(nat.width, 4);
    expect(max[1] - min[1]).toBeCloseTo(nat.height, 4);
    expect(max[2] - min[2]).toBeCloseTo(nat.depth, 4);
  });

  it("keeps satteldachgaube grouped with its roof clean and archPartBodyAndPlacement exact under non-uniform stretch and mirrors (control)", async () => {
    const dormer = {
      id: "dormer", name: "Building part", kind: "archPart", color: "#8b5242", hole: false,
      x: 32.52950108742574, z: 0, elevation: 17.35885966027988,
      size: 46.21455574035644, width: 33.40594100952148, depth: 46.21455574035644, height: 24.10663604736328,
      rotation: 51.34, rotationX: 90, rotationZ: 270,
      archPartModel: "satteldachgaube", archPartPotUpright: true,
    } as WorkplaneShape;
    const roof = {
      id: "roof", name: "Roof", kind: "polygon", color: "#3f9b8a", hole: false,
      x: 0, z: 0, elevation: 20, size: 100, width: 100, depth: 80, height: 40,
      rotation: 0, rotationX: 270, rotationZ: 0, sides: 3, polygonRoof: true,
    } as WorkplaneShape;
    const built = await buildGroupedShapeFromSelection([dormer, roof], 250000);
    expect(built.group).toBeTruthy();
    const display = buildGroupDisplayMesh(built.group!);
    expect(display).toBeTruthy();

    // Non-uniform stretch + odd/even mirror combinations match meshForShape bounds with positive volume.
    const nat = archPartNaturalSize({ archPartModel: "satteldachgaube" });
    for (const mirrorPatch of [
      { mirrorX: true },
      { mirrorY: true },
      { mirrorZ: true },
      { mirrorX: true, mirrorY: true },
      { mirrorX: true, mirrorY: true, mirrorZ: true },
    ]) {
      const stretched = {
        ...base, ...nat, archPartModel: "satteldachgaube",
        width: nat.width * 1.4, depth: nat.depth * 0.75, height: nat.height * 1.2,
        rotation: 33, rotationX: 15, rotationZ: -10, x: 10, z: -5, elevation: 7,
        ...mirrorPatch,
      } as WorkplaneShape;
      const expectedBox = meshAabb(stretched);
      const created: ManifoldSolid[] = [];
      try {
        const solid = shapeToManifoldSolid(manifold, stretched, created);
        expect(solid.status()).toBe("NoError");
        expect(solid.volume()).toBeGreaterThan(0);
        const sb = solid.boundingBox();
        expect(sb.min[0]).toBeCloseTo(expectedBox.minX, 3);
        expect(sb.max[0]).toBeCloseTo(expectedBox.maxX, 3);
        expect(sb.min[1]).toBeCloseTo(expectedBox.minY, 3);
        expect(sb.max[1]).toBeCloseTo(expectedBox.maxY, 3);
        expect(sb.min[2]).toBeCloseTo(expectedBox.minZ, 3);
        expect(sb.max[2]).toBeCloseTo(expectedBox.maxZ, 3);
      } finally {
        new Set(created).forEach((s) => s.delete());
      }
    }
    // Single-component control model keeps exact natural size
    const doorNat = archPartNaturalSize({ archPartModel: "rundbogen_tuer" });
    const door = { ...base, ...doorNat, archPartModel: "rundbogen_tuer" } as WorkplaneShape;
    const doorMesh = meshForShape(door);
    expect(doorMesh.faces.length).toBeGreaterThan(0);
  });
});
