import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildGroupedShapeFromSelection,
  disposeManifold,
  exportBodiesWithLooseHoles,
  paddedCutterShape,
  shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp26-04: `paddedCutterShapeBase` padded `width`, `depth`, and truthy `baseRadius`, but left
 * `topRadius` (cone) and `topWidth`/`topDepth` (pyramid) unpadded. When a cone is wider at the top
 * (`topRadius > baseRadius`, including tip-down `baseRadius === 0`) or a pyramid is wider at the top
 * (`topWidth > width` / `topDepth > depth`), extending `height` by +0.002 mm at fixed top dimensions
 * shrank the cutter inward near the top, leaving uncut skins on self-cuts and flush side walls.
 * Upright cones (`topRadius <= baseRadius`) and upright pyramids (`topWidth <= width`, `topDepth <= depth`)
 * stay bit-identical to main.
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

describe("Audit gp26-04: inverted cone and pyramid cutter top padding", () => {
  it("strictly encloses inverted and tip-down cones without leaving self-cut or flush-wall skins", async () => {
    const cases: Array<{ label: string; cone: WorkplaneShape }> = [
      {
        label: "inverted frustum",
        cone: sceneShape({ id: "ic", name: "ic", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 8, depth: 8, height: 10, baseRadius: 4, topRadius: 10 }),
      },
      {
        label: "tip-down cone (baseRadius 0)",
        cone: sceneShape({ id: "dc", name: "dc", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, baseRadius: 0, topRadius: 10 }),
      },
      {
        label: "oval inverted frustum",
        cone: sceneShape({ id: "oic", name: "oic", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 8, depth: 16, height: 10, baseRadius: 4, topRadius: 10 }),
      },
      {
        label: "wide flat tip-down cone (r1=20, h=5)",
        cone: sceneShape({ id: "wfc", name: "wfc", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 5, baseRadius: 0, topRadius: 20 }),
      },
      {
        label: "mirrored inverted frustum",
        cone: sceneShape({ id: "mic", name: "mic", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 8, depth: 8, height: 10, baseRadius: 4, topRadius: 10, mirrorY: true }),
      },
    ];

    for (const { label, cone } of cases) {
      const created: ReturnType<ManifoldToplevel["Manifold"]["cube"]>[] = [];
      try {
        const sOrig = shapeToManifoldSolid(M, cone, created);
        const sPad = shapeToManifoldSolid(M, paddedCutterShape({ ...cone, hole: true }), created);
        const diff = sOrig!.subtract(sPad!);
        created.push(diff);
        expect(diff.volume(), `${label} orig-pad`).toBeLessThan(1e-6);
      } finally {
        Array.from(new Set(created)).forEach(disposeManifold);
      }

      const selfLoose = await exportBodiesWithLooseHoles([cone, { ...cone, id: `${cone.id}-h`, hole: true }]);
      expect(selfLoose.holeCutsFailed, `${label} self cut failed`).toBe(0);
      expect(selfLoose.meshes, `${label} self cut leftover`).toHaveLength(0);
    }

    // Flush side-wall cut: a 20x20x10 box minus a tip-down cone of topRadius 10 must open the top of all 4 side walls
    // cleanly at (x=±10, z=0) and (x=0, z=±10) instead of leaving a 0.001 mm rim skin bridging the top face.
    const box20 = sceneShape({ id: "b20", name: "b20", kind: "box", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });
    const downCone = sceneShape({ id: "dc-wall", name: "dc", kind: "cone", color: "#888", hole: true, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, baseRadius: 0, topRadius: 10 });
    const res = await buildGroupedShapeFromSelection([box20, downCone], 400_000);
    expect(res.group?.importedMesh).toBeTruthy();
    const pos = res.group!.importedMesh!.positions;
    let wallRimBridge = false;
    for (let i = 0; i + 8 < pos.length; i += 9) {
      if (Math.abs(pos[i + 1] - 10) < 1e-3 && Math.abs(pos[i + 4] - 10) < 1e-3 && Math.abs(pos[i + 7] - 10) < 1e-3) {
        const minX = Math.min(pos[i], pos[i + 3], pos[i + 6]);
        const maxX = Math.max(pos[i], pos[i + 3], pos[i + 6]);
        const minZ = Math.min(pos[i + 2], pos[i + 5], pos[i + 8]);
        const maxZ = Math.max(pos[i + 2], pos[i + 5], pos[i + 8]);
        if (maxX > 9.999 && minZ < 0 && maxZ > 0 && minX > 9.5) wallRimBridge = true;
      }
    }
    expect(wallRimBridge).toBe(false);
  });

  it("strictly encloses inverted pyramids (topWidth > width or topDepth > depth)", async () => {
    const cases: Array<{ label: string; pyramid: WorkplaneShape }> = [
      {
        label: "square inverted pyramid",
        pyramid: sceneShape({ id: "ip1", name: "ip1", kind: "pyramid", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10, topWidth: 20, topDepth: 20 }),
      },
      {
        label: "mixed inverted pyramid (only topWidth wider)",
        pyramid: sceneShape({ id: "ip2", name: "ip2", kind: "pyramid", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 12, height: 10, topWidth: 20, topDepth: 6 }),
      },
      {
        label: "wide flat inverted pyramid (top=30, h=5)",
        pyramid: sceneShape({ id: "ip4", name: "ip4", kind: "pyramid", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 5, topWidth: 30, topDepth: 30 }),
      },
      {
        label: "6-sided centred inverted pyramid",
        pyramid: sceneShape({ id: "ip3", name: "ip3", kind: "pyramid", color: "#888", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10, sides: 6, topWidth: 18, topDepth: 18, pyramidCentred: true }),
      },
    ];

    for (const { label, pyramid } of cases) {
      const created: ReturnType<ManifoldToplevel["Manifold"]["cube"]>[] = [];
      try {
        const sOrig = shapeToManifoldSolid(M, pyramid, created);
        const sPad = shapeToManifoldSolid(M, paddedCutterShape({ ...pyramid, hole: true }), created);
        const diff = sOrig!.subtract(sPad!);
        created.push(diff);
        expect(diff.volume(), `${label} orig-pad`).toBeLessThan(1e-6);
      } finally {
        Array.from(new Set(created)).forEach(disposeManifold);
      }

      const selfLoose = await exportBodiesWithLooseHoles([pyramid, { ...pyramid, id: `${pyramid.id}-h`, hole: true }]);
      expect(selfLoose.holeCutsFailed, `${label} self cut failed`).toBe(0);
      expect(selfLoose.meshes, `${label} self cut leftover`).toHaveLength(0);
    }
  });

  it("keeps upright cones and upright pyramids bit-identical to main (topRadius/topWidth/topDepth untouched)", () => {
    const uprightCone = sceneShape({ id: "uc", name: "uc", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, baseRadius: 10, topRadius: 4, hole: true });
    const equalCone = sceneShape({ id: "ec", name: "ec", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, baseRadius: 10, topRadius: 10, hole: true });
    const pointedCone = sceneShape({ id: "pc", name: "pc", kind: "cone", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, baseRadius: 10, topRadius: 0, hole: true });
    expect(paddedCutterShape(uprightCone).topRadius).toBe(4);
    expect(paddedCutterShape(equalCone).topRadius).toBe(10);
    expect(paddedCutterShape(pointedCone).topRadius).toBe(0);

    const uprightPyr = sceneShape({ id: "up", name: "up", kind: "pyramid", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, topWidth: 8, topDepth: 6, hole: true });
    const paddedPyr = paddedCutterShape(uprightPyr);
    expect(paddedPyr.topWidth).toBe(8);
    expect(paddedPyr.topDepth).toBe(6);
  });
});
