// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { separateMeshParts } from "@/lib/separatedParts";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as unknown as ManifoldToplevel }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
}));
beforeAll(async () => {
  const { default: loadManifold } = await import("manifold-3d");
  kernel.runtime = await loadManifold();
  kernel.runtime.setup();
});

const LIMIT = 200_000;
const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
const box = (id: string, x: number, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(boxAsset, { x, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 }), id, ...more });
const drill = (x: number) => withHoleMode(box(`drill${x}`, x, { width: 5, depth: 5, height: 40, elevation: -10 }), true);
const grouped = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, LIMIT)).group!;
/** Grouped, and Multicolor switched on, as one does it to see the parts' own colours. */
const colored = async (parts: WorkplaneShape[]) => ({ ...(await grouped(parts)), multicolor: true });
const byX = (parts: WorkplaneShape[]) => [...parts].sort((a, b) => a.x - b.x);

describe("gp34-80: Separate parts", () => {
  it("gp34-80 each piece of a drilled Multicolor group keeps the colour it was shown in", async () => {
    const group = await colored([box("red", 0, { color: "#ff0000" }), box("blue", 40, { color: "#0000ff" }), drill(0)]);
    expect(byX(separateMeshParts(group)).map((part) => part.color.toLowerCase())).toEqual(["#ff0000", "#0000ff"]);
  });

  it("gp34-80 also when the group was turned, stretched and moved afterwards", async () => {
    const group = await colored([box("red", 0, { color: "#ff0000" }), box("blue", 40, { color: "#0000ff" }), drill(40)]);
    const parts = byX(separateMeshParts(canonicalizeShape({ ...group, x: 70, z: -20, width: group.width! * 2, rotation: 30 })));
    expect(parts.map((part) => part.color.toLowerCase())).toEqual(["#ff0000", "#0000ff"]);
  });

  it("gp34-80 a piece made of two colours takes the group's own, and a group told to show one colour keeps it", async () => {
    const group = await colored([box("red", 0, { color: "#ff0000" }), box("blue", 15, { color: "#0000ff" }), box("green", 60, { color: "#00ff00" }), drill(0)]);
    expect(byX(separateMeshParts({ ...group, color: "#123456" })).map((part) => part.color.toLowerCase())).toEqual(["#123456", "#00ff00"]);
    expect(separateMeshParts({ ...group, color: "#123456", multicolor: false }).map((part) => part.color)).toEqual(["#123456", "#123456"]);
  });

  it("gp34-80 one colour written in capitals and in small letters is one colour", async () => {
    const group = await colored([box("red", 0, { color: "#ff0000" }), box("RED", 15, { color: "#FF0000" }), box("blue", 60, { color: "#0000ff" }), drill(0)]);
    // Set past the shapes' own tidying, as an older design or the bridge may hold it.
    const mixed = { ...group, color: "#123456", groupedShapes: group.groupedShapes!.map((part) => (part.id.includes("RED") || Math.abs(part.x - group.groupedShapes![0].x) === 15 ? { ...part, color: "#FF0000" } : part)) };
    expect(byX(separateMeshParts(mixed)).map((part) => part.color.toLowerCase())).toEqual(["#ff0000", "#0000ff"]);
  });

  it("gp34-80 pieces keep the material look and stay see-through, and a plain body's gain neither", async () => {
    const group = await grouped([box("a", 0), box("b", 40), drill(0)]);
    for (const part of separateMeshParts({ ...group, finish: "wood", transparent: true } as WorkplaneShape)) expect(part).toMatchObject({ finish: "wood", transparent: true });
    for (const part of separateMeshParts(group)) {
      expect(part.finish).toBeUndefined();
      expect(part.transparent).toBeUndefined();
    }
  });
});
