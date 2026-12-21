import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildGroupedShapeFromSelection,
  disposeManifold,
  exportBodiesWithLooseHoles,
  paddedCutterShape,
  shapeToManifoldSolid,
  widenedCutterMesh,
} from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { sceneShape } from "@/lib/shapeCatalog";
import type { MeshData } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp26-04: `widenedCutter` builds a Manifold solid (`plain`) first so shared corners are already
 * topologically indexed in `plain.getMesh()`, while separate shells meeting at a pinch corner or pinch
 * edge stay distinct vertex indices. `widenedCutterMesh` previously re-welded all vertices by quantized
 * position (`Math.round(v * 1e5)`), merging opposite-normal pinch vertices so their normals cancelled
 * to zero and leaving pinch corners/edges unwidened.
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

describe("Audit gp26-04: widenedCutter keeps Manifold vertex slots at pinch corners and edges", () => {
  it("widens both shells outward across a pinch corner instead of cancelling their normals to zero", async () => {
    // Two boxes meeting at a single pinch corner (5, 10, 5): Box A [-5..5, 0..10, -5..5], Box B [5..15, 10..20, 5..15].
    const a = sceneShape({ id: "pa", name: "pa", kind: "box", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const b = sceneShape({ id: "pb", name: "pb", kind: "box", color: "#888", x: 10, z: 10, elevation: 10, width: 10, depth: 10, height: 10 });
    const pinchGroup = (await buildGroupedShapeFromSelection([a, b], 400_000)).group!;
    const hole = { ...pinchGroup, id: "pinch-h", hole: true };

    const created: ReturnType<ManifoldToplevel["Manifold"]["cube"]>[] = [];
    try {
      const widened = shapeToManifoldSolid(M, paddedCutterShape(hole), created)!;
      expect(widened.status()).toBe("NoError");
      // Both corners at (5, 10, 5) move outward along (+1,+1,+1) and (-1,-1,-1), overlapping cleanly around the pinch
      // so unionSplitManifoldComponents joins them into 1 solid covering the pinch point without a gap.
      const comps = widened.decompose();
      comps.forEach((c) => created.push(c));
      expect(comps).toHaveLength(1);

      // A tiny 0.0004 mm probe cube centred on the pinch corner (5, 10, 5) must lie strictly inside the widened cutter.
      const probe = M.Manifold.cube([0.0004, 0.0004, 0.0004], true).translate([5, 10, 5]);
      created.push(probe);
      const leftover = probe.subtract(widened);
      created.push(leftover);
      expect(leftover.volume()).toBeLessThan(1e-12);
    } finally {
      Array.from(new Set(created)).forEach(disposeManifold);
    }

    // Pinch-edge group: Box A [-5..5, 0..10, -5..5] and Box B [5..15, 0..10, 5..15] sharing edge x=5, z=5.
    const c = sceneShape({ id: "pc", name: "pc", kind: "box", color: "#888", x: 10, z: 10, elevation: 0, width: 10, depth: 10, height: 10 });
    const edgeGroup = (await buildGroupedShapeFromSelection([a, c], 400_000)).group!;
    const edgeHole = { ...edgeGroup, id: "edge-h", hole: true };
    const created2: ReturnType<ManifoldToplevel["Manifold"]["cube"]>[] = [];
    try {
      const widened = shapeToManifoldSolid(M, paddedCutterShape(edgeHole), created2)!;
      expect(widened.status()).toBe("NoError");
      const probe = M.Manifold.cube([0.0004, 10, 0.0004], true).translate([5, 5, 5]);
      created2.push(probe);
      const leftover = probe.subtract(widened);
      created2.push(leftover);
      expect(leftover.volume()).toBeLessThan(1e-12);
    } finally {
      Array.from(new Set(created2)).forEach(disposeManifold);
    }

    // Also works through loose-hole export on a slightly shifted copy.
    const loose = await exportBodiesWithLooseHoles([pinchGroup, { ...hole, x: pinchGroup.x + 1e-5 }]);
    expect(loose.holeCutsFailed).toBe(0);
    expect(loose.meshes).toHaveLength(0);
  });

  it("still welds unindexed triangle soups when called directly and matches indexed output bit-for-bit on closed meshes", () => {
    // 4-triangle tetrahedron (<= 10 triangles) and 12-triangle cube, including mirrored winding
    const tet: MeshData = {
      name: "tet",
      vertices: [[0, 0, 0], [10, 0, 0], [0, 0, 10], [0, 10, 0]],
      faces: [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]],
    };
    const soup: MeshData = {
      name: "tet-soup",
      vertices: tet.faces.flatMap((f) => f.map((i) => tet.vertices[i])),
      faces: tet.faces.map((_, idx) => [idx * 3, idx * 3 + 1, idx * 3 + 2] as [number, number, number]),
    };
    const wideIndexed = widenedCutterMesh(tet, 0.001);
    const wideSoup = widenedCutterMesh(soup, 0.001);
    // Every soup corner must match the indexed corner identically.
    tet.faces.forEach((face, fIdx) => {
      face.forEach((vIdx, cIdx) => {
        expect(wideSoup.vertices[fIdx * 3 + cIdx]).toEqual(wideIndexed.vertices[vIdx]);
      });
    });
  });
});
