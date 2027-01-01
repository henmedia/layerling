import { describe, expect, it } from "vitest";
import * as shapeArray from "@/lib/shapeArray";
import { mcpLimitNote, mcpReadSwitches, withMcpLimitNote, withMcpNotes } from "@/lib/mcpLimits";
import type { WorkplaneShape } from "@/types/layerling";
import { runMcpAction } from "./helpers/mcpActionHarness";

// What an assistant asked for and what came of it: a number brought to a limit is named, what cannot be meant is refused.
const box = (id: string): WorkplaneShape => ({ id, name: id, kind: "box", color: "#9bd7f0", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, rotationX: 0, rotationZ: 0, locked: false, hidden: false });

describe("the note about limits", () => {
  it("names only numbers that were not used as given", () => {
    expect(mcpLimitNote({ wall: -5, height: "99999", rim: 4, edge: null }, { wall: 0.4, height: 100, rim: 4, edge: 0.4, fillet: 1 })).toBe("Not every number could be used as given: wall -5 became 0.4, height 99999 became 100.");
    expect(mcpLimitNote({ wall: 0.1 + 0.2, mode: "row" }, { wall: 0.3, mode: "row", bend: undefined })).toBeNull();
    expect(withMcpLimitNote({ id: "a", note: "Flat top." }, { wall: 20 }, { wall: 10 }).note).toBe("Flat top. Not every number could be used as given: wall 20 became 10.");
    const answer = { id: "a" };
    expect(withMcpNotes(answer, null, undefined)).toBe(answer);
  });

  it("reads true and false given as text, and refuses what is no switch", () => {
    expect(mcpReadSwitches({ apply: "false", mirror: "True", inner: null, level: true }, ["apply", "mirror", "inner", "level", "other"])).toEqual({ apply: false, mirror: true, inner: null, level: true });
    expect(() => mcpReadSwitches({ apply: "no" }, ["apply"])).toThrow("apply must be true or false");
    expect(() => mcpReadSwitches({ apply: 1 }, ["apply"])).toThrow("apply must be true or false");
  });
});

describe("import_mesh", () => {
  const triangle = [0, 0, 0, 10, 0, 0, 0, 0, 10];
  const load = (params: Record<string, unknown>) => {
    const made: WorkplaneShape[] = [];
    return runMcpAction("import_mesh", params, {
      canonicalizeShape: (shape: WorkplaneShape) => shape, createLocalId: () => "mesh", displayShapeName: () => "mesh", currentShapes: () => [],
      commitShapes: (shapes: WorkplaneShape[]) => made.push(...shapes), mcpShapeSummary: (shape: WorkplaneShape) => shape,
    }).then((answer) => ({ answer, made }));
  };

  it("refuses a mesh with a number missing instead of moving up all that follow", async () => {
    // JSON has no NaN: it arrives as null.
    await expect(load({ positions: [...triangle, null] })).rejects.toThrow("positions[9] is not a finite number");
    await expect(load({ positions: [null, ...triangle] })).rejects.toThrow("positions[0]");
    await expect(load({ positions: [...triangle.slice(0, 8), Number.POSITIVE_INFINITY] })).rejects.toThrow("positions[8]");
    await expect(load({ positions: triangle, normals: [0, 1, null, 0, 1, 0, 0, 1, 0] })).rejects.toThrow("normals[2]");
  });

  it("takes a good mesh as before, and says what it did not use as given", async () => {
    const plain = await load({ positions: triangle, normals: null });
    expect(plain.made[0]).toMatchObject({ width: 10, depth: 10 });
    expect(plain.answer).not.toHaveProperty("note");
    const flat = await load({ positions: triangle, width: 0, normals: [0, 1, 0] });
    expect(flat.made[0].width).toBe(0.1);
    expect(flat.answer.note).toBe("Not every number could be used as given: width 0 became 0.1. normals had no effect: there must be as many numbers as in positions.");
  });
});

describe("array_objects", () => {
  const repeat = (params: Record<string, unknown>) => runMcpAction("array_objects", { ids: ["a"], ...params }, {
    ...shapeArray, mcpObjectIds: (ids: string[]) => ids, currentShapes: () => [box("a")], selectedIdsRef: { current: [] }, shapesRef: { current: [box("a")] }, workspaceSettingsRef: { current: {} },
    boundsForShapes: () => ({ minX: -5, maxX: 5, minY: 0, maxY: 10, minZ: -5, maxZ: 5 }), arrayPieceSize: () => ({ x: 10, y: 10, z: 10 }), plateMiddleOfShapes: () => ({ x: 50, z: 0 }),
    arraySettingsResolved: (settings: shapeArray.ArraySettings) => shapeArray.arrayWithRingRadius(settings, { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }),
    arrayCopies: (_sources: unknown, settings: shapeArray.ArraySettings) => Array.from({ length: shapeArray.arrayPieceCount(settings) - 1 }, (_value, index) => box(`c${index}`)),
    setRotationPivot: () => undefined, commitShapes: () => true, committedSummary: (shape: WorkplaneShape) => shape.id,
  }) as Promise<{ settings: { layers?: number; count: number }; copies: string[]; note?: string }>;

  it("names the layers that were built", async () => {
    const grid = await repeat({ mode: "grid", count: 5, rows: 5, layers: 20 });
    expect(grid.copies).toHaveLength(99);
    expect(grid.settings.layers).toBe(4);
    expect(grid.note).toContain("layers 20 became 4");
    const circle = await repeat({ mode: "circle", count: 30, layers: 9 });
    expect(circle.settings.layers).toBe(3);
    expect(circle.note).toContain("layers 9 became 3");
  });

  it("names a count held to 100, rows and rings left out, and nothing where all were built", async () => {
    expect((await repeat({ mode: "row", count: 500 })).note).toBe("Not every number could be used as given: count 500 became 100.");
    expect((await repeat({ mode: "grid", count: 30, rows: 9 })).note).toBe("Not every number could be used as given: rows 9 became 3.");
    expect((await repeat({ mode: "circle", count: 60, rings: 3 })).note).toContain("rings 3 became 1");
    for (const all of [{ mode: "row", count: 3 }, { mode: "grid", count: 5, rows: 5, layers: 4 }, { mode: "circle", count: 6, rings: 2 }]) expect(await repeat(all)).not.toHaveProperty("note");
  });
});

describe("lists of numbers", () => {
  it("measures no angle at a point with a number missing", async () => {
    const angle = (points: unknown) => runMcpAction("measure_angle", { points, show: false }, { angleAtVertex: () => 90, formatProtractorAngle: String }, ["mcpFiniteNumberArray"]);
    await expect(angle([[0, null, 0, 0], [1, 0, 0], [0, 1, 0]])).rejects.toThrow("points must be three [x, y, z] points");
    await expect(angle([[0, 0, 0], [1, 0, 0], [0, 1, 0]])).resolves.toMatchObject({ angle: 90 });
  });

  it("deletes no face when one of the ids is none", async () => {
    const remove = (faceIds: unknown) => runMcpAction("delete_faces", { id: "a", faceIds }, { findShape: box, deleteFacesShape: async (_shape: unknown, ids: number[]) => ({ shape: box("a"), deletedIds: ids }), historyViewStateRef: { current: {} }, shapesRef: { current: [] }, commitShapes: () => true, committedSummary: (shape: unknown) => shape }, ["mcpNumberArray"]);
    await expect(remove([3, "4"])).rejects.toThrow("Give faceIds from layerling_list_faces");
    await expect(remove([3, 4])).resolves.toMatchObject({ deletedFaceIds: [3, 4] });
  });
});
