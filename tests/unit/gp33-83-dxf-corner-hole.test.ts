import { describe, expect, it } from "vitest";
import { sketchProfileFromDxf } from "@/lib/dxfImport";

type Corner = readonly [number, number, number?];
const file = (...entities: string[][]) => ["0", "SECTION", "2", "ENTITIES", ...entities.flat(), "0", "ENDSEC", "0", "EOF"].join("\n");
const line = (a: Corner, b: Corner) => ["0", "LINE", "8", "0", "10", `${a[0]}`, "20", `${a[1]}`, "11", `${b[0]}`, "21", `${b[1]}`];
const polyline = (corners: readonly Corner[]) => ["0", "LWPOLYLINE", "8", "0", "90", `${corners.length}`, "70", "1",
  ...corners.flatMap(([x, y, bulge]) => ["10", `${x}`, "20", `${y}`, ...(bulge ? ["42", `${bulge}`] : [])])];
const sides = (corners: readonly Corner[]) => corners.map((corner, index) => [corner, corners[(index + 1) % corners.length]] as const);
const counts = (text: string) => {
  const { parts } = sketchProfileFromDxf(text);
  return { solids: parts.solids.map((solid) => solid.segments.length), holes: parts.holes.map((hole) => hole.segments.length), round: parts.roundHoles.length };
};

describe("a DXF hole that shares a corner with its outline (gp33-83)", () => {
  const square: Corner[] = [[0, 0], [40, 0], [40, 10], [0, 10]];
  const triangle: Corner[] = [[0, 0], [12, 2], [10, 6]];

  it.each([false, true])("is a hole of its own in every order of the lines (hole turned round: %s)", (turned) => {
    const lines = [...sides(square), ...sides(triangle).map(([a, b]) => (turned ? [b, a] as const : [a, b] as const))];
    for (let start = 0; start < lines.length; start += 1) {
      const text = file(...[...lines.slice(start), ...lines.slice(0, start)].map(([a, b]) => line(a, b)));
      expect(counts(text), `from line ${start}`).toEqual({ solids: [4], holes: [3], round: 0 });
    }
  });

  it("two parts that only touch in a corner come in as before", () => {
    const eight: Corner[] = [[0, 0], [10, 0], [10, 10], [20, 10], [20, 20], [10, 20], [10, 10], [0, 10]];
    expect(counts(file(...sides(eight).map(([a, b]) => line(a, b))))).toEqual({ solids: [8], holes: [], round: 0 });
  });

  it("a run of tiny pieces along an outline does not take it apart", () => {
    const steps: Corner[] = Array.from({ length: 12 }, (_, index) => [20 + index * 0.004, 0] as const);
    const corners: Corner[] = [[0, 0], ...steps, [40, 0], [40, 10], [0, 10]];
    expect(sketchProfileFromDxf(file(...sides(corners).map(([a, b]) => line(a, b)))).outlines).toBe(1);
  });
});

describe("a DXF bar across the opening of a U (gp33-83)", () => {
  const u: Corner[] = [[0, 0], [40, 0], [40, 30], [30, 30], [30, 10], [10, 10], [10, 30], [0, 30]];

  it("is a part of its own, not a hole of the U", () => {
    expect(counts(file(polyline(u), polyline([[2, 20], [38, 20], [38, 25], [2, 25]])))).toEqual({ solids: [8, 4], holes: [], round: 0 });
  });

  it("also across a U with round arms, and a bar with round ends", () => {
    const round: Corner[] = [[0, 0], [40, 0], [40, 30, 1], [30, 30], [30, 15, -1], [10, 15], [10, 30, 1], [0, 30]];
    const read = counts(file(polyline(round), polyline([[5, 20], [35, 20, 1], [35, 25], [5, 25, 1]])));
    expect(read.holes).toEqual([]);
    expect(read.solids).toHaveLength(2);
  });

  it("holes that lie in the part stay holes", () => {
    expect(counts(file(polyline(u), polyline([[2, 2], [38, 2], [38, 8], [2, 8]]), polyline([[3, 20], [7, 20], [7, 25], [3, 25]])))).toEqual({ solids: [8], holes: [4, 4], round: 0 });
    expect(counts(file(polyline(u), polyline([[2, 25, 1], [8, 25, 1]])))).toEqual({ solids: [8], holes: [], round: 1 });
  });

  it("a round hole close over the tip of a cleft stays a hole, at every place along its curve", () => {
    for (let turn = 0; turn < 60; turn += 1) {
      const angle = (Math.PI * 2 * turn) / 60;
      const on = (x: number, y: number): Corner => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
      // A disc of 100 mm with a cleft whose tip ends 0.03 mm before a hole of 60 mm.
      const tip = 30.03;
      const cleft: Corner[] = [on(100, -30), on(tip, 0), on(100, 30), on(100, 100), on(-100, 100), on(-100, -100), on(100, -100)];
      expect(counts(file(polyline(cleft), ["0", "CIRCLE", "8", "0", "10", "0", "20", "0", "40", "30"])), `${turn}`).toEqual({ solids: [7], holes: [], round: 1 });
    }
  });

  it("a plate of many holes is read about as fast as before", () => {
    const holes = Array.from({ length: 600 }, (_, index) => ["0", "CIRCLE", "8", "0", "10", `${(index % 30) * 10 + 10}`, "20", `${Math.floor(index / 30) * 10 + 10}`, "40", "3"]);
    const started = performance.now();
    expect(counts(file(polyline([[0, 0], [320, 0], [320, 220], [0, 220]]), ...holes)).round).toBe(600);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});
