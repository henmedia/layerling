import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { MeshBVH } from "three-mesh-bvh";
import { buildBlendShapeFromSelection, canBlendShapes, restoreGroupedChildren, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import { defaultBlendRadius } from "@/lib/blendLimits";
import { blendSolids, smoothMin } from "@/lib/blendShapes";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { groupShowsPartColors } from "@/lib/groupColors";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { BLEND_LIMIT, ball, blend, body, cube, initBlendRuntime, solidOf } from "./helpers/blendHarness";

/** Discussion #2166: second half of blend.e2e.ts so CI runs both halves in parallel. */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await initBlendRuntime(kernel);
});

describe("Blend (#2166) - order, scaling, holes, and roundtrip", () => {
  it("comes out the same in any order", async () => {
    const parts = [ball(), body("second", "sphere", 16, { x: 20, elevation: 12 }), cube()];
    const [one, other] = [solidOf(runtime, await blend(parts, { radius: 6 })), solidOf(runtime, await blend([...parts].reverse(), { radius: 6 }))];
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
    await expect(buildBlendShapeFromSelection([cube(), ball()], BLEND_LIMIT)).rejects.toThrow("memory access out of bounds");
    union.mockRestore();
    await expect(blend([cube(), ball()], { detail: "coarse" })).resolves.toMatchObject({ groupOperation: "blend" });
  });

  it("cuts the holes among them afterwards, and makes a hole of holes only", async () => {
    const drill = body("drill", "cylinder", 6, { hole: true, elevation: -5, height: 60 });
    const whole = solidOf(runtime, await blend([cube(), ball()], { radius: 5 }));
    const cut = solidOf(runtime, await blend([cube(), ball(), drill], { radius: 5 }));
    expect(whole.volume() - cut.volume()).toBeGreaterThan(400);
    expect(cut.genus()).toBe(1);
    expect((await blend([{ ...cube(), hole: true }, { ...ball(), hole: true }])).hole).toBe(true);
    expect(canBlendShapes([cube(), drill])).toBe(false);
    expect((await buildBlendShapeFromSelection([cube(), drill], BLEND_LIMIT)).group).toBeNull();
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
    expect(solidOf(runtime, again).volume()).toBeCloseTo(solidOf(runtime, made).volume(), 1);
    // One body: edge tools take it whole, and no part of it shows its own colour.
    expect(restoreGroupedChildrenForEdges(loaded)).toHaveLength(1);
    expect(groupShowsPartColors(loaded)).toBe(false);
  });

  it("starts with a blend that suits the smallest part, and works at every detail", async () => {
    expect(defaultBlendRadius([cube(), ball()])).toBe(5);
    expect(defaultBlendRadius([body("tiny", "box", 1)])).toBe(0.5);
    const volumes: number[] = [];
    for (const detail of ["coarse", "medium", "fine"] as const) volumes.push(solidOf(runtime, await blend([cube(), ball()], { detail })).volume());
    expect(Math.max(...volumes) / Math.min(...volumes)).toBeLessThan(1.01);
  });
});
