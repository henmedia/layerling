import { beforeAll, describe, expect, it, vi } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { buildPartColoredMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import {
  buildGroupedShapeFromSelection, groupCutsAsParts, groupedShape, groupOpensAsDrawn, openedPartDeviation, restoreGroupedChildren, restoreGroupedChildrenForEdges, shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

/*
 * Many parts keep measures in millimetres: a tube its wall, a spring its wire, a bin its walls. A hole cut into a resized
 * group took the group apart first, and they came out as thick as at their own size: the cut took away 28 % of a tube
 * made half as large again, and 30 % of a bin, not the 1 % the hole takes.
 */
// The cut loads Manifold from the app's own folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

// Each case cuts dense bodies several times.
vi.setConfig({ testTimeout: 30_000 });

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

/** What a wall board in a resized group is measured as before the kernel is there: a plate without its slots. */
let withoutKernel: { board: WorkplaneShape; group: WorkplaneShape; deviation: number };

beforeAll(async () => {
  const board = asset("skadisBoard");
  const early = stretched(groupedShape([board, box({ x: 200 })])!, 1.5, 1.5, 1);
  withoutKernel = { board: early.groupedShapes![0], group: early, deviation: openedPartDeviation(early.groupedShapes![0], early, [1.5, 1.5, 1]) };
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
/** A part with a block beside it, resized, and a hole that goes through the block alone. */
const resized = async (id: string, factors: readonly [number, number, number], hole = false) => {
  const part = asset(id, { hole });
  return stretched(await group([part, box({ id: "side", x: shapeWidth(part) / 2 + 20, hole })]), ...factors);
};
const drillFor = (shape: WorkplaneShape) => box({ id: "drill", hole: true, x: shape.x + shapeWidth(shape) / 2 - 8, z: shape.z, width: 4, depth: 4, size: 4, height: 400 });
const EVEN = [1.5, 1.5, 1.5] as const;

describe("a hole cut into a resized group whose parts keep measures in millimetres", () => {
  for (const id of ["skadis", "skadisBin", "skadisCup", "skadisJoiner", "skadisEdgeJoiner", "skadisBoard", "tube", "washer", "spring", "screwBoss", "counterbore", "countersink", "magnetPocket", "snapFit", "windowFrame", "crescent", "planter", "patties", "dovetail", "cagedLadder", "finishingWasher", "hirth", "port", "gear", "knurl", "keyhole"]) {
    it(`takes away no more than the hole: ${id}`, async () => {
      for (const factors of [EVEN, [0.8, 0.8, 0.8], [1.5, 1, 1.2]] as const) {
        const before = await resized(id, factors);
        const cut = await group([before, drillFor(before)]);
        expect(volume(before) - volume(cut)).toBeCloseTo(4 * 4 * 10 * factors[1], 0);
      }
    }, 30_000);
  }

  it("cuts as large a hole as a resized group of holes is drawn", async () => {
    for (const id of ["skadisBin", "tube", "screwBoss", "snapFit"]) {
      const holes = await resized(id, EVEN, true);
      const around = Math.max(shapeWidth(holes), shapeDepth(holes)) + 10;
      const plate = box({ id: "plate", x: holes.x, z: holes.z, width: around, depth: around, size: around, height: holes.height + 6, elevation: (holes.elevation ?? 0) - 3 });
      expect((volume(plate) - volume(await group([plate, holes]))) / volume({ ...holes, hole: undefined }), id).toBeCloseTo(1, 2);
    }
  });

  it("goes to the edge tool as the body that was cut: evenly stretched at its own size to grow there, unevenly as its mesh", async () => {
    for (const id of ["skadisBin", "tube", "spring"]) {
      const even = await resized(id, EVEN);
      const parts = restoreGroupedChildrenForEdges(await group([even, drillFor(even)]));
      expect(parts.map((part) => part.shape.kind), id).toEqual([asset(id).kind, "box", "box"]);
      expect(parts.map((part) => part.grown?.factor), id).toEqual([1.5, 1.5, undefined]);
      const own = asset(id);
      expect([shapeWidth(parts[0].shape), shapeDepth(parts[0].shape), parts[0].shape.height].map((value) => +value.toFixed(6)), id)
        .toEqual([shapeWidth(own), shapeDepth(own), own.height].map((value) => +value.toFixed(6)));
      const solids = parts.filter((part) => !part.shape.hole).reduce((total, part) => total + volume(part.shape) * (part.grown?.factor ?? 1) ** 3, 0);
      expect(solids / volume(even), id).toBeCloseTo(1, 3);
      // Grown, a part stands where the group draws it: the foot on the plate, the middle where opening puts it.
      const { factor, offset } = parts[0].grown!;
      const place = restoreGroupedChildren(even)[0];
      expect((parts[0].shape.elevation ?? 0) * factor + offset[1], id).toBeCloseTo(place.elevation ?? 0, 6);
      expect(parts[0].shape.x * factor + offset[0], id).toBeCloseTo(place.x, 6);

      const uneven = await resized(id, [1.5, 1, 1]);
      const meshes = restoreGroupedChildrenForEdges(await group([uneven, drillFor(uneven)]));
      expect(volume(meshes[0].shape) / volume(uneven), id).toBeCloseTo(1, 3);
    }
  });

  it("grows a group in a group by both stretches", async () => {
    const inner = await resized("tube", EVEN);
    const cutOnce = stretched(await group([inner, drillFor(inner)]), 2, 2, 2);
    const parts = restoreGroupedChildrenForEdges(await group([cutOnce, box({ id: "far", hole: true, x: cutOnce.x - shapeWidth(cutOnce) / 2, width: 4, depth: 4, size: 4, height: 400 })]));
    const tube = parts.find((part) => part.shape.kind === "tube")!;
    expect(tube.grown?.factor).toBeCloseTo(3, 6);
    const drawn = restoreGroupedChildren(restoreGroupedChildren(cutOnce)[0])[0];
    for (const [axis, at] of [[0, "x"], [2, "z"]] as const) expect(tube.shape[at] * tube.grown!.factor + tube.grown!.offset[axis]).toBeCloseTo(drawn[at], 5);
    expect((tube.shape.elevation ?? 0) * tube.grown!.factor + tube.grown!.offset[1]).toBeCloseTo(drawn.elevation ?? 0, 5);
  });

  it("goes to the edge tool as it was cut with a group in the group too", async () => {
    for (const cutInside of [false, true]) {
      const tube = asset("tube");
      const side = box({ id: "side", x: shapeWidth(tube) / 2 + 20 });
      const inner = await group(cutInside ? [tube, side, drillFor(side)] : [tube, side]);
      const outer = stretched(await group([inner, box({ id: "far", x: -60 })]), ...EVEN);
      const cut = await group([outer, box({ id: "hole", hole: true, x: outer.x - shapeWidth(outer) / 2 + 8, z: outer.z, width: 4, depth: 4, size: 4, height: 400 })]);
      const part = restoreGroupedChildrenForEdges(cut).find((each) => each.shape.kind === "tube")!;
      expect(part.grown?.factor, String(cutInside)).toBeCloseTo(1.5, 6);
      expect(volume(part.shape) / volume(tube), String(cutInside)).toBeCloseTo(1, 6);
    }
  });

  it("goes to the edge tool as it was cut with a bundle in the group", async () => {
    const tube = asset("tube");
    const bundle = { ...groupedShape([tube, box({ id: "peg", hole: true, x: 30, width: 6, depth: 6, size: 6 })])!, groupOperation: "bundle" as const };
    const outer = stretched(await group([bundle, box({ id: "far", x: -60 })]), ...EVEN);
    const cut = await group([outer, box({ id: "hole", hole: true, x: outer.x - shapeWidth(outer) / 2 + 8, z: outer.z, width: 4, depth: 4, size: 4, height: 400 })]);
    const part = restoreGroupedChildrenForEdges(cut).find((each) => each.shape.kind === "tube")!;
    expect(part.grown?.factor).toBeCloseTo(1.5, 6);
    expect(volume(part.shape) / volume(tube)).toBeCloseTo(1, 6);
  });

  it("leaves the parts beside a hull, or a bundle set as a hole, their exact edges", async () => {
    const hull = { ...await group([asset("tube"), box({ id: "side", x: 20 })]), groupOperation: "hull" as const };
    const bundle = { ...groupedShape([asset("tube"), box({ id: "peg", hole: true, x: 30, width: 6, depth: 6, size: 6 })])!, groupOperation: "bundle" as const };
    const beside = async (inner: WorkplaneShape) => groupCutsAsParts(stretched(await group([inner, box({ id: "far", x: -60 })]), 1.5, 1, 1));
    expect(await beside(hull)).toBe(true);
    expect(await beside({ ...bundle, hole: true })).toBe(true);
    expect(await beside(bundle)).toBe(false);
  });

  it("measures a part anew once the kernel is there", () => {
    const { board, group: early, deviation } = withoutKernel;
    expect(deviation).toBeLessThan(0.02);
    expect(openedPartDeviation(board, early, [1.5, 1.5, 1])).toBeGreaterThan(0.02);
    expect(groupCutsAsParts(early)).toBe(false);
  });

  it("keeps the colour of a resized tube's wall round a second hole in it", async () => {
    const plug = canonicalizeShape({ ...box({ id: "plug", color: "#0000ff", width: 12, depth: 12, size: 12, height: 20 }), kind: "cylinder" });
    const tube = asset("tube", { color: "#ff0000", width: 20, depth: 20, size: 20, height: 20, bevel: 4 });
    const first = await group([plug, tube, box({ id: "one", hole: true, x: 9.5, width: 2, depth: 2, size: 2, height: 30 })]);
    const cut = await group([stretched({ ...first, multicolor: true }, 2, 2, 2), box({ id: "two", hole: true, x: -9.5, z: -9.5, width: 2, depth: 2, size: 2, height: 50 })]);
    const geometry = buildPartColoredMeshGeometry(cut.importedMesh!, cut.groupedShapes!)!;
    const [position, color] = [geometry.getAttribute("position"), geometry.getAttribute("color")];
    const inHole = (at: number) => Math.abs(at + 9.5) < 1.05;
    const walls: string[] = [];
    for (let at = 0; at < position.count; at += 3) {
      const middle = (axis: "getX" | "getY" | "getZ") => (position[axis](at) + position[axis](at + 1) + position[axis](at + 2)) / 3;
      if (inHole(middle("getX")) && inHole(middle("getZ")) && middle("getY") > 1 && middle("getY") < 39) walls.push(color.getX(at) > color.getZ(at) ? "red" : "blue");
    }
    expect(walls.length).toBeGreaterThan(3);
    expect(new Set(walls)).toEqual(new Set(["red"]));
  });

  it("marks the group it cut as drawn, and the mark goes through storing and copying", async () => {
    const before = await resized("tube", EVEN);
    const cut = await group([before, drillFor(before)]);
    const marks = (shape: WorkplaneShape) => shape.groupedShapes!.map((part) => part.cutAsDrawn);
    expect(marks(cut)).toEqual([true, undefined]);
    expect(marks(canonicalizeShape(JSON.parse(JSON.stringify(cut))))).toEqual([true, undefined]);
    expect(marks(cloneWorkplaneShapeTreeWithFreshIds(cut))).toEqual([true, undefined]);
    // Back at its own size it is cut as any group, and says so.
    const [taken] = restoreGroupedChildren(cut);
    const back = stretched(taken, 1 / 1.5, 1 / 1.5, 1 / 1.5);
    expect(marks(await group([back, drillFor(back)]))).toEqual([undefined, undefined]);
  });

  it("leaves a body that an earlier version cut with the parts opened as it is", async () => {
    for (const id of ["skadis", "skadisBin", "tube", "spring"]) {
      const before = await resized(id, EVEN);
      const cut = await group([before, drillFor(before)]);
      const former = { ...await group([...restoreGroupedChildren(before), drillFor(before)]), groupedShapes: cut.groupedShapes!.map(({ cutAsDrawn: _mark, ...part }) => part) };
      // Its edges keep the numbers they were saved with: the parts still go one by one, at the size opening gives them.
      const parts = restoreGroupedChildrenForEdges(former);
      expect(parts.map((part) => part.shape.kind), id).toEqual([asset(id).kind, "box", "box"]);
      expect(parts.some((part) => part.grown), id).toBe(false);
      expect(shapeWidth(parts[0].shape), id).toBeCloseTo(shapeWidth(asset(id)) * 1.5, 6);
    }
  });

  it("opens a group whose parts are the body it is drawn as", async () => {
    const own = await group([asset("skadisBin"), box({ x: 90 })]);
    expect(groupCutsAsParts(own)).toBe(true);
    for (const id of ["box", "cylinder", "sphere", "cone", "arrow", "thread"]) {
      const other = await resized(id, EVEN);
      expect(groupCutsAsParts(other), id).toBe(groupOpensAsDrawn(other));
    }
    // A rounding that stays round under an uneven stretch is meant, and keeps its exact edges.
    expect(groupCutsAsParts(await resized("roundedBox", [3, 1, 1]))).toBe(true);
  });
});
