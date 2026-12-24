import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { buildBlendShapeFromSelection, canBlendShapes, restoreGroupedChildren, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import { defaultBlendRadius } from "@/lib/blendLimits";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { groupShowsPartColors } from "@/lib/groupColors";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/** Discussion #2166: shapes that flow smoothly into each other, kept as a group that opens again. */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

const body = (id: string, kind: WorkplaneShape["kind"], size: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: id, kind, color: "#e64b3c", x: 0, z: 0, elevation: 0, rotation: 0, size, width: size, depth: size, height: size, ...over,
} as WorkplaneShape);
const LIMIT = 200_000;
const blend = async (parts: WorkplaneShape[], options: Parameters<typeof buildBlendShapeFromSelection>[2] = {}) => {
  const { group, failureNotice } = await buildBlendShapeFromSelection(parts, LIMIT, options);
  expect(failureNotice).toBe("");
  return canonicalizeShape(group!);
};
/** The blend's mesh in its own frame, which has to be closed: its volume, pieces and how much of it lies in a box. */
const solidOf = (shape: WorkplaneShape) => {
  const { positions } = shape.importedMesh!;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  expect(solid.status()).toBe("NoError");
  return solid;
};
const cube = () => body("cube", "box", 20);
const ball = (over: Partial<WorkplaneShape> = {}) => body("ball", "sphere", 22, { x: 10, elevation: 9, ...over });

describe("Blend (#2166)", () => {
  it("fills the crease between a cube and a ball, and only that", async () => {
    const plain = solidOf((await blend([cube(), ball()], { radius: 0.5 })));
    const made = await blend([cube(), ball()], { radius: 5 });
    const solid = solidOf(made);
    expect(solid.decompose()).toHaveLength(1);
    const added = solid.volume() - plain.volume();
    expect(added).toBeGreaterThan(60);
    expect(added).toBeLessThan(plain.volume() * 0.1);
    expect(made).toMatchObject({ groupOperation: "blend", blendRadius: 5, hole: false });
    // Away from the ball the cube keeps its corner: the grid has not filed it down. The ball reaches further along z.
    const { min } = solid.boundingBox();
    const corner = runtime.Manifold.cube([1, 1, 1]).translate([min[0], min[1], -10]);
    expect(solid.intersect(corner).volume()).toBeCloseTo(1, 4);
  });

  it("does not bulge out of a plane the parts share, such as the plate they stand on", async () => {
    const made = await blend([cube(), body("post", "cylinder", 14, { x: 15, height: 20 })], { radius: 8 });
    expect(made.height).toBeCloseTo(20, 4);
    expect(made.elevation).toBeCloseTo(0, 4);
    expect(solidOf(made).volume()).toBeGreaterThan(8000);
  });

  it("leaves shapes out of each other's reach as they are", async () => {
    const made = await blend([cube(), body("far", "box", 10, { x: 60 })], { radius: 5 });
    const solid = solidOf(made);
    expect(solid.decompose()).toHaveLength(2);
    expect(solid.volume()).toBeCloseTo(9000, 1);
  });

  it("cuts the holes among them afterwards, and makes a hole of holes only", async () => {
    const drill = body("drill", "cylinder", 6, { hole: true, elevation: -5, height: 60 });
    const whole = solidOf(await blend([cube(), ball()], { radius: 5 }));
    const cut = solidOf(await blend([cube(), ball(), drill], { radius: 5 }));
    expect(whole.volume() - cut.volume()).toBeGreaterThan(400);
    expect(cut.genus()).toBe(1);
    expect((await blend([{ ...cube(), hole: true }, { ...ball(), hole: true }])).hole).toBe(true);
    expect(canBlendShapes([cube(), drill])).toBe(false);
    expect((await buildBlendShapeFromSelection([cube(), drill], LIMIT)).group).toBeNull();
  });

  it("keeps its parts, and comes out the same when built again from them after saving and loading", async () => {
    const made = await blend([cube(), ball()], { radius: 4, detail: "coarse" });
    const loaded = (await importLylProject(await exportLylProject({
      projectId: "p", projectName: "Blend", createdAt: 1, modifiedAt: 2, shapes: [made], history: [editorHistoryEntry([made], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }))).shapes[0];
    expect(loaded).toMatchObject({ groupOperation: "blend", blendRadius: 4, blendDetail: "coarse" });
    const parts = restoreGroupedChildren(loaded);
    expect(parts.map((part) => part.kind)).toEqual(["box", "sphere"]);
    const again = await blend(parts, { radius: loaded.blendRadius, detail: loaded.blendDetail });
    expect(solidOf(again).volume()).toBeCloseTo(solidOf(made).volume(), 1);
    // One body: edge tools take it whole, and no part of it shows its own colour.
    expect(restoreGroupedChildrenForEdges(loaded)).toHaveLength(1);
    expect(groupShowsPartColors(loaded)).toBe(false);
  });

  it("starts with a blend that suits the smallest part, and works at every detail", async () => {
    expect(defaultBlendRadius([cube(), ball()])).toBe(5);
    expect(defaultBlendRadius([body("tiny", "box", 1)])).toBe(0.5);
    const volumes: number[] = [];
    for (const detail of ["coarse", "medium", "fine"] as const) volumes.push(solidOf(await blend([cube(), ball()], { detail })).volume());
    expect(Math.max(...volumes) / Math.min(...volumes)).toBeLessThan(1.01);
  });
});
