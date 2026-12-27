import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  buildGroupedShapeFromSelection,
  groupedShape,
  openedPartDeviation,
} from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth, withHoleMode } from "@/lib/workplaneShapes";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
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

const asset = (id: string, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    ...makeShapeFromAsset(libraryShapeAssets.find((each) => each.id === id)!, { x: 0, z: 0, elevation: 0 }),
    id: `${id}-1`,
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

describe("openedPartDeviation cache key and mixed-group hole inheritance", () => {
  it("recomputes deviation when called with a different stretch for the same group and part", () => {
    const group = stretched(groupedShape([asset("tube"), box({ id: "side", x: 40 })])!, 1.5, 1.5, 1.5);
    const part = group.groupedShapes![0];

    const atOne = openedPartDeviation(part, group, [1, 1, 1]);
    expect(atOne).toBeLessThan(1e-6);

    const atStretched = openedPartDeviation(part, group, [1.5, 1.5, 1.5]);
    expect(atStretched).toBeGreaterThan(0.2);

    // Calling back with [1, 1, 1] does not return the stale [1.5, 1.5, 1.5] result either.
    expect(openedPartDeviation(part, group, [1, 1, 1])).toBeLessThan(1e-6);
  });

  it("keeps solid parts solid when measuring a mixed solid+hole group turned into a hole", async () => {
    const reliefBox = canonicalizeShape({ ...box({ id: "relief-box" }), cornerRelief: 2 } as WorkplaneShape);
    const smallHole = box({ id: "small-hole", hole: true, x: 0, width: 4, depth: 4, height: 20 });
    const mixed = (await buildGroupedShapeFromSelection([reliefBox, smallHole], 100_000)).group!;
    const mixedAsHole = stretched(withHoleMode(mixed, true), 1.5, 1.5, 1.5);

    // Corner relief is inactive on solid boxes, and restoreGroupedChildren(mixedAsHole) keeps
    // the solid box as a solid (mixed group). Its deviation under uniform stretch is 0, not ~1%.
    expect(openedPartDeviation(mixedAsHole.groupedShapes![0], mixedAsHole, [1.5, 1.5, 1.5])).toBeLessThan(1e-6);
  });
});
