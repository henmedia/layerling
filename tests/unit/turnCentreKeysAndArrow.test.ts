import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { selectionCenterOnWorkplane } from "@/components/LayerlingEditor";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { groupedShape } from "@/lib/editorBooleans";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { PlacementWorkplane, WorkplaneShape } from "@/types/layerling";

/*
 * Several bodies turn about one middle, with the arrow and with the keys (Antigravity, 26.12.2026): a bundle's hole that
 * reaches past its solids is in the frame the arrow turns about, and the keys left it out.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

const box = (id: string, size: number, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size, width: size, depth: size, height: size, rotation: 0, ...fields } as WorkplaneShape);
const v = (x: number, y: number, z: number) => ({ x, y, z });
const PLATE = { origin: v(0, 0, 0), normal: v(0, 1, 0), xAxis: v(1, 0, 0), zAxis: v(0, 0, 1) } as PlacementWorkplane;
const slope = Math.SQRT1_2;
const TILTED = { origin: v(5, 8, -3), normal: v(0, slope, slope), xAxis: v(1, 0, 0), zAxis: v(0, -slope, slope) } as PlacementWorkplane;
const bundle = (turned = 0) => canonicalizeShape({ ...groupedShape([box("solid", 20), box("drill", 6, { x: 30, hole: true })])!, id: "bundle", groupOperation: "bundle", rotation: turned } as WorkplaneShape);

const CASES: Array<[string, () => WorkplaneShape[]]> = [
  ["a bundle whose hole reaches out", () => [bundle(), box("beside", 10, { x: -40 })]],
  ["that bundle turned", () => [bundle(30), box("beside", 10, { x: -40 })]],
  ["plain bodies, one turned", () => [box("a", 20, { rotation: 45 }), box("b", 10, { x: 50, rotation: 20, rotationX: 10 })]],
  ["with a hidden one picked in the list", () => [box("a", 20), box("b", 10, { x: 50 }), box("far", 10, { x: 200, hidden: true })]],
  ["one visible, leaning, and a hidden one", () => [box("a", 20, { rotationX: 25, taperTopScale: 0.4 }), box("far", 10, { x: 200, hidden: true })]],
  ["a round one and a hole", () => [box("c", 20, { kind: "cylinder", rotation: 45 }), box("d", 8, { x: 40, z: 25, hole: true })]],
];

describe("the middle several bodies turn about", () => {
  beforeAll(async () => { await getManifoldRuntime(); });

  it.each(CASES)("is the same with the keys as with the arrow: %s", (_name, make) => {
    for (const workplane of [PLATE, TILTED]) {
      const shapes = make();
      const arrow = selectionFrameForShapes(shapes, shapes.map((shape) => shape.id), workplane)!.center;
      const keys = selectionCenterOnWorkplane(shapes, workplane);
      expect(keys.distanceTo(arrow), JSON.stringify([keys, arrow])).toBeLessThan(1e-6);
    }
  });

  it("is that of the hidden ones where nothing else is selected", () => {
    expect(selectionCenterOnWorkplane([box("a", 10, { hidden: true }), box("b", 10, { x: 40, hidden: true })], PLATE).x).toBeCloseTo(20, 6);
  });

  it("has the bundle's hole in it", () => {
    // From -45, the box beside, to 33, the far side of the hole.
    expect(selectionCenterOnWorkplane(CASES[0][1](), PLATE).x).toBeCloseTo(-6, 6);
  });
});
