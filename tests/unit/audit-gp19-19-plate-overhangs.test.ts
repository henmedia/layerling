import { describe, expect, it } from "vitest";
import { plateCenterX, plateCenterZ, plateOverhangs, shapeMovedBy } from "@/lib/buildPlates";
import { bedOverhangs } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

function makeOctaMesh(radius = 30) {
  const pts: [number, number, number][] = [
    [radius, 0, 0], [-radius, 0, 0],
    [0, radius, 0], [0, -radius, 0],
    [0, 0, radius], [0, 0, -radius],
  ];
  const positions = pts.flatMap(([x, y, z]) => [x, y + radius, z]);
  const indices = [
    0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0,
    4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5,
  ];
  return {
    positions,
    indices,
    baseWidth: radius * 2,
    baseDepth: radius * 2,
    baseHeight: radius * 2,
    triangleCount: 8,
  };
}

describe("Audit gp19-19: plateOverhangs origin offset & non-font mesh extent cache", () => {
  it("matches shifted-shape bedOverhangs identically on multi-plate square and round beds", () => {
    const ws = { width: 200, depth: 200, plates: ["Plate 1", "Plate 2", "Plate 3"] };
    const cx1 = plateCenterX(ws, 1);
    const cz1 = plateCenterZ(ws, 1);
    const cx2 = plateCenterX(ws, 2);
    const cz2 = plateCenterZ(ws, 2);

    const shapes: WorkplaneShape[] = [
      // Plate 0: rotated overhanging sphere
      {
        id: "p0-sphere", name: "Sphere 0", kind: "sphere", color: "#12a4cc",
        x: 92, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 30,
        rotation: 33, rotationX: 15, rotationZ: 0,
      },
      // Plate 1: rotated overhanging cylinder + overhanging imported mesh
      {
        id: "p1-cyl", name: "Cyl 1", kind: "cylinder", color: "#98c379",
        x: cx1 + 88, z: cz1 + 40, elevation: 0, size: 30, width: 30, depth: 30, height: 40,
        rotation: 45, rotationX: 20, rotationZ: 10,
      },
      {
        id: "p1-import", name: "Import 1", kind: "mesh", color: "#61afef",
        x: cx1 + 75, z: cz1 - 65, elevation: 0, size: 60, width: 60, depth: 60, height: 60,
        rotation: 27, rotationX: 12, rotationZ: 0,
        importedMesh: makeOctaMesh(30),
      },
      // Plate 2: rotated box that fits on square plate but overhangs round plate
      {
        id: "p2-box", name: "Box 2", kind: "box", color: "#e06c75",
        x: cx2 + 70, z: cz2 + 70, elevation: 0, size: 40, width: 40, depth: 40, height: 20,
        rotation: 37, rotationX: 0, rotationZ: 0,
      },
    ];

    for (const round of [false, true]) {
      const printer = { width: 200, depth: 200, height: 200, round };
      const first = plateOverhangs(shapes, ws, printer);
      const second = plateOverhangs(shapes, ws, printer);
      expect(second).toEqual(first);

      // Compare against explicit shifted-to-origin bedOverhangs per plate
      const expected = [
        ...bedOverhangs([shapes[0]], printer.width, printer.depth, printer.height, round),
        ...bedOverhangs(
          [shapeMovedBy(shapes[1], -cx1, -cz1), shapeMovedBy(shapes[2], -cx1, -cz1)],
          printer.width, printer.depth, printer.height, round,
        ).map((o) => ({ ...o, shape: shapes.find((s) => s.id === o.shape.id)! })),
        ...bedOverhangs(
          [shapeMovedBy(shapes[3], -cx2, -cz2)],
          printer.width, printer.depth, printer.height, round,
        ).map((o) => ({ ...o, shape: shapes[3] })),
      ];

      expect(first.length).toBe(expected.length);
      for (let i = 0; i < expected.length; i++) {
        expect(first[i].shape).toBe(expected[i].shape);
        expect(first[i].left).toBeCloseTo(expected[i].left, 6);
        expect(first[i].right).toBeCloseTo(expected[i].right, 6);
        expect(first[i].back).toBeCloseTo(expected[i].back, 6);
        expect(first[i].front).toBeCloseTo(expected[i].front, 6);
        expect(first[i].edge).toBeCloseTo(expected[i].edge, 6);
        expect(first[i].top).toBeCloseTo(expected[i].top, 6);
      }
    }
  });
});
