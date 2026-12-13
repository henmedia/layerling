import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { cadFaceList } from "@/lib/cadDeleteFaces";
import { ruledStripTriangles } from "@/lib/cadRuledStrips";
import { buildSweptSketchSolid } from "@/lib/cadSketchSweep";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp-11: NaN and division-by-zero guards in CAD helpers", () => {
  it("cadFaceList returns width 0 instead of NaN/Infinity for a zero-perimeter face", () => {
    const cad = {
      getSubShapes: vi.fn((_shape: ShapeHandle, type: string) =>
        type === "face" ? [1 as ShapeHandle] : [],
      ),
      subShapeHashes: vi.fn(() => []),
      surfaceType: vi.fn(() => "plane"),
      getSurfaceCenterOfMass: vi.fn(() => ({ x: 0, y: 0, z: 0 })),
      getSurfaceArea: vi.fn(() => 0),
      getLength: vi.fn(() => 0),
      uvFromPoint: vi.fn(() => ({ u: 0, v: 0 })),
      surfaceNormal: vi.fn(() => ({ x: 0, y: 1, z: 0 })),
      release: vi.fn(),
    } as unknown as OcctKernel;

    const list = cadFaceList(cad, 10 as ShapeHandle);
    expect(list).toHaveLength(1);
    expect(list[0].width).toBe(0);
    expect(Number.isFinite(list[0].width)).toBe(true);
  });

  it("ruledStripTriangles rejects a degenerate zero-length side instead of passing NaN > tolerance", () => {
    const positions = new Float32Array([
      0, 0, 0,
      1, 0, 0,
      1, 0, 0,
      0, 1, 0,
      0, 0.5, 0,
    ]);
    const triangles = new Uint32Array([0, 1, 3, 1, 2, 3, 0, 3, 4]);
    const result = ruledStripTriangles(
      positions,
      triangles,
      [
        [[1, 0, 0], [1, 0, 0]],
        [[0, 1, 0], [0, 0, 0]],
      ],
    );
    expect(result).toBeNull();
  });

  it("buildSweptSketchSolid throws sweep:invalid on a 180-degree hairpin reversal with endSize !== 100", () => {
    const profile: SketchProfile = {
      points: [
        // Closed square section anchored on the left (left === 0 -> 0 * Infinity -> NaN without guard)
        { id: "s1", x: 0, z: -2, mode: "corner" },
        { id: "s2", x: 4, z: -2, mode: "corner" },
        { id: "s3", x: 4, z: 2, mode: "corner" },
        { id: "s4", x: 0, z: 2, mode: "corner" },
        // 180-degree hairpin construction path: (0,0) -> (10,0) -> (0,0)
        { id: "p1", x: 0, z: 0, mode: "corner" },
        { id: "p2", x: 10, z: 0, mode: "corner" },
        { id: "p3", x: 0, z: 0, mode: "corner" },
      ],
      segments: [
        { id: "e1", startId: "s1", endId: "s2", kind: "line" },
        { id: "e2", startId: "s2", endId: "s3", kind: "line" },
        { id: "e3", startId: "s3", endId: "s4", kind: "line" },
        { id: "e4", startId: "s4", endId: "s1", kind: "line" },
        { id: "pe1", startId: "p1", endId: "p2", kind: "line", construction: true },
        { id: "pe2", startId: "p2", endId: "p3", kind: "line", construction: true },
      ],
      images: [],
      sweepEndSize: 50,
      sweepAnchor: "left",
    };
    const generalTransform = vi.fn();
    const cad = {
      makeLineEdge: vi.fn(() => 1 as ShapeHandle),
      makeWire: vi.fn(() => 2 as ShapeHandle),
      translate: vi.fn(() => 3 as ShapeHandle),
      generalTransform,
      release: vi.fn(),
    } as unknown as OcctKernel;

    expect(() => buildSweptSketchSolid(cad, profile)).toThrow("sweep:invalid");
    expect(generalTransform).not.toHaveBeenCalled();
  });
});
