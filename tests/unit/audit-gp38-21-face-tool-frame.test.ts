import { describe, expect, it } from "vitest";
import { sketchBodyFrame } from "@/lib/faceToolFrame";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp38-21: sketchBodyFrame compared raw shape.width/depth (which can be undefined on shapes relying on shape.size)
 * and missed stretched locked cadBrep sketch bodies because sketchBodyStretch returns null when locked.
 */

const square: SketchProfile = {
  points: [
    { id: "p0", x: -10, z: -10 },
    { id: "p1", x: 10, z: -10 },
    { id: "p2", x: 10, z: 10 },
    { id: "p3", x: -10, z: 10 },
  ],
  segments: [
    { id: "s0", kind: "line", startId: "p0", endId: "p1" },
    { id: "s1", kind: "line", startId: "p1", endId: "p2" },
    { id: "s2", kind: "line", startId: "p2", endId: "p3" },
    { id: "s3", kind: "line", startId: "p3", endId: "p0" },
  ],
};

function sketchShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "sk",
    name: "Sketch",
    kind: "mesh",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    color: "#3b82f6",
    sketchProfile: square,
    sketchOperation: "extrude",
    ...overrides,
  } as WorkplaneShape;
}

describe("sketchBodyFrame detects stretch via resolved width/depth and on locked B-Rep sketch bodies (audit gp38-21)", () => {
  it("returns null for a stretched mesh-only sketch body whose width/depth come from size", () => {
    const unstretched = sketchShape({
      width: undefined as unknown as number,
      depth: undefined as unknown as number,
      size: 20,
      importedMesh: { positions: [], baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 0, sourceFormat: "stl" } as WorkplaneShape["importedMesh"],
    });
    expect(sketchBodyFrame(unstretched)).not.toBeNull();

    const stretched = sketchShape({
      width: undefined as unknown as number,
      depth: undefined as unknown as number,
      size: 40,
      importedMesh: { positions: [], baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 0, sourceFormat: "stl" } as WorkplaneShape["importedMesh"],
    });
    expect(sketchBodyFrame(stretched)).toBeNull();
  });

  it("returns null for a locked stretched cadBrep sketch body without importedMesh", () => {
    const lockedUnstretched = sketchShape({
      locked: true,
      cadBrep: "stub",
      cadBrepFrame: { width: 20, depth: 20, height: 10 } as WorkplaneShape["cadBrepFrame"],
    });
    expect(sketchBodyFrame(lockedUnstretched)).not.toBeNull();

    const lockedStretched = sketchShape({
      locked: true,
      width: 40,
      cadBrep: "stub",
      cadBrepFrame: { width: 20, depth: 20, height: 10 } as WorkplaneShape["cadBrepFrame"],
    });
    expect(sketchBodyFrame(lockedStretched)).toBeNull();
  });
});
