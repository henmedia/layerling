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

  it("still detects the above-plate portion of a thin vertical wall crossing y = 0 without flagging a thick sunk block", async () => {
    const straddlingFin = box("fin", { width: 0.5, depth: 20, height: 10, elevation: -5 });
    const finRes = await checkPrint([straddlingFin], { nozzle: 0.4 });
    expect(finRes.thinWalls?.places.length).toBeGreaterThan(0);
    expect(finRes.thinWalls!.places[0].thinnestMm).toBeCloseTo(0.5, 2);
    expect(finRes.thinWalls!.places[0].point[1]).toBeGreaterThanOrEqual(0);
    expect(finRes.thinWalls!.places[0].id).toBe("fin");

    const thickSunk = box("sunk", { width: 10, depth: 10, height: 10, elevation: -9.9 });
    const sunkRes = await checkPrint([thickSunk], { nozzle: 0.4 });
    expect(sunkRes.thinWalls?.places).toEqual([]);
  });
});
