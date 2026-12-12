import { describe, expect, it } from "vitest";
import { stretchPlaneClearOfZones } from "@/lib/keepShapeZone";
import type { WorkplaneShape } from "@/types/layerling";

function plate(): WorkplaneShape {
  return { id: "plate", name: "Plate", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 4, rotation: 0 } as WorkplaneShape;
}

/** A cylinder 10 mm across at x = 10 (x 5..15), reaching out of the plate above and below. */
function zone(): WorkplaneShape {
  return { id: "zone", name: "Zone", kind: "cylinder", color: "#888888", x: 10, z: 0, elevation: -3, size: 10, width: 10, depth: 10, height: 10, rotation: 0, keepShapeZone: true, transparent: true } as WorkplaneShape;
}

const plane = (position: number) => ({ axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position });

// Antigravity round 39, point 22.1: a pattern repeats the stretch of one spacing before the plane, so with the plane
// moved just past a zone, part of the zone was repeated into the length.
describe("a repeated pattern beside a keep-shape zone", () => {
  it("keeps the stretch of one spacing before the plane clear of the zone", () => {
    const scene = [plate(), zone()];
    // In the zone, nearer its far end: past it by a whole spacing (4 mm), not 0.01 mm.
    const moved = stretchPlaneClearOfZones(plane(13), [scene[0]], scene, { length: 10, fill: "pattern", period: 4 })!;
    expect(moved.moved).toBe(true);
    expect(moved.plane.position).toBeCloseTo(19.01, 6);
    // Just past the zone, closer than a spacing: moved on too, or to before the zone, whichever is nearer.
    const near = stretchPlaneClearOfZones(plane(16), [scene[0]], scene, { length: 10, fill: "pattern", period: 4 })!;
    expect(near.moved).toBe(true);
    expect(near.plane.position).toBeCloseTo(19.01, 6);
    // A spacing clear of the zone: left where it is.
    expect(stretchPlaneClearOfZones(plane(0), [scene[0]], scene, { length: 10, fill: "pattern", period: 4 })!.moved).toBe(false);
  });

  it("without a spacing given, or for any other stretch, only keeps the plane out of the zone, as before", () => {
    const scene = [plate(), zone()];
    expect(stretchPlaneClearOfZones(plane(13), [scene[0]], scene, { length: 10, fill: "pattern" })!.plane.position).toBeCloseTo(15.01, 6);
    expect(stretchPlaneClearOfZones(plane(16), [scene[0]], scene, { length: 10, fill: "pattern" })!.moved).toBe(false);
    expect(stretchPlaneClearOfZones(plane(13), [scene[0]], scene, { length: 10, fill: "cut" })!.plane.position).toBeCloseTo(15.01, 6);
  });
});
