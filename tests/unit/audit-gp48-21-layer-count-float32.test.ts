import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayers } from "@/lib/layerCheck";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await loadTextFonts();
});

function boxShape(id: string, height: number): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height,
    rotation: 0,
    locked: false,
    hidden: false,
  } as WorkplaneShape;
}

describe("Audit gp48-21: layer check Float32 top layer count", () => {
  it("counts exact multiples of layerHeight without adding a phantom Float32 top layer", async () => {
    for (const height of [0.2, 0.4, 0.6, 0.8, 1.2, 1.6, 2.2, 2.4, 12.6, 100.4]) {
      const result = await checkLayers([boxShape(`h-${height}`, height)], { layerHeight: 0.2, nozzle: 0.4 });
      const expected = Math.round(height / 0.2);
      expect(result.layers.length, `height=${height} mm at 0.2 mm layers`).toBe(expected);
      expect(result.layers[expected - 1].bottom).toBeCloseTo(height - 0.2, 6);
    }

    // Genuine partial layers above a boundary and very thin bodies still count accurately.
    const partial = await checkLayers([boxShape("h-0.61", 0.61)], { layerHeight: 0.2, nozzle: 0.4 });
    expect(partial.layers.length).toBe(4);
    const tiny = await checkLayers([boxShape("h-0.05", 0.05)], { layerHeight: 0.2, nozzle: 0.4 });
    expect(tiny.layers.length).toBe(1);
  });

  it("slices a default 0.6 mm panel scale into 3 layers at 0.2 mm layer height", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "panelScale");
    expect(asset).toBeDefined();
    const scale = canonicalizeShape(makeShapeFromAsset(asset!, { x: 0, z: 0, elevation: 0 }));
    expect(scale.height).toBeCloseTo(0.6, 6);
    const result = await checkLayers([scale], { layerHeight: 0.2, nozzle: 0.4 });
    expect(result.layers.length).toBe(3);
    for (const finding of result.findings) {
      if (finding.layerTo !== undefined) expect(finding.layerTo).toBeLessThanOrEqual(3);
    }
  });
});
