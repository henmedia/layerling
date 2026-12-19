import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { checkClearance, clearanceMeshShape } from "@/lib/clearanceCheck";
import { checkPrint } from "@/lib/printCheck";
import { lidForSolid, LID_DEFAULTS } from "@/lib/lidTool";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = (await kernel.runtime) as ManifoldToplevel;
});

function boxShape(id: string, x: number, z: number, elevation: number, width: number, depth: number, height: number, rotation = 0, hole = false): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    hole,
    x,
    z,
    elevation,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation,
    locked: false,
    hidden: false,
  } as WorkplaneShape;
}

function meshObject(id: string, solid: ReturnType<ManifoldToplevel["Manifold"]["cube"]>) {
  const mesh = solid.getMesh();
  const positions: number[] = [];
  for (const index of mesh.triVerts) {
    positions.push(
      mesh.vertProperties[index * mesh.numProp],
      mesh.vertProperties[index * mesh.numProp + 1],
      mesh.vertProperties[index * mesh.numProp + 2],
    );
  }
  mesh.delete?.();
  return clearanceMeshShape(id, id, "#19c37d", positions)!;
}

function makeRotatedBoxAndHoveringPlugLid(rotation: number, gap = 0.25, lift = 0.5) {
  const created: Array<{ delete?: () => void }> = [];
  const outer = shapeToManifoldSolid(runtime, boxShape("o", 25, -15, 0, 50, 40, 25, rotation), created)!;
  const inner = shapeToManifoldSolid(runtime, boxShape("i", 25, -15, 3, 44, 34, 25, rotation, true), created)!;
  const box = outer.subtract(inner);
  const res = lidForSolid(runtime, box, { ...LID_DEFAULTS, type: "plug", gap, thickness: 2, depth: 4 });
  if ("error" in res) throw new Error(`lidForSolid failed: ${JSON.stringify(res.error)}`);
  const bb = box.boundingBox();
  const flipped = res.lid.rotate([180, 0, 0]);
  const fb = flipped.boundingBox();
  const seated = flipped.translate([
    (bb.min[0] + bb.max[0]) / 2 - (fb.min[0] + fb.max[0]) / 2,
    bb.max[1] + 2 + lift - fb.max[1],
    (bb.min[2] + bb.max[2]) / 2 - (fb.min[2] + fb.max[2]) / 2,
  ]);
  return [meshObject("body", box), meshObject("lid", seated)];
}

describe("Audit gp19-10: rotated coplanar faces in clearance and print checks", () => {
  it("measures the same gap on rotated stacked boxes as at 0 degrees (no false touching)", async () => {
    for (const rotation of [0, 15, 37, 45, 90]) {
      for (const gap of [0.2, 0.5, 1.0, 2.0]) {
        const lower = boxShape("lower", 25, -15, 10, 50, 40, 25, rotation);
        const upper = boxShape("upper", 25, -15, 10 + 25 + gap, 50, 40, 5, rotation);
        const result = await checkClearance([lower, upper], { threshold: 3, searchLength: 5, splitParts: false });
        expect(result.overlaps).toHaveLength(0);
        expect(result.touching).toHaveLength(0);
        const measured = [...result.tight, ...result.fine];
        expect(measured).toHaveLength(1);
        expect(measured[0].gapMm).toBeCloseTo(gap, 3);
      }
    }
  });

  it("still reports genuine touching when rotated stacked boxes have zero gap", async () => {
    for (const rotation of [0, 37]) {
      const lower = boxShape("lower", 25, -15, 10, 50, 40, 25, rotation);
      const upper = boxShape("upper", 25, -15, 35, 50, 40, 5, rotation);
      const result = await checkClearance([lower, upper], { threshold: 3, searchLength: 5, splitParts: false });
      expect(result.overlaps).toHaveLength(0);
      expect(result.touching).toHaveLength(1);
    }
  });

  it("measures the plug-lid play on a rotated hollow box", async () => {
    const shapes = makeRotatedBoxAndHoveringPlugLid(37, 0.25, 0.5);
    const clearance = await checkClearance(shapes, { threshold: 2, searchLength: 5, splitParts: false });
    expect(clearance.overlaps).toHaveLength(0);
    expect(clearance.touching).toHaveLength(0);
    const measured = [...clearance.tight, ...clearance.fine];
    expect(measured).toHaveLength(1);
    expect(measured[0].gapMm).toBeCloseTo(0.25, 3);
  });

  it("measures a small mesh listed first (a 6-triangle pyramid, the BVH root is a leaf)", async () => {
    for (const gap of [0, 0.2, 1]) {
      const cube = meshObject("cube", runtime.Manifold.cube([30, 10, 30], true));
      const pyramid = meshObject("pyramid", runtime.Manifold.cylinder(8, 5, 0, 4).rotate([-90, 0, 0]).translate([0, 5 + gap, 0]));
      const result = await checkClearance([pyramid, cube], { threshold: 3, searchLength: 5, splitParts: false });
      if (gap === 0) {
        expect(result.touching).toHaveLength(1);
      } else {
        const measured = [...result.tight, ...result.fine];
        expect(measured).toHaveLength(1);
        expect(measured[0].gapMm).toBeCloseTo(gap, 3);
      }
    }
  });

  it("detects a hovering rotated plug lid as floating in checkPrint", async () => {
    const shapes = makeRotatedBoxAndHoveringPlugLid(37, 0.25, 0.5);
    const printed = await checkPrint(shapes);
    expect(printed.pieces).toHaveLength(2);
    const lidPiece = printed.pieces.find((piece) => piece.ids.includes("lid"));
    expect(lidPiece?.floating).toBe(true);
  });
});
