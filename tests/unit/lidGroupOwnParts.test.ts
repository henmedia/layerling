import { describe, expect, it, vi } from "vitest";
import { rebuildResizedBox, type DrawerRebuildEditor } from "@/lib/drawerRebuild";
import { groupedShape } from "@/lib/editorBooleans";
import { boundsForShapes } from "@/lib/editorMeshCore";
import { lidGroupBodyResized, lidGroupColours, lidGroupOwnParts } from "@/lib/lidGroup";
import { createLocalId, localIdBase } from "@/lib/localIds";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape, resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3087: a hollowed box with a lid that the person had put a handle or a hole of their own into the group with
 * was made higher, hollowed anew or got another lid, and the handle and the hole were gone: only the box and the lid's
 * parts were made again. They go back into the group now, at the wall they stood at and in their own size.
 */

const box = (id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  sceneShape({ id, name: id, kind: "box", color: "#c00", x: 0, z: 0, elevation: 0, width: 60, depth: 40, height: 30, ...patch });
const isBox = (child: WorkplaneShape) => localIdBase(child.id) === "case";
const group = (parts: WorkplaneShape[], patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...groupedShape(parts), id: "body", groupOperation: "group", ...patch });
const knuckles = () => box(createLocalId("case-hinge"), { width: 59, depth: 6, height: 9, z: -23, elevation: 22 });
const handle = () => box("handle", { width: 6, depth: 14, height: 8, x: 32, elevation: 10 });
const cable = () => box("cable", { width: 8, depth: 8, height: 8, x: -29, elevation: 11, hole: true });
const by = (shape: WorkplaneShape, width: number, depth: number, height: number) =>
  canonicalizeShape({ ...shape, width: shapeWidth(shape) + width, depth: shapeDepth(shape) + depth, height: shape.height + height, size: resizedShapeSize(shapeWidth(shape) + width, shapeDepth(shape) + depth) });
const own = (body: WorkplaneShape) => new Map(lidGroupOwnParts(body, isBox).parts.map((part) => [localIdBase(part.id), part]));

describe("the person's own parts in a lid's group", () => {
  it("are all that is neither the box nor the lid's", () => {
    const found = lidGroupOwnParts(group([box("case"), knuckles(), handle(), cable()]), isBox);
    expect(found.lidParts).toBe(true);
    expect(found.parts.map((part) => [localIdBase(part.id), Boolean(part.hole)])).toEqual([["handle", false], ["cable", true]]);
    expect(lidGroupOwnParts(group([box("case"), knuckles()]), isBox).parts).toEqual([]);
    expect(lidGroupOwnParts(box("solo"), isBox)).toEqual({ parts: [], lidParts: false });
    // No box in it that is made again: nothing was taken out of the group.
    expect(lidGroupOwnParts(group([box("other"), handle()]), isBox).parts).toEqual([]);
    expect(lidGroupOwnParts(group([box("case"), handle()]), isBox)).toMatchObject({ lidParts: false, parts: [{ name: "handle" }] });
  });

  it("stand where they stood in a group that was not resized, also turned and hidden", () => {
    const parts = own(group([box("case"), knuckles(), handle()]));
    expect(parts.get("handle")).toMatchObject({ x: expect.closeTo(32, 4), z: expect.closeTo(0, 4), elevation: expect.closeTo(10, 4), width: expect.closeTo(6, 4) });
    expect(own(group([box("case"), knuckles(), handle()], { hidden: true })).get("handle")!.hidden).toBeFalsy();
  });

  it("keep their size and their distance to the wall they stand at", () => {
    const body = by(group([box("case"), knuckles(), handle(), cable()]), 30, 20, 20);
    const room = boundsForShapes([lidGroupBodyResized(body, isBox)!]);
    const parts = own(body);
    for (const [id, size] of [["handle", [6, 14, 8]], ["cable", [8, 8, 8]]] as const) {
      const part = parts.get(id)!;
      expect([shapeWidth(part), shapeDepth(part), part.height], id).toEqual(size.map((value) => expect.closeTo(value, 3)));
    }
    expect(boundsForShapes([parts.get("handle")!]).minX - room.maxX).toBeCloseTo(-1, 3);
    expect(boundsForShapes([parts.get("cable")!]).minX - room.minX).toBeCloseTo(-3, 3);
    // Up the wall and along it they keep their share of the way.
    expect((parts.get("handle")!.elevation! + 4 - room.minY) / (room.maxY - room.minY)).toBeCloseTo(14 / 30, 3);
  });

  it("stay on the floor, at the rim or from wall to wall", () => {
    const body = by(group([box("case"), knuckles(), box("foot", { width: 10, depth: 10, height: 4, elevation: -3 }), box("flag", { width: 5, depth: 2, height: 12, x: 20, elevation: 25 }), box("bar", { width: 60, depth: 4, height: 4, elevation: 12 })]), 30, 0, 20);
    const room = boundsForShapes([lidGroupBodyResized(body, isBox)!]);
    const at = (id: string) => boundsForShapes([own(body).get(id)!]);
    expect(at("foot").minY - room.minY).toBeCloseTo(-3, 3);
    expect(at("foot").maxY - at("foot").minY).toBeCloseTo(4, 3);
    expect(at("flag").maxY - room.maxY).toBeCloseTo(7, 3);
    expect(at("flag").maxY - at("flag").minY).toBeCloseTo(12, 3);
    expect([at("bar").minX, at("bar").maxX]).toEqual([expect.closeTo(room.minX, 3), expect.closeTo(room.maxX, 3)]);
  });

  it("turn with the group, and take its stretch where it is mirrored", () => {
    const turned = by(group([box("case"), knuckles(), handle()], { rotation: 90 }), 30, 0, 0);
    const room = lidGroupBodyResized(turned, isBox)!;
    const part = own(turned).get("handle")!;
    expect([part.x - room.x, part.z - room.z].map(Math.abs).sort((a, b) => a - b)).toEqual([expect.closeTo(0, 3), expect.closeTo(47, 3)]);
    expect(shapeWidth(part)).toBeCloseTo(6, 3);
    const plain = group([box("case"), knuckles(), handle()], { mirrorX: true });
    const mirrored = by(plain, shapeWidth(plain), 0, 0);
    expect(shapeWidth(own(mirrored).get("handle")!)).toBeCloseTo(12, 3);
  });
});

describe("the colours of a group with the person's own parts", () => {
  it("stay as they were set", () => {
    const body = group([box("case"), knuckles(), handle()]);
    expect(lidGroupColours({ ...body, multicolor: undefined })).toEqual({ color: body.color });
    expect(lidGroupColours({ ...body, multicolor: true, multicolorFromPaint: true })).toEqual({ color: body.color, multicolor: true, multicolorFromPaint: true });
    // Switched by hand: said so, as a group just built of painted parts takes it for the paint's.
    const byHand = lidGroupColours({ ...body, multicolor: true });
    expect({ ...byHand, has: "multicolorFromPaint" in byHand }).toEqual({ color: body.color, multicolor: true, multicolorFromPaint: undefined, has: true });
    // The handle first: its colour is the group's, and stays though the box comes first once it was made again.
    const handleFirst = group([box("handle", { color: "#0000ff", width: 6, x: 32 }), box("case")]);
    expect(lidGroupColours({ ...handleFirst, color: "#0000ff", multicolor: false })).toMatchObject({ color: "#0000ff", multicolor: false });
  });
});

describe("a resized box in a lid's group", () => {
  it("hands the group on that its parts are taken from", async () => {
    // A cube with a hole and a hinge: the box is made again from the group as the resize left it, not as it stood before.
    const stale = by(group([box("case"), knuckles()]), 0, 0, 20);
    const shapes = [stale, { ...box("lid", { x: 90, height: 6 }), lidFor: { body: "body", options: {} } } as WorkplaneShape];
    const remakeParts = vi.fn(async (list: WorkplaneShape[]) => ({ shapes: list, remade: 1, failed: null, insert: null, insertFailed: null }));
    const editor = { shapes: () => shapes, closed: () => false, remakeParts, layIn: () => true, notice: () => undefined, rebuiltNote: () => "", left: new Map() };
    expect(await rebuildResizedBox(editor as unknown as DrawerRebuildEditor, stale)).toBe("laid");
    expect((remakeParts.mock.calls[0] as unknown[])[2]).toBe(stale);
  });
});
