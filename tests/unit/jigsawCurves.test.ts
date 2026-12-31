import { describe, expect, it } from "vitest";
import {
  arcSweep,
  doubleArea,
  JIGSAW_TAB_SHAPES,
  jigsawEdge,
  jigsawGrip,
  jigsawNeckWidth,
  jigsawTabHeight,
  offsetLoop,
  pathPoints,
  reversedPath,
  segmentDirection,
  type JigsawPoint,
  type JigsawSegment,
} from "@/lib/jigsawCurves";

const gap = (a: JigsawPoint, b: JigsawPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const line = (a: JigsawPoint, b: JigsawPoint): JigsawSegment => ({ kind: "line", a, b });

describe("the cut lines of a jigsaw puzzle", () => {
  for (const shape of JIGSAW_TAB_SHAPES) {
    for (const lean of [0, 0.8, -0.8]) {
      for (const bows of [[0, 0], [0.12, 0.05], [0.16, 0]] as const) {
        it(`runs a ${shape} tab leaning ${lean} with bows ${bows.join("/")} without a corner from one end to the other`, () => {
          const { path, tab } = jigsawEdge([0, 0], [30, 0], { at: 14, width: 9, side: 1, lean }, shape, bows);
          expect(path[0].a).toEqual([0, 0]);
          expect(path[path.length - 1].b).toEqual([30, 0]);
          path.slice(1).forEach((segment, index) => {
            const before = path[index];
            expect(gap(before.b, segment.a)).toBeLessThan(1e-9);
            // Each segment goes on the way the one before ended: nothing pointed anywhere on a tab.
            const [one, two] = [segmentDirection(before, true), segmentDirection(segment, false)];
            expect(one[0] * two[0] + one[1] * two[1]).toBeGreaterThan(1 - 1e-9);
          });
          path.forEach((segment) => {
            if (segment.kind !== "arc") return;
            expect(gap(segment.a, segment.c)).toBeCloseTo(segment.r, 8);
            expect(gap(segment.b, segment.c)).toBeCloseTo(segment.r, 8);
            expect(arcSweep(segment)).toBeLessThan(Math.PI * 1.6);
          });
          // The head is as wide as asked, the neck narrower, and the tab as high as it says.
          const points = pathPoints(path.slice(tab![0], tab![1] + 1));
          const height = Math.max(...points.map((p) => p[1]));
          if (lean === 0) expect(height).toBeCloseTo(jigsawTabHeight(shape, 9), 1);
          const head = points.filter((p) => p[1] > height * 0.45);
          expect(Math.max(...head.map((p) => p[0])) - Math.min(...head.map((p) => p[0]))).toBeCloseTo(9, 1);
          expect(jigsawNeckWidth(shape, 9)).toBeLessThan(0.65 * 9);
        });
      }
    }
  }

  it("lays the tab to the other side of its edge as a mirror image", () => {
    const up = pathPoints(jigsawEdge([0, 0], [30, 0], { at: 12, width: 8, side: 1, lean: 0.4 }, "round", [0.1, 0.02]).path);
    const down = pathPoints(jigsawEdge([0, 0], [30, 0], { at: 12, width: 8, side: -1, lean: 0.4 }, "round", [0.1, 0.02]).path);
    expect(down).toHaveLength(up.length);
    up.forEach((p, index) => {
      expect(down[index][0]).toBeCloseTo(p[0], 9);
      expect(down[index][1]).toBeCloseTo(-p[1], 9);
    });
  });

  it("turns a path round and back", () => {
    const { path } = jigsawEdge([3, 4], [20, 25], { at: 12, width: 7, side: -1, lean: 0 }, "wide", [0.1, 0.1]);
    const there = pathPoints(path);
    const back = pathPoints(reversedPath(path)).reverse();
    there.forEach((p, index) => expect(gap(p, back[index])).toBeLessThan(1e-9));
  });

  it("says how firmly a tab holds: less with more play, never by the neck alone", () => {
    for (const shape of JIGSAW_TAB_SHAPES) {
      expect(jigsawGrip(shape, 8, 0.2)).toBeGreaterThan(jigsawGrip(shape, 8, 0.4));
      expect(jigsawGrip(shape, 8, 0)).toBeCloseTo((8 - jigsawNeckWidth(shape, 8)) / 2, 9);
    }
  });

  it("moves a loop to its left: corners stay sharp, round parts keep their centre", () => {
    const square = [line([0, 0], [10, 0]), line([10, 0], [10, 10]), line([10, 10], [0, 10]), line([0, 10], [0, 0])];
    const inner = offsetLoop(square, 0.5)!;
    expect(doubleArea(pathPoints(inner).slice(1)) / 2).toBeCloseTo(81, 9);
    const outer = offsetLoop(square, -0.5)!;
    expect(doubleArea(pathPoints(outer).slice(1)) / 2).toBeCloseTo(121, 9);
  });

  it("closes the end of a cut that stops in the middle, and gives up on an arc too small to move", () => {
    // Along a cut of 10 mm and back on its other side: a slot 0.4 wide.
    const slot = offsetLoop([line([0, 0], [10, 0]), line([10, 0], [0, 0])], -0.2)!;
    expect(Math.abs(doubleArea(pathPoints(slot).slice(1)) / 2)).toBeCloseTo(4, 9);
    const small: JigsawSegment[] = [
      { kind: "arc", a: [1, 0], b: [-1, 0], c: [0, 0], r: 1, ccw: true, steps: 8 },
      { kind: "arc", a: [-1, 0], b: [1, 0], c: [0, 0], r: 1, ccw: true, steps: 8 },
    ];
    expect(offsetLoop(small, 0.5)).not.toBeNull();
    expect(offsetLoop(small, 1)).toBeNull();
  });
});
