import { describe, expect, it } from "vitest";
import { loftFrameSize, loftShapePatch, loftStoredMeasures } from "@/lib/loftGeometry";
import { meshForShape } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

function loft(fields: Partial<WorkplaneShape>): WorkplaneShape {
  const base = {
    id: "loft", name: "loft", kind: "loft", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, size: 40, height: 30,
    loftBottomOutline: "rectangle", loftTopOutline: "round", loftBottomWidth: 40, loftBottomDepth: 40, loftTopWidth: 30, loftTopDepth: 30,
    loftBottomCorner: 0, loftTopCorner: 0, loftOffsetX: 0, loftOffsetZ: 0, loftWall: 0,
    ...fields,
  } as unknown as WorkplaneShape;
  const { width, depth } = loftFrameSize(loftStoredMeasures(base));
  return { ...base, width, depth, size: Math.max(width, depth) };
}

/** The bottom outline in the world: the vertices that lie at height 0 in the same loft standing upright at the origin. */
function footInWorld(shape: WorkplaneShape) {
  const upright = meshForShape({ ...shape, x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: undefined, mirrorY: undefined, mirrorZ: undefined });
  const placed = meshForShape(shape);
  expect(placed.vertices.length).toBe(upright.vertices.length);
  return placed.vertices.filter((_vertex, index) => Math.abs(upright.vertices[index][1]) < 1e-9);
}

/** How far the foot moved: the farthest any of its points is from the nearest point of the foot before. */
function footMoved(before: WorkplaneShape, after: WorkplaneShape) {
  const old = footInWorld(before);
  const now = footInWorld(after);
  expect(old.length).toBeGreaterThan(3);
  return Math.max(...now.map((point) => Math.min(...old.map((other) => Math.hypot(point[0] - other[0], point[1] - other[1], point[2] - other[2])))));
}

describe("a tilted loft keeps its foot when its top is moved", () => {
  const turns: Array<[string, Partial<WorkplaneShape>]> = [
    ["tipped about z", { rotationZ: 30 }],
    ["tipped about x", { rotationX: 30 }],
    ["lying on its side", { rotationX: 90, elevation: 12 }],
    ["turned and tipped both ways", { rotation: 20, rotationX: 25, rotationZ: 40 }],
    ["mirrored and tipped", { rotationX: 30, mirrorZ: true }],
    ["mirrored upside down and tipped", { rotationZ: 30, mirrorY: true }],
  ];
  turns.forEach(([name, fields]) => {
    it(name, () => {
      const shape = loft(fields);
      for (const change of [{ offsetX: 10 }, { offsetZ: -8 }, { offsetX: -14, offsetZ: 6 }]) {
        const after = { ...shape, ...loftShapePatch(shape, change) };
        expect(footMoved(shape, after)).toBeLessThan(1e-5);
      }
    });
  });

  it("an upright loft gets no height in its patch, turned or not", () => {
    for (const fields of [{}, { rotation: 90 }, { rotation: 37, mirrorX: true }] as Partial<WorkplaneShape>[]) {
      const shape = loft({ ...fields, elevation: 5 });
      const patch = loftShapePatch(shape, { offsetX: 10 });
      expect("elevation" in patch).toBe(false);
      expect(footMoved(shape, { ...shape, ...patch })).toBeLessThan(1e-5);
    }
  });

  it("the foot of the loft tipped 30 degrees about z sank by 1.25 mm before", () => {
    const shape = loft({ rotationZ: 30, elevation: 10 });
    const patch = loftShapePatch(shape, { offsetX: 10 });
    // The frame's middle moves 2.5 mm along the loft's own x, which points 30 degrees upwards.
    expect(patch.x).toBeCloseTo(2.5 * Math.cos(Math.PI / 6), 9);
    expect(patch.elevation).toBeCloseTo(10 + 2.5 * Math.sin(Math.PI / 6), 9);
  });
});
