import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, manifoldFromMeshData } from "@/lib/editorBooleans";
import { boundsForShapes, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, type WorkplaneShape } from "@/lib/workplaneShapes";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

describe("Audit gp52-17: exact Manifold cuts that keep the same triangle count stay manifold", () => {
  it("keeps the exact Manifold result instead of falling back to hollow CSG when a second cut trims an existing hole wall", async () => {
    const crescentAsset = toolbarShapeAssets.find((a) => a.kind === "crescent");
    expect(crescentAsset).toBeDefined();
    const crescent = canonicalizeShape(
      makeShapeFromAsset(crescentAsset!, {
        id: "crescent-1",
        name: "Crescent",
        color: "#0098c7",
        x: -16.5,
        z: 22,
      }),
    );

    const box = boundsForShapes([crescent]);
    const firstHole = canonicalizeShape({
      id: "hole-1",
      name: "Hole 1",
      kind: "box",
      hole: true,
      color: "#ef4444",
      x: (box.minX + box.maxX) / 2,
      z: (box.minZ + box.maxZ) / 2,
      elevation: -2,
      size: 15.379724884033203,
      width: 15.379724884033203,
      depth: 16,
      height: 14,
      rotation: 0,
    } as WorkplaneShape);

    const first = await buildGroupedShapeFromSelection([crescent, firstHole], 200_000);
    expect(first.group).not.toBeNull();
    const cutGroup = canonicalizeShape({ ...first.group!, id: "cut-group-1", groupOperation: "group" });
    const cutBox = boundsForShapes([cutGroup]);

    // Second hole almost identical to the first (0.00012 mm narrower, same depth/height):
    // padded by CUTTER_PADDING it trims the existing hole walls without changing triangle count.
    const secondHole = canonicalizeShape({
      id: "hole-2",
      name: "Hole 2",
      kind: "box",
      hole: true,
      color: "#ef4444",
      x: (cutBox.minX + cutBox.maxX) / 2,
      z: (cutBox.minZ + cutBox.maxZ) / 2,
      elevation: -2,
      size: 15.3796,
      width: 15.3796,
      depth: 16,
      height: 14,
      rotation: 0,
    } as WorkplaneShape);

    const second = await buildGroupedShapeFromSelection([cutGroup, secondHole], 200_000);
    expect(second.group).not.toBeNull();
    // Must stay on the exact Manifold cut, not fall back to grouped-import-hollow-cut.
    expect(second.group!.id).toContain("grouped-manifold-cut");

    const runtime = await getManifoldRuntime();
    const outMesh = meshForShape(second.group!);
    const solid = manifoldFromMeshData(runtime, outMesh);
    try {
      expect(solid.status()).toBe("NoError");
      expect(solid.volume()).toBeGreaterThan(5000);
    } finally {
      solid.delete();
    }
  });
});
