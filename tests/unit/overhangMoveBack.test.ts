import { describe, expect, it } from "vitest";
import { packBackOntoPlates, plateOfShape, plateOverhangs } from "@/lib/buildPlates";
import { overhangIdsToMoveBack, printerPresetById } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

/* The overhang warning's "Move onto the plate" button (Discussion #2622). */

const printer = printerPresetById("bambu-lab-a1-mini")!;
const workspace = { width: 180, depth: 180 };
const box = (id: string, x: number, z: number, extra: Partial<WorkplaneShape> = {}) =>
  ({ id, name: id, kind: "box", color: "#888888", x, z, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, locked: false, hidden: false, ...extra }) as WorkplaneShape;

describe("moving overhanging bodies back onto the plate", () => {
  it("takes those past a side, not locked ones, loose holes or ones only too tall", () => {
    const shapes = [box("lost", 0, -2000), box("locked", 500, 0, { locked: true }), box("hole", -500, 0, { hole: true }), box("tall", 0, 0, { height: 400 }), box("fine", 30, 30)];
    expect(overhangIdsToMoveBack(plateOverhangs(shapes, workspace as never, printer), workspace)).toEqual(["lost"]);
  });

  it("lays a body 2 m away onto the plate, clear of what stands there", () => {
    const shapes = [box("lost", 0, -2000), box("there", 0, 0, { width: 100, depth: 100 })];
    const ids = overhangIdsToMoveBack(plateOverhangs(shapes, workspace as never, printer), workspace);
    const packed = packBackOntoPlates(workspace as never, shapes, new Set(ids)).shapes;
    expect(plateOverhangs(packed, workspace as never, printer)).toEqual([]);
    const [lost, there] = [packed.find((shape) => shape.id === "lost")!, packed.find((shape) => shape.id === "there")!];
    expect(Math.abs(lost.x - there.x) >= 60 || Math.abs(lost.z - there.z) >= 60).toBe(true);
    expect(there.x).toBe(0);
  });

  it("offers none wider than the plate, and lays one that only just fits without a gap", () => {
    const huge = plateOverhangs([box("huge", 0, -2000, { width: 220, depth: 220 })], workspace as never, printer);
    expect(overhangIdsToMoveBack(huge, workspace)).toEqual([]);
    const snug = [box("snug", 0, -2000, { width: 175, depth: 175 })];
    const packed = packBackOntoPlates(workspace as never, snug, new Set(["snug"]));
    expect(packed.leftOver).toEqual([]);
    expect(plateOverhangs(packed.shapes, workspace as never, printer)).toEqual([]);
  });

  it("ends for a body as large as the plate with another in the way, and keeps the others' gap", () => {
    const shapes = [box("there", 0, 0, { width: 40, depth: 40 }), box("exact", 0, -2000, { width: 180, depth: 180 }), box("small", 2000, 0)];
    const packed = packBackOntoPlates(workspace as never, shapes, new Set(["exact", "small"]));
    const at = (id: string) => packed.shapes.find((shape) => shape.id === id)!;
    expect(packed.leftOver).toEqual([]);
    expect(Math.abs(at("small").x - at("there").x) >= 35 - 1e-6 || Math.abs(at("small").z - at("there").z) >= 35 - 1e-6).toBe(true);
    expect(plateOverhangs(packed.shapes, { ...workspace, plates: Array(packed.plateCount).fill("") } as never, printer)).toEqual([]);
  });

  it("puts each body back onto its own plate", () => {
    const two = { ...workspace, plates: ["", ""] };
    const shapes = [box("first", -120, 0), box("second", 320, 0)];
    const home = shapes.map((shape) => plateOfShape(two as never, shape));
    const packed = packBackOntoPlates(two as never, shapes, new Set(["first", "second"]));
    expect(home).toEqual([0, 1]);
    expect(packed.shapes.map((shape) => plateOfShape(two as never, shape))).toEqual(home);
  });
});
