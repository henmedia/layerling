import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { latchBox } from "@/lib/latchShape";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { clipboardShape, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { cloneWorkplaneShapesWithFreshIds, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

const latchAsset = toolbarShapeAssets.find((entry) => entry.kind === "latch")!;

describe("saved latch defaults and latchPinsFitBox propagation (audit gp4-formen)", () => {
  it("does not lock an old clip-inclusive pins box into saved defaults", () => {
    const oldBox = latchBox({ latchPart: "pins", latchWidth: 16 });
    const oldLatch: WorkplaneShape = {
      ...makeShapeFromAsset(latchAsset, { x: 0, z: 0 }),
      latchPart: "pins",
      latchWidth: 16,
      latchPinsFitBox: undefined,
      ...oldBox,
    };
    const saved = shapeDefaultsFromShape(oldLatch);
    expect(saved).toMatchObject({ latchPart: "pins", latchWidth: 16 });
    expect(saved).not.toHaveProperty("width");
    expect(saved).not.toHaveProperty("depth");
    expect(saved).not.toHaveProperty("height");

    const fresh = makeShapeFromAsset(latchAsset, { x: 0, z: 0 }, saved ?? undefined);
    const expected = latchBox({ latchPart: "pins", latchWidth: 16, latchPinsFitBox: true });
    expect(fresh.latchPinsFitBox).toBe(true);
    expect(fresh.width).toBeCloseTo(expected.width, 6);
    expect(fresh.depth).toBeCloseTo(expected.depth, 6);
    expect(fresh.height).toBeCloseTo(expected.height, 6);
  });

  it("ignores legacy clip-inclusive depth/height in pre-GP4-09 saved defaults for pins, while keeping explicit custom sizes", () => {
    const oldBox = latchBox({ latchPart: "pins", latchWidth: 16 });
    const legacySaved = { latchPart: "pins" as const, latchWidth: 16, ...oldBox };
    const fresh = makeShapeFromAsset(latchAsset, { x: 0, z: 0 }, legacySaved);
    const expected = latchBox({ latchPart: "pins", latchWidth: 16, latchPinsFitBox: true });
    expect(fresh.latchPinsFitBox).toBe(true);
    expect(fresh.depth).toBeCloseTo(expected.depth, 6);
    expect(fresh.height).toBeCloseTo(expected.height, 6);

    const explicit = makeShapeFromAsset(latchAsset, { x: 0, z: 0 }, { latchPart: "pins", latchWidth: 16, depth: 15, height: 42 });
    expect(explicit.depth).toBe(15);
    expect(explicit.height).toBe(42);
  });

  it("preserves latchPinsFitBox (both true and undefined) across .lyl, clipboard, clone, caches and equality", async () => {
    const newPins = makeShapeFromAsset(latchAsset, { x: 0, z: 0 }, { latchPart: "pins" });
    const oldPins: WorkplaneShape = { ...newPins, id: "old-pins", latchPinsFitBox: undefined, ...latchBox({ latchPart: "pins" }) };

    expect(workplaneShapesEqual(newPins, { ...newPins, latchPinsFitBox: undefined })).toBe(false);
    expect(shapeGeometrySignature(newPins)).not.toBe(shapeGeometrySignature({ ...newPins, latchPinsFitBox: undefined }));
    expect(tapeShapeTopologyKey(newPins)).not.toBe(tapeShapeTopologyKey({ ...newPins, latchPinsFitBox: undefined }));

    expect(clipboardShape(newPins)?.latchPinsFitBox).toBe(true);
    expect(clipboardShape(oldPins)?.latchPinsFitBox).toBeUndefined();

    const [clonedNew, clonedOld] = cloneWorkplaneShapesWithFreshIds([newPins, oldPins], "copy");
    expect(clonedNew.latchPinsFitBox).toBe(true);
    expect(clonedOld.latchPinsFitBox).toBeUndefined();

    const packed = await exportLylProject({
      projectId: "p-latch-fit",
      projectName: "Latch fit",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [newPins, oldPins],
      history: [editorHistoryEntry([newPins, oldPins], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(packed);
    expect(restored.shapes[0].latchPinsFitBox).toBe(true);
    expect(restored.shapes[1].latchPinsFitBox).toBeUndefined();
    expect(restored.history?.[0].shapes[0].latchPinsFitBox).toBe(true);
    expect(restored.history?.[0].shapes[1].latchPinsFitBox).toBeUndefined();
  });
});
