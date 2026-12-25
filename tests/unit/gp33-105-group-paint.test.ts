import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { createShapeObject, flushGroupDisplayMerges, shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { levelsWithNewPaint, multicolorOfRebuiltGroup, withPaintOfClosedGroup } from "@/lib/groupPaint";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { trackOpenGroupLevels, type OpenGroupLevel } from "@/lib/openGroupParts";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const RED = "#d41721";
const GREEN = "#16A34A";
const BLUE = "#2563EB";

function box(id: string, color: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides } as unknown as WorkplaneShape;
}
const hole = (x: number) => box("hole", "#888888", x, { hole: true, width: 4, depth: 4, size: 4, height: 30 });
/** The top painted, clicked on beside the hole. */
const top = (color: string | undefined) => [{ mode: "fill", size: [20, 10, 20], point: [7, 10, 7], normal: [0, 1, 0], angle: 30, ...(color ? { color } : {}) }] as unknown as NonNullable<WorkplaneShape["paint"]>;
const group = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 250_000)).group!;
/** What the editor does with an open group: the parts on the workplane, and the level they belong to, a step at a time. */
class OpenGroup {
  steps: { shapes: WorkplaneShape[]; levels: OpenGroupLevel[] }[];
  constructor(shape: WorkplaneShape) {
    const shapes = restoreGroupedChildren(shape);
    this.steps = [{ shapes, levels: [{ original: shape, childIds: shapes.map((part) => part.id), notes: [] }] }];
  }
  get now() { return this.steps.at(-1)!; }
  commit(shapes: WorkplaneShape[]) {
    const { shapes: before, levels } = this.now;
    const childIds = trackOpenGroupLevels(levels.map((level) => level.childIds), before, shapes);
    this.steps.push({ shapes, levels: levelsWithNewPaint(levels.map((level, index) => ({ ...level, childIds: [...childIds[index]] })), before, shapes) });
    return this;
  }
  change(name: string, change: (part: WorkplaneShape) => WorkplaneShape) {
    return this.commit(this.now.shapes.map((part) => (part.name === name ? change(part) : part)));
  }
  paint(name: string, color: string | undefined) { return this.change(name, (part) => ({ ...part, paint: [...(part.paint ?? []), ...top(color)] })); }
  undo() { this.steps.pop(); return this; }
  get painted() { return this.now.levels[0].painted ?? []; }
  get parts() { const ids = new Set(this.now.levels[0].childIds); return this.now.shapes.filter((part) => ids.has(part.id)); }
  /** Multicolor after Done. */
  get done() { return multicolorOfRebuiltGroup(this.now.levels[0].original, this.parts, this.painted); }
}

describe("package 105: a part painted in an opened group shows its colours after Done", () => {
  it("in a cut group that never had the choice", async () => {
    const cut = await group([box("a", GREEN, 0), hole(0)]);
    expect(cut.multicolor).toBeUndefined();
    expect(new OpenGroup(cut).paint("a", RED).done).toBe(true);
    // Nothing painted, the eraser alone or the part's own colour: as it was.
    expect(new OpenGroup(cut).done).toBeUndefined();
    expect(new OpenGroup(cut).paint("a", undefined).done).toBeUndefined();
    expect(new OpenGroup(cut).paint("a", GREEN.toLowerCase()).done).toBeUndefined();
  });

  it("also where Multicolor was switched off, by hand or by itself; without new paint it stays off", async () => {
    const cut = { ...await group([box("a", GREEN, 0), box("b", BLUE, 40), hole(0)]), multicolor: false };
    expect(new OpenGroup(cut).paint("a", RED).done).toBe(true);
    expect(new OpenGroup(cut).done).toBe(false);
    expect(new OpenGroup(cut).change("a", (part) => ({ ...part, x: part.x + 5, color: RED })).done).toBe(false);
    const plain = await group([box("a", GREEN, 0), box("b", BLUE, 10)]);
    expect(plain.multicolor).toBe(false);
    expect(new OpenGroup(plain).paint("b", RED).done).toBe(true);
    expect(new OpenGroup(plain).done).toBe(false);
    expect(new OpenGroup({ ...plain, multicolor: true }).done).toBe(true);
    // Painted in the colour the whole group shows: it is seen as it is.
    expect(plain.color).toBe(GREEN);
    expect(new OpenGroup(plain).paint("b", GREEN).done).toBe(false);
  });

  it("not once the paint is undone, cleared or painted over in the part's own colour", async () => {
    const off = { ...await group([box("a", GREEN, 0), box("b", BLUE, 40), hole(0)]), multicolor: false };
    expect(new OpenGroup(off).paint("a", RED).undo().done).toBe(false);
    expect(new OpenGroup(off).paint("a", RED).change("a", (part) => ({ ...part, paint: undefined })).done).toBe(false);
    expect(new OpenGroup(off).paint("a", RED).change("a", (part) => ({ ...part, color: RED })).done).toBe(false);
    expect(new OpenGroup(off).paint("a", RED).paint("a", undefined).done).toBe(false);
    expect(new OpenGroup(off).paint("a", RED).paint("a", undefined).paint("a", BLUE).done).toBe(true);
  });

  it("paint a part had before is no new paint, not when a fillet moves it and not when the part is split", async () => {
    const saved = { ...await group([box("a", GREEN, 0, { paint: top(RED) }), box("b", GREEN, 40), hole(0)]), multicolor: false };
    expect(new OpenGroup(saved).done).toBe(false);
    expect(new OpenGroup(saved).change("a", (part) => ({ ...part, paint: top(RED).map((stroke) => ({ ...stroke, point: [6, 10, 6] })) as never })).done).toBe(false);
    expect(new OpenGroup(saved).paint("a", undefined).done).toBe(false);
    const halves = (open: OpenGroup) => open.commit(open.now.shapes.flatMap((part) => (part.name === "a" ? [{ ...part, id: "half-1" }, { ...part, id: "half-2" }] : [part])));
    expect(halves(new OpenGroup(saved)).done).toBe(false);
    // Painted first and split then: it stays new, and so does more of the colour it had.
    expect(halves(new OpenGroup(saved).paint("a", BLUE)).done).toBe(true);
    expect(new OpenGroup(saved).paint("a", RED).done).toBe(true);
    expect(new OpenGroup(saved).paint("b", RED).done).toBe(true);
  });

  it("through a group inside the open one, and not by painting a body beside it", async () => {
    const inner = { ...await group([box("a", GREEN, 0), hole(0)]), id: "inner", name: "inner" };
    const outer = new OpenGroup({ ...await group([inner, box("b", BLUE, 40), { ...hole(40), id: "hole-2" }]), multicolor: false });
    const open = new OpenGroup(outer.now.shapes.find((part) => part.name === "inner")!).paint("a", RED);
    expect(open.done).toBe(true);
    const closed = { ...open.now.levels[0].original, multicolor: true, groupedShapes: open.parts };
    const parts = outer.parts.map((part) => (part.name === "inner" ? closed : part));
    expect(multicolorOfRebuiltGroup(outer.now.levels[0].original, parts, withPaintOfClosedGroup(outer.now.levels[0], closed.id, closed, open.parts, open.painted).painted)).toBe(true);
    expect(multicolorOfRebuiltGroup(outer.now.levels[0].original, parts, [])).toBe(false);
    const beside = new OpenGroup(inner);
    beside.steps[0].shapes.push(box("beside", GREEN, 90));
    expect(beside.paint("beside", RED).done).toBeUndefined();
  });

  it("counts only paint that is still on the part it was laid on, not the same colour another part had before", async () => {
    const saved = { ...await group([box("a", GREEN, 0), box("b", GREEN, 40, { paint: top(RED) }), hole(0)]), multicolor: false };
    const clear = (part: WorkplaneShape) => ({ ...part, paint: undefined });
    const without = (open: OpenGroup, name: string) => open.commit(open.now.shapes.filter((part) => part.name !== name));
    expect(new OpenGroup(saved).paint("a", RED).done).toBe(true);
    expect(new OpenGroup(saved).paint("a", RED).change("a", clear).done).toBe(false);
    expect(without(new OpenGroup(saved).paint("a", RED), "a").done).toBe(false);
    // More of it on the part that had it: all of it cleared, then painted anew.
    const again = new OpenGroup(saved).paint("b", RED).change("b", clear);
    expect(again.done).toBe(false);
    expect(again.paint("b", RED).done).toBe(true);
    expect(new OpenGroup(saved).change("b", clear).paint("b", RED).done).toBe(true);
    // A stretch makes the strokes of one colour one, a move gives them another place.
    expect(new OpenGroup(saved).paint("b", RED).change("b", (part) => ({ ...part, paint: top(RED) })).done).toBe(true);
    // The part with the new paint split, beside another replaced in a step of its own.
    const replaced = (open: OpenGroup, name: string) => open.commit(open.now.shapes.map((part) => (part.name === name ? { ...part, id: `${part.id}-new` } : part)));
    expect(replaced(new OpenGroup(saved).paint("a", RED), "b").change("a", clear).done).toBe(false);
    expect(replaced(new OpenGroup(saved).paint("a", RED), "a").done).toBe(true);
    expect(replaced(new OpenGroup(saved).paint("a", RED), "a").change("a", clear).done).toBe(false);
  });

  it("the same through a group inside, closed and opened again, and with one part of it left", async () => {
    const inner = { ...await group([box("a", GREEN, 0), box("old", GREEN, 40, { paint: top(RED) }), hole(0)]), id: "inner", name: "inner" };
    const outer = new OpenGroup({ ...await group([inner, box("b", BLUE, 80), { ...hole(80), id: "hole-2" }]), multicolor: false });
    const started = outer.now.levels[0];
    const innerId = outer.now.shapes.find((part) => part.name === "inner")!.id;
    const close = (open: OpenGroup) => ({ ...open.now.levels[0].original, id: innerId, multicolor: true, groupedShapes: open.parts }) as WorkplaneShape;
    const doneOuter = (level: OpenGroupLevel, body: WorkplaneShape) => multicolorOfRebuiltGroup(level.original, [body, ...outer.parts.filter((part) => part.name !== "inner")], level.painted ?? []);
    const first = new OpenGroup(inner).paint("a", RED);
    const closed = close(first);
    const level = withPaintOfClosedGroup(started, innerId, closed, first.parts, first.painted);
    expect(doneOuter(level, closed)).toBe(true);
    // Opened again and nothing done: still new. The new paint cleared: the old red beside it does not count.
    const second = new OpenGroup(closed);
    expect(doneOuter(withPaintOfClosedGroup(level, innerId, close(second), second.parts, second.painted), close(second))).toBe(true);
    second.change("a", (part) => ({ ...part, paint: undefined }));
    expect(doneOuter(withPaintOfClosedGroup(level, innerId, close(second), second.parts, second.painted), close(second))).toBe(false);
    // Only one part left: it takes the group's place, with its own new paint or with none.
    for (const [name, on] of [["a", true], ["old", false]] as const) {
      const left = first.parts.find((part) => part.name === name)!;
      expect(doneOuter(withPaintOfClosedGroup(started, innerId, left, [left], first.painted), left)).toBe(on);
    }
  });

  it("a group whose own paint the eraser took, or is not seen, takes the paint of its parts", async () => {
    const cut = await group([box("a", GREEN, 0), hole(0)]);
    expect(new OpenGroup({ ...cut, paint: top(undefined) }).paint("a", RED).done).toBe(true);
    expect(new OpenGroup({ ...cut, paint: top(GREEN) }).paint("a", RED).done).toBe(true);
    expect(new OpenGroup({ ...cut, paint: [...top(BLUE), ...top(undefined)] }).paint("a", RED).done).toBe(true);
    expect(new OpenGroup({ ...cut, paint: [...top(undefined), ...top(BLUE)] }).paint("a", RED).done).toBeUndefined();
  });

  it("a painted body added to a group in the list shows its paint unless Multicolor was switched off", async () => {
    const cut = await group([box("a", GREEN, 0), hole(0)]);
    const parts = [...restoreGroupedChildren(cut), box("new", GREEN, 30, { paint: top(RED) })];
    expect(multicolorOfRebuiltGroup(cut, parts)).toBe(true);
    expect(multicolorOfRebuiltGroup(cut, restoreGroupedChildren(cut))).toBeUndefined();
    const plain = await group([box("a", GREEN, 0), box("b", GREEN, 10)]);
    expect(multicolorOfRebuiltGroup(plain, parts)).toBe(true);
    const several = await group([box("a", GREEN, 0), box("b", BLUE, 10)]);
    expect(multicolorOfRebuiltGroup(several, parts)).toBe(false);
    // A body painted like one that is in it already.
    const two = { ...await group([box("a", GREEN, 0, { paint: top(RED) }), hole(0)]), multicolor: undefined };
    expect(multicolorOfRebuiltGroup(two, restoreGroupedChildren(two))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(two, [...restoreGroupedChildren(two), box("new", GREEN, 30, { paint: top(RED) })])).toBe(true);
  });

  it("a bundle, a hole and a group with paint of its own stay as they are", async () => {
    const cut = await group([box("a", GREEN, 0), hole(0)]);
    expect(new OpenGroup({ ...cut, paint: top(BLUE) }).paint("a", RED).done).toBeUndefined();
    const bundle = { ...groupedShape([box("a", GREEN, 0), box("b", BLUE, 40)])!, groupOperation: "bundle" } as WorkplaneShape;
    expect(new OpenGroup(bundle).paint("a", RED).done).toBeUndefined();
    expect(new OpenGroup({ ...bundle, multicolor: false }).paint("a", RED).done).toBe(false);
  });

  it("the editor notes the paint in every step and asks for it when it builds a group again", () => {
    const editor = readFileSync(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const body = (start: string, length: number) => editor.slice(editor.indexOf(start), editor.indexOf(start) + length);
    expect(body("const commitShapes = useCallback(", 3000)).toContain("const updatedLevels = levelsWithNewPaint(");
    expect(body("const rebuildGroupFromParts = useCallback", 6000)).toContain("multicolor: multicolorOfRebuiltGroup(original, parts, paintedInside),");
    const finish = body("const finishOpenGroup = useCallback", 7000);
    expect(finish).toContain("parts, session.painted ?? []);");
    expect(finish).toContain("withPaintOfClosedGroup(level, original.id, regrouped, parts, session.painted)");
    expect(finish).toContain("}, original.id, parts[0], parts, session.painted);");
    // A split or a stretch puts the paint on new meshes: no new paint.
    expect(editor).toContain("const rebuilt = await rebuildGroupFromParts(group, parts, []);");
  });
});

/** The area each colour covers of a body as the 3D view draws it, in mm², and of how many meshes. */
function drawn(shape: WorkplaneShape) {
  const object = createShapeObject(shape);
  object.updateMatrixWorld(true);
  const areas: Record<string, number> = {};
  let meshes = 0;
  object.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.userData.shapeSurface) return;
    meshes += 1;
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const position = geometry.getAttribute("position");
    const colors = geometry.getAttribute("color");
    const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
    for (let at = 0; at + 2 < position.count; at += 3) {
      const corners = [0, 1, 2].map((corner) => new THREE.Vector3().fromBufferAttribute(position, at + corner).applyMatrix4(mesh.matrixWorld));
      const run = Array.isArray(mesh.material) ? geometry.groups.find((entry) => at >= entry.start && at < entry.start + entry.count) : null;
      const material = materials[run?.materialIndex ?? 0];
      const color = material.vertexColors && colors ? new THREE.Color(colors.getX(at), colors.getY(at), colors.getZ(at)) : material.color;
      const key = `#${color.getHexString()}`;
      areas[key] = (areas[key] ?? 0) + new THREE.Triangle(corners[0], corners[1], corners[2]).getArea();
    }
  });
  return { meshes, red: Math.round(areas[RED] ?? 0), blue: Math.round(areas[BLUE.toLowerCase()] ?? 0) };
}

describe("package 105: a painted body of the library grouped with another keeps its paint", () => {
  const circle = [{ mode: "circle", size: [20, 10, 20], point: [-3, 10, 4], normal: [0, 1, 0], diameter: 8, color: RED }] as unknown as NonNullable<WorkplaneShape["paint"]>;
  const disc = Math.round(Math.PI * 16);

  it("in the view, before the parts are drawn as one body and after, and the switch says so", async () => {
    const made = await group([box("a", GREEN, 0, { paint: circle }), box("b", BLUE, 15)]);
    expect(made.multicolor).toBe(true);
    const apart = drawn(made);
    expect(apart).toMatchObject({ meshes: 2, red: disc, blue: 1600 });
    flushGroupDisplayMerges();
    const merged = drawn(made);
    expect(merged.meshes).toBe(1);
    expect(Math.abs(merged.red - disc)).toBeLessThanOrEqual(1);
    expect(merged.blue).toBeGreaterThan(1000);
    // Switched off: one colour. On again: the paint is back.
    expect(drawn({ ...made, id: "off", multicolor: false }).red).toBe(0);
  });

  it("in a 3MF and an OBJ", async () => {
    const made = await group([box("a", GREEN, 0, { paint: circle }), box("b", BLUE, 15)]);
    const threemf = await meshExportFile([made], "3mf", "test");
    expect([...threemf.filamentColors!].map((color) => color?.toLowerCase()).sort()).toEqual([GREEN, BLUE, RED].map((color) => color.toLowerCase()).sort());
    const plain = await meshExportFile([{ ...made, multicolor: false }], "3mf", "test");
    expect(plain.filamentColors).toHaveLength(1);
    const obj = new TextDecoder().decode((await meshExportFile([made], "obj", "test")).bytes);
    const flat = await meshExportFile([{ ...made, multicolor: false }], "obj", "test");
    expect(obj).not.toBe(new TextDecoder().decode(flat.bytes));
  });

  it("beside a body that cannot be drawn as one with it, and with a finish they share", async () => {
    const nested = await group([await group([box("a", GREEN, 0, { paint: circle }), box("b", GREEN, 15)]), box("c", BLUE, 60, { taperTopScale: 0.5 } as Partial<WorkplaneShape>)]);
    expect(nested.multicolor).toBe(true);
    expect(drawn(nested).red).toBe(disc);
    const wood = await group([box("a", GREEN, 0, { paint: circle, finish: "wood" } as Partial<WorkplaneShape>), box("b", BLUE, 15, { finish: "wood" } as Partial<WorkplaneShape>)]);
    expect(wood).toMatchObject({ multicolor: true, finish: "wood" });
  });

  it("a group without paint that shows starts as before", async () => {
    expect((await group([box("a", GREEN, 0), box("b", BLUE, 15)])).multicolor).toBe(false);
    expect((await group([box("a", GREEN, 0, { paint: top(undefined) }), box("b", BLUE, 15)])).multicolor).toBe(false);
    expect((await group([box("a", GREEN, 0, { paint: top(GREEN) }), box("b", BLUE, 15)])).multicolor).toBe(false);
    expect((await group([box("a", GREEN, 0, { paint: circle, hidden: true }), box("b", BLUE, 15), box("c", BLUE, 30)])).multicolor).toBeUndefined();
    const bundle = { ...groupedShape([box("a", GREEN, 0), box("b", BLUE, 40)])!, groupOperation: "bundle" } as WorkplaneShape;
    expect((await group([bundle, box("c", RED, 80)])).multicolor).toBeUndefined();
    const holes = await group([box("a", GREEN, 0, { paint: circle, hole: true }), box("b", BLUE, 15, { hole: true })]);
    expect(holes.multicolor).not.toBe(true);
  });

  it("a group saved without the choice is drawn as it was, without the paint of its parts", () => {
    const saved = { ...groupedShape([box("a", GREEN, 0, { paint: circle }), box("b", BLUE, 40)])!, id: "saved" };
    expect(saved.multicolor).toBeUndefined();
    expect(drawn(saved)).toMatchObject({ meshes: 2, red: 0, blue: 1600 });
    // Switched on, it is drawn again, now with it.
    const on = { ...saved, multicolor: true };
    expect(shapeGeometrySignature(on)).not.toBe(shapeGeometrySignature(saved));
    expect(drawn(on).red).toBe(disc);
  });
});
