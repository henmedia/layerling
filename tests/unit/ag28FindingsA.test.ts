import { describe, expect, it } from "vitest";
import { isStaleCadModifierSession } from "@/lib/cadModifierTypes";
import { withBezierHandles } from "@/lib/sketchBezierHandles";
import { canSplitSketchPoint } from "@/lib/sketchSmoothHandles";
import { meshSimplifySourcePositions, simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/* Antigravity round 28, part A: the findings that are pure functions (#1, #5, #16). */

describe("#1 a preview bound to the prepare it belongs to", () => {
  it("is refused once another prepare came in between", () => {
    expect(isStaleCadModifierSession(7, 9)).toBe(true);
    // Nothing prepared any more (disposed, or the prepare failed).
    expect(isStaleCadModifierSession(7, null)).toBe(true);
    expect(isStaleCadModifierSession(7, undefined)).toBe(true);
  });

  it("goes through on its own prepare, and is not checked without a session id", () => {
    expect(isStaleCadModifierSession(9, 9)).toBe(false);
    expect(isStaleCadModifierSession(undefined, 9)).toBe(false);
    expect(isStaleCadModifierSession(undefined, null)).toBe(false);
  });
});

// A box mesh of 12 triangles, 10 wide, 10 high, 10 deep, centred in x and z, standing on y = 0.
function boxPositions(): number[] {
  const corners = [-5, 5];
  const out: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const x of corners) quad([x, 0, -5], [x, 10, -5], [x, 10, 5], [x, 0, 5]);
  for (const y of [0, 10]) quad([-5, y, -5], [5, y, -5], [5, y, 5], [-5, y, 5]);
  for (const z of corners) quad([-5, 0, z], [5, 0, z], [5, 10, z], [-5, 10, z]);
  return out;
}

function meshBody(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "body",
    name: "Body",
    kind: "mesh",
    x: 0,
    z: 0,
    elevation: 0,
    width: 10,
    depth: 10,
    height: 10,
    size: 10,
    rotation: 0,
    color: "#888888",
    hole: false,
    importedMesh: { positions: boxPositions(), baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 200, sourceFormat: "json" },
    ...patch,
  } as WorkplaneShape;
}

describe("#5 Simplify on a body that was a sketch, a texture or a resized fillet", () => {
  it("leaves a plain mesh: no sketch, texture or exact frame to build the old triangles back from", () => {
    const body = meshBody({
      kind: "sketch" as WorkplaneShape["kind"],
      sketchProfile: { points: [], segments: [] },
      sketchOperation: "revolve",
      sketchRevolve: {} as WorkplaneShape["sketchRevolve"],
      sketchPose: {} as WorkplaneShape["sketchPose"],
      cadBrep: "brep",
      cadBrepFrame: { x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 },
      surfaceTexture: {} as WorkplaneShape["surfaceTexture"],
      surfaceTextureLayers: [],
    });
    const simplified = simplifiedMeshShape(body, boxPositions())!;
    expect(simplified.kind).toBe("mesh");
    for (const field of ["sketchProfile", "sketchOperation", "sketchRevolve", "sketchPose", "cadBrep", "cadBrepFrame", "cadPrimitiveFrame", "surfaceTexture", "surfaceTextureLayers", "edgeTreatments", "edgeTreatmentHistory", "edgeResizeMode"] as const) {
      expect(simplified[field]).toBeUndefined();
    }
    expect(simplified.importedMesh?.triangleCount).toBe(12);
  });

  it("keeps a fillet that kept its size while the body was stretched round, at the body's size", () => {
    const body = meshBody({
      width: 20,
      size: 20,
      edgeResizeMode: "preserve",
      edgeTreatments: [{ kind: "fillet", amount: 2, edgeCount: 4 }],
    });
    const positions = meshSimplifySourcePositions(body)!;
    // Simplified as it stands: 20 wide, not the stored 10.
    const xs = positions.filter((_, index) => index % 3 === 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(20);
    const simplified = simplifiedMeshShape(body, positions)!;
    expect(simplified.importedMesh?.baseWidth).toBeCloseTo(20);
    expect(simplified.importedMesh?.baseDepth).toBeCloseTo(10);
    expect(simplified.importedMesh?.baseHeight).toBeCloseTo(10);
    expect(simplified.edgeResizeMode).toBeUndefined();
  });

  it("simplifies any other body from its mesh as stored", () => {
    const body = meshBody({ width: 20, size: 20 });
    expect(meshSimplifySourcePositions(body)).toBe(body.importedMesh!.positions);
    expect(simplifiedMeshShape(body, boxPositions())!.importedMesh?.baseWidth).toBe(10);
  });
});

describe("#16 Bezier handles and Split handles", () => {
  it("makes a point with only handles lying on it smooth when handles are dragged out of it", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner", handleOut: { x: 0, z: 0 } },
        { id: "b", x: 10, z: 0, mode: "corner", handleIn: { x: 10, z: 0 } },
      ],
      segments: [{ id: "s", startId: "a", endId: "b", kind: "bezier" }],
    };
    const next = withBezierHandles(profile, "a", { handleIn: { x: -3, z: 2 }, handleOut: { x: 3, z: -2 } }, "b")!;
    expect(next.points[0].mode).toBe("smooth");
    const split = withBezierHandles(profile, "a", { handleIn: { x: -3, z: 2 }, handleOut: { x: 3, z: -2 } }, "b", "split")!;
    expect(split.points[0].mode).toBe("split");
  });

  it("leaves the mode of a point that had real handles", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner", handleOut: { x: 4, z: 1 } },
        { id: "b", x: 10, z: 0, mode: "corner", handleIn: { x: 10, z: 0 } },
      ],
      segments: [{ id: "s", startId: "a", endId: "b", kind: "bezier" }],
    };
    const next = withBezierHandles(profile, "a", { handleIn: { x: -3, z: 2 }, handleOut: { x: 3, z: -2 } }, "b")!;
    expect(next.points[0].mode).toBe("corner");
  });

  it("does not offer to split a corner whose handles are not coupled anyway", () => {
    expect(canSplitSketchPoint({ x: 0, z: 0, mode: "corner", handleIn: { x: -3, z: 0 }, handleOut: { x: 0, z: 3 } })).toBe(false);
    expect(canSplitSketchPoint({ x: 0, z: 0, handleIn: { x: -3, z: 0 }, handleOut: { x: 3, z: 0 } })).toBe(false);
    expect(canSplitSketchPoint({ x: 0, z: 0, mode: "smooth", handleIn: { x: -3, z: 0 }, handleOut: { x: 3, z: 0 } })).toBe(true);
  });
});
