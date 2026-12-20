import { describe, expect, it } from "vitest";
import { deformKeepingZones, scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 40,
    rotation: 0,
    ...overrides,
  };
}

describe("Audit gp22-06: rotationPivot survives scale by percent and deform with keep-shape zones", () => {
  it("preserves rotationPivot on plain scaleShapesByPercent (baseline)", () => {
    const base = makeBox();
    const box: WorkplaneShape = { ...base, rotationPivot: shapePivotFromWorld(base, { x: 10, y: 20, z: -5 }) };
    const result = scaleShapesByPercent([box], 150, "together", () => 1000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const after: WorkplaneShape = { ...box, ...result.patches[0]!.patch };
    const world = shapePivotWorld(after);
    expect(world).not.toBeNull();
    expect(world!.x).toBeCloseTo(15, 3);
    expect(world!.y).toBeCloseTo(30, 3);
    expect(world!.z).toBeCloseTo(-7.5, 3);
  });

  it("preserves and maps rotationPivot in scaleShapesByPercentKeepingZones when pivot is outside the zone", () => {
    const base = makeBox();
    // Pivot near the left edge (x = -18, y = 20, z = 0), well outside the zone on the right.
    const box: WorkplaneShape = { ...base, rotationPivot: shapePivotFromWorld(base, { x: -18, y: 20, z: 0 }) };
    const zone = makeBox({
      id: "zone-1",
      name: "Zone",
      x: 15,
      z: 0,
      elevation: 15,
      width: 10,
      depth: 10,
      height: 10,
      size: 10,
      keepShapeZone: true,
    });
    const result = scaleShapesByPercentKeepingZones([box], 150, "together", () => 1000, [box, zone]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const entry = result.patches.find((p) => p.id === box.id);
    expect(entry?.replace).toBeDefined();
    const world = shapePivotWorld(entry!.replace!);
    expect(world).not.toBeNull();
    // Outside the zone, the pivot scales uniformly around (0, 0, 0) by 1.5x.
    expect(world!.x).toBeCloseTo(-27, 2);
    expect(world!.y).toBeCloseTo(30, 2);
    expect(world!.z).toBeCloseTo(0, 2);
  });

  it("keeps rotationPivot anchored to the zone in scaleShapesByPercentKeepingZones when pivot is inside the zone", () => {
    const base = makeBox();
    // Pivot at (15, 20, 0) = center of the keep-shape zone.
    const box: WorkplaneShape = { ...base, rotationPivot: shapePivotFromWorld(base, { x: 15, y: 20, z: 0 }) };
    const zone = makeBox({
      id: "zone-1",
      name: "Zone",
      x: 15,
      z: 0,
      elevation: 15,
      width: 10,
      depth: 10,
      height: 10,
      size: 10,
      keepShapeZone: true,
    });
    const result = scaleShapesByPercentKeepingZones([box], 150, "together", () => 1000, [box, zone]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const entry = result.patches.find((p) => p.id === box.id);
    expect(entry?.replace).toBeDefined();
    const world = shapePivotWorld(entry!.replace!);
    expect(world).not.toBeNull();
    // Zone anchor is (15, 20, 0), scaled by 1.5 around (0, 0, 0) -> (22.5, 30, 0).
    expect(world!.x).toBeCloseTo(22.5, 2);
    expect(world!.y).toBeCloseTo(30, 2);
    expect(world!.z).toBeCloseTo(0, 2);
  });

  it("preserves rotationPivot in deformKeepingZones", () => {
    const base = makeBox({ taperTopWidth: 20, taperTopDepth: 20 });
    const box: WorkplaneShape = { ...base, rotationPivot: shapePivotFromWorld(base, { x: 0, y: 20, z: 0 }) };
    const zone = makeBox({
      id: "zone-1",
      name: "Zone",
      x: 15,
      z: 0,
      elevation: 15,
      width: 10,
      depth: 10,
      height: 10,
      size: 10,
      keepShapeZone: true,
    });
    const result = deformKeepingZones(box, [box, zone]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const world = shapePivotWorld(result.shape);
    expect(world).not.toBeNull();
    expect(world!.x).toBeCloseTo(0, 2);
    expect(world!.y).toBeCloseTo(20, 2);
    expect(world!.z).toBeCloseTo(0, 2);
  });
});
