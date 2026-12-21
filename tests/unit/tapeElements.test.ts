import { describe, expect, it } from "vitest";
import { distanceBetweenElements, triangleRim, type TapeElement, type Triangle, type Vec3 } from "../../apps/web/src/lib/tapeElements";

const point = (at: Vec3): TapeElement => ({ kind: "point", at });
const line = (a: Vec3, b: Vec3, at: Vec3 = a): TapeElement => ({ kind: "line", at, path: [a, b] });
/** A square of side 10 in the plane x = `x`, facing +X. */
const wall = (x: number, at: Vec3 = [x, 5, 5]): TapeElement => {
  const triangles: Triangle[] = [[[x, 0, 0], [x, 10, 0], [x, 10, 10]], [[x, 0, 0], [x, 10, 10], [x, 0, 10]]];
  return { kind: "face", at, normal: [1, 0, 0], triangles, boundary: triangleRim(triangles) };
};

describe("distance between two elements", () => {
  it("rims a face without its diagonal", () => {
    expect((wall(0) as { boundary: unknown[] }).boundary).toHaveLength(4);
  });

  it("measures parallel edges square from where the pointer is on the second", () => {
    const found = distanceBetweenElements(line([0, 0, 0], [10, 0, 0]), line([2, 0, 5], [30, 0, 5], [20, 0, 5]));
    expect(found.distance).toBeCloseTo(5);
    expect(found.from).toEqual([20, 0, 0]);
    expect(found.to).toEqual([20, 0, 5]);
  });

  it("measures skew edges by their nearest points", () => {
    expect(distanceBetweenElements(line([0, 0, 0], [10, 0, 0]), line([5, 3, -5], [5, 3, 5])).distance).toBeCloseTo(3);
  });

  it("measures parallel faces across the gap, whichever is first", () => {
    expect(distanceBetweenElements(wall(0), wall(7, [7, 2, 3])).from).toEqual([0, 2, 3]);
    expect(distanceBetweenElements(wall(7), wall(0)).distance).toBeCloseTo(7);
  });

  it("measures a point to an edge and to a face's plane", () => {
    expect(distanceBetweenElements(line([0, 0, 0], [10, 0, 0]), point([14, 3, 0])).distance).toBeCloseTo(5);
    expect(distanceBetweenElements(wall(0), point([4, 30, 0])).distance).toBeCloseTo(4);
    expect(distanceBetweenElements(point([4, 30, 0]), wall(0)).to).toEqual([0, 30, 0]);
  });

  it("measures an edge to a face, parallel or not", () => {
    expect(distanceBetweenElements(wall(0), line([3, 0, 0], [3, 10, 0], [3, 4, 0])).distance).toBeCloseTo(3);
    const slanted = distanceBetweenElements(line([2, 5, 5], [9, 5, 5]), wall(0));
    expect(slanted.from).toEqual([2, 5, 5]);
    expect(slanted.distance).toBeCloseTo(2);
    expect(distanceBetweenElements(line([-2, 5, 5], [9, 5, 5]), wall(0)).distance).toBeCloseTo(0);
  });

  it("measures faces at an angle by their nearest points", () => {
    const triangles: Triangle[] = [[[4, 0, 12], [14, 0, 12], [14, 10, 12]], [[4, 0, 12], [14, 10, 12], [4, 10, 12]]];
    const roof: TapeElement = { kind: "face", at: [9, 5, 12], normal: [0, 0, 1], triangles, boundary: triangleRim(triangles) };
    expect(distanceBetweenElements(wall(0), roof).distance).toBeCloseTo(Math.hypot(4, 2));
  });
});
