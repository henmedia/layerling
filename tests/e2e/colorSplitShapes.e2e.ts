import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { colorSplitSource, fitColorPieces, splitShapesByColors } from "@/lib/colorSplitShapes";
import { splitShapesByPlane, splitFitPiecesOverBed } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase, type MeshData } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { NO_CONNECTORS } from "@/lib/splitConnectors";
import { normalizePaintStroke } from "@/lib/paint";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Split by colour on the editor's bodies (colorSplitShapes.ts), with the real kernel: a painted box comes apart into a
 * body per colour that fill it together, and the pieces too large for the plate are then cut to fit it, as the Split
 * panel's By colour does with "Then cut pieces too large for the printer to fit" on.
 */

type Kernel = Awaited<ReturnType<typeof Module>>;
let kernel: Kernel;

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
  rememberManifoldRuntime(kernel);
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

const RED = "#e03131";
const BLUE = "#4dabf7";

function box(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const made = makeShapeFromAsset({ ...asset, name: "Box" }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
  return { ...made, id: "colour-box", name: "Box", width: 20, depth: 20, height: 20, size: 20, color: BLUE, ...patch } as WorkplaneShape;
}

/** The box with its top painted red. */
function paintedBox(patch: Partial<WorkplaneShape> = {}) {
  return box({ paint: [normalizePaintStroke({ mode: "fill", color: RED, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0] })!], ...patch });
}

function volumeOf(mesh: MeshData) {
  const kernelMesh = new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()) });
  kernelMesh.merge();
  const solid = new kernel.Manifold(kernelMesh);
  const volume = solid.volume();
  solid.delete();
  return volume;
}

describe("what By colour cuts", () => {
  it("takes a painted body's colours, the most area first, and refuses what it cannot cut", () => {
    const source = colorSplitSource([paintedBox()]);
    expect("colors" in source && source.colors.map((entry) => entry.color)).toEqual([BLUE, RED]);
    expect(colorSplitSource([box()])).toEqual({ refusal: "oneColor" });
    expect(colorSplitSource([paintedBox({ hole: true })])).toEqual({ refusal: "hole" });
    expect(colorSplitSource([paintedBox({ hidden: true })])).toEqual({ refusal: "empty" });
    expect(colorSplitSource([])).toEqual({ refusal: "empty" });
  });

  it("cuts a painted box into a body per colour that fill it, named after it and numbered by area", async () => {
    const made = await splitShapesByColors([paintedBox()]);
    expect(made.parts).not.toBeNull();
    const parts = made.parts!;
    expect(parts.map((part) => part.color)).toEqual([BLUE, RED]);
    expect(parts.map((part) => part.name)).toEqual(["Box (colour 1)", "Box (colour 2)"]);
    expect(new Set(parts.map((part) => part.id)).size).toBe(2);
    const volumes = parts.map((part) => volumeOf(meshForShape(part)));
    expect(volumes[0] + volumes[1]).toBeCloseTo(8000, -1);
    expect(volumes[1]).toBeGreaterThan(200);
    // The red piece sits at the top, where the paint was.
    const lowest = (part: WorkplaneShape) => Math.min(...meshForShape(part).vertices.map((vertex) => vertex[1]));
    expect(lowest(parts[1])).toBeGreaterThan(5);
    expect(lowest(parts[0])).toBeLessThan(0.01);
  });

  it("then cuts the pieces too large for the plate to fit it, and leaves the ones that fit", async () => {
    const made = await splitShapesByColors([paintedBox()]);
    const bed = { width: 40, depth: 40, height: 14 };
    const fitted = await fitColorPieces(made.parts!, bed, 0, NO_CONNECTORS, (targets, plane) => splitShapesByPlane(targets, plane, () => true));
    expect(fitted.status).toBe("done");
    if (fitted.status !== "done") return;
    // The blue rest is 20 mm tall and is cut across z; the red cap is lower than 14 mm and stays whole.
    expect(fitted.cut).toBe(1);
    expect(fitted.unfit).toEqual([]);
    expect(fitted.parts.length).toBe(3);
    expect(fitted.parts.filter((part) => part.color === RED)).toHaveLength(1);
    expect(splitFitPiecesOverBed(fitted.parts, bed)).toEqual([]);
    const total = fitted.parts.reduce((sum, part) => sum + volumeOf(meshForShape(part)), 0);
    expect(total).toBeCloseTo(8000, -1);
  });
});
