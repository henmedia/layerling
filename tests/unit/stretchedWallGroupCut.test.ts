import { beforeAll, describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  buildGroupedShapeFromSelection, cutAsDrawn, groupCutsAsParts, groupOpensAsDrawn, restoreGroupedChildren, restoreGroupedChildrenForEdges, shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

/*
 * The hooks, walls and boards of the Wall System are in millimetres. A hole cut into a resized group took the group apart
 * first, and its bin came out with the walls it has at its own size: the cut took away 30 % of the body, not 1 %.
 */
// The cut loads Manifold from the app's own folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const box = (more: Partial<WorkplaneShape>) => canonicalizeShape({
  id: "box", name: "Box", kind: "box", color: "#d97706", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 10, ...more,
} as WorkplaneShape);
const asset = (id: string, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(libraryShapeAssets.find((each) => each.id === id)!, { x: 0, z: 0, elevation: 0 }), id: `${id}-1`, ...more,
} as WorkplaneShape);
const group = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 1_000_000)).group!;
const stretched = (shape: WorkplaneShape, x: number, y: number, z: number) => canonicalizeShape({
  ...shape, width: shapeWidth(shape) * x, depth: shapeDepth(shape) * z, height: shape.height * y, size: Math.max(shapeWidth(shape) * x, shapeDepth(shape) * z),
});
const volume = (shape: WorkplaneShape) => {
  const solid = shapeToManifoldSolid(runtime, shape, [])!;
  const result = solid.volume();
  solid.delete();
  return result;
};
/** A wall part with a block beside it, resized, and a hole that goes through the block alone. */
const resized = async (id: string, factors: readonly [number, number, number], hole = false) => {
  const part = asset(id, { hole });
  return stretched(await group([part, box({ id: "side", x: shapeWidth(part) / 2 + 20, hole })]), ...factors);
};
const drillFor = (shape: WorkplaneShape) => box({ id: "drill", hole: true, x: shape.x + shapeWidth(shape) / 2 - 8, z: shape.z, width: 4, depth: 4, size: 4, height: 400 });
const EVEN = [1.5, 1.5, 1.5] as const;

describe("a hole cut into a resized group with Wall-System parts", () => {
  for (const id of ["skadis", "skadisBin", "skadisCup", "skadisJoiner", "skadisEdgeJoiner", "skadisBoard"]) {
    it(`takes away no more than the hole: ${id}`, async () => {
      for (const factors of [EVEN, [0.8, 0.8, 0.8], [1.5, 1, 1.2]] as const) {
        const before = await resized(id, factors);
        const cut = await group([before, drillFor(before)]);
        expect(volume(before) - volume(cut)).toBeCloseTo(4 * 4 * 10 * factors[1], 0);
      }
    });
  }

  it("cuts as large a hole as a resized group of holes is drawn", async () => {
    const holes = await resized("skadisBin", EVEN, true);
    const plate = box({ id: "plate", x: holes.x, z: holes.z, width: shapeWidth(holes) + 10, depth: shapeDepth(holes) + 10, size: shapeWidth(holes) + 10, height: holes.height + 6, elevation: (holes.elevation ?? 0) - 3 });
    const solids = await resized("skadisBin", EVEN);
    expect((volume(plate) - volume(await group([plate, holes]))) / volume(solids)).toBeCloseTo(1, 3);
  });

  it("goes to the edge tool as the body that was cut", async () => {
    const before = await resized("skadisBin", EVEN);
    const parts = restoreGroupedChildrenForEdges(await group([before, drillFor(before)])).map((part) => part.shape);
    expect(parts.filter((part) => !part.hole).reduce((total, part) => total + volume(part), 0) / volume(before)).toBeCloseTo(1, 3);
  });

  it("knows a body that an earlier version cut with the parts opened", async () => {
    for (const id of ["skadis", "skadisBin", "skadisCup"]) {
      const before = await resized(id, EVEN);
      const cut = await group([before, drillFor(before)]);
      const former = { ...await group([...restoreGroupedChildren(before), drillFor(before)]), groupedShapes: cut.groupedShapes };
      expect(cutAsDrawn(cut, cut.groupedShapes![0]), id).toBe(true);
      expect(cutAsDrawn(stretched(cut, 1.3, 1, 0.9), cut.groupedShapes![0]), id).toBe(true);
      expect(cutAsDrawn(former, former.groupedShapes![0]), id).toBe(false);
      // Its edges keep the numbers they were saved with: the parts still go one by one.
      expect(restoreGroupedChildrenForEdges(former).map((part) => part.shape.kind)).toEqual(["skadis", "box", "box"]);
    }
  });

  it("counts a wall part the body does not show as opened, as the edge numbers of an older design were given", async () => {
    const hook = asset("skadis");
    const size = Math.max(shapeWidth(hook), shapeDepth(hook), hook.height) * 3;
    const before = stretched(await group([hook, box({ id: "block", width: size, depth: size, size, height: size, elevation: -size / 2 })]), ...EVEN);
    const cut = await group([before, drillFor(before)]);
    expect(cutAsDrawn(cut, cut.groupedShapes![0])).toBe(false);
    expect(restoreGroupedChildrenForEdges(cut).map((part) => part.shape.kind)).toEqual(["skadis", "box", "box"]);
  });

  it("leaves every other group as it was", async () => {
    const own = await group([asset("skadisBin"), box({ x: 90 })]);
    expect(groupCutsAsParts(own)).toBe(true);
    for (const id of ["tube", "roundedBox", "gear", "bearing"]) {
      for (const factors of [EVEN, [1.5, 1, 1]] as const) {
        const other = await resized(id, factors);
        expect(groupCutsAsParts(other), id).toBe(groupOpensAsDrawn(other));
      }
    }
  });
});
