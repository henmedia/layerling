import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { canMergeGroup, mergedGroupBody } from "@/components/workplane/mergeGroup";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as any }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
}));
beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  kernel.runtime = runtime;
  rememberManifoldRuntime(runtime);
});

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff8800", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, locked: false, hidden: false, ...extra,
});
const grouped = async (...parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 250000)).group!;
/** The volume a closed mesh encloses, and whether every edge has a partner. */
function measured(shape: WorkplaneShape) {
  const p = shape.importedMesh!.positions;
  const edges = new Map<string, number>();
  let volume = 0;
  for (let t = 0; t < p.length; t += 9) {
    const c = [0, 3, 6].map((o) => [p[t + o], p[t + o + 1], p[t + o + 2]]);
    volume += (c[0][0] * (c[1][1] * c[2][2] - c[2][1] * c[1][2]) - c[1][0] * (c[0][1] * c[2][2] - c[2][1] * c[0][2]) + c[2][0] * (c[0][1] * c[1][2] - c[1][1] * c[0][2])) / 6;
    const keys = c.map((v) => v.map((n) => n.toFixed(3)).join());
    for (let e = 0; e < 3; e += 1) {
      const key = [keys[e], keys[(e + 1) % 3]].sort().join("|");
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return { volume: Math.abs(volume), closed: [...edges.values()].every((n) => n % 2 === 0) };
}

describe("merging a group into one body (Discussion #3139)", () => {
  it("joins the parts of a group of solids, which until then only lie in one another", async () => {
    const group = await grouped(box("a"), box("b", { x: 10 }));
    expect(canMergeGroup(group)).toBe(true);
    const body = (await mergedGroupBody(group))!;
    expect(body.groupedShapes).toBeUndefined();
    expect(body.groupOperation).toBeUndefined();
    expect(canMergeGroup(body)).toBe(false);
    expect(body.id).toBe(group.id);
    expect([body.x, body.z, body.elevation, body.width, body.depth, body.height].map((n) => +n!.toFixed(3))).toEqual([5, 0, 0, 30, 20, 20]);
    expect(measured(body).volume).toBeCloseTo(12000, 0);
    expect(measured(body).closed).toBe(true);
  });

  it("keeps the mesh of a group that was already cut", async () => {
    const group = await grouped(box("a"), box("h", { width: 10, depth: 10, hole: true }));
    const body = (await mergedGroupBody(group))!;
    expect(body.groupedShapes).toBeUndefined();
    expect(body.importedMesh).toEqual(group.importedMesh);
    expect(measured(body).volume).toBeCloseTo(6000, -1);
  });

  it("keeps the colours of the parts as paint", async () => {
    const group = { ...(await grouped(box("a"), box("b", { x: 30, color: "#0044ff" }))), multicolor: true };
    const body = (await mergedGroupBody(group))!;
    expect(body.multicolor).toBeUndefined();
    const colors = new Set([body.color, ...(body.paint ?? []).map((stroke) => stroke.color)].map((c) => c.toLowerCase()));
    expect(colors).toContain("#ff8800");
    expect(colors).toContain("#0044ff");
  });

  it("keeps a group of holes a hole", async () => {
    const group = await grouped(box("a", { hole: true }), box("b", { x: 10, hole: true }));
    const body = (await mergedGroupBody(group))!;
    expect(body.hole).toBe(true);
    expect(body.groupedShapes).toBeUndefined();
  });

  it("keeps the size of a filleted group that was resized, and no setting that would build it again", async () => {
    const group = await grouped(box("a"), box("h", { width: 10, depth: 10, hole: true }));
    const resized: WorkplaneShape = { ...group, width: group.width! * 2, edgeResizeMode: "preserve", edgeTreatments: [{ kind: "fillet", amount: 2 } as never], blendRadius: 3, cadBrep: "old" };
    const body = (await mergedGroupBody(resized))!;
    expect(body.width).toBe(resized.width);
    expect(body.importedMesh!.baseWidth).toBe(resized.width);
    expect(body.cadBrep).toBeUndefined();
    expect(body.blendRadius).toBeUndefined();
  });

  it("is not offered for a bundle or a single body", async () => {
    expect(canMergeGroup(box("a"))).toBe(false);
    expect(canMergeGroup({ ...box("a"), groupedShapes: [box("b"), box("c")], groupOperation: "bundle" })).toBe(false);
  });
});
