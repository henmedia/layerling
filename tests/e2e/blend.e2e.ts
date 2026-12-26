import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { MeshBVH } from "three-mesh-bvh";
import { buildBlendShapeFromSelection, canBlendShapes, restoreGroupedChildren, restoreGroupedChildrenForEdges, widestRadiusOfBlend } from "@/lib/editorBooleans";
import { blendStretch, defaultBlendRadius, drawnBlendRadius, widestBlendRadius } from "@/lib/blendLimits";
import { blendSolids, smoothMin } from "@/lib/blendShapes";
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

  it("keeps a side the parts share flat whatever way it looks, as when a tilted blend is built again", () => {
    const parts = [runtime.Manifold.cube([20, 20, 20]), runtime.Manifold.cylinder(20, 7, 7, 48).translate([25, 10, 0])];
    const upright = blendSolids(runtime, parts, 8, "coarse");
    for (const [x, y, z] of [[30, 0, 0], [25, 10, 40]]) {
      const tilted = blendSolids(runtime, parts.map((part) => part.rotate([x, y, z])), 8, "coarse");
      expect([tilted.status(), tilted.decompose().length, tilted.genus()]).toEqual(["NoError", 1, 0]);
      const { min, max } = tilted.rotate([0, 0, -z]).rotate([0, -y, 0]).rotate([-x, 0, 0]).boundingBox();
      // It came out of the plate by 2 mm, and of the top as well.
      expect(min[2]).toBeCloseTo(0, 3);
      expect(max[2]).toBeCloseTo(20, 3);
      expect(tilted.volume() / upright.volume()).toBeCloseTo(1, 2);
    }
  }, 60_000);

  it("keeps the shape of a blend made larger or smaller when it is built again", async () => {
    const made = await blend([cube(), body("post", "box", 10, { x: 15, height: 40 })], { radius: 4, detail: "coarse" });
    const doubled = canonicalizeShape({ ...made, width: made.width! * 2, depth: made.depth! * 2, height: made.height * 2, size: made.size * 2 });
    expect([drawnBlendRadius(made), drawnBlendRadius(doubled)]).toEqual([4, 8]);
    const again = await blend(restoreGroupedChildren(doubled), { radius: drawnBlendRadius(doubled), detail: "coarse" });
    // Eight times the fill beside the 8 times 12,000 mm³ of the parts; built again over the old 4 mm it was a quarter of that.
    const fill = (shape: WorkplaneShape, parts: number) => solidOf(shape).volume() - parts;
    expect(fill(again, 96_000) / fill(made, 12_000)).toBeCloseTo(8, 0);
    // Made longer alone it keeps its width, and squeezed one way it follows that.
    expect(blendStretch({ ...made, width: made.width! * 3 })).toBe(1);
    expect(drawnBlendRadius({ ...made, height: made.height / 2 })).toBeCloseTo(2, 6);
  }, 60_000);

  it("leaves shapes out of each other's reach as they are", async () => {
    const made = await blend([cube(), body("far", "box", 10, { x: 60 })], { radius: 5 });
    const solid = solidOf(made);
    expect(solid.decompose()).toHaveLength(2);
    expect(solid.volume()).toBeCloseTo(9000, 1);
  });

  it("fills between flat and between long parts, which are thinner than a cell of the whole", async () => {
    const plates = solidOf(await blend([body("a", "box", 200, { height: 1 }), body("b", "box", 200, { height: 1, x: 201 })], { radius: 5, detail: "coarse" }));
    expect(plates.decompose()).toHaveLength(1);
    expect(plates.genus()).toBe(0);
    expect(plates.volume()).toBeCloseTo(80_200, 0);
    const strips = solidOf(await blend([body("a", "box", 400, { depth: 4, height: 2 }), body("b", "box", 400, { depth: 4, height: 2, z: 5 })], { radius: 3 }));
    expect(strips.decompose()).toHaveLength(1);
    expect(strips.volume()).toBeCloseTo(7200, 0);
  }, 60_000);

  it("closes a gap up to half the width, at every detail, and leaves a wider one open", async () => {
    const bars = (gap: number) => [body("a", "box", 100, { depth: 10, height: 10 }), body("b", "box", 100, { depth: 10, height: 10, z: 10 + gap })];
    for (const detail of ["coarse", "medium", "fine"] as const) {
      const closed = solidOf(await blend(bars(2), { radius: 5, detail }));
      expect([closed.decompose().length, closed.genus()]).toEqual([1, 0]);
      expect(closed.volume()).toBeCloseTo(22_000, 0);
    }
    expect(solidOf(await blend(bars(2.4), { radius: 5 })).decompose()).toHaveLength(1);
    expect(solidOf(await blend(bars(2.7), { radius: 5 })).decompose()).toHaveLength(2);
  }, 60_000);

  it("makes no sponge of a wide gap, narrower than its cells can be", async () => {
    const blocks = (gap: number) => [body("a", "box", 200), body("b", "box", 200, { x: 200 + gap })];
    const closed = solidOf(await blend(blocks(0.2), { radius: 0.5, detail: "coarse" }));
    expect([closed.decompose().length, closed.genus()]).toEqual([1, 0]);
    expect(closed.volume()).toBeGreaterThan(16_007_800);
    const open = solidOf(await blend(blocks(0.4), { radius: 0.5, detail: "coarse" }));
    expect(open.decompose()).toHaveLength(2);
    open.decompose().forEach((part) => expect(part.genus()).toBe(0));
  }, 60_000);

  it("holds the width to the size of the parts", async () => {
    const balls = [[0, 0], [9, 0], [0, 9], [9, 9]].map(([x, z], index) => body(`ball${index}`, "sphere", 10, { x, z }));
    const made = await blend(balls, { radius: 40 });
    expect(made.blendRadius).toBe(10);
    expect([solidOf(made).decompose().length, solidOf(made).genus()]).toEqual([1, 0]);
    // Properties offers no more than that, also for parts that have been made larger or smaller with the blend.
    expect(widestRadiusOfBlend(made)).toBeCloseTo(10, 6);
    expect(widestRadiusOfBlend({ ...made, width: made.width! / 2, depth: made.depth! / 2, height: made.height / 2 })).toBeCloseTo(5, 6);
    expect(widestBlendRadius([body("plate", "box", 200, { height: 1 }), body("post", "cylinder", 10, { height: 40 })])).toBe(40);
  }, 60_000);

  it("comes out the same in any order", async () => {
    const parts = [ball(), body("second", "sphere", 16, { x: 20, elevation: 12 }), cube()];
    const [one, other] = [solidOf(await blend(parts, { radius: 6 })), solidOf(await blend([...parts].reverse(), { radius: 6 }))];
    expect(one.volume()).toBeCloseTo(other.volume(), 1);
    expect(smoothMin([1, 2, 1.5], 3)).toBeCloseTo(smoothMin([2, 1.5, 1], 3), 12);
    // For two it is the polynomial smooth minimum, and with the others out of reach just the smallest.
    expect(smoothMin([1, 2], 3)).toBeCloseTo(1 - (3 - 1) ** 2 / 12, 12);
    expect(smoothMin([9, 1, 4.5], 3)).toBe(1);
  }, 60_000);

  it("measures the same with a tilted part in any order, whose box reaches further than itself", () => {
    const parts = [
      runtime.Manifold.cube([12, 12, 12], true),
      runtime.Manifold.cylinder(16, 4, 4, 48).rotate([35, 20, 0]).translate([5, 3, 2]),
      runtime.Manifold.sphere(6, 48).translate([-6, 2, 3]),
    ];
    const [one, other] = [parts, [...parts].reverse()].map((solids) => blendSolids(runtime, solids, 3, "medium"));
    expect([one.status(), one.genus(), one.numTri()]).toEqual(["NoError", 0, other.numTri()]);
    expect(one.volume()).toBeCloseTo(other.volume(), 6);
  }, 60_000);

  it("comes out the same far from the middle of the plate", () => {
    const volumeAt = (x: number) => {
      const cubes = [0, 2.2, 22].map((dx) => runtime.Manifold.cube([2, 2, 2]).translate([x + dx, 0, x]));
      const solid = blendSolids(runtime, cubes, 0.5, "medium");
      expect(solid.status()).toBe("NoError");
      return [solid.decompose().length, solid.volume()];
    };
    const [[pieces, volume], [farPieces, farVolume]] = [volumeAt(0), volumeAt(262_144)];
    expect([pieces, farPieces]).toEqual([2, 2]);
    // Out there the coordinates themselves are exact to 0.03 mm only.
    expect(Math.abs(farVolume - volume)).toBeLessThan(0.5);
  }, 60_000);

  it("joins rods of three metres over half a millimetre", () => {
    const rod = () => runtime.Manifold.cube([3000, 1, 1]);
    const solid = blendSolids(runtime, [rod(), rod().translate([0, 1, 1])], 0.5, "fine");
    expect([solid.status(), solid.decompose().length, solid.genus()]).toEqual(["NoError", 1, 0]);
  }, 60_000);

  it("measures from a part only where it is near, or a hundred of them took three minutes", () => {
    const asked = vi.spyOn(MeshBVH.prototype, "closestPointToPoint");
    const row = (count: number) => {
      asked.mockClear();
      const solid = blendSolids(runtime, Array.from({ length: count }, (_, i) => runtime.Manifold.cube([4, 4, 4]).translate([i * 5, 0, 0])), 2, "coarse");
      expect(solid.status()).toBe("NoError");
      return asked.mock.calls.length;
    };
    const [few, many] = [row(6), row(24)];
    asked.mockRestore();
    // Four times the parts and four times the places between them, but not sixteen times the work.
    expect(many / few).toBeLessThan(7);
  }, 120_000);

  it("lets the worker know when the kernel ran out of memory", async () => {
    const union = vi.spyOn(runtime.Manifold, "union").mockImplementation(() => { throw new WebAssembly.RuntimeError("memory access out of bounds"); });
    await expect(buildBlendShapeFromSelection([cube(), ball()], LIMIT)).rejects.toThrow("memory access out of bounds");
    union.mockRestore();
    await expect(blend([cube(), ball()], { detail: "coarse" })).resolves.toMatchObject({ groupOperation: "blend" });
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
