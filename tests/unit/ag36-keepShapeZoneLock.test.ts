import { describe, expect, it } from "vitest";
import { scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { shapeLockBroken } from "@/lib/shapeLock";
import type { WorkplaneShape } from "@/types/layerling";

const noLimit = () => 10_000;

function plate(): WorkplaneShape {
  return { id: "plate", name: "Plate", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 4, rotation: 0 } as WorkplaneShape;
}

function zone(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "zone", name: "Zone", kind: "box", color: "#888888", x: 10, z: 0, elevation: -3, size: 10, width: 10, depth: 10, height: 10, rotation: 0, keepShapeZone: true, transparent: true, ...extra } as WorkplaneShape;
}

function applied(scene: WorkplaneShape[], patches: Array<{ id: string; patch: Partial<WorkplaneShape>; replace?: WorkplaneShape }>) {
  return scene.map((shape) => {
    const entry = patches.find((candidate) => candidate.id === shape.id);
    if (!entry) return shape;
    return entry.replace ?? ({ ...shape, ...entry.patch } as WorkplaneShape);
  });
}

describe("keep-shape zone of locked shape when scaling (Antigravity round 36)", () => {
  it("moves a zone of locked shape that runs through without growing it, so the scale is not refused", () => {
    const scene = [plate(), zone({ shapeLocked: true })];
    const result = scaleShapesByPercentKeepingZones([scene[0]], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    const moved = result.patches.find((entry) => entry.id === "zone")!.patch;
    expect(moved.height).toBeUndefined();
    expect(moved.x).toBeCloseTo(20, 6);
    expect(shapeLockBroken(scene, applied(scene, result.patches))).toBeNull();
  });

  it("still grows an unlocked zone that runs through", () => {
    const scene = [plate(), zone()];
    const result = scaleShapesByPercentKeepingZones([scene[0]], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    expect(result.patches.find((entry) => entry.id === "zone")!.patch.height).toBeCloseTo(20, 6);
  });
});
