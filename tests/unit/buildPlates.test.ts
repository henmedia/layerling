import { describe, expect, it } from "vitest";
import {
  firstPlateCornerLabel,
  freePlates,
  MAX_BUILD_PLATES,
  PLATE_GAP,
  normalizePlateNames,
  packOntoPlates,
  piecesOntoOwnPlates,
  plateCenterX,
  plateCount,
  plateIndexAt,
  plateOfShape,
  plateOverhangs,
  platesExtentX,
  platesMoved,
  platesRemoved,
  platesWithAdded,
  shapesAfterPlateResize,
  shapesMovedToPlate,
  shapesOntoOwnPlates,
} from "@/lib/buildPlates";
import { shapeBedFootprint } from "@/lib/printBed";
import { normalizeWorkspaceSettings, workspaceWithSavedDefault } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, x: number, z = 0, width = 20, depth = 10, height = 10): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z, elevation: 0, size: Math.max(width, depth), width, depth, height, rotation: 0,
});

// Three plates of 200 × 150 mm: their middles at 0, 220 and 440.
const ws = { width: 200, depth: 150, plates: ["", "Lid", ""] };

describe("build plates side by side (Discussion #456)", () => {
  it("keeps one plate for a design without plates, as before", () => {
    const one = { width: 200, depth: 150 };
    expect(plateCount(one)).toBe(1);
    expect(plateOfShape(one, box("a", 900))).toBe(0);
    expect(platesExtentX(one)).toEqual({ minX: -100, maxX: 100 });
  });

  it("lays the plates out to the right with a gap", () => {
    expect(plateCount(ws)).toBe(3);
    expect(plateCenterX(ws, 0)).toBe(0);
    expect(plateCenterX(ws, 1)).toBe(200 + PLATE_GAP);
    expect(plateCenterX(ws, 2)).toBe(2 * (200 + PLATE_GAP));
    expect(platesExtentX(ws)).toEqual({ minX: -100, maxX: 540 });
  });

  it("puts a body on the plate under the middle of its footprint", () => {
    expect(plateOfShape(ws, box("a", 30))).toBe(0);
    expect(plateOfShape(ws, box("b", 230))).toBe(1);
    expect(plateOfShape(ws, box("c", 2000))).toBe(2);
    expect(plateOfShape(ws, box("d", -500))).toBe(0);
    // In the gap it goes to the nearer plate.
    expect(plateIndexAt(ws, 105)).toBe(0);
    expect(plateIndexAt(ws, 115)).toBe(1);
  });

  it("checks each body against its own plate", () => {
    const printer = { width: 200, depth: 150, height: 100 };
    const fits = box("fits", 220 + 80, 0, 20); // reaches 310, plate 2 ends at 320
    const past = box("past", 220 + 95, 0, 20); // reaches 325
    const onFirst = box("first", 90, 0, 20); // reaches 100, the first plate's edge
    const overhangs = plateOverhangs([fits, past, onFirst], ws, printer);
    expect(overhangs.map((overhang) => overhang.shape.id)).toEqual(["past"]);
    expect(overhangs[0].right).toBeCloseTo(5, 6);
    // The body is named as it stands, not moved into its plate's frame.
    expect(overhangs[0].shape).toBe(past);
  });

  it("counts the build height from the lowest body on each plate", () => {
    const printer = { width: 200, depth: 150, height: 50 };
    const sunk = { ...box("sunk", 0, 0, 10, 10, 10), elevation: -40 };
    const tall = { ...box("tall", 220, 0, 10, 10, 45) };
    // Together on one plate the tall one would reach 85 above the sunk one; on its own plate it fits.
    expect(plateOverhangs([sunk, tall], ws, printer)).toEqual([]);
  });

  it("adds plates up to the limit", () => {
    expect(platesWithAdded(ws, " Base ")).toEqual(["", "Lid", "", "Base"]);
    const full = { width: 200, depth: 150, plates: Array.from({ length: MAX_BUILD_PLATES }, () => "") };
    expect(platesWithAdded(full)).toBeNull();
    expect(normalizePlateNames(Array.from({ length: 20 }, () => "x"))).toHaveLength(MAX_BUILD_PLATES);
    expect(normalizePlateNames([""])).toBeUndefined();
    expect(normalizePlateNames(["Only"])).toEqual(["Only"]);
  });

  it("moves bodies onto another plate at the same spot", () => {
    const shapes = [box("a", 30, 12), box("b", 230)];
    const moved = shapesMovedToPlate(ws, shapes, new Set(["a"]), 2);
    expect(moved[0].x).toBeCloseTo(440 + 30, 6);
    expect(moved[0].z).toBe(12);
    expect(moved[1]).toBe(shapes[1]);
  });

  it("removes a plate and moves the later plates up with their bodies", () => {
    const shapes = [box("a", 10), box("b", 230), box("c", 450)];
    const kept = platesRemoved(ws, shapes, 1, "move");
    expect(kept.plates).toEqual(["", ""]);
    expect(kept.shapes.map((shape) => shape.x)).toEqual([10, 10, 230]);
    const gone = platesRemoved(ws, shapes, 1, "delete");
    expect(gone.removedIds).toEqual(["b"]);
    expect(gone.shapes.map((shape) => [shape.id, shape.x])).toEqual([["a", 10], ["c", 230]]);
    // Without plate 1 the next one lies at the origin.
    const firstGone = platesRemoved(ws, shapes, 0, "move");
    expect(firstGone.plates).toEqual(["Lid", ""]);
    expect(firstGone.shapes.map((shape) => shape.x)).toEqual([10, 10, 230]);
  });

  it("reorders plates with their bodies", () => {
    const shapes = [box("a", 10), box("b", 230), box("c", 450)];
    const result = platesMoved(ws, shapes, 0, 2);
    expect(result.plates).toEqual(["Lid", "", ""]);
    expect(result.shapes.map((shape) => [shape.id, shape.x])).toEqual([["a", 450], ["b", 10], ["c", 230]]);
  });

  it("keeps each body on its plate when the plates change size", () => {
    const shapes = [box("a", 10), box("b", 230)];
    const larger = { ...ws, width: 250 };
    const moved = shapesAfterPlateResize(ws, larger, shapes);
    expect(moved[0].x).toBe(10);
    expect(moved[1].x).toBe(270 + 10);
    expect(plateOfShape(larger, moved[1])).toBe(1);
  });

  it("arranges bodies onto the plates row by row and opens new plates", () => {
    const one = { width: 100, depth: 100 };
    // Each 40 × 40: two fit in a row (5 + 40 + 5 + 40 + 5 = 95), two rows on a plate: four per plate.
    const shapes = Array.from({ length: 6 }, (_, index) => box(`p${index}`, 0, 0, 40, 40));
    const packed = packOntoPlates(one, shapes, new Set(shapes.map((shape) => shape.id)));
    expect(packed.plateCount).toBe(2);
    expect(packed.leftOver).toEqual([]);
    const plates = packed.shapes.map((shape) => plateOfShape({ ...one, plates: ["", ""] }, shape));
    expect(plates.filter((plate) => plate === 0)).toHaveLength(4);
    expect(plates.filter((plate) => plate === 1)).toHaveLength(2);
    // Every packed body lies wholly on its plate and none overlap.
    const printer = { width: 100, depth: 100 };
    expect(plateOverhangs(packed.shapes, { ...one, plates: ["", ""] }, printer)).toEqual([]);
    const prints = packed.shapes.map(shapeBedFootprint);
    for (let i = 0; i < prints.length; i += 1) {
      for (let j = i + 1; j < prints.length; j += 1) {
        const a = prints[i];
        const b = prints[j];
        const overlap = a.minX < b.maxX - 1e-6 && b.minX < a.maxX - 1e-6 && a.minZ < b.maxZ - 1e-6 && b.minZ < a.maxZ - 1e-6;
        expect(overlap).toBe(false);
      }
    }
  });

  it("leaves a body larger than a plate where it is", () => {
    const one = { width: 100, depth: 100 };
    const huge = box("huge", 7, 3, 150, 20);
    const packed = packOntoPlates(one, [huge], new Set(["huge"]));
    expect(packed.leftOver).toEqual(["huge"]);
    // Too large, not short of room: it is not among noRoom.
    expect(packed.noRoom).toEqual([]);
    expect(packed.shapes[0]).toBe(huge);
  });

  it("keeps the plates with the design, never in the default workplane", () => {
    const design = normalizeWorkspaceSettings({ width: 200, depth: 150, plates: ["", "Lid"] });
    expect(design.plates).toEqual(["", "Lid"]);
    expect(normalizeWorkspaceSettings({ width: 200, depth: 150 }).plates).toBeUndefined();
    const withDefault = workspaceWithSavedDefault(design, normalizeWorkspaceSettings({ width: 300, depth: 300 }));
    expect(withDefault.plates).toEqual(["", "Lid"]);
  });
});

describe("what the first plate says in its corner (Discussion #1860)", () => {
  const label = (index: number) => `Plate ${index + 1}: named`;

  it("stays the design's name alone while the plate has no name of its own", () => {
    expect(firstPlateCornerLabel({ width: 200, depth: 200 }, "Gearbox", label)).toEqual({ title: "Gearbox", subtitle: "" });
    expect(firstPlateCornerLabel({ width: 200, depth: 200, plates: ["", "Lid"] }, "Gearbox", label)).toEqual({ title: "Gearbox", subtitle: "" });
  });

  it("shows the plate's own label, as the further plates do, under the design's name once the plate has a name", () => {
    expect(firstPlateCornerLabel({ width: 200, depth: 200, plates: ["Main Plate 5x5", "Padding Part"] }, "Base plate templates", label))
      .toEqual({ title: "Plate 1: named", subtitle: "Base plate templates" });
  });

  it("shows the plate's label alone in a design without a name", () => {
    expect(firstPlateCornerLabel({ width: 200, depth: 200, plates: ["Main Plate 5x5"] }, " ", label)).toEqual({ title: "Plate 1: named", subtitle: "" });
  });
});

describe("each piece on a plate of its own (Discussion #2242)", () => {
  const bed = { width: 200, depth: 200 };

  it("puts each piece in the middle of the next empty plate, opening new ones", () => {
    // A 2 x 2 split of a plate on plate 1: pieces of 180 x 180 where their cells were.
    const pieces = [box("a", -90, -90, 180, 180), box("b", 90, -90, 180, 180), box("c", -90, 90, 180, 180), box("d", 90, 90, 180, 180)];
    const placed = shapesOntoOwnPlates({ width: 200, depth: 200 }, pieces, ["a", "b", "c", "d"], bed)!;
    expect(placed.plates).toEqual(["", "", "", ""]);
    // Plates 220 mm apart (200 + PLATE_GAP), each piece in the middle of one.
    expect(placed.shapes.map((shape) => [shape.id, shape.x, shape.z])).toEqual([["a", 0, 0], ["b", 220, 0], ["c", 440, 0], ["d", 660, 0]]);
  });

  it("passes over a plate a solid body stands on, not one with only a ruler, and keeps the names of the plates", () => {
    const ruler = { ...box("ruler", 220, 0), kind: "ruler" } as WorkplaneShape;
    const locked = { ...box("locked", 0, 0), locked: true };
    const workspace = { width: 200, depth: 200, plates: ["Main", "", "", "Spare"] };
    const pieces = [box("a", 0, 0, 150, 150), box("b", 0, 0, 150, 150)];
    const placed = shapesOntoOwnPlates(workspace, [ruler, locked, ...pieces], ["a", "b"], bed)!;
    expect(placed.plates).toEqual(["Main", "", "", "Spare"]);
    expect(placed.shapes.map((shape) => shape.x)).toEqual([220, 0, 220, 440]);
    expect(placed.shapes.slice(0, 2)).toEqual([ruler, locked]);
  });

  it("turns a piece a quarter where it fits the bed only turned", () => {
    const narrow = { width: 150, depth: 250 };
    const placed = shapesOntoOwnPlates(narrow, [box("long", 0, 0, 240, 100)], ["long"], narrow)!;
    expect(placed.shapes[0].rotation).toBe(90);
    expect(plateOverhangs(placed.shapes, narrow, narrow)).toEqual([]);
  });

  it("centres a piece on its footprint and follows the rows of plates", () => {
    const workspace = { width: 200, depth: 200, plates: ["", ""], platesPerRow: 2 };
    const pieces = Array.from({ length: 3 }, (_, index) => box(`p${index}`, 3, 7, 100, 60));
    const placed = shapesOntoOwnPlates(workspace, pieces, pieces.map((piece) => piece.id), bed)!;
    expect(placed.plates).toEqual(["", "", ""]);
    // The third plate starts the second row, 220 mm in front of the first.
    expect(placed.shapes.map((shape) => [shape.x, shape.z])).toEqual([[0, 0], [220, 0], [0, 220]]);
  });

  it("passes over the spot where a new plate would go when a body stands there", () => {
    // One plate, a bin beside it where plate 2 will come: piece b goes onto plate 3.
    const bin = box("bin", 220, 0, 60, 60);
    const placed = shapesOntoOwnPlates({ width: 200, depth: 200 }, [bin, box("a", 0, 0, 150, 150), box("b", 0, 0, 150, 150)], ["a", "b"], bed)!;
    expect(placed.shapes.map((shape) => shape.x)).toEqual([220, 0, 440]);
    expect(freePlates({ width: 200, depth: 200 }, [bin], bed)).toBe(MAX_BUILD_PLATES - 1);
  });

  it("turns a piece of a plate turned at an angle to the nearest quarter, and measures a hidden piece as shown", () => {
    const placed = shapesOntoOwnPlates({ width: 200, depth: 200 }, [{ ...box("a", 0, 0, 180, 150), rotation: 30 }], ["a"], bed)!;
    expect(placed.shapes[0].rotation).toBe(0);
    const narrow = { width: 150, depth: 250 };
    const hidden = shapesOntoOwnPlates(narrow, [{ ...box("long", 0, 0, 240, 100), hidden: true }], ["long"], narrow)!;
    expect(hidden.shapes[0].rotation).toBe(90);
  });

  it("counts no free plates where the plates are smaller than the bed", () => {
    expect(freePlates({ width: 200, depth: 180 }, [], bed)).toBeNull();
  });

  it("gives up when the design cannot hold a plate for every piece, or a piece fits the bed neither way", () => {
    const pieces = Array.from({ length: MAX_BUILD_PLATES + 1 }, (_, index) => box(`p${index}`, 0, 0, 100, 100));
    expect(shapesOntoOwnPlates({ width: 200, depth: 200 }, pieces, pieces.map((piece) => piece.id), bed)).toBeNull();
    expect(shapesOntoOwnPlates({ width: 200, depth: 200 }, [box("huge", 0, 0, 210, 210)], ["huge"], bed)).toBeNull();
  });

  it("lays the parts round the pieces on their plates, a part too long to pack on a plate of its own", () => {
    const workspace = { width: 200, depth: 200, plates: ["", "Mine"] };
    const mine = box("mine", 220, 0, 190, 190);
    const pieces = [box("a", -50, 0, 150, 150), box("b", 50, 0, 150, 150)];
    const keys = [box("k1", 0, 120, 20, 10), box("k2", 0, 120, 20, 10)];
    // A padding strip nearly as long as the bed: too long to pack inside its margins.
    const strip = box("strip", 0, 150, 195, 20);
    const placed = piecesOntoOwnPlates(workspace, [mine, ...pieces, ...keys, strip], ["a", "b"], ["k1", "k2", "strip"], bed)!;
    expect(placed.plates).toEqual(["", "Mine", "", ""]);
    const after = { ...workspace, plates: placed.plates };
    const plateOf = (id: string) => plateOfShape(after, placed.shapes.find((shape) => shape.id === id) as WorkplaneShape);
    expect(["mine", "a", "b", "k1", "k2", "strip"].map(plateOf)).toEqual([1, 0, 2, 0, 0, 3]);
    expect(plateOverhangs(placed.shapes ?? [], after, bed)).toEqual([]);
    // The keys lie beside piece a, not on it.
    const pieceA = shapeBedFootprint(placed.shapes.find((shape) => shape.id === "a") as WorkplaneShape);
    for (const id of ["k1", "k2"]) {
      const key = shapeBedFootprint(placed.shapes.find((shape) => shape.id === id) as WorkplaneShape);
      expect(key.minX < pieceA.maxX && pieceA.minX < key.maxX && key.minZ < pieceA.maxZ && pieceA.minZ < key.maxZ).toBe(false);
    }
  });

  it("puts the parts that find no room beside the pieces on the design's empty plates before new ones", () => {
    const workspace = { width: 200, depth: 200, plates: ["", "", ""] };
    const placed = piecesOntoOwnPlates(workspace, [box("a", 0, 0, 195, 195), box("k", 0, 0, 20, 10)], ["a"], ["k"], bed)!;
    expect(placed.plates).toEqual(["", "", ""]);
    expect(plateOfShape(workspace, placed.shapes[1] as WorkplaneShape)).toBe(1);
  });

  it("packs the parts on the bed in the middle of a workplane larger than it", () => {
    const workspace = { width: 300, depth: 300 };
    const keys = Array.from({ length: 6 }, (_, index) => box(`k${index}`, 0, 0, 20, 10));
    const placed = piecesOntoOwnPlates(workspace, [box("a", 0, 0, 150, 150), ...keys], ["a"], keys.map((key) => key.id), bed)!;
    expect(placed.plates).toEqual([""]);
    expect(plateOverhangs(placed.shapes, { ...workspace, plates: placed.plates }, bed)).toEqual([]);
  });

  it("passes over a plate with another body on it for the parts that find no room beside the pieces", () => {
    const workspace = { width: 200, depth: 200, plates: ["", "Mine"] };
    const mine = box("mine", 220, 0, 20, 20);
    const placed = piecesOntoOwnPlates(workspace, [mine, box("a", 0, 0, 195, 195), box("b", 0, 0, 195, 195), box("k", 0, 0, 20, 10)], ["a", "b"], ["k"], bed)!;
    const after = { ...workspace, plates: placed.plates };
    expect(placed.shapes.map((shape) => plateOfShape(after, shape))).toEqual([1, 0, 2, 3]);
  });

  it("packs a part too long to pack as it lies turned a quarter, beside another, before it takes a plate of its own", () => {
    const workspace = { width: 250, depth: 220 };
    const strips = [box("s1", 0, 0, 20, 230), box("s2", 0, 0, 20, 230)];
    const placed = piecesOntoOwnPlates(workspace, [box("a", 0, 0, 210, 168), ...strips], ["a"], ["s1", "s2"], workspace)!;
    expect(placed.plates).toHaveLength(2);
    expect(placed.shapes.slice(1).map((shape) => shape.rotation)).toEqual([90, 90]);
    expect(plateOverhangs(placed.shapes, { ...workspace, plates: placed.plates }, workspace)).toEqual([]);
  });

  it("turns the parts of a plate turned at an angle to the nearest quarter, as the pieces are", () => {
    const strips = [{ ...box("s1", 0, 0, 180, 15), rotation: 45 }, { ...box("s2", 0, 0, 180, 15), rotation: 300 }];
    const placed = piecesOntoOwnPlates({ width: 200, depth: 200 }, [{ ...box("a", 0, 0, 150, 150), rotation: 45 }, ...strips], ["a"], ["s1", "s2"], bed)!;
    expect(placed.shapes.slice(1).map((shape) => shape.rotation % 90)).toEqual([0, 0]);
    expect(placed.plates).toHaveLength(1);
  });

  it("goes on packing the smaller parts after one that finds no room on any plate left", () => {
    // The back half of the one plate named is taken: the deep part fits an empty plate but not this one.
    const mine = box("mine", 0, -25, 100, 50);
    const parts = [box("deep", 500, 500, 20, 90), box("small", 500, 500, 20, 10)];
    const packed = packOntoPlates({ width: 100, depth: 100 }, [mine, ...parts], new Set(["deep", "small"]), { onto: [0] });
    expect(packed.leftOver).toEqual(["deep"]);
    expect(packed.noRoom).toEqual(["deep"]);
    expect(shapeBedFootprint(packed.shapes[2] as WorkplaneShape).minZ).toBeCloseTo(5);
  });

  it("gives up rather than leave a part where the plate was", () => {
    const pieces = Array.from({ length: MAX_BUILD_PLATES }, (_, index) => box(`p${index}`, 0, 0, 195, 195));
    expect(piecesOntoOwnPlates({ width: 200, depth: 200 }, [...pieces, box("k", 0, 0, 20, 10)], pieces.map((piece) => piece.id), ["k"], bed)).toBeNull();
  });

  it("packs parts onto the plates named first, then onto new ones", () => {
    const workspace = { width: 100, depth: 100, plates: ["", "", ""] };
    const mine = box("mine", 0, 0, 90, 90);
    const keys = [box("k1", 500, 500, 20, 20), box("k2", 500, 500, 20, 20)];
    const packed = packOntoPlates(workspace, [mine, ...keys], new Set(["k1", "k2"]), { onto: [2] });
    expect(packed.leftOver).toEqual([]);
    expect(packed.shapes.slice(1).map((shape) => plateOfShape(workspace, shape))).toEqual([2, 2]);
    // Plate 3 full: the next part goes onto the next plate named, never plate 1 with another body on it.
    const big = [box("b1", 500, 500, 90, 90), box("b2", 500, 500, 90, 90)];
    const more = packOntoPlates(workspace, [mine, ...big], new Set(["b1", "b2"]), { onto: [2, 3] });
    expect(more.plateCount).toBe(4);
    expect(more.shapes.slice(1).map((shape) => plateOfShape({ ...workspace, plates: ["", "", "", ""] }, shape))).toEqual([2, 3]);
  });
});
