import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { OcctKernel } from "occt-wasm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A round ball that other bodies were cut from or that was cut into one can have a face from pole to pole with the edges
 * of the cut in it. The kernel's STEP reader took those edges for the outline and gave back the other part of the ball:
 * the ball stood in the file whole where a hole should be, or was missing. lib/stepPoleFaces.ts puts such faces right,
 * but passed every true sphere by.
 */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let cad: OcctKernel;

beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
  setManifoldAssetBase(pathToFileURL(resolve("node_modules/manifold-3d") + sep).href);
  await getManifoldRuntime();
}, 60_000);

function part(kind: string, fields: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return makeShapeFromAsset(asset, { x: fields.x ?? 0, z: fields.z ?? 0, elevation: fields.elevation ?? 0 }, fields) as WorkplaneShape;
}

const ball = (fields: Partial<WorkplaneShape>) => part("sphere", { size: 22, width: 22, depth: 22, height: 22, steps: 24, ...fields });

/** The volume of the group of these parts as it is read back from its STEP file. */
async function volumeInFile(parts: WorkplaneShape[]) {
  const { group } = await buildGroupedShapeFromSelection(parts, 1_000_000);
  const { exportShapesToStep } = await import("@/lib/stepExport");
  const file = await exportShapesToStep([group!]);
  expect(file.skipped).toEqual([]);
  const read = cad.importStep(await file.blob.text());
  expect(cad.isValid(read)).toBe(true);
  expect(cad.subShapeCount(read, "solid")).toBe(1);
  const volume = cad.getVolume(read);
  cad.release(read);
  return volume;
}

describe("Audit gp55-14: a round ball in a group comes back from a STEP file as it was built", () => {
  // A ball of 22 mm is 5575.3 mm³; the bar of 6 x 6 mm runs through it over 22 mm less what its rounding cuts off.
  const ballVolume = (4 / 3) * Math.PI * 11 ** 3;
  const bar = (fields: Partial<WorkplaneShape> = {}) => part("box", { size: 40, width: 40, depth: 6, height: 6, z: 1, elevation: 8, ...fields });
  /** What the bar and the ball share, in thin slices across the bar. */
  const shared = (() => {
    let sum = 0;
    const step = 0.02;
    for (let y = -3 + step / 2; y < 3; y += step) for (let z = -2 + step / 2; z < 4; z += step) sum += 2 * Math.sqrt(121 - y * y - z * z) * step * step;
    return sum;
  })();

  it.each([0, 0.37, 21])("with a bar through it, turned by %s degrees", async (rotationX) => {
    for (const mirrorX of [false, true]) {
      const joined = await volumeInFile([ball({ rotationX, mirrorX }), bar()]);
      expect(Math.abs(joined / (ballVolume + 1440 - shared) - 1)).toBeLessThan(0.001);
      const cut = await volumeInFile([ball({ rotationX, mirrorX }), withHoleMode(bar(), true)]);
      expect(Math.abs(cut / (ballVolume - shared) - 1)).toBeLessThan(0.001);
    }
  }, 120_000);
});
