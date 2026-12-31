import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildGroupedShapeFromSelection,
  exportBodiesWithLooseHoles,
  groupedShape,
  restoreGroupedChildren,
  separateBundleParts,
  targetsToManifoldSolid,
  visibleExportShapes,
} from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function signedMeshVolume(mesh: MeshData): number {
  let vol = 0;
  for (const [a, b, c] of mesh.faces) {
    const v0 = mesh.vertices[a]!;
    const v1 = mesh.vertices[b]!;
    const v2 = mesh.vertices[c]!;
    vol +=
      (v0[0] * (v1[1] * v2[2] - v1[2] * v2[1]) +
        v0[1] * (v1[2] * v2[0] - v1[0] * v2[2]) +
        v0[2] * (v1[0] * v2[1] - v1[1] * v2[0])) /
      6;
  }
  return vol;
}

function meshBbox(mesh: MeshData): [number, number, number] {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    if (x < minX) minX = x; if (y < minY) minY = y; if (z < minZ) minZ = z;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (z > maxZ) maxZ = z;
  }
  return [maxX - minX, maxY - minY, maxZ - minZ];
}

function makeAsset(id: string, x = 0, z = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((a) => a.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z, elevation: 0 }), ...extra });
}

function makeBundle(parts: WorkplaneShape[], name = "bundle", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const g = groupedShape(parts)!;
  return canonicalizeShape({ ...g, name, groupOperation: "bundle", ...extra });
}

function stretch(shape: WorkplaneShape, sx: number, sy: number, sz: number): WorkplaneShape {
  const w = shapeWidth(shape) * sx;
  const h = shape.height * sy;
  const d = shapeDepth(shape) * sz;
  return canonicalizeShape({ ...shape, width: w, height: h, depth: d, size: Math.max(w, d) });
}

describe("audit gp48-51: bundle consistency across consumers", () => {
  it("keeps all parts of a hole bundle with inner holes as holes when opened or cutting", async () => {
    const holeBundle = canonicalizeShape({
      ...stretch(
        makeBundle([
          makeAsset("tube", 0, 0),
          makeAsset("cylinder", 0, 0, { width: 8, depth: 8, height: 25, hole: true }),
        ], "holeBundle"),
        1.3,
        1.3,
        1.3,
      ),
      hole: true,
    });

    // Ungroup / restoreGroupedChildren keeps mixed hole bundle children as their original solid/hole flags (1.219.0),
    // while export / boolean expansion (visibleExportShapes / expandBundles) turns every part of the hole bundle into a hole.
    const restored = restoreGroupedChildren(holeBundle);
    expect(restored.map((p) => Boolean(p.hole))).toEqual([false, true]);

    const { visible } = visibleExportShapes([holeBundle]);
    expect(visible.length).toBe(2);
    expect(visible.every((p) => p.hole)).toBe(true);

    const host = makeAsset("box", 0, 0, { width: 80, depth: 80, height: 40 });
    const cutVis = visibleExportShapes([host, holeBundle]).visible;
    const cut = await exportBodiesWithLooseHoles(cutVis);
    expect(cut.solids.length).toBe(1);
    const afterVol = signedMeshVolume(cut.meshes[0]!);
    const removed = 80 * 80 * 40 - afterVol;
    // The solid tube + inner cylinder both cut out of the host box (tube alone is ~8829 mm3, cylinder adds bore volume).
    expect(removed).toBeGreaterThan(8800);
  });

  it("preserves bundle deform (twist/taper) when opening bundles that contain holes", () => {
    const twisted = canonicalizeShape({
      ...stretch(
        makeBundle([
          makeAsset("box", 0, 0, { width: 30, depth: 30, height: 20 }),
          makeAsset("cylinder", 0, 0, { width: 10, depth: 10, height: 24, hole: true }),
        ], "twistedWithHole"),
        1.2,
        1.2,
        1.2,
      ),
      extrudeTwist: 45,
    });
    const shownMesh = meshForShape(twisted);
    const shownBox = meshBbox(shownMesh);
    const shownVol = signedMeshVolume(shownMesh);

    const { visible } = visibleExportShapes([twisted]);
    const solidPart = visible.find((p) => !p.hole)!;
    const expMesh = meshForShape(solidPart);
    const expBox = meshBbox(expMesh);
    const expVol = signedMeshVolume(expMesh);
    expect(Math.abs(expVol - shownVol) / shownVol).toBeLessThan(0.001);
    for (let i = 0; i < 3; i++) {
      expect(Math.abs(expBox[i]! - shownBox[i]!)).toBeLessThan(0.05);
    }

    // Also unresized bundle with taper + hole must preserve taper.
    const tapered = canonicalizeShape({
      ...makeBundle([
        makeAsset("box", 0, 0, { width: 30, depth: 30, height: 20 }),
        makeAsset("cylinder", 0, 0, { width: 10, depth: 10, height: 24, hole: true }),
      ], "taperedWithHole"),
      taperScale: 0.6,
    });
    const tapShown = signedMeshVolume(meshForShape(tapered));
    const tapExp = signedMeshVolume(meshForShape(visibleExportShapes([tapered]).visible.find((p) => !p.hole)!));
    expect(Math.abs(tapExp - tapShown) / tapShown).toBeLessThan(0.001);

    // Separate Parts also preserves the deform.
    const sepSolid = separateBundleParts(twisted).find((p) => !p.hole)!;
    const sepBox = meshBbox(meshForShape(sepSolid));
    for (let i = 0; i < 3; i++) {
      expect(Math.abs(sepBox[i]! - shownBox[i]!)).toBeLessThan(0.05);
    }
  });

  it("matches export volume for nested resized bundles with holes in targetsToManifoldSolid and buildGroupedShapeFromSelection", async () => {
    const inner = canonicalizeShape({
      ...makeBundle([
        makeAsset("tube", -15, 0),
        makeAsset("cylinder", 15, 0, { width: 10, depth: 10, height: 24, hole: true }),
      ], "inner"),
      rotation: 37,
    });
    const outer = stretch(makeBundle([inner, makeAsset("box", 55, 0)], "outer"), 1.4, 1.0, 0.8);
    const host = makeAsset("box", 15, 0, { width: 160, depth: 80, height: 15, elevation: 0 });

    const { visible } = visibleExportShapes([host, outer]);
    const cut = await exportBodiesWithLooseHoles(visible);
    // Reference: union all resulting solid meshes via Manifold
    const created: any[] = [];
    const expSolids = cut.meshes.map((m) => {
      const s = targetsToManifoldSolid(runtime, [canonicalizeShape({
        ...host,
        kind: "mesh",
        x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0,
        width: 1, height: 1, depth: 1, size: 1,
        importedMesh: {
          positions: m.faces.flatMap(([a, b, c]) => [...m.vertices[a]!, ...m.vertices[b]!, ...m.vertices[c]!]),
          baseWidth: 1, baseDepth: 1, baseHeight: 1, triangleCount: m.faces.length, sourceFormat: "stl",
        },
      })], created);
      return s!;
    });
    const refUnion = runtime.Manifold.union(expSolids);
    const refVol = refUnion.volume();
    refUnion.delete();

    const targetSolid = targetsToManifoldSolid(runtime, [host, outer], created);
    const targetVol = targetSolid!.volume();
    Array.from(new Set(created)).forEach((s) => {
      try { s?.delete?.(); } catch { /* already freed */ }
    });

    const grp = await buildGroupedShapeFromSelection([host, outer], 100000);
    const grpVol = signedMeshVolume(meshForShape(grp.group!));

    expect(Math.abs(targetVol - refVol) / refVol).toBeLessThan(0.001);
    expect(Math.abs(grpVol - refVol) / refVol).toBeLessThan(0.001);
  });
});
