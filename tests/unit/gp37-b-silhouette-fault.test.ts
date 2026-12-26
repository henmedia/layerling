import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { importedMeshFootprint } from "@/components/SketchWorkspace";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { forgetManifoldRuntime, loadedManifoldRuntime, manifoldFaults } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold } from "./breakManifold";

/*
 * Audit gp37 (26.12.2026, B4.1): the outline of an imported mesh under a sketch is Manifold's. When its memory gave out the
 * outline was taken for "this mesh has none", kept as that, and the dead kernel stayed for all that came after.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
beforeEach(() => {
  forgetManifoldRuntime();
  vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
});
afterAll(() => vi.unstubAllGlobals());

/** A mushroom of two boxes: its foot is 4 wide, seen from above it is 20. */
function mushroom(): WorkplaneShape {
  const positions: number[] = [];
  const box = (half: number, low: number, high: number) => {
    const c = [[-half, low, -half], [half, low, -half], [half, low, half], [-half, low, half], [-half, high, -half], [half, high, -half], [half, high, half], [-half, high, half]];
    for (const corner of [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4]) positions.push(...c[corner]);
  };
  box(2, 0, 5);
  box(10, 5, 10);
  return {
    id: "m", name: "m", kind: "mesh", color: "#888888", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
    importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 24, sourceFormat: "stl" },
  } as WorkplaneShape;
}
const width = (shape: WorkplaneShape) => {
  const xs = [...(importedMeshFootprint(shape)?.outlineD ?? "").matchAll(/[ML] (\S+) \S+/g)].map((match) => Number(match[1]));
  return Math.max(...xs) - Math.min(...xs);
};
const freshKernel = () => vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());

describe("the outline of an imported mesh when Manifold breaks on it", () => {
  it("comes from the next kernel, and nothing more is asked of the broken one", async () => {
    const calls = breakManifold(await getManifoldRuntime(), Infinity);
    expect(width(mushroom())).toBeCloseTo(20, 2);
    expect(calls.calls).toBeGreaterThan(3);
    for (const at of [1, Math.ceil(calls.calls / 2), calls.calls]) {
      forgetManifoldRuntime();
      const broken = await getManifoldRuntime();
      const state = breakManifold(broken, at);
      const faults = manifoldFaults();
      const shape = mushroom();
      importedMeshFootprint(shape);
      expect(state.after, `broken at call ${at}`).toBe(0);
      expect(manifoldFaults(), `broken at call ${at}`).toBe(faults + 1);
      await freshKernel();
      expect(loadedManifoldRuntime()).not.toBe(broken);
      expect(width(shape), `broken at call ${at}`).toBeCloseTo(20, 2);
    }
  });

  it("is given up on after two, or each new kernel would have it drawn again for ever", async () => {
    const shape = mushroom();
    const faults = manifoldFaults();
    const seen = new Set<unknown>();
    for (let round = 0; round < 5; round += 1) {
      const runtime = await getManifoldRuntime();
      if (!seen.has(runtime)) breakManifold(runtime, 1);
      seen.add(runtime);
      // What it stands on is drawn meanwhile.
      expect(importedMeshFootprint(shape)?.outlineD).toBeTruthy();
      await freshKernel();
    }
    expect(manifoldFaults()).toBe(faults + 2);
  });
});
