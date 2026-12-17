import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { meshForShape, setManifoldAssetBase, type MeshData } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke } from "@/lib/paint";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Split by colour on several bodies that each close by themselves (Discussion #2798): a green box set on a red one came
 * apart with the green reaching some 2 mm into the red along a jagged seam, because the faces where the two touch lay
 * inside the one mesh and counted as paint. Now every body keeps its own shape and is cut by its own paint only.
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
const GREEN = "#2f9e44";
const BLUE = "#4dabf7";

function box(id: string, color: string, size: [number, number, number], at: { x?: number; z?: number; elevation?: number } = {}, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const [width, depth, height] = size;
  const place = { x: at.x ?? 0, z: at.z ?? 0, elevation: at.elevation ?? 0 };
  const made = makeShapeFromAsset({ ...asset, name: id }, place, { width, depth, height });
  return { ...made, ...place, id, name: id, width, depth, height, size: Math.max(width, depth, height), color, ...patch } as WorkplaneShape;
}

function volumeOf(mesh: MeshData) {
  const kernelMesh = new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()) });
  kernelMesh.merge();
  const solid = new kernel.Manifold(kernelMesh);
  const volume = solid.volume();
  solid.delete();
  return volume;
}

function heights(part: WorkplaneShape) {
  const ys = meshForShape(part).vertices.map((vertex) => vertex[1]);
  return [Math.min(...ys), Math.max(...ys)];
}

describe("By colour on bodies that touch (Discussion #2798)", () => {
  it("keeps a green box set on a red one as the two boxes, with a flat seam where they touch", async () => {
    // The boxes of the report: red 130 x 71 x 5 mm, green 10 mm high on top of it.
    const made = await splitShapesByColors([box("Red", RED, [130, 71, 5]), box("Green", GREEN, [130, 71, 10], { elevation: 5 })]);
    expect(made.parts?.map((part) => part.color)).toEqual([GREEN, RED]);
    const [green, red] = made.parts!;
    expect(heights(green)[0]).toBeCloseTo(5, 3);
    expect(heights(green)[1]).toBeCloseTo(15, 3);
    expect(heights(red)[0]).toBeCloseTo(0, 3);
    expect(heights(red)[1]).toBeCloseTo(5, 3);
    expect(volumeOf(meshForShape(green))).toBeCloseTo(130 * 71 * 10, 0);
    expect(volumeOf(meshForShape(red))).toBeCloseTo(130 * 71 * 5, 0);
    // Boxes stay boxes: no seam of the level set's grid, only the twelve triangles of each.
    expect(meshForShape(green).faces.length).toBe(12);
    expect(meshForShape(red).faces.length).toBe(12);
    expect(made.fine).toEqual([]);
  });

  it("gives an overlap to the colour with less area: a green block sunk into a red plate keeps its shape, the plate gets a pocket", async () => {
    const plate = box("Plate", RED, [60, 60, 6]);
    const block = box("Block", GREEN, [10, 10, 10], { elevation: 3 });
    const made = await splitShapesByColors([plate, block]);
    expect(made.parts?.map((part) => part.color)).toEqual([RED, GREEN]);
    const [red, green] = made.parts!;
    expect(volumeOf(meshForShape(green))).toBeCloseTo(1000, 0);
    expect(volumeOf(meshForShape(red))).toBeCloseTo(60 * 60 * 6 - 10 * 10 * 3, 0);
  });

  it("joins the bodies of one colour into one piece and still cuts a painted body by its own paint", async () => {
    const left = box("Left", BLUE, [20, 20, 20], { x: -30 });
    const right = box("Right", BLUE, [20, 20, 20], { x: 30 });
    const painted = box("Painted", BLUE, [20, 20, 20], {}, { paint: [normalizePaintStroke({ mode: "fill", color: RED, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0] })!] });
    const made = await splitShapesByColors([left, painted, right]);
    expect(made.parts?.map((part) => part.color)).toEqual([BLUE, RED]);
    const [blue, red] = made.parts!;
    const volumes = [volumeOf(meshForShape(blue)), volumeOf(meshForShape(red))];
    expect(volumes[0] + volumes[1]).toBeCloseTo(3 * 8000, -1);
    // The red top of the painted box only: the two plain boxes are blue all through.
    expect(volumes[1]).toBeGreaterThan(200);
    expect(volumes[1]).toBeLessThan(8000);
    expect(heights(red)[0]).toBeGreaterThan(5);
  });

});
