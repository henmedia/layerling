import { describe, expect, it } from "vitest";
import { meshAabb } from "@/lib/editorMeshCore";
import { PASTE_NUDGE, pasteAtShift, pasteCenteringShift, pasteNudged, pasteNudgeFor } from "@/lib/pasteCentering";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, x: number, z: number, elevation: number, width = 20, depth = 10, height = 6): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z, elevation, size: Math.max(width, depth), width, depth, height, rotation: 0,
});

// #876: a paste can set the parts in the middle of the workplane and drop them onto it.
describe("pasting in the middle and dropping (#876)", () => {
  const plate = horizontalPlacementWorkplane(0);

  it("is off by default", () => {
    expect(DEFAULT_WORKPLANE_WORKSPACE.pasteCentered).toBe(false);
  });

  it("moves parts far from the plate to its middle, together, onto the plane", () => {
    const parts = [box("a", 400, -300, 80), box("b", 440, -300, 90, 20, 10, 20)];
    const shift = pasteCenteringShift(parts, plate)!;
    const moved = parts.map((part) => ({ ...part, x: part.x + shift.x, z: part.z + shift.z, elevation: (part.elevation ?? 0) + shift.y }));
    const boxes = moved.map(meshAabb);
    expect((Math.min(...boxes.map((b) => b.minX)) + Math.max(...boxes.map((b) => b.maxX))) / 2).toBeCloseTo(0, 6);
    expect((Math.min(...boxes.map((b) => b.minZ)) + Math.max(...boxes.map((b) => b.maxZ))) / 2).toBeCloseTo(0, 6);
    expect(Math.min(...boxes.map((b) => b.minY))).toBeCloseTo(0, 6);
    // They keep their places to each other: b is 40 mm to the right of a and 10 mm higher.
    expect(moved[1].x - moved[0].x).toBeCloseTo(40, 6);
    expect((moved[1].elevation ?? 0) - (moved[0].elevation ?? 0)).toBeCloseTo(10, 6);
  });

  it("has nothing to move for parts with nothing to measure", () => {
    expect(pasteCenteringShift([], plate)).toBeNull();
  });
});

// #1304: a plain paste beyond the edge of the plate kept a cylinder in the corner of a box only on the plate.
describe("plain paste keeps the parts together (#1304)", () => {
  it("sets every copy the same step from its original, also far beyond the plate", () => {
    const parts = [box("box", 220, 180, 0, 20, 20, 20), box("pin", 225, 185, 20, 10, 10, 10)];
    const pasted = pasteNudged(parts, parts);
    // The two together are 20 mm across, so they move half of that.
    expect(pasted.map((part) => [part.x, part.z])).toEqual([[230, 190], [235, 195]]);
    expect(pasted[1].x - pasted[0].x).toBe(5);
    expect(pasted[1].z - pasted[0].z).toBe(5);
    expect(pasted[1].elevation).toBe(20);
  });
});

describe("a plain paste moves by the size of what was copied (Discussion #1764)", () => {
  it("sets a small part's copy right beside it, so it stays in view when zoomed in", () => {
    expect(pasteNudgeFor([box("tiny", 0, 0, 0, 4, 3, 2)])).toBe(2);
    const pasted = pasteNudged([box("tiny", 5, 5, 0, 4, 3, 2)], [box("tiny", 5, 5, 0, 4, 3, 2)]);
    expect([pasted[0].x, pasted[0].z]).toEqual([7, 7]);
  });

  it("moves a large part the full 12 mm as before, and a speck at least 1 mm", () => {
    expect(pasteNudgeFor([box("big", 0, 0, 0, 80, 40, 10)])).toBe(PASTE_NUDGE);
    expect(pasteNudgeFor([box("speck", 0, 0, 0, 0.4, 0.4, 0.4)])).toBe(1);
  });
});

describe("a plain paste moves by whole steps of the snap grid (Discussion #3034)", () => {
  it("sets the copy of a part on the grid on the grid too, whatever its size", () => {
    // Half of 15 mm is 7.5 mm, which lies between the lines of a 1 mm grid.
    expect(pasteNudgeFor([box("a", 0, 0, 0, 15, 15, 15)])).toBe(7.5);
    expect(pasteNudgeFor([box("a", 0, 0, 0, 15, 15, 15)], 1)).toBe(8);
    // The full 12 mm lies between those of a 5 mm grid.
    expect(pasteNudgeFor([box("a", 0, 0, 0, 80, 40, 10)], 5)).toBe(10);
    expect(pasteNudgeFor([box("a", 0, 0, 0, 15, 15, 15)], 0.5)).toBe(7.5);
    const [copy] = pasteNudged([box("a", 5, -10, 0, 15, 15, 15)], [box("a", 5, -10, 0, 15, 15, 15)], 1);
    expect([copy.x, copy.z]).toEqual([13, -2]);
  });

  it("moves at least one step, and takes steps in inches as they are", () => {
    expect(pasteNudgeFor([box("tiny", 0, 0, 0, 3, 3, 3)], 10)).toBe(10);
    expect(pasteNudgeFor([box("a", 0, 0, 0, 15, 15, 15)], 25.4 / 8)).toBeCloseTo(2 * 25.4 / 8, 6);
  });

  it("stays as it was with the grid off", () => {
    expect(pasteNudgeFor([box("a", 0, 0, 0, 15, 15, 15)], 0)).toBe(7.5);
  });

  it("brings the parts to the pointer by whole steps too, so their sides stay on the lines", () => {
    // The sides at 0 and 15 lie on the lines, the middle at 7.5 between them.
    const part = box("a", 7.5, 7.5, 4, 15, 15, 15);
    const at = { ...horizontalPlacementWorkplane(0), origin: { x: 41.3, y: 0, z: -20.2 }, onPlate: true };
    const shift = pasteAtShift([part], at, 1)!;
    expect([shift.x, shift.z]).toEqual([34, -28]);
    expect(shift.y).toBeCloseTo(-4, 6);
    expect(pasteAtShift([part], at)!.x).toBeCloseTo(33.8, 6);
    expect(pasteAtShift([], at, 1)).toBeNull();
  });

  it("counts the steps from the middle of the plate pasted on", () => {
    // The second plate's middle at 276 mm is no whole number of 5 mm steps from the first one's.
    const at = { ...horizontalPlacementWorkplane(0), origin: { x: 291.3, y: 0, z: 0.4 }, onPlate: true };
    const shift = pasteAtShift([box("a", 0, 0, 0)], at, 5, { x: 276, z: 0 })!;
    expect([shift.x, shift.z]).toEqual([291, 0]);
  });

  it("leaves a workplane of its own to the spot chosen there, at the plate's height too", () => {
    const part = box("a", 7.5, 7.5, 0, 15, 15, 15);
    const raised = { ...horizontalPlacementWorkplane(0), origin: { x: 41, y: 10, z: -20 } };
    expect(pasteAtShift([part], raised, 1)).toEqual(pasteCenteringShift([part], raised));
    const beside = { ...horizontalPlacementWorkplane(0), origin: { x: 31, y: 0, z: 11 }, onPlate: false };
    expect(pasteAtShift([part], beside, 5)).toEqual(pasteCenteringShift([part], beside));
  });
});
