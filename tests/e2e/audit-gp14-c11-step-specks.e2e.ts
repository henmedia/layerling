import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp14-c11 (mutation check of #2792): a speck of no volume stays out of the STEP file, inside a part and as a
 * whole part; when every part is a speck, all stay; a part with a loose face stays whole.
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
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let kernel: NonNullable<ReturnType<typeof import("@/lib/brepKernel").occtKernel>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  kernel = occtKernel()!;
});

/** A triangle soup, Y up, in the frame an imported mesh keeps: centred across, standing on y = 0. */
function meshShape(id: string, soup: number[]): WorkplaneShape {
  const box = new THREE.Box3().setFromArray(soup);
  const size = box.getSize(new THREE.Vector3());
  const positions = soup.map((value, index) => (index % 3 === 0 ? value - (box.min.x + box.max.x) / 2 : index % 3 === 1 ? value - box.min.y : value - (box.min.z + box.max.z) / 2));
  return {
    id, name: id, kind: "mesh", color: "#3366cc", x: 0, z: 0, elevation: 0, rotation: 0, size: size.x,
    width: size.x, depth: size.z, height: size.y,
    importedMesh: { positions, baseWidth: size.x, baseDepth: size.z, baseHeight: size.y, triangleCount: positions.length / 9, sourceFormat: "stl" },
  } as WorkplaneShape;
}


const soupOf = (solid: ReturnType<typeof kernel.makeBox>) => {
  const mesh = kernel.tessellate(solid, { linearDeflection: 0.02, angularDeflection: 0.15 });
  const out: number[] = [];
  for (const index of mesh.indices) out.push(mesh.positions[index * 3], mesh.positions[index * 3 + 2], -mesh.positions[index * 3 + 1]);
  return out;
};
const cube = () => kernel.makeBox(10, 10, 10);
/** 0.05 mm across: 0.000125 mm³, under the 0.001 mm³ a STEP body needs. */
const speck = () => kernel.makeBox(0.05, 0.05, 0.05);
const solidsIn = (text: string) => kernel.subShapeCount(kernel.importStep(text), "solid");
const facesIn = (text: string) => (text.match(/ADVANCED_FACE/g) ?? []).length;
/** A shape imported from a STEP file of this kernel shape: it keeps the B-Rep as it is, loose faces too. */
async function fromStep(shape: ReturnType<typeof kernel.makeBox>): Promise<WorkplaneShape> {
  const { importedShapeFromStep } = await import("@/lib/stepImport");
  return importedShapeFromStep("part.step", new TextEncoder().encode(kernel.exportStep(shape)).buffer as ArrayBuffer);
}

describe("specks in the STEP export (audit gp14-c11, #2792)", () => {
  it("leaves out a part that is only a speck, next to a real one", async () => {
    const { blob, exportedCount, skipped } = await exportShapesToStep([meshShape("Cube", soupOf(cube())), { ...meshShape("Speck", soupOf(speck())), x: 40 }]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    expect(solidsIn(await blob.text())).toBe(1);
  });

  it("keeps every part when every part is a speck, instead of finding nothing to export", async () => {
    const { exportedCount } = await exportShapesToStep([meshShape("Speck 1", soupOf(speck())), { ...meshShape("Speck 2", soupOf(speck())), x: 40 }]);
    expect(exportedCount).toBe(2);
  });

  it("takes a speck out of a part that holds a real solid too", async () => {
    const { blob, exportedCount } = await exportShapesToStep([meshShape("Both", [...soupOf(cube()), ...soupOf(kernel.translate(speck(), 30, 0, 0))])]);
    expect(exportedCount).toBe(1);
    expect(solidsIn(await blob.text())).toBe(1);
  }, 30_000);

  it("keeps a part with a loose face beside its solids whole, speck and all", async () => {
    const face = kernel.translate(kernel.getSubShapes(kernel.makeBox(10, 10, 10), "face")[0], 0, 30, 0);
    const shape = await fromStep(kernel.makeCompound([cube(), kernel.translate(speck(), 30, 0, 0), face]));
    const { blob, exportedCount } = await exportShapesToStep([shape]);
    expect(exportedCount).toBe(1);
    const text = await blob.text();
    // 6 faces of the cube, 6 of the speck and the loose one: repacked, the loose face would be gone.
    expect(facesIn(text)).toBe(13);
    expect(solidsIn(text)).toBe(2);
  }, 30_000);
});
