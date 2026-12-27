import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type { SketchStroke, WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import {
  buildGroupedShapeFromSelection,
  groupCutsAsParts,
  groupedShape,
  meshMeasures,
  openedPartDeviation,
  restoreGroupedChildrenForEdges,
} from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const stroke = (align: SketchStroke["align"], width: number): SketchStroke => ({
  width,
  align,
  join: "miter",
  cap: "flat",
});

const box = (more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    id: "box",
    name: "Box",
    kind: "box",
    color: "#d97706",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 10,
    ...more,
  } as WorkplaneShape);

const text = (more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    id: "text-1",
    name: "Text",
    kind: "text",
    color: "#d97813",
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 22,
    height: 4,
    size: 40,
    rotation: 0,
    text: "Ag",
    ...more,
  } as WorkplaneShape);

const stretched = (shape: WorkplaneShape, x: number, y: number, z: number) =>
  canonicalizeShape({
    ...shape,
    width: shapeWidth(shape) * x,
    depth: shapeDepth(shape) * z,
    height: shape.height * y,
    size: Math.max(shapeWidth(shape) * x, shapeDepth(shape) * z),
  });

describe("meshMeasures zero-volume guard for empty parts in resized groups", () => {
  it("returns zero volume and finite zero spread for empty meshes instead of NaN", () => {
    const empty = text({ id: "empty", textStroke: stroke("shrink", 5) });
    const mesh = meshForShape(empty);
    expect(mesh.faces).toHaveLength(0);

    const measures = meshMeasures(mesh, [1.5, 1.5, 1.5]);
    expect(measures.volume).toBe(0);
    expect(measures.spread).toEqual([0, 0, 0]);
    expect(measures.spread.every(Number.isFinite)).toBe(true);
  });

  it("does not mark an evenly resized group with an empty text as cutAsDrawn", async () => {
    const empty = text({ id: "empty-t", textStroke: stroke("shrink", 5) });
    const resized = stretched(groupedShape([box({ id: "b1" }), empty])!, 1.5, 1.5, 1.5);

    expect(openedPartDeviation(resized.groupedShapes![1], resized, [1.5, 1.5, 1.5])).toBe(0);
    expect(groupCutsAsParts(resized)).toBe(true);

    const drill = box({ id: "drill", hole: true, x: 5, width: 4, depth: 4, height: 40 });
    const cut = (await buildGroupedShapeFromSelection([resized, drill], 100_000)).group!;
    expect(cut.groupedShapes![0].cutAsDrawn).toBeUndefined();

    const edgeParts = restoreGroupedChildrenForEdges(cut);
    expect(edgeParts.some((part) => part.grown)).toBe(false);
  });

  it("still flags a shrunk text that is empty at drawn size but becomes non-empty when opened at larger scale", () => {
    const smallShrink = text({ id: "small-shrink", width: 15, depth: 8, size: 15, text: "H", textStroke: stroke("shrink", 1.2) });
    const resized = stretched(groupedShape([box({ id: "b2", x: 40 }), smallShrink])!, 4, 4, 4);

    expect(meshForShape(smallShrink).faces).toHaveLength(0);
    expect(openedPartDeviation(resized.groupedShapes![1], resized, [4, 4, 4])).toBe(Infinity);
    expect(groupCutsAsParts(resized)).toBe(false);
  });
});
