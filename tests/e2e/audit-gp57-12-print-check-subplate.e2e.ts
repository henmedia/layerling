import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { checkPrint, printCheckFloating } from "@/lib/printCheck";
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

describe("GP57-12 print check thin walls clip unprinted sub-plate geometry", () => {
  it("ignores thin features strictly below the build plate (y < 0)", async () => {
    const body = box("main", { width: 20, depth: 20, height: 20, elevation: -10 });
    const subTab = box("subTab", { width: 10, depth: 0.5, height: 5, x: 14, elevation: -8 });
    const res = await checkPrint([body, subTab], { nozzle: 0.4 });
    expect(res.thinWalls?.places).toEqual([]);
    expect(printCheckFloating(res)).toEqual([]);
  });

  it("ignores thin walls on a body completely below the build plate", async () => {
    const buried = box("buried", { width: 0.5, depth: 20, height: 10, elevation: -15 });
    const res = await checkPrint([buried], { nozzle: 0.4 });
    expect(res.pieces[0]?.belowPlate).toBe(true);
    expect(res.thinWalls?.places).toEqual([]);
  });

  it("detects a thin printed wafer when a thick block is sunk so only 0.5 mm stands above y = 0", async () => {
    const sunk = box("sunk", { width: 20, depth: 20, height: 10, elevation: -9.5 });
    const res = await checkPrint([sunk], { nozzle: 0.4 });
    expect(res.thinWalls?.places.length).toBeGreaterThan(0);
    expect(res.thinWalls!.places[0].thinnestMm).toBeCloseTo(0.5, 2);
    expect(res.thinWalls!.places[0].id).toBe("sunk");
    expect(res.thinWalls!.places[0].name).toBe("sunk");
  });
});
