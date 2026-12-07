import { describe, expect, it } from "vitest";
import { ALIGN_PLATE_ID, alignPlateShape, distributedShapesForSelection } from "@/lib/alignDistribute";
import { isPointOnAnyPlate, packOntoPlates, plateCenterX, plateCenterZ, plateOfShapes } from "@/lib/buildPlates";
import { shapeBedFootprint } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, x: number, z = 0, width = 20, depth = 20, extra: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  ({ id, name: id, kind: "box", color: "#888888", x, z, elevation: 0, size: Math.max(width, depth), width, depth, height: 10, rotation: 0, ...extra } as WorkplaneShape);

const left = (shapes: WorkplaneShape[], id: string) => shapeBedFootprint(shapes.find((shape) => shape.id === id)!).minX;

// Two plates of 220 x 220 in a row: their middles at 0 and 240.
const two = { width: 220, depth: 220, plates: ["", ""] };

describe("Round 18: build plates with Align, the floor and Arrange", () => {
  it("spreads to the plate the parts stand on, not plate 1", () => {
    const parts = [box("a", 160), box("b", 190)];
    const plate = plateOfShapes(two, parts);
    expect(plate).toBe(1);
    const selection = [...parts, alignPlateShape(two.width, two.depth, plateCenterX(two, plate), plateCenterZ(two, plate))];
    const result = distributedShapesForSelection(parts, selection, ALIGN_PLATE_ID, "x");
    expect(result.frameId).toBe(ALIGN_PLATE_ID);
    // 220 of plate, 40 of parts: gaps of 60, from 130 (plate 2's left edge) on.
    expect(result.gaps[0]).toBeCloseTo(60, 6);
    expect(left(result.nextShapes, "a")).toBeCloseTo(190, 6);
    expect(left(result.nextShapes, "b")).toBeCloseTo(270, 6);
  });

  it("keeps the plate as the frame when a part stands out past its edge", () => {
    // Plate 1 reaches to x = 110; the second part reaches to 118.
    const parts = [box("a", -50), box("b", 108)];
    const result = distributedShapesForSelection(parts, [...parts, alignPlateShape(220, 220)], ALIGN_PLATE_ID, "x");
    expect(result.problem).toBeNull();
    expect(result.frameId).toBe(ALIGN_PLATE_ID);
    expect(result.moved).toBe(2);
    expect(result.gaps[0]).toBeCloseTo(60, 6);
  });

  it("leaves spreading upwards with the plate as before", () => {
    const parts = [box("a", 0, 0, 20, 20, { elevation: 5 }), box("b", 0, 0, 20, 20, { elevation: 30 })];
    const result = distributedShapesForSelection(parts, [...parts, alignPlateShape(220, 220)], ALIGN_PLATE_ID, "y");
    expect(result.frameId).toBeNull();
    // The plate on the floor counts as the lowest part, as before: b keeps the gap a got from the floor.
    expect(result.problem).toBeNull();
  });

  it("knows a floor point on any plate, in rows too, and not in the gaps", () => {
    expect(isPointOnAnyPlate(two, 240, 0)).toBe(true);
    expect(isPointOnAnyPlate(two, 120, 0)).toBe(false);
    expect(isPointOnAnyPlate(two, 0, 0)).toBe(true);
    const rows = { width: 220, depth: 220, plates: ["", "", ""], platesPerRow: 2 };
    expect(isPointOnAnyPlate(rows, 0, 240)).toBe(true);
    expect(isPointOnAnyPlate(rows, 240, 240)).toBe(false);
    expect(isPointOnAnyPlate(rows, 0, 120)).toBe(false);
  });

  it("does not move a locked body when arranging, and packs the others round it", () => {
    const one = { width: 200, depth: 200 };
    // The locked body sits in the first row, where packing would put the others.
    const held = box("held", -55, -80, 30, 30, { locked: true });
    const bodies = [held, box("a", 50, 50), box("b", 60, 60)];
    const packed = packOntoPlates(one, bodies, new Set(bodies.map((shape) => shape.id)));
    const after = packed.shapes.find((shape) => shape.id === "held")!;
    expect(after.x).toBe(-55);
    expect(after.z).toBe(-80);
    const heldFoot = shapeBedFootprint(after);
    for (const id of ["a", "b"]) {
      const foot = shapeBedFootprint(packed.shapes.find((shape) => shape.id === id)!);
      const apart = foot.minX >= heldFoot.maxX + 5 - 1e-6 || foot.maxX <= heldFoot.minX - 5 + 1e-6 || foot.minZ >= heldFoot.maxZ + 5 - 1e-6 || foot.maxZ <= heldFoot.minZ - 5 + 1e-6;
      expect(apart).toBe(true);
    }
    expect(packed.leftOver).toEqual([]);
  });

  it("packs the chosen bodies round the ones left out, not on top of them (round 23)", () => {
    const one = { width: 200, depth: 200 };
    // The body left out sits in the plate's back left corner, where packing would start.
    const other = box("other", -80, -80, 30, 30);
    const bodies = [other, box("a", 50, 50), box("b", 60, 60)];
    const packed = packOntoPlates(one, bodies, new Set(["a", "b"]));
    const otherFoot = shapeBedFootprint(packed.shapes.find((shape) => shape.id === "other")!);
    expect(otherFoot.minX).toBeCloseTo(-95, 6);
    for (const id of ["a", "b"]) {
      const foot = shapeBedFootprint(packed.shapes.find((shape) => shape.id === id)!);
      const apart = foot.minX >= otherFoot.maxX + 5 - 1e-6 || foot.maxX <= otherFoot.minX - 5 + 1e-6 || foot.minZ >= otherFoot.maxZ + 5 - 1e-6 || foot.maxZ <= otherFoot.minZ - 5 + 1e-6;
      expect(apart).toBe(true);
    }
    expect(packed.leftOver).toEqual([]);
  });

  it("packs as before without a locked body", () => {
    const one = { width: 200, depth: 200 };
    const bodies = [box("a", 50, 50), box("b", 60, 60)];
    const packed = packOntoPlates(one, bodies, new Set(["a", "b"]));
    expect(packed.shapes.map((shape) => [shape.x, shape.z])).toEqual([[-85, -85], [-60, -85]]);
  });
});
