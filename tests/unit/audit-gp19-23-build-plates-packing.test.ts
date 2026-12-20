import { describe, expect, it } from "vitest";
import { packOntoPlates } from "@/lib/buildPlates";
import { shapeBedFootprint } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

const box = (
  id: string,
  x: number,
  z = 0,
  width = 20,
  depth = 10,
  height = 10,
  extra: Partial<WorkplaneShape> = {},
): WorkplaneShape => ({
  id,
  name: id,
  kind: "box",
  color: "#ff0000",
  x,
  z,
  elevation: 0,
  size: Math.max(width, depth),
  width,
  depth,
  height,
  rotation: 0,
  ...extra,
});

const overlaps = (a: WorkplaneShape, b: WorkplaneShape) => {
  const p = shapeBedFootprint(a);
  const q = shapeBedFootprint(b);
  return p.minX < q.maxX - 1e-6 && q.minX < p.maxX - 1e-6 && p.minZ < q.maxZ - 1e-6 && q.minZ < p.maxZ - 1e-6;
};

describe("Audit gp19-23: packOntoPlates loose holes and hidden bodies", () => {
  const one = { width: 100, depth: 100 };

  it("does not pack a body on top of an unhosted loose hole in ids", () => {
    const hole = box("hole", -35, -35, 20, 20, 10, { hole: true });
    const body = box("body", 30, 30, 30, 30, 10);
    const packed = packOntoPlates(one, [hole, body], new Set(["body", "hole"]));
    const byId = new Map(packed.shapes.map((shape) => [shape.id, shape]));
    expect(byId.get("hole")?.x).toBe(-35);
    expect(byId.get("hole")?.z).toBe(-35);
    expect(overlaps(byId.get("body")!, byId.get("hole")!)).toBe(false);
  });

  it("keeps a loose hole with its primary staying host instead of shifting it onto a secondary packed body", () => {
    // big is 120x20 at (0,0) -> too large for 100x100 plate, stays at (0,0), z in [-10, 10].
    // small is 20x20 at (0,16) -> z in [6, 26].
    // hole is 20x16 at (0,3) -> z in [-5, 11]; overlaps big by 20x15=300 and small by 20x5=100.
    const big = box("big", 0, 0, 120, 20, 10);
    const small = box("small", 0, 16, 20, 20, 10);
    const hole = box("hole", 0, 3, 20, 16, 10, { hole: true });
    const neighbor = box("neighbor", 40, 40, 20, 20, 10);
    const packed = packOntoPlates(one, [big, small, hole, neighbor], new Set(["big", "small", "hole", "neighbor"]), { onto: [0] });
    const byId = new Map(packed.shapes.map((shape) => [shape.id, shape]));
    expect(byId.get("hole")?.x).toBe(hole.x);
    expect(byId.get("hole")?.z).toBe(hole.z);
    expect(overlaps(byId.get("hole")!, byId.get("small")!)).toBe(false);
    expect(overlaps(byId.get("hole")!, byId.get("neighbor")!)).toBe(false);
    expect(overlaps(byId.get("small")!, byId.get("big")!)).toBe(false);
    expect(overlaps(byId.get("neighbor")!, byId.get("big")!)).toBe(false);
  });

  it("never lets a hidden body block packing, whether unselected or locked", () => {
    const hidden = box("hidden", 0, 0, 90, 90, 10, { hidden: true });
    const body = box("body", 40, 40, 30, 30, 10);

    const arrangeSelected = packOntoPlates(one, [hidden, body], new Set(["body"]));
    const selectedBody = arrangeSelected.shapes.find((shape) => shape.id === "body")!;
    expect(arrangeSelected.plateCount).toBe(1);
    expect(Math.abs(selectedBody.x)).toBeLessThan(50);
    expect(Math.abs(selectedBody.z)).toBeLessThan(50);
    expect(arrangeSelected.shapes.find((shape) => shape.id === "hidden")).toBe(hidden);

    const lockedHidden = { ...hidden, locked: true };
    const arrangeAllLocked = packOntoPlates(one, [lockedHidden, body], new Set(["body", "hidden"]));
    const lockedBody = arrangeAllLocked.shapes.find((shape) => shape.id === "body")!;
    expect(arrangeAllLocked.plateCount).toBe(1);
    expect(Math.abs(lockedBody.x)).toBeLessThan(50);
    expect(Math.abs(lockedBody.z)).toBeLessThan(50);
    expect(arrangeAllLocked.shapes.find((shape) => shape.id === "hidden")).toBe(lockedHidden);
  });
});
