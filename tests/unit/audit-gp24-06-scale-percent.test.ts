import { describe, expect, it } from "vitest";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { MAX_THREAD_DIAMETER } from "@/lib/threadDiameterLimits";
import type { WorkplaneShape } from "@/types/layerling";

function grounded(shape: WorkplaneShape, targetMinY = 0): WorkplaneShape {
  const minY = worldBoxOfShapes([shape]).min.y;
  return canonicalizeShape({ ...shape, elevation: (shape.elevation ?? 0) + (targetMinY - minY) });
}

function makeGridfinity(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, overrides),
    id: "gf-1",
    ...overrides,
  } as WorkplaneShape);
}

function makeThread(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, overrides),
    id: "th-1",
    ...overrides,
  } as WorkplaneShape);
}

describe("Audit gp24-06: scaleShapesByPercent bottom anchor for clamped/snapped Gridfinity and Thread", () => {
  it("keeps a tilted Gridfinity bin on the build plate when 50% snaps back to 1 unit", () => {
    const start = grounded(makeGridfinity({ rotationX: 90 }), 0);
    expect(worldBoxOfShapes([start]).min.y).toBeCloseTo(0, 5);

    const res = scaleShapesByPercent([start], 50, "each", () => 2000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const after = canonicalizeShape({ ...start, ...res.patches[0].patch });
    expect(shapeWidth(after)).toBeCloseTo(41.5, 4);
    expect(shapeDepth(after)).toBeCloseTo(41.5, 4);
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 4);
  });

  it("keeps a tilted Gridfinity baseplate anchored when snapped in 'each' and 'together' mode", () => {
    const plate = grounded(makeGridfinity({ gridfinityType: "baseplate", rotationX: 90 }), 0);
    const res = scaleShapesByPercent([plate], 50, "each", () => 2000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const after = canonicalizeShape({ ...plate, ...res.patches[0].patch });
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 4);

    // Together mode: baseplate sitting on top of a 100 mm tall box at y = 100 -> scaled 50% must land at y = 50.
    const box = canonicalizeShape({
      id: "base", name: "Box", kind: "box", color: "#3b82f6",
      x: -100, z: 0, elevation: 0, width: 40, depth: 40, height: 100, size: 40, rotation: 0,
    } as WorkplaneShape);
    const topPlate = grounded(makeGridfinity({ gridfinityType: "baseplate", rotationX: 90 }), 100);
    const tog = scaleShapesByPercent([box, topPlate], 50, "together", () => 2000);
    expect(tog.ok).toBe(true);
    if (!tog.ok) return;
    const patch = tog.patches.find((entry) => entry.id === topPlate.id)!.patch;
    const afterTop = canonicalizeShape({ ...topPlate, ...patch });
    expect(worldBoxOfShapes([afterTop]).min.y).toBeCloseTo(50, 4);
  });

  it("keeps a lying Thread on the build plate when scaling clamps to min (1 mm) or max (500 mm) diameter", () => {
    const small = grounded(makeThread({ threadDiameter: 6, rotationX: 90 }), 0);
    const down = scaleShapesByPercent([small], 10, "each", () => 2000);
    expect(down.ok).toBe(true);
    if (!down.ok) return;
    const afterDown = canonicalizeShape({ ...small, ...down.patches[0].patch });
    expect(afterDown.threadDiameter).toBeCloseTo(1, 5);
    expect(worldBoxOfShapes([afterDown]).min.y).toBeCloseTo(0, 4);

    // A new thread is five times as long as it is wide: 300 mm doubled is 3000 mm long, so the size cap is raised.
    const large = grounded(makeThread({ threadDiameter: 300, rotationX: 90 }), 0);
    const up = scaleShapesByPercent([large], 200, "each", () => 5000);
    expect(up.ok).toBe(true);
    if (!up.ok) return;
    const afterUp = canonicalizeShape({ ...large, ...up.patches[0].patch });
    expect(afterUp.threadDiameter).toBeCloseTo(MAX_THREAD_DIAMETER, 5);
    expect(worldBoxOfShapes([afterUp]).min.y).toBeCloseTo(0, 4);

    // Hex-head screw hitting max diameter clamp stays grounded after canonicalizeShape.
    const screw = grounded(makeThread({ threadRole: "screw", threadHead: "hex", threadDiameter: 300, rotationX: 90 }), 0);
    const screwUp = scaleShapesByPercent([screw], 200, "each", () => 5000);
    expect(screwUp.ok).toBe(true);
    if (!screwUp.ok) return;
    const afterScrew = canonicalizeShape({ ...screw, ...screwUp.patches[0].patch });
    expect(afterScrew.threadDiameter).toBeCloseTo(MAX_THREAD_DIAMETER, 5);
    expect(worldBoxOfShapes([afterScrew]).min.y).toBeCloseTo(0, 4);
  });

  it("leaves in-range thread and Gridfinity scaling identical (control case)", () => {
    const rod = grounded(makeThread({ threadDiameter: 10, rotationX: 90 }), 0);
    const res = scaleShapesByPercent([rod], 200, "each", () => 2000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const after = canonicalizeShape({ ...rod, ...res.patches[0].patch });
    expect(after.threadDiameter).toBeCloseTo(20, 4);
    expect(worldBoxOfShapes([after]).min.y).toBeCloseTo(0, 4);
  });
});
