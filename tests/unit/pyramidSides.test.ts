import { describe, expect, it } from "vitest";
import { alignNaturalCenter } from "@/lib/alignCenter";
import { meshForShape } from "@/lib/editorMeshCore";
import { createPyramidGeometry, pyramidDefaultDimensions, pyramidOutline, pyramidSidesPatch, pyramidTopMiddle, pyramidTopOutline } from "@/lib/pyramidGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";

/** Issue #2790: a three-sided pyramid had unequal sides, and its tip stood beside the middle of the base. */
const sideLengths = (corners: ReadonlyArray<readonly [number, number]>) =>
  corners.map(([x, z], index) => {
    const [nx, nz] = corners[(index + 1) % corners.length];
    return Math.hypot(nx - x, nz - z);
  });

const asset = toolbarShapeAssets.find((item) => item.kind === "pyramid")!;

describe("the number of sides of a pyramid (#2790)", () => {
  it.each([3, 5, 6, 7, 24])("keeps all sides alike from four to %i, the longer measure as it was", (sides) => {
    const patch = pyramidSidesPatch({ sides: 4 }, sides, 20, 20);
    expect(Math.max(patch.width, patch.depth)).toBeCloseTo(20, 9);
    const lengths = sideLengths(pyramidOutline(sides, patch.width, patch.depth));
    lengths.forEach((length) => expect(length).toBeCloseTo(lengths[0], 9));
  });

  it("makes a triangle with sides of 20 mm of the pyramid from the library", () => {
    const patch = pyramidSidesPatch({ sides: 4 }, 3, 20, 20);
    expect(patch.width).toBeCloseTo(20, 9);
    expect(patch.depth).toBeCloseTo(17.3205, 4);
    expect(patch).toMatchObject({ sides: 3, pyramidCentred: true });
  });

  it("comes back to the size it had, stretched or with a top as well", () => {
    for (const [width, depth] of [[20, 20], [20, 40], [21, 20]]) {
      const start = { sides: 4, width, depth, topWidth: 8, topDepth: 5 };
      const there = pyramidSidesPatch(start, 3, width, depth);
      const back = pyramidSidesPatch(there, 4, there.width, there.depth);
      expect(back.width).toBeCloseTo(width, 9);
      expect(back.depth).toBeCloseTo(depth, 9);
      expect(back.topWidth).toBeCloseTo(8, 9);
      expect(back.topDepth).toBeCloseTo(5, 9);
    }
  });

  it("stands the tip equally far from every corner of an equal-sided base", () => {
    for (const sides of [3, 5, 7]) {
      const { width, depth } = pyramidDefaultDimensions(sides);
      const tip = pyramidTopMiddle(sides, width, depth, true);
      const reach = pyramidOutline(sides, width, depth).map(([x, z]) => Math.hypot(x - tip.x, z - tip.z));
      reach.forEach((distance) => expect(distance).toBeCloseTo(reach[0], 9));
    }
  });

  it("keeps a top of the base's proportions inside the base with the same slope on every side", () => {
    const base = pyramidOutline(3, 20, 17.32);
    const top = pyramidTopOutline(3, 20, 17.32, 10, 8.66, true);
    const middle = pyramidTopMiddle(3, 20, 17.32, true);
    top.forEach(([x, z], index) => {
      expect(x - middle.x).toBeCloseTo((base[index][0] - middle.x) / 2, 9);
      expect(z - middle.z).toBeCloseTo((base[index][1] - middle.z) / 2, 9);
    });
  });

  it("stays closed with its faces outwards, pointed or with a small top off the box's middle", () => {
    for (const [topWidth, topDepth] of [[0, 0], [1, 1], [30, 30]]) {
      const position = createPyramidGeometry(20, 12, 17.32, 3, topWidth, topDepth, true).getAttribute("position");
      const uses = new Map<string, number>();
      let volume = 0;
      for (let index = 0; index < position.count; index += 3) {
        const [a, b, c] = [0, 1, 2].map((step) => [position.getX(index + step), position.getY(index + step), position.getZ(index + step)]);
        volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
        const keys = [a, b, c].map((point) => point.map((value) => value.toFixed(4)).join());
        keys.forEach((from, step) => {
          const edge = [from, keys[(step + 1) % 3]].sort().join("|");
          uses.set(edge, (uses.get(edge) ?? 0) + 1);
        });
      }
      expect([...uses.values()].every((count) => count === 2)).toBe(true);
      expect(volume).toBeGreaterThan(0);
    }
  });
});

describe("new and saved pyramids (#2790)", () => {
  const tipOf = (shape: Parameters<typeof meshForShape>[0]) => meshForShape(shape).vertices.reduce((top, vertex) => (vertex[1] > top[1] ? vertex : top));

  it("starts a new one with equal sides for its side count and the tip over the middle", () => {
    const shape = makeShapeFromAsset(asset, { x: 0, z: 0 }, { sides: 3 });
    expect(shape.width).toBeCloseTo(20, 6);
    expect(shape.depth).toBeCloseTo(17.3205, 3);
    const middle = alignNaturalCenter(shape)!;
    const tip = tipOf(shape);
    expect(tip[0]).toBeCloseTo(middle.x, 5);
    expect(tip[2]).toBeCloseTo(middle.z, 5);
    const plain = makeShapeFromAsset(asset, { x: 0, z: 0 });
    expect([plain.width, plain.depth, plain.height]).toEqual([20, 20, 20]);
  });

  it("leaves one saved before as it was, and tells the two apart", () => {
    const centred = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { sides: 3 }), width: 20, depth: 20 };
    const saved = { ...centred, pyramidCentred: undefined };
    const tip = tipOf(saved);
    expect(tip[0]).toBeCloseTo(0, 9);
    expect(tip[2]).toBeCloseTo(0, 9);
    expect(workplaneShapesEqual(saved, centred)).toBe(false);
    expect(shapeGeometrySignature(saved)).not.toBe(shapeGeometrySignature(centred));
  });
});
