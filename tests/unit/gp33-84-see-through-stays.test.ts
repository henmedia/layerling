// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { groupChildAppearance, shapeMaterialSignature, sharedShapeMaterial } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, buildHullShapeFromSelection, buildIntersectionShapeFromSelection, groupedShape, restoreGroupedChildren, splitShapesByPlane } from "@/lib/editorBooleans";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { nextSelectionTransparency, rebuiltGroupTransparency, transparencySetting } from "@/lib/selectionTransparency";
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
const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;
const body = (id: string, x: number, more: Partial<WorkplaneShape> = {}, kind = "box") =>
  canonicalizeShape({ ...makeShapeFromAsset(asset(kind), { x, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 }), id, name: id, ...more });
const clear = { transparent: true } as const;
const hole = (id: string, x: number, more: Partial<WorkplaneShape> = {}) => withHoleMode(body(id, x, { width: 6, depth: 6, height: 60, elevation: -10, ...more }, "cylinder"), true);
const group = async (parts: WorkplaneShape[]) => {
  const { group: made } = await buildGroupedShapeFromSelection(parts, LIMIT);
  expect(made).not.toBeNull();
  return canonicalizeShape({ ...made!, groupOperation: "group" });
};

describe("gp33-84: a see-through body stays see-through", () => {
  it("gp33-84 with a hole cut into it, and says so over the AI bridge", async () => {
    const cut = await group([body("a", 0, clear), hole("h", 0)]);
    expect(cut.importedMesh).toBeTruthy();
    expect(cut.transparent).toBe(true);
    expect(sharedShapeMaterial(cut).transparent).toBe(true);
    expect((mcpShapeSummary(cut) as { transparent?: boolean }).transparent).toBe(true);
    // A second hole into the result, and a box cut by a box.
    expect((await group([cut, hole("h2", 5)])).transparent).toBe(true);
    expect((await group([body("a", 0, clear), withHoleMode(body("b", 10), true)])).transparent).toBe(true);
  });

  it("gp33-84 grouped, only when every solid is: a hole's own look never counts", async () => {
    expect((await group([body("a", 0, clear), body("b", 15, clear)])).transparent).toBe(true);
    expect((await group([body("a", 0, clear), body("b", 15)])).transparent).toBeUndefined();
    expect((await group([body("a", 0, clear), body("b", 15), hole("h", 0)])).transparent).toBeUndefined();
    expect((await group([body("a", 0), { ...hole("h", 0), transparent: true }])).transparent).toBeUndefined();
    expect((await group([hole("h", 0, clear), hole("h2", 5, clear)])).transparent).toBeUndefined();
  });

  it("gp33-84 a group in a group counts as it is drawn", async () => {
    const inner = await group([body("a", 0, clear), body("b", 15, clear)]);
    expect((await group([inner, hole("h", 0)])).transparent).toBe(true);
    // Saved before: no setting of its own, drawn see-through as its parts are.
    expect((await group([{ ...inner, transparent: undefined }, hole("h", 0)])).transparent).toBe(true);
    // Told to be opaque, and a cut body saved opaque.
    expect((await group([{ ...inner, transparent: false }, hole("h", 0)])).transparent).toBeUndefined();
    const savedCut = { ...(await group([body("a", 0, clear), hole("h", 0)])), transparent: undefined };
    expect((await group([savedCut, hole("h2", 5)])).transparent).toBeUndefined();
  });

  it("gp33-84 a bundle and a group with its parts' own looks are left to their parts", async () => {
    const bundle = canonicalizeShape({ ...groupedShape([body("a", 0, clear), body("b", 15, clear)])!, groupOperation: "bundle" });
    expect(bundle.transparent).toBeUndefined();
    expect((await group([bundle, hole("h", 0)])).transparent).toBe(true);
    const mixed = canonicalizeShape({ ...groupedShape([body("a", 0, clear), body("b", 15)])!, groupOperation: "bundle" });
    expect((await group([mixed, hole("h", 0)])).transparent).toBeUndefined();
  });

  it("gp33-84 a see-through group of two colours opened into the group round it hands its look to its parts", async () => {
    const inner = canonicalizeShape({ ...groupedShape([body("a", 0, { color: "#ff0000" }), body("b", 15, { color: "#00ff00" })])!, groupOperation: "group", multicolor: true, transparent: true });
    const outer = await group([inner, hole("h", 0)]);
    expect(outer.transparent).toBe(true);
    expect(outer.groupedShapes!.filter((part) => !part.hole).map((part) => part.transparent)).toEqual([true, true]);
  });

  it("#3163 one of two colours switched opaque hands that to its parts too, when it is opened into the group round it", async () => {
    const plain = await group([body("a", 0, { ...clear, color: "#ff0000" }), body("b", 15, { ...clear, color: "#00ff00" })]);
    const colours = { ...plain, multicolor: true };
    const off = { ...colours, transparent: transparencySetting(colours, false) };
    expect(off.transparent).toBe(false);
    const outer = await group([off, body("c", 30, clear)]);
    expect(outer.groupedShapes!.map((part) => Boolean(part.transparent))).toEqual([false, false, true]);
    expect(transparencySetting(outer, false)).toBeUndefined();
  });

  it("gp33-84 intersection and hull follow the same rule", async () => {
    const both = [body("a", 0, clear), body("b", 10, clear)];
    const mixed = [body("a", 0, clear), body("b", 10)];
    expect((await buildIntersectionShapeFromSelection(both, LIMIT)).group!.transparent).toBe(true);
    expect((await buildIntersectionShapeFromSelection(mixed, LIMIT)).group!.transparent).toBeUndefined();
    expect((await buildHullShapeFromSelection(both, LIMIT)).group!.transparent).toBe(true);
    expect((await buildHullShapeFromSelection(mixed, LIMIT)).group!.transparent).toBeUndefined();
  });

  it("gp33-84 ungrouping gives every part its own look back", async () => {
    const cut = await group([body("a", 0, clear), hole("h", 0)]);
    expect(restoreGroupedChildren(cut).map((part) => part.transparent)).toEqual([true, undefined]);
    const mixed = await group([body("a", 0, clear), body("b", 15)]);
    expect(restoreGroupedChildren(mixed).map((part) => part.transparent)).toEqual([true, undefined]);
  });

  it("gp33-84 a group built again follows its parts, one set by hand or saved before keeps its look", async () => {
    const both = await group([body("a", 0, clear), body("b", 15, clear)]);
    const mixed = await group([body("a", 0, clear), body("b", 15)]);
    expect(rebuiltGroupTransparency(both, mixed)).toBeUndefined();
    expect(rebuiltGroupTransparency(mixed, both)).toBe(true);
    expect(rebuiltGroupTransparency({ ...mixed, transparent: true }, mixed)).toBe(true);
    const savedCut = { ...(await group([body("a", 0, clear), hole("h", 0)])), transparent: undefined };
    expect(rebuiltGroupTransparency(savedCut, await group([body("a", 0, clear), hole("h", 3)]))).toBeUndefined();
    const switchedOff = { ...both, transparent: false };
    expect(rebuiltGroupTransparency(switchedOff, both)).toBe(false);
  });

  it("gp33-84 a group seen through by its parts alone stays so with a hole added inside", async () => {
    const bundle = canonicalizeShape({ ...groupedShape([body("b", 15, clear), body("c", 40, clear)])!, groupOperation: "bundle" });
    const withBundle = await group([body("a", 0, clear), bundle]);
    const savedPlain = { ...(await group([body("a", 0, clear), body("b", 15, clear)])), transparent: undefined };
    for (const original of [withBundle, savedPlain]) {
      expect([original.transparent, original.importedMesh]).toEqual([undefined, undefined]);
      const rebuilt = await group([...original.groupedShapes!, hole("h", 0)]);
      expect(rebuilt.transparent).toBe(true);
      expect(rebuiltGroupTransparency(original, rebuilt)).toBe(true);
      expect(rebuiltGroupTransparency({ ...original, transparent: false }, rebuilt)).toBe(false);
      expect(rebuiltGroupTransparency(original, await group([...original.groupedShapes!, body("d", 80)]))).toBeUndefined();
    }
  });

  it("gp33-84 a group of see-through parts can be switched opaque, and stays so once saved and opened", async () => {
    const both = await group([body("a", 0, clear), body("b", 15, clear)]);
    expect(nextSelectionTransparency([both])).toBe(false);
    const off = canonicalizeShape({ ...both, transparent: transparencySetting(both, false) });
    expect(off.transparent).toBe(false);
    expect(transparencySetting(off, true)).toBe(true);
    // Bodies whose parts show nothing through keep the plain way of saying opaque.
    expect(transparencySetting(body("a", 0, clear), false)).toBeUndefined();
    expect(transparencySetting(await group([body("a", 0, clear), hole("h", 0)]), false)).toBeUndefined();
    const cut = await group([body("c", 40, clear), hole("h", 40)]);
    const bytes = await exportLylProject({ projectName: "p", createdAt: 1, modifiedAt: 1, shapes: [off, cut], history: [], historyIndex: 0, assets: [] } as never);
    expect((await importLylProject(bytes)).shapes.map((shape) => shape.transparent)).toEqual([false, true]);
  });

  it("#3163 so can one with a group in it that was resized as a whole, down to the parts of that group", async () => {
    const inner = await group([body("a", 0, clear), body("b", 15, clear)]);
    const outer = await group([body("plate", 0, clear), { ...inner, width: inner.width! * 1.5 }]);
    expect([outer.multicolor, outer.transparent]).toEqual([false, true]);
    const off = { ...outer, transparent: transparencySetting(outer, false) };
    expect(off.transparent).toBe(false);
    const drawn = off.groupedShapes!.map((part) => groupChildAppearance(off, part));
    expect(drawn.map((part) => part.transparent)).toEqual([false, false]);
    expect(drawn[1].groupedShapes!.map((part) => groupChildAppearance(drawn[1], part).transparent)).toEqual([false, false]);
    expect((await group([off, hole("h", 0)])).transparent).toBeUndefined();
    // With Multicolor on, the parts keep their own looks.
    const colours = { ...off, multicolor: true };
    expect(colours.groupedShapes!.map((part) => groupChildAppearance(colours, part).transparent)).toEqual([true, true]);
  });

  it("#3163 switched opaque, a group is drawn again and stays so when it is split into single parts", async () => {
    const parts = [body("a", 0, clear), body("b", 40, clear)];
    const inner = await group([body("c", 40, clear), body("d", 55, clear)]);
    // Drawn as one body in one colour, with Multicolor on, saved without that choice, and drawn by its parts.
    const plain = await group(parts);
    for (const whole of [plain, { ...plain, multicolor: true }, { ...plain, multicolor: undefined }, await group([parts[0], { ...inner, width: inner.width! * 1.1 }])]) {
      const unset = { ...whole, transparent: undefined };
      const off = { ...whole, transparent: transparencySetting(whole, false) };
      expect(off.transparent).toBe(false);
      expect(shapeMaterialSignature(off)).not.toBe(shapeMaterialSignature(unset));
      const split = async (target: WorkplaneShape) => {
        const outcome = await splitShapesByPlane([target], { axis: "x", normal: [1, 0, 0], position: 18 }, () => true, undefined, undefined, undefined, async () => ({ error: "not asked: one part on each side" }));
        if (outcome.status !== "done") throw new Error(outcome.status);
        return [...outcome.replacements.values()].flat();
      };
      const halves = await split(off);
      expect(halves).toHaveLength(2);
      expect(halves.map((half) => Boolean(half.transparent))).toEqual([false, false]);
      expect((await split({ ...whole, transparent: true })).map((half) => half.transparent)).toEqual([true, true]);
    }
  });

  it("gp33-84 the parts a tool adds to a see-through body take its look", () => {
    const source = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain("[source, ...parts.map((part) => ({ ...part, transparent: source.transparent }))]");
    expect(source).toContain("[target, ...parts.map((part) => ({ ...part, transparent: target.transparent }))]");
    expect(source).toContain("[plate, ...bridges.map((bridge) => ({ ...bridge, transparent: plate.transparent }))]");
    expect(source).toContain("transparent: rebuiltGroupTransparency(original, rebuilt)");
    expect(source).not.toMatch(/transparent: (params\.)?transparent \|\| undefined/);
  });
});
