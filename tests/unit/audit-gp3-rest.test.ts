import { describe, expect, it } from "vitest";
import { wrapMeshAroundCylinder } from "@/lib/cylinderWrap";
import { forEachImportedMeshWorldPoint } from "@/lib/editorMeshCore";
import { normalizeOverhangAngle } from "@/lib/overhangLimits";
import { bedOverhangs } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

describe("third whole-project check, held-back points", () => {
  it("takes an overhang angle written as text like the other check options", () => {
    expect(normalizeOverhangAngle("50")).toBe(50);
    expect(normalizeOverhangAngle(" 60 ")).toBe(60);
    expect(normalizeOverhangAngle("")).toBe(45);
    expect(normalizeOverhangAngle("abc")).toBe(45);
    expect(normalizeOverhangAngle("90")).toBe(70);
  });

  it("measures an upright cylinder-wrapped body on a square plate by its wrapped mesh, not its full cylinder box", () => {
    // A real 40 mm x 10 mm x 2 mm strip wrapped around a 220 mm cylinder: the full cylinder box is 224 mm wide/deep
    // (wider than a 200 x 200 plate on every side), while the wrapped arc itself is only ~40 mm wide and ~5 mm deep.
    const vertices: [number, number, number][] = [
      [-20, 0, -5], [20, 0, -5], [20, 0, 5], [-20, 0, 5],
      [-20, 2, -5], [20, 2, -5], [20, 2, 5], [-20, 2, 5],
    ];
    const faces: [number, number, number][] = [
      [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
      [0, 4, 5], [0, 5, 1], [3, 2, 6], [3, 6, 7],
      [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2],
    ];
    const wrapped = wrapMeshAroundCylinder({ vertices, faces }, { diameter: 220 });
    if ("error" in wrapped) throw new Error(wrapped.error);
    const size = wrapped.outerRadius * 2;
    const wrappedArc: WorkplaneShape = {
      id: "wrapped-arc",
      name: "Wrapped arc",
      kind: "mesh",
      color: "#3b82f6",
      x: 0,
      z: -110,
      elevation: 0,
      size,
      width: size,
      depth: size,
      height: wrapped.height,
      rotation: 0,
      importedMesh: {
        positions: wrapped.positions,
        baseWidth: size,
        baseDepth: size,
        baseHeight: wrapped.height,
        triangleCount: Math.floor(wrapped.positions.length / 9),
        sourceFormat: "json",
      },
      cylinderWrap: { diameter: 220 },
    };
    // Upright (rotation 0) and quarter-turned (rotation 90): the arc fits well inside the 200 x 200 plate.
    expect(bedOverhangs([wrappedArc], 200, 200, 200)).toEqual([]);
    expect(bedOverhangs([{ ...wrappedArc, id: "wrapped-arc-90", x: -110, z: 0, rotation: 90 }], 200, 200, 200)).toEqual([]);

    // Moved so the wrapped arc sticks past the plate edge: matches direct vertex-by-vertex measurement to the last bit.
    for (const [rotation, x, z] of [[0, 0, 0], [90, 0, 0], [33, 20, 20]] as const) {
      const moved: WorkplaneShape = { ...wrappedArc, id: `wrapped-${rotation}`, x, z, rotation };
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      forEachImportedMeshWorldPoint(moved, (px, _py, pz) => {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      });
      const expected = {
        left: Math.max(0, -100 - minX),
        right: Math.max(0, maxX - 100),
        back: Math.max(0, -100 - minZ),
        front: Math.max(0, maxZ - 100),
      };
      expect(Math.max(expected.left, expected.right, expected.back, expected.front)).toBeGreaterThan(1);
      const overhangs = bedOverhangs([moved], 200, 200, 200);
      expect(overhangs).toHaveLength(1);
      expect(overhangs[0].left).toBe(expected.left);
      expect(overhangs[0].right).toBe(expected.right);
      expect(overhangs[0].back).toBe(expected.back);
      expect(overhangs[0].front).toBe(expected.front);
    }
  });
});
