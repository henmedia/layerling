import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { buildGroupedShapeFromSelection, exportBodiesWithLooseHoles, splitShapeIfCrossed, splitShapeIntoHeightBands } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
});

function makeBox(id: string, x: number, z: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x,
    z,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 20,
    size: 20,
    rotation: 0,
    ...extra,
  };
}

describe("audit gp4-11: editorBooleans Manifold kernel paths", () => {
  it("cuts multiple solids with a shared loose hole cleanly", async () => {
    const solidA = makeBox("solid-a", -12, 0);
    const solidB = makeBox("solid-b", 12, 0);
    const sharedHole = makeBox("hole-1", 0, 0, { hole: true, width: 32, depth: 8, height: 30, elevation: -5 });
    const result = await exportBodiesWithLooseHoles([solidA, solidB, sharedHole]);
    expect(result.holeCutsFailed).toBe(0);
    expect(result.solids).toHaveLength(2);
    expect(result.cut).toEqual([true, true]);
    expect(result.meshes[0].faces.length).toBeGreaterThan(12);
    expect(result.meshes[1].faces.length).toBeGreaterThan(12);
  });

  it("splits a shape and cuts height bands with single normalization", async () => {
    const box = makeBox("box-1", 0, 0);
    const split = await splitShapeIfCrossed(box, { axis: "x", normal: [1, 0, 0], position: 0 });
    expect("parts" in split && split.parts?.length).toBe(2);
    const bands = await splitShapeIntoHeightBands(box, { startColor: "#ff0000", changes: [{ height: 10, color: "#00ff00" }] });
    expect(bands).toHaveLength(2);
  });

  it("cuts a grouped solid with a hole via Manifold cleanly", async () => {
    const solid = makeBox("solid-1", 0, 0);
    const hole = makeBox("hole-1", 0, 0, { hole: true, width: 8, depth: 8, height: 30, elevation: -5 });
    const built = await buildGroupedShapeFromSelection([solid, hole], 100_000);
    expect(built.group).not.toBeNull();
    expect(built.group?.importedMesh?.triangleCount).toBeGreaterThan(12);
  });
});
