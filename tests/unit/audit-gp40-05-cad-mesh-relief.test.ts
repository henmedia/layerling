import { describe, expect, it, vi } from "vitest";
import { hasOverFineCadMesh, relieveOverFineCadMeshes, type RemeshCadBrep } from "@/lib/cadMeshRelief";
import type { WorkplaneShape } from "@/types/layerling";

function cubePositions(): number[] {
  const pts = [
    [0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0],
    [0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10],
  ];
  const tris = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
  ];
  const out: number[] = [];
  for (const [a, b, c] of tris) out.push(...pts[a], ...pts[b], ...pts[c]);
  return out;
}

function overFineShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base = cubePositions();
  const oldPos = [...base.slice(0, 9), ...base.slice(0, 9), ...base.slice(9)];
  return {
    id: "s1",
    name: "Box",
    kind: "mesh",
    color: "#cccccc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    cadBrep: "BREP-DATA",
    cadBrepFrame: { x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 },
    cadMeshDeflection: { linear: 0.0025, angular: 0.028 },
    importedMesh: {
      positions: oldPos,
      baseWidth: 10,
      baseHeight: 10,
      baseDepth: 10,
      triangleCount: 13,
      sourceFormat: "json",
    },
    ...overrides,
  } as unknown as WorkplaneShape;
}

describe("cadMeshRelief audit gp40-05", () => {
  it("skips remeshing bodies carrying face-indexed paint strokes so their painted faces stay intact", async () => {
    const facePainted = overFineShape({
      paint: [{ mode: "faces", color: "#ff0000", size: [10, 10, 10], faces: [0, 4], faceCount: 13 }],
    });
    expect(hasOverFineCadMesh(facePainted)).toBe(false);

    const remesh = vi.fn<RemeshCadBrep>(async (_brep, deflection) => {
      const pos = cubePositions();
      return {
        positions: new Float32Array(pos),
        normals: new Float32Array(pos.length),
        indices: Uint32Array.from({ length: pos.length / 3 }, (_, i) => i),
        deflection,
      };
    });

    const { project, relieved } = await relieveOverFineCadMeshes({ shapes: [facePainted] }, remesh);
    expect(relieved).toBe(0);
    expect(remesh).not.toHaveBeenCalled();
    expect(project.shapes[0].importedMesh!.triangleCount).toBe(13);
  });

  it("still remeshes unpainted bodies and bodies with geometric (non-face-indexed) paint strokes", async () => {
    const brushPainted = overFineShape({
      paint: [{ mode: "circle", color: "#ff0000", size: [10, 10, 10], point: [0, 5, 5], normal: [0, 1, 0], diameter: 3 }],
    });
    expect(hasOverFineCadMesh(brushPainted)).toBe(true);

    const remesh = vi.fn<RemeshCadBrep>(async (_brep, deflection) => {
      const pos = cubePositions();
      return {
        positions: new Float32Array(pos),
        normals: new Float32Array(pos.length),
        indices: Uint32Array.from({ length: pos.length / 3 }, (_, i) => i),
        deflection,
      };
    });

    const { project, relieved } = await relieveOverFineCadMeshes({ shapes: [brushPainted] }, remesh);
    expect(relieved).toBe(1);
    expect(remesh).toHaveBeenCalledTimes(1);
    expect(project.shapes[0].importedMesh!.triangleCount).toBe(12);
  });
});
