import { describe, expect, it } from "vitest";
import { sketchReferenceShapeOnWorkplane } from "@/lib/editorSketchCad";
import { REVOLVE_REFERENCE_WORKPLANE, revolveBodyStandsUpright, revolveReferenceWorkplaneFor } from "@/lib/placementWorkplane";
import { revolveAxisOffset, revolveAxisWorld } from "@/lib/revolveAxis";
import { revolveEditVerticalTurn, turnedSketchProfile } from "@/lib/sketchEditTurn";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "box", name: "Box", kind: "box", color: "#ff9e2c", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 40, height: 10, rotation: 0, locked: false, hidden: false, ...overrides };
}

const tubeProfile: SketchProfile = {
  points: [
    { id: "a", x: -10, z: 0 },
    { id: "b", x: -10, z: -70 },
    { id: "c", x: -5, z: -70 },
    { id: "d", x: -5, z: 0 },
  ],
  segments: [
    { id: "ab", startId: "a", endId: "b", kind: "line" },
    { id: "bc", startId: "b", endId: "c", kind: "line" },
    { id: "cd", startId: "c", endId: "d", kind: "line" },
    { id: "da", startId: "d", endId: "a", kind: "line" },
  ],
};

describe("the other bodies in a revolve sketch (#525)", () => {
  it("shows a plate from the front: its width across and its height up, not its depth", () => {
    const shown = sketchReferenceShapeOnWorkplane(box(), REVOLVE_REFERENCE_WORKPLANE);
    expect(shown.width).toBeCloseTo(60);
    // The sketch's z runs down the screen: the 10 mm of height are 10 mm of sketch depth, from the ground (0) upwards (negative).
    expect(shown.depth).toBeCloseTo(10);
    expect(shown.z).toBeCloseTo(-5);
    expect(shown.x).toBeCloseTo(0);
  });

  it("puts a body that stands on the plate above it, and follows its place across", () => {
    const shown = sketchReferenceShapeOnWorkplane(box({ x: 40, z: 15, elevation: 10, width: 20, depth: 20, height: 25 }), REVOLVE_REFERENCE_WORKPLANE);
    expect(shown.x).toBeCloseTo(40);
    expect(shown.width).toBeCloseTo(20);
    expect(shown.depth).toBeCloseTo(25);
    expect(shown.z).toBeCloseTo(-(10 + 25 / 2));
  });
});

describe("a revolved body opened again for editing (#525)", () => {
  it("stands upright when it has no turn or only one about the vertical", () => {
    expect(revolveBodyStandsUpright({ rotation: 0 })).toBe(true);
    expect(revolveBodyStandsUpright({ rotation: 90, rotationX: 0, rotationZ: 0 })).toBe(true);
  });

  it("does not when it lies down or leans", () => {
    expect(revolveBodyStandsUpright({ rotation: 0, rotationX: 90 })).toBe(false);
    expect(revolveBodyStandsUpright({ rotation: 0, rotationZ: 45 })).toBe(false);
  });
});

describe("a moved revolved body realigns its sketch and reference bodies (#2344)", () => {
  it("keeps the default reference plane when the axis is at the origin", () => {
    expect(revolveReferenceWorkplaneFor()).toBe(REVOLVE_REFERENCE_WORKPLANE);
    expect(revolveReferenceWorkplaneFor({ x: 0, z: 0 })).toBe(REVOLVE_REFERENCE_WORKPLANE);
  });

  it("centres the reference projection on the moved body's axis while keeping ground at z = 0", () => {
    const plane = revolveReferenceWorkplaneFor({ x: 40, z: 15 });
    const bell = sketchReferenceShapeOnWorkplane(box({ x: 40, z: 15, elevation: 0, width: 50, depth: 50, height: 45 }), plane);
    expect(bell.x).toBeCloseTo(0);
    expect(bell.width).toBeCloseTo(50);
    expect(bell.depth).toBeCloseTo(45);
    expect(bell.z).toBeCloseTo(-22.5);
  });

  it("finds the world axis of full and partial revolves", () => {
    const full = box({ x: 35, z: -12, sketchProfile: tubeProfile, sketchOperation: "revolve", sketchRevolve: { sweepAngle: 360 } });
    expect(revolveAxisWorld(full)).toEqual({ x: 35, z: -12 });

    const half = box({ x: 35, z: -12, width: 20, depth: 10, sketchProfile: tubeProfile, sketchOperation: "revolve", sketchRevolve: { startAngle: 0, sweepAngle: 180 } });
    const offset = revolveAxisOffset(tubeProfile, { startAngle: 0, sweepAngle: 180 });
    const axis = revolveAxisWorld(half);
    expect(axis.x).toBeCloseTo(35 + offset.x, 6);
    expect(axis.z).toBeCloseTo(-12 + offset.z, 6);
  });

  it("shifts the sketch vertically to match the body's elevation and returns cleanly on finish", () => {
    expect(revolveEditVerticalTurn(0, 0)).toBeNull();
    expect(revolveEditVerticalTurn(20, -20)).toBeNull();

    const turn = revolveEditVerticalTurn(45, 0);
    expect(turn).not.toBeNull();
    if (!turn) return;

    const opened = turnedSketchProfile(tubeProfile, turn, "toPlate");
    const openedZs = opened.points.map((point) => point.z);
    // Bottom of the tube now sits at z = -45 (on top of a 45 mm bell), top at z = -115.
    expect(Math.max(...openedZs)).toBeCloseTo(-45, 9);
    expect(Math.min(...openedZs)).toBeCloseTo(-115, 9);

    // Round-trip without edits restores the original profile coordinates.
    const unchanged = turnedSketchProfile(opened, turn, "toBody");
    expect(Math.max(...unchanged.points.map((point) => point.z))).toBeCloseTo(0, 9);

    // Pulling the bottom down by 10 mm in the sketch yields a -10 mm elevation shift on finish.
    const pulledDown: SketchProfile = {
      ...opened,
      points: opened.points.map((point) => (point.id === "a" || point.id === "d" ? { ...point, z: point.z + 10 } : point)),
    };
    const back = turnedSketchProfile(pulledDown, turn, "toBody");
    const newMaxZ = Math.max(...back.points.map((point) => point.z));
    expect(0 - newMaxZ).toBeCloseTo(-10, 9);
  });
});
