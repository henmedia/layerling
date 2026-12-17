import { describe, expect, it } from "vitest";
import { packOntoPlates, plateOverhangs } from "@/lib/buildPlates";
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
    expect(overhangIdsToMoveBack(plateOverhangs(shapes, workspace as never, printer))).toEqual(["lost"]);
  });

  it("lays a body 2 m away onto the plate, clear of what stands there", () => {
    const shapes = [box("lost", 0, -2000), box("there", 0, 0, { width: 100, depth: 100 })];
    const ids = overhangIdsToMoveBack(plateOverhangs(shapes, workspace as never, printer));
    const packed = packOntoPlates(workspace as never, shapes, new Set(ids)).shapes;
    expect(plateOverhangs(packed, workspace as never, printer)).toEqual([]);
    const [lost, there] = [packed.find((shape) => shape.id === "lost")!, packed.find((shape) => shape.id === "there")!];
    expect(Math.abs(lost.x - there.x) >= 60 || Math.abs(lost.z - there.z) >= 60).toBe(true);
    expect(there.x).toBe(0);
  });
});
