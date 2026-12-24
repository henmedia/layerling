import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * An imported pyramid was left out of a STEP file as "mostly free-form", and Make exact refused it for the same reason:
 * each of its sides is a single triangle, which on a figure is a sign of a sculpted surface.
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

/** A pyramid on a regular base, or a tetrahedron with three sides, as an STL file holds it. */
function pyramid(sides: number, radius: number, height: number) {
  const at = (index: number) => [radius * Math.cos((2 * Math.PI * index) / sides), 0, radius * Math.sin((2 * Math.PI * index) / sides)];
  const soup: number[] = [];
  for (let side = 0; side < sides; side += 1) {
    soup.push(...at(side + 1), ...at(side), 0, height, 0);
    if (side > 0 && side < sides - 1) soup.push(...at(0), ...at(side), ...at(side + 1));
  }
  return soup;
}

describe("a small polyhedron from an STL file is no free-form mesh", () => {
  for (const sides of [3, 4, 6]) {
    it(`a pyramid with ${sides} sides goes into the STEP file with its ${sides + 1} faces`, async () => {
      const { blob, exportedCount, skipped } = await exportShapesToStep([meshShape("Pyramid", pyramid(sides, 14, 20))]);
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      expect(((await blob.text()).match(/ADVANCED_FACE/g) ?? []).length).toBe(sides + 1);
    });
  }

  it("Make exact builds it with its own volume, and a coarse figure is still refused", async () => {
    const { exactSolidFromMesh } = await import("@/lib/cadMeshExact");
    const exact = exactSolidFromMesh(kernel, pyramid(4, 14, 20), undefined, { refuseFreeform: true })!;
    expect(exact.report.faces).toBe(5);
    expect(kernel.getVolume(exact.solid)).toBeCloseTo((2 * 14 * 14 * 20) / 3, 3);
    const knot = Array.from(new THREE.TorusKnotGeometry(10, 3, 24, 5).toNonIndexed().getAttribute("position").array as ArrayLike<number>);
    expect(() => exactSolidFromMesh(kernel, knot, undefined, { refuseFreeform: true })).toThrow(/mostly free-form/);
  });
});
