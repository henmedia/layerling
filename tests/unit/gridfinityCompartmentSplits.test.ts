import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  GRIDFINITY_LIP_HEIGHT,
  gridfinityCompartmentLabel,
  gridfinityCompartmentLabelCell,
  gridfinityCompartmentParts,
  gridfinityCompartmentPartsMax,
  gridfinityCompartmentPieces,
  gridfinityCompartmentSplitPatch,
  gridfinityCompartments,
  gridfinityDividerBound,
  gridfinityLabelTextPlaces,
  gridfinityLabelledTriangles,
  gridfinityListPatch,
  gridfinityPartPositionPatch,
  gridfinityPartPositions,
  gridfinityPlan,
  normalizeGridfinityCompartmentSplits,
} from "@/lib/gridfinityGeometry";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { mcpGridfinityListParams } from "@/lib/mcpShapeSettings";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Single compartments of a Gridfinity bin split further into evenly spaced parts (#1799): the parts take the place of
 * their compartment, with dividers as the bin's between them, and the label, the scoops and the limits follow.
 */

type V = [number, number, number];

/** A bin of 2 x 1 x 3 units, 3 compartments across and 2 deep: each 26.4 x 19.2 mm inside, dividers 1.2 mm thick. */
const bin = (fields: Record<string, unknown> = {}) => ({ width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, ...fields });
const round = (n: number) => Number(n.toFixed(9)) + 0;

function signedVolume(triangles: V[][]) {
  return triangles.reduce((sum, [a, b, c]) => sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
}

/** Every directed edge appears once and its reverse once: closed, consistently wound, two-manifold. */
function openEdges(triangles: V[][]) {
  const ids = new Map<string, number>();
  const id = (v: V) => {
    const key = v.map((n) => Math.round(n * 1e5)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const directed = new Map<string, number>();
  triangles.forEach((t) => {
    const [a, b, c] = t.map(id);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) directed.set(`${p},${q}`, (directed.get(`${p},${q}`) ?? 0) + 1);
  });
  return [...directed].filter(([key, count]) => count !== 1 || directed.get(key.split(",").reverse().join(",")) !== 1).length;
}

describe("Gridfinity compartments split further (#1799)", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  it("builds a bin without splits as before, every compartment its own single part", () => {
    const cells = gridfinityCompartments(bin())!.cells;
    expect(cells).toHaveLength(6);
    cells.forEach((cell) => {
      expect(cell.part).toEqual({ column: 0, row: 0 });
      expect(cell.parts).toEqual({ x: 1, z: 1 });
    });
    expect(gridfinityLabelledTriangles(runtime, bin({ gridfinityCompartmentSplits: [] }))).toEqual(gridfinityLabelledTriangles(runtime, bin()));
  });

  it("puts a split compartment's parts in its place, evenly spaced with a divider between two", () => {
    const cells = gridfinityCompartments(bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2 }] }))!.cells;
    expect(cells).toHaveLength(7);
    const parts = cells.filter((cell) => cell.column === 1 && cell.row === 0);
    // 26.4 mm less a divider of 1.2 mm in two: 12.6 mm each, either side of the middle.
    expect(parts.map((cell) => [cell.centre.x, cell.centre.z, cell.hx, cell.hz].map(round))).toEqual([[-6.9, -10.2, 6.3, 9.6], [6.9, -10.2, 6.3, 9.6]]);
    expect(parts.map((cell) => cell.part)).toEqual([{ column: 0, row: 0 }, { column: 1, row: 0 }]);
    // The middle compartment lies against the back wall only; so do both its parts, and neither against the side walls.
    parts.forEach((cell) => expect(cell.onWall).toEqual({ back: true, front: false, left: false, right: false }));
    // The other compartments are as they were.
    expect(cells.filter((cell) => cell.column !== 1 || cell.row !== 0).map((cell) => [cell.centre.x, cell.centre.z].map(round))).toEqual([[-27.6, -10.2], [27.6, -10.2], [-27.6, 10.2], [0, 10.2], [27.6, 10.2]]);
  });

  it("splits a corner compartment both ways, the outer parts against the bin's walls", () => {
    const parts = gridfinityCompartments(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 1, x: 2, z: 2 }] }))!.cells.filter((cell) => cell.column === 0 && cell.row === 1);
    expect(parts).toHaveLength(4);
    expect(parts.map((cell) => cell.onWall)).toEqual([
      { back: false, front: false, left: true, right: false },
      { back: false, front: false, left: false, right: false },
      { back: false, front: true, left: true, right: false },
      { back: false, front: true, left: false, right: false },
    ]);
    // 19.2 mm deep less a divider in two: 9 mm each.
    parts.forEach((cell) => expect(round(cell.hz)).toBe(4.5));
  });

  it("builds a closed mesh that holds the new dividers", () => {
    const whole = gridfinityLabelledTriangles(runtime, bin({ gridfinityScoopFront: true })) as V[][];
    const split = bin({ gridfinityScoopFront: true, gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 3 }, { column: 2, row: 1, z: 2 }] });
    const mesh = gridfinityLabelledTriangles(runtime, split) as V[][];
    expect(openEdges(mesh)).toBe(0);
    // Two dividers 1.2 mm thick across a row and one along a compartment: at least their footprint times a few mm of height.
    expect(signedVolume(mesh) - signedVolume(whole)).toBeGreaterThan((2 * 19.2 + 26.4) * 1.2 * 5);
    const pieces = gridfinityCompartmentPieces(split)!;
    expect(pieces.cells).toHaveLength(9);
    // A front scoop in every part along the front, against the wall or the new divider alike.
    pieces.cells.forEach((cell) => expect(cell.scoops?.scoops.map((scoop) => scoop.wall)).toEqual(["front"]));
    expect(gridfinityDividerBound(gridfinityPlan(split), pieces)).toBeGreaterThan(gridfinityDividerBound(gridfinityPlan(bin({ gridfinityScoopFront: true })), gridfinityCompartmentPieces(bin({ gridfinityScoopFront: true }))!));
  });

  it("keeps each part 6 mm wide, at most 6 a way and 40 compartments in all", () => {
    // 26.4 mm across takes three parts of 6 mm with two dividers, not four.
    expect(gridfinityCompartmentParts(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 9 }] }), 0, 0)).toEqual({ x: 3, z: 1 });
    expect(gridfinityCompartmentPartsMax(bin(), 0, 0, "x")).toBe(3);
    expect(gridfinityCompartmentPartsMax(bin(), 0, 0, "z")).toBe(2);
    // A bin of 6 x 4 units with 8 x 5 compartments has its 40 already: no compartment is split further.
    const full = { width: 251.5, depth: 167.5, gridfinityCompartmentsX: 8, gridfinityCompartmentsZ: 5 };
    expect(gridfinityCompartments(bin({ ...full, gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }] }))!.cells).toHaveLength(40);
    expect(gridfinityCompartmentPartsMax(bin(full), 0, 0, "x")).toBe(1);
    // With 36, taken from the back left: the first keeps its 3 deep and is lowered to 1 across, which leaves 2 for the next.
    const near = bin({ ...full, gridfinityCompartmentsX: 9, gridfinityCompartmentsZ: 4, gridfinityCompartmentSplits: [{ column: 3, row: 2, x: 2 }, { column: 0, row: 0, x: 2, z: 3 }] });
    expect(gridfinityCompartments(near)!.cells).toHaveLength(39);
    expect(gridfinityCompartmentParts(near, 0, 0)).toEqual({ x: 1, z: 3 });
    expect(gridfinityCompartmentParts(near, 3, 2)).toEqual({ x: 2, z: 1 });
  });

  it("ignores a split of a compartment the bin does not have and the second entry for the same compartment", () => {
    const cells = gridfinityCompartments(bin({ gridfinityCompartmentSplits: [{ column: 5, row: 0, x: 2 }, { column: 0, row: 0, x: 2 }, { column: 0, row: 0, x: 3 }] }))!.cells;
    expect(cells).toHaveLength(7);
    expect(gridfinityCompartmentParts(bin({ gridfinityCompartmentsX: 1, gridfinityCompartmentsZ: 1, gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }] }), 0, 0)).toEqual({ x: 1, z: 1 });
  });

  it("stands a split compartment's label in the part along its side furthest left or back, with its text", () => {
    // A bin of 3 x 2 units: each compartment 40.4 x 40.2 mm inside, its parts about 19.6 mm each way, room for a label.
    const labelled = (side: "back" | "front" | "left" | "right") => bin({
      width: 125.5,
      depth: 83.5,
      gridfinityCompartmentSplits: [{ column: 1, row: 1, x: 2, z: 2 }],
      gridfinityCompartmentLabels: [{ column: 1, row: 1, side, text: "M3" }],
    });
    const at = { back: { column: 0, row: 0 }, front: { column: 0, row: 1 }, left: { column: 0, row: 0 }, right: { column: 1, row: 0 } } as const;
    for (const side of ["back", "front", "left", "right"] as const) {
      const shape = labelled(side);
      expect(gridfinityCompartmentLabelCell(shape, 1, 1, side)?.part, side).toEqual(at[side]);
      const withLabel = gridfinityCompartmentPieces(shape)!.cells.filter((cell) => cell.labels);
      expect(withLabel, side).toHaveLength(1);
      expect(withLabel[0].centre, side).toEqual(gridfinityCompartmentLabelCell(shape, 1, 1, side)!.centre);
      expect(gridfinityCompartmentLabel(shape, 1, 1)?.side, side).toBe(side);
      expect(gridfinityLabelTextPlaces(shape).map((place) => place.text), side).toEqual(["M3"]);
    }
  });

  it("writes a split as the settings window writes it, and none for a compartment made whole again", () => {
    const shape = bin({ gridfinityCompartmentSplits: [{ column: 2, row: 1, z: 2 }] });
    expect(gridfinityCompartmentSplitPatch(shape, 0, 0, "x", 3)).toStrictEqual({ gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 3 }, { column: 2, row: 1, z: 2 }] });
    expect(gridfinityCompartmentSplitPatch(shape, 2, 1, "x", 2)).toStrictEqual({ gridfinityCompartmentSplits: [{ column: 2, row: 1, x: 2, z: 2 }] });
    expect(gridfinityCompartmentSplitPatch(shape, 2, 1, "z", 1)).toStrictEqual({ gridfinityCompartmentSplits: undefined });
  });

  it("reads splits from outside: whole numbers within 1 to 6, one per compartment, also as the text layerling_read_scene gives", () => {
    expect(normalizeGridfinityCompartmentSplits("no list")).toBeUndefined();
    expect(normalizeGridfinityCompartmentSplits([
      { column: 0, row: 0, x: 2.4, z: 9 },
      { column: 0, row: 0, x: 3 },
      { column: 1, row: 0, x: 1 },
      { column: -1, row: 0, x: 2 },
      { column: "a", row: 0, x: 2 },
      null,
      { column: 1.6, row: 1, z: 2 },
    ])).toStrictEqual([{ column: 0, row: 0, x: 2, z: 6 }, { column: 2, row: 1, z: 2 }]);
    const split = [{ column: 1, row: 0, x: 2 }];
    expect(gridfinityListPatch(mcpGridfinityListParams({ gridfinityCompartmentSplits: JSON.stringify(split) }))).toStrictEqual({ gridfinityCompartmentSplits: split });
    expect(gridfinityListPatch({ gridfinityCompartmentSplits: [] })).toStrictEqual({ gridfinityCompartmentSplits: undefined });
  });

  it("builds the walls between a compartment's parts where they were moved to, each part kept 6 mm wide", () => {
    // The middle compartment runs from -13.2 to 13.2: a wall 8 mm from its left face leaves 8 - 0.6 = 7.4 mm and 17.8 mm.
    const moved = gridfinityCompartments(bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, positionsX: [8] }] }))!.cells.filter((cell) => cell.column === 1 && cell.row === 0);
    expect(moved.map((cell) => [cell.x0, cell.x1].map(round))).toEqual([[-13.2, -5.8], [-4.6, 13.2]]);
    // 3 mm is too near the face: held at 6.6, a part of 6 mm. Of three parts, the second wall is pushed a divider and 6 mm past the first.
    const widths = (positionsX: number[], x: number) => gridfinityCompartments(bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x, positionsX }] }))!.cells.filter((cell) => cell.column === 1 && cell.row === 0).map((cell) => round(cell.x1 - cell.x0));
    expect(widths([3], 2)).toEqual([6, 19.2]);
    expect(widths([7.5, 7], 3)).toEqual([6.4, 6, 11.6]);
    // Deep: the back compartment runs from -19.8 to -0.6, a wall 7 mm from its back face.
    expect(gridfinityCompartments(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, z: 2, positionsZ: [7] }] }))!.cells.filter((cell) => cell.column === 0 && cell.row === 0).map((cell) => [cell.z0, cell.z1].map(round))).toEqual([[-19.8, -13.4], [-12.2, -0.6]]);
  });

  it("builds evenly spaced parts as before without moved walls, or with a list that does not fit their number", () => {
    const even = gridfinityCompartments(bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 3 }] }))!.cells;
    for (const positionsX of [[], [8], [8, 12, 16], [8, Number.NaN]]) {
      expect(gridfinityCompartments(bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 3, positionsX }] }))!.cells, JSON.stringify(positionsX)).toEqual(even);
    }
    // A compartment dragged too narrow for its parts builds fewer, evenly spaced, and its walls come back once it is wide again.
    const narrow = bin({ gridfinityDividerPositionsX: [27, 41], gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, positionsX: [8] }] });
    expect(gridfinityCompartmentParts(narrow, 1, 0)).toEqual({ x: 1, z: 1 });
    const wide = gridfinityCompartments({ ...narrow, gridfinityDividerPositionsX: [27, 54.6] })!.cells.filter((cell) => cell.column === 1 && cell.row === 0);
    expect(wide.map((cell) => round(cell.x1 - cell.x0))).toEqual([7.4, 17.8]);
  });

  it("keeps a compartment's moved walls when its parts the other way change, and puts them back evenly spaced when its own do", () => {
    const shape = bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, z: 2, positionsX: [8], positionsZ: [7] }] });
    expect(gridfinityCompartmentSplitPatch(shape, 1, 0, "z", 1)).toStrictEqual({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, positionsX: [8] }] });
    expect(gridfinityCompartmentSplitPatch(shape, 1, 0, "x", 3)).toStrictEqual({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 3, z: 2, positionsZ: [7] }] });
    expect(gridfinityCompartmentSplitPatch(shape, 1, 0, "x", 2)).toStrictEqual({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, z: 2, positionsX: [8], positionsZ: [7] }] });
    // A list on an axis built whole goes, and an axis kept without a list writes none.
    expect(gridfinityCompartmentSplitPatch(bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, z: 2, positionsX: [8] }] }), 1, 0, "x", 1)).toStrictEqual({ gridfinityCompartmentSplits: [{ column: 1, row: 0, z: 2 }] });
    expect(gridfinityCompartmentSplitPatch(bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2 }] }), 1, 0, "z", 2)).toStrictEqual({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, z: 2 }] });
  });

  it("moves one wall between a compartment's parts and leaves the others where they are built", () => {
    const shape = bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 3 }, { column: 0, row: 1, z: 2 }] });
    // Three parts of (26.4 - 2.4) / 3 = 8 mm: walls at 8.6 and 17.8; the second goes to 17, and from 10 is held 7.2 past the first.
    expect(gridfinityPartPositionPatch(shape, 1, 0, "x", 1, 17)).toStrictEqual({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 3, positionsX: [8.6, 17] }, { column: 0, row: 1, z: 2 }] });
    expect(gridfinityPartPositionPatch(shape, 1, 0, "x", 1, 10).gridfinityCompartmentSplits![0].positionsX!.map(round)).toEqual([8.6, 15.8]);
    // Moved walls not dragged keep their numbers exactly: the front left compartment, its parts not round its middle.
    const moved = bin({ gridfinityCompartmentSplits: [{ column: 0, row: 1, x: 3, positionsX: [8.3, 17.1] }] });
    expect(gridfinityPartPositionPatch(moved, 0, 1, "x", 1, 18).gridfinityCompartmentSplits![0].positionsX).toStrictEqual([8.3, 18]);
    // Moved walls are read in order and kept a divider and 6 mm apart, as the build reads them.
    expect(gridfinityPartPositions(bin({ gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 3, positionsX: [17.8, 8.6] }] }), 1, 0, "x").map(round)).toEqual([8.6, 17.8]);
    // Nothing for a wall the compartment does not have, a compartment the bin does not have, or a place that is no number.
    expect(gridfinityPartPositionPatch(shape, 1, 0, "x", 2, 15)).toStrictEqual({});
    expect(gridfinityPartPositionPatch(shape, 2, 0, "x", 0, 15)).toStrictEqual({});
    expect(gridfinityPartPositionPatch(bin({ gridfinityCompartmentSplits: [{ column: 5, row: 0, x: 2 }] }), 5, 0, "x", 0, 10)).toStrictEqual({});
    expect(gridfinityPartPositionPatch(shape, 1, 0, "x", 0, Number.NaN)).toStrictEqual({});
  });

  it("reads moved walls from outside, tells them apart for undo and saves them in a project", async () => {
    // A list on an axis not split that way is dropped, and so is an empty one.
    expect(normalizeGridfinityCompartmentSplits([{ column: 0, row: 0, x: 2, positionsX: [] }])).toStrictEqual([{ column: 0, row: 0, x: 2 }]);
    expect(normalizeGridfinityCompartmentSplits([{ column: 0, row: 0, x: 2, positionsX: [8, "a", 1e9, 3, 4, 5, 6, 7], positionsZ: [] }, { column: 1, row: 0, z: 2, positionsX: [8], positionsZ: "no list" }])).toStrictEqual([
      { column: 0, row: 0, x: 2, positionsX: [8, 1e6, 3, 4, 5] },
      { column: 1, row: 0, z: 2 },
    ]);
    const shape = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 83.5, width: 83.5, depth: 41.5, height: 25.4, rotation: 0, color: "#4f7fa8", gridfinityType: "bin", gridfinityCompartmentsX: 3, gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, positionsX: [8] }] } as WorkplaneShape);
    for (const change of [[{ column: 1, row: 0, x: 2 }], [{ column: 1, row: 0, x: 2, positionsX: [9] }], [{ column: 1, row: 0, x: 2, positionsX: [8], positionsZ: [7] }]]) {
      expect(workplaneShapesEqual(shape, { ...shape, gridfinityCompartmentSplits: change }), JSON.stringify(change)).toBe(false);
    }
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, positionsX: [8] }] })).toBe(true);
    const save = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "splits",
      projectName: "Splits",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const [loaded] = (await importLylProject(await save([shape]))).shapes;
    expect(workplaneShapesEqual(loaded, shape)).toBe(true);
    for (const positionsX of [["x"], 20, [-1], [2e6], Array(65).fill(10)]) {
      const wrong = { ...shape, gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, positionsX }] } as unknown as WorkplaneShape;
      await expect(importLylProject(await save([wrong])), JSON.stringify(positionsX)).rejects.toThrow();
    }
  });

  it("tells splits apart for undo and the scene", () => {
    const shape = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 83.5, width: 83.5, depth: 41.5, height: 25.4, rotation: 0, color: "#4f7fa8", gridfinityType: "bin", gridfinityCompartmentsX: 3, gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2 }] } as WorkplaneShape);
    for (const change of [{ gridfinityCompartmentSplits: undefined }, { gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 3 }] }, { gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2, z: 2 }] }, { gridfinityCompartmentSplits: [{ column: 2, row: 0, x: 2 }] }]) {
      expect(workplaneShapesEqual(shape, { ...shape, ...change }), JSON.stringify(change)).toBe(false);
    }
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityCompartmentSplits: [{ column: 1, row: 0, x: 2 }] })).toBe(true);
  });
});
