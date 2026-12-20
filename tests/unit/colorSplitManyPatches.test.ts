import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke, type PaintStroke } from "@/lib/paint";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Split by colour with many painted patches: each set of patches takes its piece out of the body within its own region,
 * and the rest is the body less all of them, taken in one go. Taking each out of the whole rest in turn made the rest
 * ever larger, and forty painted dots on a box ran the kernel out of memory ("Aborted()").
 */

let kernel: Awaited<ReturnType<typeof Module>>;
beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
  rememberManifoldRuntime(kernel);
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

const RED = "#e03131";
const GREEN = "#2f9e44";
const BLUE = "#4dabf7";

describe("split by colour with many painted patches", () => {
  it("cuts forty painted dots on a box into one piece per colour that fill it together", { timeout: 300_000 }, async () => {
    const strokes: PaintStroke[] = [];
    for (let index = 0; index < 40; index += 1) {
      const x = -8 + (index % 5) * 4;
      const y = 2 + Math.floor(index / 5) * 2.2;
      strokes.push(normalizePaintStroke({ mode: "circle", color: index % 2 ? RED : GREEN, size: [20, 20, 20], point: [x, y, 10], normal: [0, 0, 1], diameter: 1.5 })!);
    }
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
    const made = makeShapeFromAsset({ ...asset, name: "Box" }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
    const box = { ...made, id: "dots", name: "Box", width: 20, depth: 20, height: 20, size: 20, color: BLUE, paint: strokes } as WorkplaneShape;
    const result = await splitShapesByColors([box], 0);
    if (result.parts === null) throw new Error(result.error);
    expect(result.parts.map((part) => part.color).sort()).toEqual([BLUE, GREEN, RED].sort());
    // Together the pieces fill the box, and none of them is lost.
    const volumes = result.parts.map((part) => {
      const mesh = meshForShape(part);
      const kernelMesh = new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()) });
      kernelMesh.merge();
      const solid = new kernel.Manifold(kernelMesh);
      // Each painted colour has its twenty dots, each a plug of its own.
      if (part.color !== BLUE) expect(solid.decompose().length, part.color).toBe(20);
      return solid.volume();
    });
    expect(volumes.reduce((sum, volume) => sum + volume, 0)).toBeCloseTo(8000, -1);
  });
});
