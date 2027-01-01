import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase, getManifoldRuntime } from "@/lib/editorMeshCore";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

/*
 * A part with measures in millimetres comes out of a resized bundle or group almost as large as drawn, but with its webs,
 * holes or slot elsewhere: 5.8 mm in a stencil, 2 mm in a wall plate. The STEP file took it, as its volume fitted.
 */
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () => (ready ??= (async () => {
      raw = await OcctKernel.init({ wasm });
      brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
      return brep;
    })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let kernelOf: typeof import("@/lib/brepKernel").occtKernel;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("node_modules/manifold-3d") + "/").href);
  await getManifoldRuntime();
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const kernel = await import("@/lib/brepKernel");
  await kernel.loadBrepWithOcct();
  kernelOf = kernel.occtKernel;
});

type Mesh = { vertices: number[][]; faces: number[][] };

const part = (id: string, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset([...libraryShapeAssets, ...toolbarShapeAssets].find((each) => each.id === id)!, { x: 0, z: 0, elevation: 0 }), id: `${id}-1`, ...more,
} as WorkplaneShape);
const resized = (shape: WorkplaneShape, [x, y, z]: readonly number[], more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...shape, width: shapeWidth(shape) * x, depth: shapeDepth(shape) * z, height: shape.height * y, size: Math.max(shapeWidth(shape) * x, shapeDepth(shape) * z), ...more,
});
const together = async (parts: WorkplaneShape[], bundle: boolean) => {
  const group = (await buildGroupedShapeFromSelection(parts, 1_000_000)).group!;
  return bundle ? canonicalizeShape({ ...group, groupOperation: "bundle", importedMesh: undefined }) : group;
};

/** The body in the file, back in the editor's axes and where the file puts it. */
async function inFile(shape: WorkplaneShape): Promise<{ mesh: Mesh; text: string }> {
  const { blob, skipped } = await exportShapesToStep([shape]);
  expect(skipped).toEqual([]);
  const text = await blob.text();
  const kernel = kernelOf()!;
  const body = kernel.importStep(text);
  const { positions, indices } = kernel.tessellate(body, { linearDeflection: 0.01, angularDeflection: 0.15 });
  kernel.release(body);
  const mesh: Mesh = { vertices: [], faces: [] };
  for (let i = 0; i < positions.length; i += 3) mesh.vertices.push([positions[i], positions[i + 2], -positions[i + 1]]);
  for (let i = 0; i < indices.length; i += 3) mesh.faces.push([indices[i], indices[i + 1], indices[i + 2]]);
  return { mesh, text };
}

/** The furthest any corner or side of `from` lies from the surface of `to`. */
function furthest(from: Mesh, to: Mesh) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(to.faces.flatMap((face) => face.flatMap((corner) => to.vertices[corner]))), 3));
  const tree = new MeshBVH(geometry);
  const point = new THREE.Vector3();
  let most = 0;
  for (const face of from.faces) {
    face.forEach((corner, at) => {
      const [a, b] = [from.vertices[corner], from.vertices[face[(at + 1) % 3]]];
      for (const share of [0, 0.5]) {
        point.set(a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share);
        most = Math.max(most, tree.closestPointToPoint(point)!.distance);
      }
    });
  }
  return most;
}

async function gap(shape: WorkplaneShape) {
  const drawn = meshForShape(shape) as unknown as Mesh;
  const { mesh, text } = await inFile(shape);
  return { gap: Math.max(furthest(mesh, drawn), furthest(drawn, mesh)), text };
}

const cases: [string, Partial<WorkplaneShape>, readonly number[]][] = [
  ["patties", { rotation: 90 }, [1.3, 0.8, 1]],
  ["vesaPlate75", {}, [1.4, 0.8, 1]],
  // The holes at their own distance would lie outside the plate: the file had none.
  ["vesaPlate75", {}, [1.05, 1, 0.6]],
  ["lithophaneStand", {}, [1.4, 0.8, 1]],
  ["roundedBox", {}, [1.4, 0.8, 1]],
  ["shapedCylinder", {}, [1.05, 1, 0.6]],
];

describe("the STEP file of an unevenly resized bundle or group has its parts where they are drawn", () => {
  for (const bundle of [true, false]) {
    for (const [id, more, stretch] of cases) {
      it(`${id} in a ${bundle ? "bundle" : "group"}, ${stretch.join(" x ")}`, async () => {
        const made = await together([part(id, more), part("box", { x: 150 })], bundle);
        expect((await gap(resized(made, stretch, { x: 3, z: 7, elevation: 2, rotation: 30 }))).gap).toBeLessThan(0.1);
      }, 60000);
    }
  }

  it("with a hole through the part", async () => {
    const made = await together([part("vesaPlate75"), part("cylinder", { id: "drill", hole: true, width: 12, depth: 12, size: 12, height: 40, elevation: -10, x: 8 })], false);
    expect((await gap(resized(made, [1.4, 0.8, 1]))).gap).toBeLessThan(0.1);
  }, 60000);

  it("resized and then cut in another group", async () => {
    const inner = resized(await together([part("vesaPlate75"), part("box", { id: "foot", x: 70 })], false), [1.4, 0.8, 1]);
    const outer = await together([inner, part("cylinder", { id: "drill", hole: true, width: 12, depth: 12, size: 12, height: 60, elevation: -10, x: 8 })], false);
    expect((await gap(outer)).gap, "as cut").toBeLessThan(0.1);
    expect((await gap(resized(outer, [1.2, 1, 0.9]))).gap, "resized after the cut").toBeLessThan(0.1);
    expect((await gap(resized(outer, [1.3, 1.3, 1.3]))).gap, "resized evenly after the cut").toBeLessThan(0.1);
  }, 60000);

  it("keeps true planes and circles where the opened part is the drawn one", async () => {
    const made = await together([part("roundedBox"), part("cylinder", { x: 60 })], true);
    const even = await gap(resized(made, [1.5, 1.5, 1.5]));
    expect(even.gap).toBeLessThan(0.1);
    expect(even.text).toContain("CYLINDRICAL_SURFACE");
    expect(even.text).not.toContain("B_SPLINE_SURFACE");
  }, 60000);

  // Their surfaces are not compared one by one (hasNothingToShift): a pegboard of a hundred took three seconds longer.
  it("has balls, cylinders and cones where they are drawn", async () => {
    for (const more of [{}, { rotation: 90 }, { rotationX: 35 }]) {
      const made = await together([part("cylinder", more), part("cone", { x: 60, ...more }), part("sphere", { x: 120 })], true);
      expect((await gap(resized(made, [1.4, 0.8, 1]))).gap, JSON.stringify(more)).toBeLessThan(0.15);
    }
  }, 60000);

  it("has a cylinder with a foot of a fixed size where it is drawn", async () => {
    const made = await together([part("cylinder", { flareBottom: 3 }), part("box", { x: 60 })], true);
    for (const stretch of [[1.4, 0.8, 1], [0.6, 1, 1.8]]) expect((await gap(resized(made, stretch))).gap, stretch.join()).toBeLessThan(0.15);
  }, 60000);
});
