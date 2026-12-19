import { describe, expect, it } from "vitest";
import { sketchRebuildSnap } from "@/lib/editorSketchCad";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

function squareWithConstruction(width: number, cx0: number, cx1: number): SketchProfile {
  return {
    points: [
      { id: "p1", x: 0, z: 0 },
      { id: "p2", x: width, z: 0 },
      { id: "p3", x: width, z: 10 },
      { id: "p4", x: 0, z: 10 },
      { id: "c1", x: cx0, z: -20 },
      { id: "c2", x: cx1, z: 30 },
    ],
    segments: [
      { id: "s1", startId: "p1", endId: "p2", kind: "line" },
      { id: "s2", startId: "p2", endId: "p3", kind: "line" },
      { id: "s3", startId: "p3", endId: "p4", kind: "line" },
      { id: "s4", startId: "p4", endId: "p1", kind: "line" },
      { id: "sc", startId: "c1", endId: "c2", kind: "line", construction: true },
    ],
  };
}

function existingShape(profile: SketchProfile): WorkplaneShape {
  return {
    id: "sk1",
    name: "Sketch",
    kind: "mesh",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 5,
    rotation: 0,
    sketchProfile: profile,
    sketchOperation: "extrude",
  };
}

describe("audit gp19-29: sketchRebuildSnap ignores construction lines", () => {
  it("detects a fine solid edit inside a wider construction line", () => {
    const before = squareWithConstruction(10, -50, 50);
    const after = squareWithConstruction(10.05, -50, 50);
    expect(sketchRebuildSnap(after, existingShape(before), 5)).toEqual({ x: false, y: true, z: true });
  });

  it("keeps snapping when only a construction line moves on an unchanged solid outline", () => {
    const before = squareWithConstruction(10, -50, 50);
    const after = squareWithConstruction(10, -60, 60);
    expect(sketchRebuildSnap(after, existingShape(before), 5)).toEqual({ x: true, y: true, z: true });
  });

  it("still treats a moved construction sweep path as changed when whole=true", () => {
    const before = squareWithConstruction(10, -50, 50);
    const after = squareWithConstruction(10, -60, 60);
    expect(sketchRebuildSnap(after, existingShape(before), undefined, true)).toEqual({ x: false, y: false, z: false });
  });
});
