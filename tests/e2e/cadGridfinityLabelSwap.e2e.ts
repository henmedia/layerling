import { describe, expect, it } from "vitest";
import { GRIDFINITY_LIP_HEIGHT, gridfinitySwapLabels } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { bin, cad, expectBuilt, material } from "./helpers/gridfinityHarness";

/*
 * Swappable labels (Discussion #2509) in the exact body: each slot cut into its shelf as the mesh cuts it. The probes
 * are for a bin of 2 x 3 x 6 units: the back shelf's top at 41.15 mm, its slot from 36.8 mm left of the middle to as far
 * right, 1.2 to 14 mm out from the wall (z = -60.6 to -47.8), under lips 1 mm long, 0.6 mm thick at their inner edges.
 */

const tall = { width: 83.5, depth: 125.5, height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityLabelSwap: true };
/** A 0.3 mm column's volume when full of material from y0 to y1. */
const full = (y0: number, y1: number) => 0.09 * (y1 - y0);

describe("exact Gridfinity bodies with swappable labels", () => {
  it("cuts the slots as one valid solid with the mesh's volume and box", () => {
    for (const part of [
      bin({ ...tall, gridfinityLabelBack: true }),
      bin({ ...tall, gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelRight: true }),
      bin({ ...tall, gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelRight: true, gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 4 }),
      bin({ ...tall, gridfinityLabelFront: true, gridfinityLabelFrontLength: 40, gridfinityLabelFrontOffset: -10 }),
      bin({ ...tall, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelBackText: "M3", gridfinityLip: false }),
      bin({ ...tall, gridfinityLabelBack: true, gridfinityWallThickness: 2.4 }),
      bin({ ...tall, gridfinityLabelBack: true, gridfinityOpenLeft: true }),
      bin({ ...tall, gridfinityType: "tray", height: 20, gridfinityLabelBack: true, gridfinityLabelBackText: "M3" }),
      bin({ gridfinityLabelSwap: true, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", text: "Screws" }, { column: 1, row: 0, side: "front" }] }),
    ]) {
      expect(gridfinitySwapLabels(part).length, JSON.stringify(part)).toBeGreaterThan(0);
      expectBuilt(part);
    }
  });

  it("leaves the slot empty under the lips and open between them, with floor, lips, rails and the strip behind it standing", () => {
    const solid = gridfinityPartSolid(cad, bin({ ...tall, gridfinityLabelBack: true }));
    // Between the lips: open from the slot's floor up, the floor under it.
    expect(material(solid, 0, -55, 39.4, 41.1)).toBeLessThan(1e-6);
    expect(material(solid, 0, -55, 38.6, 39.3)).toBeCloseTo(full(38.6, 39.3), 6);
    // Under a lip the slot, the lip over it, its roof sloping down at 45 degrees from the lip's inner edge to 0.2 mm over
    // the floor at the slot's end: 0.35 to 0.65 mm from the end it is 39.9 to 40.2 mm high, 0 to 0.3 mm from it 39.55 to 39.85.
    expect(material(solid, 36.3, -55, 39.4, 39.85)).toBeLessThan(1e-6);
    expect(material(solid, 36.3, -55, 40.25, 41.1)).toBeCloseTo(full(40.25, 41.1), 6);
    expect(material(solid, 36.65, -55, 39.4, 39.5)).toBeLessThan(1e-6);
    expect(material(solid, 36.65, -55, 39.9, 41.1)).toBeCloseTo(full(39.9, 41.1), 6);
    // The rail beyond the slot's end, and the strip between the slot and the lip's support, stand to the top.
    expect(material(solid, 37.5, -55, 39.4, 41.1)).toBeCloseTo(full(39.4, 41.1), 6);
    expect(material(solid, 0, -60.75, 39.4, 41.1)).toBeCloseTo(full(39.4, 41.1), 6);
    // Under the slot just behind the front edge the 2.6 mm strip leaves 0.8 mm of floor, where the 1.2 mm strip would leave none.
    expect(material(solid, 0, -48.2, 38.6, 39.3)).toBeCloseTo(full(38.6, 39.3), 6);
    // The front edge is open over the slot's height: the label goes in there.
    expect(material(solid, 0, -48, 39.4, 40.5)).toBeLessThan(1e-6);
    // The slot is cut as one, so its floor is one face, with no seam under the lips' edges.
    const flat = cad.getSubShapes(solid, "face").filter((face) => {
      const box = cad.getBoundingBox(face);
      return Math.abs(box.ymin - 39.35) < 1e-6 && Math.abs(box.ymax - 39.35) < 1e-6;
    });
    expect(flat).toHaveLength(1);
  });

  it("gives the corner piece in front of a shelf an underside rising at 45 degrees from the shelf's front and the wall", () => {
    // A 4 mm chamfer in front of the back shelf against the left wall (x = -40.8), the shelf's front at z = -47.8: 1 mm
    // from both, its underside is 1 mm over the 2.6 mm strip's 38.55, 39.4 to 39.7 across the probe. 0.3 mm from the wall
    // and 1.5 mm in front of the shelf it rises from the wall: 38.7 to 39.0 across the probe.
    const solid = gridfinityPartSolid(cad, bin({ ...tall, gridfinityLabelBack: true, gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 4 }));
    expect(material(solid, -39.8, -46.8, 38.6, 39.3)).toBeLessThan(1e-6);
    expect(material(solid, -39.8, -46.8, 39.8, 41.1)).toBeCloseTo(full(39.8, 41.1), 6);
    expect(material(solid, -40.5, -46.3, 39.1, 41.1)).toBeCloseTo(full(39.1, 41.1), 6);
  });
});
