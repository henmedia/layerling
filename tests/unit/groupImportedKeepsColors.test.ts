import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildPartColoredMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  await loadTextFonts();
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function box(id: string, color: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides } as unknown as WorkplaneShape;
}

/** A body as an import brings it: the mesh of a box. */
async function imported(id: string, color: string, x: number) {
  const merged = await buildGroupedShapeFromSelection([box(`${id}a`, color, x), box(`${id}h`, color, x, { hole: true, width: 4, depth: 4, size: 4, height: 30 })], 250_000);
  return { ...merged.group!, id, name: id, groupedShapes: undefined, groupOperation: undefined, multicolor: undefined } as WorkplaneShape;
}

describe("grouping imported bodies keeps their colours (Discussion #2959)", () => {
  it("a bundle with an imported body beside it starts with Multicolor on, without a hole", async () => {
    const bundle = { ...groupedShape([box("a", "#D41721", -30), box("b", "#16A34A", 0)])!, groupOperation: "bundle" } as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([bundle, await imported("part", "#0098C7", 40)], 250_000);
    expect(result.group!.importedMesh).toBeTruthy();
    expect(result.group!.multicolor).toBe(true);
  });

  it("plain imported bodies of several colours still start in one colour", async () => {
    const result = await buildGroupedShapeFromSelection([await imported("p", "#D41721", 0), await imported("q", "#16A34A", 40)], 250_000);
    expect(result.group!.multicolor).toBeUndefined();
  });

  const painted = (color: string, at = 0): Partial<WorkplaneShape> => ({ paint: [{ mode: "fill", size: [20, 10, 20], point: [at, 10, at], normal: [0, 1, 0], angle: 30, color }] } as unknown as Partial<WorkplaneShape>);
  const bundleOf = (...parts: WorkplaneShape[]) => ({ ...groupedShape(parts)!, groupOperation: "bundle" }) as WorkplaneShape;

  it("counts a colour painted on a part of a bundle, and shows it in the view", async () => {
    const bundle = bundleOf(box("a", "#16A34A", -30, painted("#D41721")), box("b", "#16A34A", 0));
    const result = await buildGroupedShapeFromSelection([bundle, await imported("part", "#16A34A", 40)], 250_000);
    expect(result.group!.multicolor).toBe(true);
    const attribute = buildPartColoredMeshGeometry(result.group!.importedMesh!, result.group!.groupedShapes!)!.getAttribute("color");
    let red = 0;
    for (let index = 0; index < attribute.count; index += 1) if (attribute.getX(index) > 0.5 && attribute.getY(index) < 0.1) red += 1;
    expect(red).toBeGreaterThan(0);
  });

  it("a painted body keeps its colours when a hole is cut into it or a body joins it, as a coloured 3MF did that came in as a bundle", async () => {
    const hole = box("h", "#888888", 0, { hole: true, width: 4, depth: 4, size: 4, height: 30 });
    const coloured = { ...await imported("part", "#16A34A", 0), ...painted("#D41721", 7) } as WorkplaneShape;
    for (const body of [coloured, box("a", "#16A34A", 0, painted("#D41721"))]) {
      const cut = await buildGroupedShapeFromSelection([body, hole], 250_000);
      expect(cut.group!.multicolor, body.id).toBe(true);
      const attribute = buildPartColoredMeshGeometry(cut.group!.importedMesh!, cut.group!.groupedShapes!)!.getAttribute("color");
      let red = 0;
      for (let index = 0; index < attribute.count; index += 1) if (attribute.getX(index) > 0.5 && attribute.getY(index) < 0.1) red += 1;
      expect(red, body.id).toBeGreaterThan(0);
    }
    expect((await buildGroupedShapeFromSelection([coloured, box("b", "#16A34A", 40)], 250_000)).group!.multicolor).toBe(true);
    // Painted in the body's own colour, or not at all: one colour, no switch.
    expect((await buildGroupedShapeFromSelection([{ ...coloured, ...painted("#16a34a", 7) } as WorkplaneShape, hole], 250_000)).group!.multicolor).toBeUndefined();
    expect((await buildGroupedShapeFromSelection([await imported("p", "#16A34A", 0), hole], 250_000)).group!.multicolor).toBeUndefined();
  });

  it("paint in the body's own colour or eraser strokes alone do not switch Multicolor on beside a body of another colour", async () => {
    const hole = box("h", "#888888", 0, { hole: true, width: 4, depth: 4, size: 4, height: 30 });
    const blue = box("b", "#2563EB", 40);
    const erased = { ...box("e", "#16A34A", 0, painted("#D41721", 7)) };
    erased.paint = erased.paint!.map((stroke) => ({ ...stroke, color: undefined }));
    for (const body of [box("own", "#16A34A", 0, painted("#16a34a", 7)), erased]) {
      expect((await buildGroupedShapeFromSelection([body, blue, hole], 250_000)).group!.multicolor, body.id).toBeUndefined();
      const mesh = { ...await imported("m", "#16A34A", 0), paint: body.paint } as WorkplaneShape;
      expect((await buildGroupedShapeFromSelection([mesh, blue], 250_000)).group!.multicolor, `${body.id} imported`).toBeUndefined();
    }
    // Another colour on it still does.
    expect((await buildGroupedShapeFromSelection([box("a", "#16A34A", 0, painted("#D41721", 7)), blue, hole], 250_000)).group!.multicolor).toBe(true);
  });

  it("a hidden bundle beside plain imported bodies does not switch Multicolor on", async () => {
    const hidden = { ...bundleOf(box("a", "#D41721", -30), box("b", "#16A34A", 0)), hidden: true };
    const result = await buildGroupedShapeFromSelection([hidden, await imported("p", "#D41721", 30), await imported("q", "#16A34A", 70)], 250_000);
    expect(result.group!.multicolor).toBeUndefined();
  });

  it("shows the letters of a Gridfinity bin in a bundle in their own colour", async () => {
    const labelled = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 83.5, width: 83.5, depth: 41.5, height: 25.4, rotation: 0, color: "#4f7fa8", gridfinityType: "bin", gridfinityLabelBack: true, gridfinityLabelBackText: "AB", gridfinityLabelColor: "#f2c200" } as WorkplaneShape);
    const bundle = bundleOf(labelled, box("b", "#4f7fa8", 80));
    const result = await buildGroupedShapeFromSelection([bundle, await imported("part", "#4f7fa8", 130)], 250_000);
    const attribute = buildPartColoredMeshGeometry(result.group!.importedMesh!, result.group!.groupedShapes!)!.getAttribute("color");
    let yellow = 0;
    for (let index = 0; index < attribute.count; index += 1) if (attribute.getX(index) > 0.5 && attribute.getY(index) > 0.3 && attribute.getZ(index) < 0.2) yellow += 1;
    expect(yellow).toBeGreaterThan(0);
  });
});
