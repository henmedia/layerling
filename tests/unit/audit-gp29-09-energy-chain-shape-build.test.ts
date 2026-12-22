import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { clearanceMeshShape } from "@/lib/clearanceCheck";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainShape, regeneratedEnergyChainShape } from "@/lib/editorEnergyChain";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp29-09: clearanceMeshShape iterated positions with `% 3` and `Array.from(positions, fn)`
 * callback, and energyChainShape allocated a boxed `number[]` per piece (~40 MB transient garbage
 * for a 71-link chain). Using 3-stride loops in clearanceMeshShape and a single reused Float64Array
 * scratch buffer in energyChainShape speeds up 71-link chain generation ~4x with Object.is-identical output.
 */

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => manifold.runtime,
}));

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
});

function refClearanceMeshShape(id: string, name: string, color: string, positions: ArrayLike<number>): WorkplaneShape | null {
  if (positions.length < 9) return null;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) {
    min[i % 3] = Math.min(min[i % 3], positions[i]);
    max[i % 3] = Math.max(max[i % 3], positions[i]);
  }
  const center = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
  const local = Array.from(positions, (value, i) => value - center[i % 3]);
  const width = Math.max(1e-3, max[0] - min[0]), height = Math.max(1e-3, max[1] - min[1]), depth = Math.max(1e-3, max[2] - min[2]);
  return {
    id, name, kind: "mesh", color,
    x: center[0], z: center[2], elevation: center[1],
    size: Math.max(width, depth), width, depth, height, rotation: 0,
    importedMesh: { positions: local, baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: Math.floor(local.length / 9), sourceFormat: "json" },
    locked: false, hidden: false,
  } as WorkplaneShape;
}

describe("Audit gp29-09: clearanceMeshShape and energyChainShape build", () => {
  it("matches reference clearanceMeshShape bit-for-bit across small meshes, typed arrays, and tail lengths", () => {
    const inputs: Array<ArrayLike<number>> = [
      [],
      [1, 2, 3, 4, 5, 6, 7, 8],
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      new Float32Array([-5.5, 2.25, -1.125, 3.5, 8.75, 4.25, -0, 2.25, 0]),
      new Float64Array([10.1, -3.2, 4.3, -2.4, 5.5, -6.6, 0.7, 0.8, 0.9, 1.1, 2.2, 3.3, 4.4, 5.5, 6.6, 7.7, 8.8, 9.9]),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    ];
    for (const input of inputs) {
      const expected = refClearanceMeshShape("id", "mesh", "#ff9a1f", input);
      const actual = clearanceMeshShape("id", "mesh", "#ff9a1f", input);
      if (expected === null) {
        expect(actual).toBeNull();
        continue;
      }
      expect(actual).not.toBeNull();
      for (const key of ["x", "z", "elevation", "width", "depth", "height", "size"] as const) {
        expect(Object.is(actual![key], expected[key]), key).toBe(true);
      }
      const ap = actual!.importedMesh!.positions, ep = expected.importedMesh!.positions;
      expect(ap.length).toBe(ep.length);
      for (let i = 0; i < ep.length; i++) {
        expect(Object.is(ap[i], ep[i]), `pos[${i}]`).toBe(true);
      }
    }
  });

  it("regenerates energy chains with independent per-part position buffers (no scratch buffer aliasing)", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 6, ends: true })!);
    const parts = chain.groupedShapes!;
    expect(parts).toHaveLength(10);
    // Every part must own its own positions array and differ from other parts (no shared scratch mutation).
    const arrays = new Set(parts.map((part) => part.importedMesh!.positions));
    expect(arrays.size).toBe(parts.length);
    const link0 = parts.find((p) => p.energyChainPart?.piece === "link")!;
    const door0 = parts.find((p) => p.energyChainPart?.piece === "door")!;
    expect(link0.importedMesh!.positions.length).toBeGreaterThan(door0.importedMesh!.positions.length);

    const again = await regeneratedEnergyChainShape(chain, normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 8, windows: true, ends: true })!);
    expect(again.groupedShapes).toHaveLength(12);
    expect(again.id).toBe(chain.id);
  }, 60000);
});
