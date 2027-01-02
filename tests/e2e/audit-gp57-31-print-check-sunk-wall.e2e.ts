import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { checkPrint } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  await kernel.runtime as ManifoldToplevel;
});

const box = (id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id,
  name: id,
  kind: "box",
  color: "#d97813",
  x: 0,
  z: 0,
  elevation: 0,
  rotation: 0,
  width: 20,
  depth: 20,
  size: 20,
  height: 20,
  locked: false,
  hidden: false,
  ...patch,
} as WorkplaneShape);

describe("audit gp57-31: thin walls sunk deep into the plate", () => {
  it("finds a tall thin wall of which only a millimetre stands above the plate", async () => {
    for (const shown of [0.3, 1]) {
      const wall = box("wall", { width: 0.5, depth: 100, height: 200, elevation: shown - 200 });
      const { thinWalls } = await checkPrint([wall], { nozzle: 0.4 });
      expect(thinWalls?.places.length, `${shown} mm above the plate`).toBeGreaterThan(0);
      expect(thinWalls!.places[0].thinnestMm).toBeCloseTo(0.5, 2);
      expect(thinWalls!.places[0].point[1]).toBeGreaterThanOrEqual(0);
      expect(thinWalls!.places[0].point[1]).toBeLessThanOrEqual(shown);
    }
  });

  it("still says nothing of a thin tab that ends level with the plate, or a hair above it", async () => {
    for (const shown of [0, 0.04]) {
      const block = box("block", { width: 20, depth: 200, height: 220, elevation: -200 });
      const tab = box("tab", { width: 20, depth: 0.5, height: 200, x: 19, elevation: shown - 200 });
      const { thinWalls } = await checkPrint([block, tab], { nozzle: 0.4 });
      expect(thinWalls?.places, `${shown} mm above the plate`).toEqual([]);
    }
  });
});
