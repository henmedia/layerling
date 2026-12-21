import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildGroupedShapeFromSelection,
  disposeManifold,
  exportBodiesWithLooseHoles,
  paddedCutterShape,
  shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import { clearUnplacedMeshCache, meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { sceneShape } from "@/lib/shapeCatalog";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp26-04: A partial torus cross-section (`torusAngle <= 180`) builds only the lower
 * `(1 - cos(angle / 2)) / 2 <= 0.5` share of `shape.height`. Mutating `height += 0.002` and
 * `elevation -= 0.001` in `paddedCutterShapeBase` shifted its top face downward by up to 0.001 mm
 * (0.000924 mm at 45°, 0.000707 mm at 90°, 0 mm at 180°), leaving a solid top skin over flush cuts.
 * Routing `torusAngle <= 180` through `wallWidenedCutters` (`widensEvenlyWhenScaled` -> `false`)
 * offsets the flat top upward and both curved bottom walls outward, while leaving full and > 180°
 * tori bit-identical.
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

function boundsY(mesh: MeshData) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of mesh.vertices) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minY, maxY };
}

function hasHorizontalRingSkin(positions: ArrayLike<number>, yVal: number, rMin: number, rMax: number): boolean {
  for (let i = 0; i + 8 < positions.length; i += 9) {
    if (
      Math.abs(positions[i + 1] - yVal) < 1e-3
      && Math.abs(positions[i + 4] - yVal) < 1e-3
      && Math.abs(positions[i + 7] - yVal) < 1e-3
    ) {
      const cx = (positions[i] + positions[i + 3] + positions[i + 6]) / 3;
      const cz = (positions[i + 2] + positions[i + 5] + positions[i + 8]) / 3;
      const r = Math.hypot(cx, cz);
      if (r > rMin && r < rMax) return true;
    }
  }
  return false;
}

describe("Audit gp26-04: partial torus (torusAngle <= 180) cutter padding", () => {
  it("pads torusAngle <= 180 symmetrically along local Y without leaving a top skin on flush cuts", async () => {
    for (const angle of [45, 90, 120, 180]) {
      clearUnplacedMeshCache();
      const torus = sceneShape({
        id: `t-${angle}`,
        name: `Torus ${angle}`,
        kind: "torus",
        color: "#888888",
        x: 0,
        z: 0,
        elevation: 0,
        width: 24,
        depth: 24,
        height: 8,
        torusAngle: angle,
      });
      const origY = boundsY(meshForShape(torus));
      const created: ReturnType<ManifoldToplevel["Manifold"]["cube"]>[] = [];
      try {
        const sOrig = shapeToManifoldSolid(M, torus, created);
        const sPad = shapeToManifoldSolid(M, paddedCutterShape({ ...torus, hole: true }), created);
        expect(sPad?.status(), `angle ${angle} status`).toBe("NoError");
        const bb = sPad!.boundingBox();
        expect(bb.min[1], `angle ${angle} minY`).toBeLessThan(origY.minY - 0.0001);
        expect(bb.max[1], `angle ${angle} maxY`).toBeGreaterThan(origY.maxY + 0.0001);
        const diff = sOrig!.subtract(sPad!);
        created.push(diff);
        expect(diff.volume(), `angle ${angle} orig-pad leftover`).toBeLessThan(1e-6);
      } finally {
        Array.from(new Set(created)).forEach(disposeManifold);
      }
    }

    // Flush host cut at torusAngle = 90: previously left a 0.000707 mm solid top skin covering the ring channel.
    clearUnplacedMeshCache();
    const t90 = sceneShape({
      id: "t90",
      name: "Torus90",
      kind: "torus",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      width: 24,
      depth: 24,
      height: 8,
      torusAngle: 90,
    });
    const y90 = boundsY(meshForShape(t90));
    const host = sceneShape({
      id: "host90",
      name: "Host90",
      kind: "box",
      color: "#cccccc",
      x: 0,
      z: 0,
      elevation: y90.minY,
      width: 40,
      depth: 40,
      height: y90.maxY - y90.minY,
    });

    const grouped = await buildGroupedShapeFromSelection([host, { ...t90, id: "t90-h", hole: true }], 400_000);
    expect(grouped.group?.importedMesh).toBeTruthy();
    const pos = grouped.group!.importedMesh!.positions;
    const stats = analyzeTriangleSoup(Array.from(pos));
    expect(stats.boundaryEdges).toBe(0);
    expect(stats.nonManifoldEdges).toBe(0);
    expect(stats.degenerateTriangles).toBe(0);
    expect(hasHorizontalRingSkin(pos, y90.maxY, 7.5, 10.5)).toBe(false);

    // Self-subtraction also removes the partial torus completely (no inner-ring skin left behind).
    const selfLoose = await exportBodiesWithLooseHoles([t90, { ...t90, id: "t90-self", hole: true }]);
    expect(selfLoose.holeCutsFailed).toBe(0);
    expect(selfLoose.meshes).toHaveLength(0);

    // Hollow and partial-ring torusAngle <= 180 also cancel themselves cleanly without leaving skins.
    const tHollow = sceneShape({
      id: "t90-hollow",
      name: "Torus90Hollow",
      kind: "torus",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      width: 24,
      depth: 24,
      height: 8,
      torusAngle: 120,
      torusRingAngle: 180,
      torusHollow: true,
      torusWall: 1.5,
    });
    const hollowSelf = await exportBodiesWithLooseHoles([tHollow, { ...tHollow, id: "t90-hollow-h", hole: true }]);
    expect(hollowSelf.holeCutsFailed).toBe(0);
    expect(hollowSelf.meshes).toHaveLength(0);
  });

  it("routes full and > 180 deg tori through wall-widening without leaving flush-copy skins (gp27-03)", async () => {
    for (const angle of [undefined, 270, 360]) {
      clearUnplacedMeshCache();
      const torus = sceneShape({
        id: `t-full-${angle ?? "def"}`,
        name: "FullTorus",
        kind: "torus",
        color: "#888888",
        x: 0,
        z: 0,
        elevation: 0,
        width: 24,
        depth: 24,
        height: 8,
        ...(angle !== undefined ? { torusAngle: angle } : {}),
      }) as WorkplaneShape;
      const padded = paddedCutterShape({ ...torus, hole: true });
      expect(padded.height).toBeCloseTo(8.002, 6);
      expect(padded.elevation).toBeCloseTo(-0.001, 6);
      expect(padded.width).toBeCloseTo(24, 6);
      // Verify valid widened Manifold solid encloses the original cleanly.
      const created: ReturnType<ManifoldToplevel["Manifold"]["cube"]>[] = [];
      try {
        const sOrig = shapeToManifoldSolid(M, torus, created);
        const solid = shapeToManifoldSolid(M, padded, created);
        expect(solid?.status()).toBe("NoError");
        const diff = sOrig!.subtract(solid!);
        created.push(diff);
        expect(diff.volume()).toBeLessThan(1e-6);
      } finally {
        Array.from(new Set(created)).forEach(disposeManifold);
      }
      const selfLoose = await exportBodiesWithLooseHoles([torus, { ...torus, id: `t-full-${angle ?? "def"}-h`, hole: true }]);
      expect(selfLoose.holeCutsFailed).toBe(0);
      expect(selfLoose.meshes).toHaveLength(0);
    }
  });
});
