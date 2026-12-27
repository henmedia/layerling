import { beforeAll, describe, expect, it } from "vitest";
import Module, { type ManifoldToplevel } from "manifold-3d";
import { faceToolPlan, sketchBodyFrame } from "@/lib/faceToolFrame";
import { DEFAULT_FACE_TOOL } from "@/lib/faceTool";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp38-20: sketchBodyFrame only checked sketchBodyStretch(shape), which returns null when cadBrep or
 * cadBrepFrame is absent (e.g. mesh-fallback or legacy sketch extrusions). Stretching such a body in width or
 * depth caused faceToolPlan to reuse the unstretched sketchProfile instead of the stretched face's outline.
 */

const square: SketchProfile = {
  points: [
    { id: "p0", x: -10, z: -5 },
    { id: "p1", x: 10, z: -5 },
    { id: "p2", x: 10, z: 5 },
    { id: "p3", x: -10, z: 5 },
  ],
  segments: [
    { id: "s0", kind: "line", startId: "p0", endId: "p1" },
    { id: "s1", kind: "line", startId: "p1", endId: "p2" },
    { id: "s2", kind: "line", startId: "p2", endId: "p3" },
    { id: "s3", kind: "line", startId: "p3", endId: "p0" },
  ],
};

function meshSketchBody(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "mesh-sketch",
    name: "Mesh sketch",
    kind: "mesh",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 10,
    height: 10,
    rotation: 0,
    color: "#3b82f6",
    sketchProfile: square,
    sketchOperation: "extrude",
    importedMesh: {
      positions: [],
      baseWidth: 20,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: 0,
      sourceFormat: "stl",
    },
    ...overrides,
  } as WorkplaneShape;
}

describe("faceToolFrame rejects stretched mesh-only sketch bodies (audit gp38-20)", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await Module();
    runtime.setup();
  });

  it("returns null from sketchBodyFrame when a mesh-only sketch body is stretched in width or depth", () => {
    expect(sketchBodyFrame(meshSketchBody())).not.toBeNull();
    // Changing extrusion height alone does not stretch the 2D cap outline.
    expect(sketchBodyFrame(meshSketchBody({ height: 25 }))).not.toBeNull();
    expect(sketchBodyFrame(meshSketchBody({ width: 40 }))).toBeNull();
    expect(sketchBodyFrame(meshSketchBody({ depth: 20 }))).toBeNull();
  });

  it("uses the stretched face outline instead of the unstretched sketchProfile in faceToolPlan", () => {
    const stretched = meshSketchBody({ width: 40, depth: 10 });
    const face = {
      workplane: { ...horizontalPlacementWorkplane(), origin: { x: 0, y: 10, z: 0 } },
      outline: {
        loops: [[
          { u: -20, v: -5 },
          { u: 20, v: -5 },
          { u: 20, v: 5 },
          { u: -20, v: 5 },
        ]],
      },
      thickness: 10,
    };
    const plan = faceToolPlan(runtime, stretched, face, { ...DEFAULT_FACE_TOOL, direction: "out", depth: 5, inset: 0, radius: 0 });
    expect(plan).not.toBeNull();
    const xs = plan!.profile.points.map((point) => point.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(40, 2);
  });
});
