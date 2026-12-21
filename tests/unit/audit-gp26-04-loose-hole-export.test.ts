import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  exportBodiesWithLooseHoles,
  type ExportScopedShape,
} from "@/lib/editorBooleans";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp26-04: `exportBodiesWithLooseHoles` previously ran `cutterMeshData` (`widenedCutter`) upfront
 * on every loose hole even when it overlapped no solid (or only solids in its own bundle scope), and then
 * disposed `wide.solid` only to rebuild a third Manifold from `wide.data` in `cutterManifold`.
 * Pre-filtering wall-widened holes by conservative vertex AABB + bundle scope skips all Manifold work for
 * non-overlapping loose holes, and reusing `wide.solid` avoids the redundant third Manifold build.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let M: ManifoldToplevel;

beforeAll(async () => {
  M = await manifoldModule();
  M.setup();
  rememberManifoldRuntime(M);
  kernel.runtime = Promise.resolve(M);
});

function makeBox(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 10,
    size: 20,
    rotation: 0,
    color: "#3b82f6",
    ...overrides,
  } as WorkplaneShape;
}

function makeImportedMesh(
  id: string,
  positions: number[],
  baseWidth: number,
  baseHeight: number,
  baseDepth: number,
  overrides: Partial<WorkplaneShape> = {},
): WorkplaneShape {
  return {
    id,
    kind: "mesh",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    width: baseWidth,
    depth: baseDepth,
    height: baseHeight,
    size: Math.max(baseWidth, baseDepth),
    rotation: 0,
    color: "#ef4444",
    importedMesh: {
      format: "stl",
      sourceName: `${id}.stl`,
      positions,
      triangleCount: Math.floor(positions.length / 9),
      baseWidth,
      baseHeight,
      baseDepth,
    },
    ...overrides,
  } as WorkplaneShape;
}

/** Closed concave L-prism spanning x,z in [-10, 10], y in [0, 10] (area = 256 mm^2, vol = 2560 mm^3). */
function concaveLPositions(): number[] {
  const pts: [number, number][] = [
    [-10, -10], [-2, -10], [10, -10], [10, -2], [-2, -2], [-2, 10], [-10, 10], [-10, -2],
  ];
  const out: number[] = [];
  const addRect = (x0: number, x1: number, z0: number, z1: number, y: number, up: boolean) => {
    const a: [number, number, number] = [x0, y, z0];
    const b: [number, number, number] = [x0, y, z1];
    const c: [number, number, number] = [x1, y, z1];
    const d: [number, number, number] = [x1, y, z0];
    if (up) out.push(...a, ...b, ...c, ...a, ...c, ...d);
    else out.push(...a, ...c, ...b, ...a, ...d, ...c);
  };
  addRect(-10, -2, -10, -2, 10, true);
  addRect(-2, 10, -10, -2, 10, true);
  addRect(-10, -2, -2, 10, 10, true);
  addRect(-10, -2, -10, -2, 0, false);
  addRect(-2, 10, -10, -2, 0, false);
  addRect(-10, -2, -2, 10, 0, false);
  for (let i = 0; i < pts.length; i += 1) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const a: [number, number, number] = [x0, 0, z0];
    const b: [number, number, number] = [x1, 0, z1];
    const c: [number, number, number] = [x1, 10, z1];
    const d: [number, number, number] = [x0, 10, z0];
    out.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  return out;
}

/** Closed 8-triangle concave bipyramid (<= 10 triangles). */
function concave8TriPositions(): number[] {
  const ring: [number, number, number][] = [
    [-6, 5, -6],
    [0, 5, 6],
    [0, 5, 0],
    [6, 5, -6],
  ];
  const top: [number, number, number] = [0, 10, 0];
  const bot: [number, number, number] = [0, 0, 0];
  const out: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const p = ring[i];
    const q = ring[(i + 1) % 4];
    out.push(...p, ...q, ...top);
    out.push(...q, ...p, ...bot);
  }
  return out;
}

describe("Audit gp26-04: exportBodiesWithLooseHoles wall-widened cutter pre-filter and solid reuse", () => {
  it("skips widening non-overlapping and same-bundle-only concave loose holes", async () => {
    const lPos = concaveLPositions();
    const spy = vi.spyOn(M.Manifold, "ofMesh");
    try {
      // 1. Far-away concave loose hole: zero Manifold builds.
      const solid = makeBox("s1", { width: 20, depth: 20, height: 10 });
      const farHole = makeImportedMesh("h-far", lPos, 20, 10, 20, { x: 80, hole: true });
      const resFar = await exportBodiesWithLooseHoles([solid, farHole]);
      expect(resFar.cut).toEqual([false]);
      expect(resFar.holeCutsFailed).toBe(0);
      expect(spy).toHaveBeenCalledTimes(0);

      // 2. Concave loose hole overlapping only its own bundle scope: zero Manifold builds.
      const ownSolid: ExportScopedShape = { ...makeBox("s-own", { width: 24, depth: 24, height: 10 }), exportBundleScope: "bundle-1" };
      const ownHole: ExportScopedShape = { ...makeImportedMesh("h-own", lPos, 20, 10, 20, { hole: true }), exportBundleScope: "bundle-1" };
      const resOwn = await exportBodiesWithLooseHoles([ownSolid, ownHole]);
      expect(resOwn.cut).toEqual([false]);
      expect(resOwn.holeCutsFailed).toBe(0);
      expect(spy).toHaveBeenCalledTimes(0);
    } finally {
      spy.mockRestore();
    }
  });

  it("reuses the widened Manifold solid instead of rebuilding a third Manifold when cutting", async () => {
    const lPos = concaveLPositions();
    const spy = vi.spyOn(M.Manifold, "ofMesh");
    try {
      // Single solid + single overlapping concave hole: plain + wide + body = 3 calls (not 4).
      const solid = makeBox("s1", { width: 30, depth: 30, height: 10 });
      const hole = makeImportedMesh("h1", lPos, 20, 10, 20, { hole: true });
      const res1 = await exportBodiesWithLooseHoles([solid, hole]);
      expect(res1.cut).toEqual([true]);
      expect(res1.holeCutsFailed).toBe(0);
      expect(Math.abs(closedMeshVolume(res1.meshes[0].vertices, res1.meshes[0].faces))).toBeCloseTo(9000 - 2560, 0);
      expect(spy).toHaveBeenCalledTimes(3);

      // Two overlapping solids + one distant solid sharing the same hole: plain + wide + body1 + body2 = 4 calls.
      spy.mockClear();
      const sA = makeBox("sA", { x: -8, width: 14, depth: 24, height: 10 });
      const sB = makeBox("sB", { x: 8, width: 14, depth: 24, height: 10 });
      const sFar = makeBox("sFar", { x: 100, width: 10, depth: 10, height: 10 });
      const res2 = await exportBodiesWithLooseHoles([sA, sB, sFar, hole]);
      expect(res2.cut).toEqual([true, true, false]);
      expect(res2.holeCutsFailed).toBe(0);
      expect(spy).toHaveBeenCalledTimes(4);
    } finally {
      spy.mockRestore();
    }
  });

  it("preserves exact cut results for small (<=10 tri), mirrored, near-boundary, flush-copy, and cross-bundle holes", async () => {
    const lPos = concaveLPositions();
    const small8Pos = concave8TriPositions();

    // Small <=10 tri concave hole
    const smallRes = await exportBodiesWithLooseHoles([
      makeBox("s-small", { width: 20, depth: 20, height: 10 }),
      makeImportedMesh("h-small", small8Pos, 12, 10, 12, { hole: true }),
    ]);
    expect(smallRes.cut).toEqual([true]);
    expect(smallRes.holeCutsFailed).toBe(0);
    expect(Math.abs(closedMeshVolume(smallRes.meshes[0].vertices, smallRes.meshes[0].faces))).toBeLessThan(4000 - 100);

    // Mirrored + rotated concave hole
    const mirRes = await exportBodiesWithLooseHoles([
      makeBox("s-mir", { width: 30, depth: 30, height: 10 }),
      makeImportedMesh("h-mir", lPos, 20, 10, 20, { hole: true, mirrorX: true, mirrorY: true, mirrorZ: true, rotation: 27 }),
    ]);
    expect(mirRes.cut).toEqual([true]);
    expect(mirRes.holeCutsFailed).toBe(0);
    expect(Math.abs(closedMeshVolume(mirRes.meshes[0].vertices, mirRes.meshes[0].faces))).toBeCloseTo(9000 - 2560, 0);

    // Flush-copy #2904 concave hole consumes its own copy cleanly
    const flushRes = await exportBodiesWithLooseHoles([
      makeImportedMesh("s-copy", lPos, 20, 10, 20),
      makeImportedMesh("h-copy", lPos, 20, 10, 20, { hole: true }),
    ]);
    expect(flushRes.solids).toHaveLength(0);
    expect(flushRes.holeCutsFailed).toBe(0);

    // Near-miss (0.005 mm gap, inside rough margin but outside -1e-4 cut threshold) stays untouched cleanly
    const nearMiss = await exportBodiesWithLooseHoles([
      makeBox("s-nm", { x: 0, width: 20, depth: 20, height: 10 }),
      makeImportedMesh("h-nm", lPos, 20, 10, 20, { x: 20.005, hole: true }),
    ]);
    expect(nearMiss.cut).toEqual([false]);
    expect(nearMiss.holeCutsFailed).toBe(0);

    // Just-touching (0.0005 mm gap, bridged by CUTTER_LATERAL_PADDING = 0.001) still cuts
    const justTouch = await exportBodiesWithLooseHoles([
      makeBox("s-jt", { x: 0, width: 20, depth: 20, height: 10 }),
      makeImportedMesh("h-jt", lPos, 20, 10, 20, { x: 20.0005, hole: true }),
    ]);
    expect(justTouch.cut).toEqual([true]);
    expect(justTouch.holeCutsFailed).toBe(0);

    // Cross-bundle hole skips its own bundle solid and cuts the other bundle's solid
    const bundleRes = await exportBodiesWithLooseHoles([
      { ...makeBox("s-b1", { width: 24, depth: 24, height: 10 }), exportBundleScope: "b1" } as ExportScopedShape,
      { ...makeBox("s-b2", { x: 4, width: 24, depth: 24, height: 10 }), exportBundleScope: "b2" } as ExportScopedShape,
      { ...makeImportedMesh("h-b1", lPos, 20, 10, 20, { hole: true }), exportBundleScope: "b1" } as ExportScopedShape,
    ]);
    expect(bundleRes.cut).toEqual([false, true]);
    expect(bundleRes.holeCutsFailed).toBe(0);
  });
});
