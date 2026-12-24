import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { createShapeObject, flushGroupDisplayMerges, shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { multicolorOfRebuiltGroup } from "@/lib/groupPaint";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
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
/** The parts of an opened group, one of them painted there. */
const paintedInside = (shape: WorkplaneShape, id: string, color: string | undefined) => restoreGroupedChildren(shape).map((part) => (part.name === id ? { ...part, paint: top(color) } : part));

describe("package 105: a part painted in an opened group shows its colours after Done", () => {
  it("in a cut group that never had the choice", async () => {
    const cut = await group([box("a", GREEN, 0), hole(0)]);
    expect(cut.multicolor).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, paintedInside(cut, "a", RED))).toBe(true);
    // Nothing painted, the eraser alone or the part's own colour: as it was.
    expect(multicolorOfRebuiltGroup(cut, restoreGroupedChildren(cut))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, paintedInside(cut, "a", undefined))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, paintedInside(cut, "a", GREEN.toLowerCase()))).toBeUndefined();
  });

  it("stays off where it was switched off, and on where it was on", async () => {
    const cut = await group([box("a", GREEN, 0), box("b", BLUE, 40), hole(0)]);
    expect(multicolorOfRebuiltGroup({ ...cut, multicolor: false }, paintedInside(cut, "a", RED))).toBe(false);
    expect(multicolorOfRebuiltGroup({ ...cut, multicolor: true }, restoreGroupedChildren(cut))).toBe(true);
    const plain = await group([box("a", GREEN, 0), box("b", BLUE, 10)]);
    expect(plain.multicolor).toBe(false);
    expect(multicolorOfRebuiltGroup(plain, paintedInside(plain, "a", RED))).toBe(false);
  });

  it("a plain group all in one colour starts switched off by itself: paint in it switches it on", async () => {
    const plain = await group([box("a", GREEN, 0), box("b", GREEN, 10)]);
    expect(plain.multicolor).toBe(false);
    expect(multicolorOfRebuiltGroup(plain, paintedInside(plain, "a", RED))).toBe(true);
    expect(multicolorOfRebuiltGroup(plain, restoreGroupedChildren(plain))).toBe(false);
    // Coloured as a whole, its parts have colours of their own underneath: that was a choice.
    expect(multicolorOfRebuiltGroup({ ...plain, color: BLUE }, paintedInside(plain, "a", RED))).toBe(false);
  });

  it("a saved group whose painted part does not show stays so when it is opened or was resized", async () => {
    const cut = { ...await group([box("a", GREEN, 0, { paint: top(RED) }), hole(0)]), multicolor: undefined };
    expect(multicolorOfRebuiltGroup(cut, restoreGroupedChildren(cut))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, restoreGroupedChildren({ ...cut, width: 40 }))).toBeUndefined();
    // Moved over to the part's new body by a fillet, or partly erased: no new paint either.
    const edited = (paint: NonNullable<WorkplaneShape["paint"]>) => restoreGroupedChildren(cut).map((part) => (part.name === "a" ? { ...part, paint } : part));
    expect(multicolorOfRebuiltGroup(cut, edited(top(RED).map((stroke) => ({ ...stroke, point: [6, 10, 6] })) as never))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, edited([...top(RED), ...top(undefined)]))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, edited([...top(RED), ...top(BLUE)]))).toBe(true);
    // A second body painted just like the first one is.
    const two = { ...await group([box("a", GREEN, 0, { paint: top(RED) }), box("b", GREEN, 40), hole(0)]), multicolor: undefined };
    expect(multicolorOfRebuiltGroup(two, paintedInside(two, "b", RED))).toBe(true);
  });

  it("a painted body added to a group shows its paint, a bundle and a group with paint of its own stay as they are", async () => {
    const cut = await group([box("a", GREEN, 0), hole(0)]);
    const parts = [...restoreGroupedChildren(cut), box("new", GREEN, 30, { paint: top(RED) })];
    expect(multicolorOfRebuiltGroup(cut, parts)).toBe(true);
    expect(multicolorOfRebuiltGroup({ ...cut, paint: top(RED) }, parts)).toBeUndefined();
    const bundle = { ...groupedShape([box("a", GREEN, 0), box("b", BLUE, 40)])!, groupOperation: "bundle" } as WorkplaneShape;
    expect(multicolorOfRebuiltGroup(bundle, parts)).toBeUndefined();
    expect(multicolorOfRebuiltGroup({ ...bundle, multicolor: false }, parts)).toBe(false);
  });

  it("the editor asks it when it builds a group again", () => {
    const editor = readFileSync(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editor.indexOf("const rebuildGroupFromParts = useCallback");
    expect(editor.slice(start, start + 6000)).toContain("multicolor: samePaint ? original.multicolor : multicolorOfRebuiltGroup(original, parts),");
    // A split or a stretch puts the paint on new meshes: no new paint.
    expect(editor).toContain("const rebuilt = await rebuildGroupFromParts(group, parts, true);");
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
