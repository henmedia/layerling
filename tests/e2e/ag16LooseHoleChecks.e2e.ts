import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { checkClearance, clearanceCheckShapes, looseHolesFor, withLooseHoles } from "@/lib/clearanceCheck";
import { groupedShape, visibleExportShapes } from "@/lib/editorBooleans";
import { checkLayers } from "@/lib/layerCheck";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { checkPrint } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The checks with a hole left ungrouped (Antigravity round 16, 7b): the export cuts such a hole out of the bodies it
 * reaches (#203), so the clearance, print and layer checks measure the bodies with it cut out too. A hole inside a
 * group is the group's own and cuts nothing else.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => { loaded.setup(); rememberManifoldRuntime(loaded); return loaded; });
  await kernel.runtime;
});

const box = (id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape => (
  { id, name: id, kind: "box", color: "#d97813", x: 0, z: 0, elevation: 0, rotation: 0, width: 10, depth: 10, size: 10, height: 10, locked: false, hidden: false, ...patch } as WorkplaneShape
);

/** Two cubes 0.2 mm apart, and a hole that takes the first 2 mm off the second one's near side. */
const a = box("a");
const b = box("b", { x: 10.2 });
const relief = box("relief", { hole: true, x: 6.2, width: 2, depth: 20, size: 20, height: 20, elevation: -5 });
/** A tunnel 4 mm wide and high through a 10 mm cube, from side to side, 3 mm above the plate. */
const tunnel = box("tunnel", { hole: true, width: 20, depth: 4, size: 20, height: 4, elevation: 3 });

describe("the checks with a loose hole (round 16, 7b)", () => {
  it("gives back the bodies themselves when no loose hole is there", async () => {
    const shapes = [a, b];
    const checked = await clearanceCheckShapes(shapes);
    expect(checked).toHaveLength(2);
    expect(checked[0]).toBe(a);
    expect(checked[1]).toBe(b);
  });

  it("measures the gap the export has once the hole took the near side off", async () => {
    const without = await checkClearance([a, b], { threshold: 0.3 });
    expect(without.tight.map((gap) => gap.gapMm.toFixed(2))).toEqual(["0.20"]);
    const cut = await checkClearance([a, b, relief], { threshold: 0.3 });
    expect(cut.tight).toEqual([]);
    expect(cut.overlaps).toEqual([]);
    expect(cut.fine).toHaveLength(1);
    expect(cut.fine[0].gapMm).toBeGreaterThan(2.1);
    expect(cut.fine[0].gapMm).toBeLessThan(2.3);
    // The cut body keeps its id and name.
    expect(cut.parts.map((part) => [part.id, part.name])).toEqual([["a", "a"], ["b", "b"]]);
  });

  it("finds the tunnel's ceiling as an overhang in the print check", async () => {
    const plain = await checkPrint([box("cube")], { nozzle: 0.4 });
    expect(plain.overhang.areaMm2).toBe(0);
    const drilled = await checkPrint([box("cube"), tunnel], { nozzle: 0.4 });
    expect(drilled.overhang.areaMm2).toBeGreaterThan(39);
    expect(drilled.overhang.areaMm2).toBeLessThan(41);
    expect(drilled.pieces.map((piece) => piece.ids)).toEqual([["cube"]]);
  });

  it("cuts the layers through the tunnel in the layer check", async () => {
    const plain = await checkLayers([box("cube")], { layerHeight: 0.2 });
    const drilled = await checkLayers([box("cube"), tunnel], { layerHeight: 0.2 });
    const at = (result: Awaited<ReturnType<typeof checkLayers>>, z: number) => result.layers.find((layer) => layer.bottom <= z && layer.top > z)!.areaMm2;
    expect(at(plain, 5)).toBeCloseTo(100, 1);
    expect(at(drilled, 5)).toBeCloseTo(60, 1);
    expect(at(drilled, 1)).toBeCloseTo(100, 1);
  });

  it("keeps a cut support rib a rib: no overlap with the part it holds", async () => {
    const part = box("part");
    const rib = box("rib", { supportRibFor: "part", x: 9, width: 4, size: 4 });
    const notch = box("notch", { hole: true, x: 10.5, width: 1, depth: 20, size: 20, height: 4, elevation: 8 });
    const result = await checkClearance([part, rib, notch]);
    expect(result.overlaps).toEqual([]);
    expect(result.touching).toEqual([]);
  });

  it("leaves a hole inside a group to the group", async () => {
    const group = groupedShape([box("g-body", { x: 30 }), box("g-hole", { x: 30, hole: true, width: 4, depth: 4, size: 4, height: 20, elevation: -5 })])!;
    const checked = await clearanceCheckShapes([a, b, group]);
    expect(checked[0]).toBe(a);
    expect(checked[1]).toBe(b);
    expect(checked).toHaveLength(3);
  });

  it("takes the loose holes round a selection along, those of a bundle without its bodies (PR #3187)", async () => {
    const cube = box("cube");
    const bundle = { ...groupedShape([tunnel, box("far", { x: 60 })])!, id: "bundle", name: "bundle", groupOperation: "bundle" } as WorkplaneShape;
    for (const hole of [tunnel, bundle]) {
      const source = withLooseHoles([cube], [cube, box("other", { x: 30 }), hole]);
      const print = await checkPrint(source, { nozzle: 0.4 });
      expect(print.overhang.areaMm2).toBeGreaterThan(39);
      expect(print.overhang.areaMm2).toBeLessThan(41);
      expect(print.pieces.map((piece) => piece.ids)).toEqual([["cube"]]);
      const layers = await checkLayers(source, { layerHeight: 0.2 });
      expect(layers.layers.find((layer) => layer.bottom <= 5 && layer.top > 5)!.areaMm2).toBeCloseTo(60, 1);
    }
    expect(withLooseHoles([cube], [cube, { ...tunnel, hidden: true }, { ...bundle, hidden: true }])).toEqual([cube]);
    // Chosen itself, a hole or a bundle is not taken twice.
    expect(withLooseHoles([cube, tunnel, bundle], [cube, tunnel, bundle])).toEqual([cube, tunnel, bundle]);
  });

  it("knows which bundles bring a hole along as the export takes them apart", () => {
    const bundle = (id: string, parts: WorkplaneShape[], patch: Partial<WorkplaneShape> = {}) => ({ ...groupedShape(parts)!, id, name: id, groupOperation: "bundle", ...patch }) as WorkplaneShape;
    const solid = box("solid"), hole = box("hole", { hole: true, x: 20 }), hidden = { ...hole, hidden: true };
    const cases = [
      bundle("none", [solid, box("second", { x: 20 })]), bundle("one", [solid, hole]), bundle("hidden", [solid, hidden]),
      bundle("all", [solid, box("second", { x: 20 })], { hole: true }), bundle("nested", [solid, bundle("inner", [box("deep", { x: 40 }), hole])]),
      bundle("nestedHole", [solid, bundle("inner", [box("deep", { x: 40 })], { hole: true })]), bundle("group", [solid, { ...bundle("cut", [box("deep", { x: 40 }), hole]), groupOperation: "group" }]),
    ];
    for (const plain of cases) {
      for (const shape of [plain, { ...plain, width: plain.width * 2 }]) {
        expect([shape.id, looseHolesFor([], [shape]).length > 0]).toEqual([shape.id, visibleExportShapes([shape]).visible.some((part) => part.hole)]);
      }
    }
    expect(looseHolesFor([], cases).map(({ id }) => id)).toEqual(["one", "all", "nested", "nestedHole"]);
  });
});
