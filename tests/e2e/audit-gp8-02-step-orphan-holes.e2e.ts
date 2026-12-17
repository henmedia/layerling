import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/*
 * A bundle's solid the STEP file cannot hold (a free-form mesh) is named as left out; its hole still cuts what the
 * bundle is grouped with, as the editor and the STL show it: a seat without its magnet is still a seat.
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

function freeformMeshShape(id: string): WorkplaneShape {
  const knot = new THREE.TorusKnotGeometry(6, 1.8, 64, 10).toNonIndexed();
  const soup = Array.from(knot.getAttribute("position").array as ArrayLike<number>);
  const box = new THREE.Box3().setFromArray(soup);
  const size = box.getSize(new THREE.Vector3());
  const positions = soup.map((v, i) => (i % 3 === 0 ? v - (box.min.x + box.max.x) / 2 : i % 3 === 1 ? v - box.min.y : v - (box.min.z + box.max.z) / 2));
  return canonicalizeShape({
    id, name: id, kind: "mesh", color: "#3366cc", x: 0, z: 0, elevation: 0, rotation: 0,
    size: size.x, width: size.x, depth: size.z, height: size.y,
    importedMesh: { positions, baseWidth: size.x, baseDepth: size.z, baseHeight: size.y, triangleCount: positions.length / 9, sourceFormat: "stl" },
  } as WorkplaneShape);
}

describe("STEP export of a bundle whose own solid is left out (Audit gp8-02)", () => {
  it("keeps the seat the bundle's hole cut into its neighbour", async () => {
    const plate = sceneShape({ id: "plate", name: "Plate", kind: "box", color: "#4f7fa8", x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 10 });
    const knot = freeformMeshShape("Knot");
    const hole = sceneShape({ id: "bundle-hole", name: "BundleHole", kind: "cylinder", color: "#3366cc", hole: true, x: 0, z: 0, elevation: -1, width: 12, depth: 12, height: 14 });
    // Bundle containing a freeform solid + a hole, then grouped with the plate
    const bundle = canonicalizeShape({
      id: "bundle",
      name: "KnotBundle",
      kind: "group",
      groupOperation: "bundle",
      color: "#3366cc",
      x: 0, z: 0, elevation: 0, rotation: 0,
      width: 20, depth: 20, height: 14, size: 20,
      groupedShapes: [knot, hole],
    } as WorkplaneShape);
    const outer = await buildGroupedShapeFromSelection([plate, bundle], 2_000_000);
    expect(outer.group).not.toBeNull();

    const { blob, exportedCount, skipped } = await exportShapesToStep([outer.group!]);
    expect(exportedCount).toBe(1);
    // "freeform", or "meshFailed" where a busy machine runs out of the time one mesh has.
    expect(skipped.map((entry) => entry.name)).toEqual(["Knot"]);
    const read = kernel.importStep(await blob.text());
    // The plate is 16000 mm³; the hole, 14.4 mm wide in the bundle's frame, takes 1629 of them.
    expect(Math.abs(kernel.getVolume(read) - (16000 - Math.PI * 7.2 * 7.2 * 10))).toBeLessThan(5);
  });
});
