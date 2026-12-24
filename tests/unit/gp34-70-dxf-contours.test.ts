import { describe, expect, it } from "vitest";
import { sketchProfileFromDxf } from "@/lib/dxfImport";

type Pair = [number, string | number];
const section = (name: string, pairs: Pair[]): Pair[] => [[0, "SECTION"], [2, name], ...pairs, [0, "ENDSEC"]];
const dxf = (...sections: Pair[][]) => [...sections.flat(), [0, "EOF"] as Pair].flatMap(([code, value]) => [String(code), String(value)]).join("\n");
const square = (layer: string, side = 20): Pair[] => [
  [0, "LWPOLYLINE"], [8, layer], [90, 4], [70, 1], [10, 0], [20, 0], [10, side], [20, 0], [10, side], [20, side], [10, 0], [20, side],
];
const spline = (points: number[][]): Pair[] => [
  [0, "SPLINE"], [8, "0"], [70, 0], [71, 3], ...[0, 0, 0, 0, 1, 1, 1, 1].map((knot): Pair => [40, knot]),
  ...points.flatMap(([x, y]): Pair[] => [[10, x], [20, y]]),
];

describe("gp34-70: DXF contours that were lost", () => {
  it("keeps both sides of a leaf whose curves have their handles swapped, and one of a curve drawn twice", () => {
    const one = [[0, 0], [10, 30], [30, -10], [40, 0]];
    const other = [[0, 0], [30, -10], [10, 30], [40, 0]];
    expect(sketchProfileFromDxf(dxf(section("ENTITIES", [...spline(one), ...spline(other)]))).outlines).toBe(1);
    // The same curve a second time, from its other end, is still dropped.
    const twice = sketchProfileFromDxf(dxf(section("ENTITIES", [...spline(one), ...spline([...one].reverse()), ...spline(other)])));
    expect([twice.outlines, twice.openLeftOut, twice.profile.segments.length]).toEqual([1, 0, 3]);
  });

  it("reads a hole that leaves a thin rim in a large disc as its hole, wherever its circle begins", () => {
    // A circle as two arcs that begin at an angle of their own.
    const circle = (radius: number, from: number): Pair[] => [from, from + 180].flatMap((start): Pair[] => [
      [0, "ARC"], [8, "0"], [10, 0], [20, 0], [40, radius], [50, start], [51, start + 180],
    ]);
    for (const [outer, inner] of [[0, 5.625], [5.625, 0], [5.625, 5.625], [3, 40]]) {
      const { parts } = sketchProfileFromDxf(dxf(section("ENTITIES", [...circle(200, outer), ...circle(199.2, inner)])));
      expect([parts.solids.length, parts.roundHoles.length], `${outer}, ${inner}`).toEqual([1, 1]);
      expect(parts.roundHoles[0].diameter).toBeCloseTo(398.4, 6);
    }
    // Two circles that cross stay two bodies.
    const crossing = [...circle(200, 0), [0, "CIRCLE"], [8, "0"], [10, 1], [20, 0], [40, 199.2]] as Pair[];
    expect(sketchProfileFromDxf(dxf(section("ENTITIES", crossing))).parts.solids).toHaveLength(2);
  });

  it("does not take a bar across a dent in a disc's rim for a hole", () => {
    // Half a circle of 200 mm with a dent in its rim, drawn round the other way: the bar's corners lie on or in the disc, its middle does not.
    const at = (radius: number, angle: number) => [radius * Math.cos((angle * Math.PI) / 180), radius * Math.sin((angle * Math.PI) / 180)];
    const line = (a: number[], b: number[]): Pair[] => [[0, "LINE"], [8, "0"], [10, a[0]], [20, a[1]], [11, b[0]], [21, b[1]]];
    const arc = (from: number, to: number): Pair[] => [[0, "ARC"], [8, "0"], [10, 0], [20, 0], [40, 200], [50, from], [51, to]];
    const disc = [...arc(5, 355), ...line(at(200, 355), at(150, 355)), ...line(at(150, 355), at(150, 5)), ...line(at(150, 5), at(200, 5))];
    const [low, high] = [at(199.7, 348), at(199.7, 12)];
    const bar = [...line(low, high), ...line(high, [high[0] - 10, high[1]]), ...line([high[0] - 10, high[1]], [low[0] - 10, low[1]]), ...line([low[0] - 10, low[1]], low)];
    const { parts } = sketchProfileFromDxf(dxf(section("ENTITIES", [...disc, ...bar])));
    expect([parts.solids.length, parts.holes.length]).toEqual([2, 0]);
  });

  it("does not take a bar or a circle across a narrow slot in a disc's rim for a hole", () => {
    // The slot is narrower than one step of what lies across it: every corner of that is in the disc, one side goes through the slot.
    const at = (radius: number, angle: number) => [radius * Math.cos((angle * Math.PI) / 180), radius * Math.sin((angle * Math.PI) / 180)];
    const line = (a: number[], b: number[]): Pair[] => [[0, "LINE"], [8, "0"], [10, a[0]], [20, a[1]], [11, b[0]], [21, b[1]]];
    const arc = (radius: number, from: number, to: number): Pair[] => [[0, "ARC"], [8, "0"], [10, 0], [20, 0], [40, radius], [50, from], [51, to]];
    const disc = (from: number, to: number, depth: number) => [...arc(200, to, from), ...line(at(200, from), at(200 - depth, from)),
      ...line(at(200 - depth, from), at(200 - depth, to)), ...line(at(200 - depth, to), at(200, to))];
    const [low, high] = [at(199.7, 348), at(199.7, 15)];
    const bar = [...line(low, high), ...line(high, [high[0] - 10, high[1]]), ...line([high[0] - 10, high[1]], [low[0] - 10, low[1]]), ...line([low[0] - 10, low[1]], low)];
    const across = sketchProfileFromDxf(dxf(section("ENTITIES", [...disc(359, 1, 100), ...bar]))).parts;
    expect([across.solids.length, across.holes.length]).toEqual([2, 0]);
    const circle = [...arc(199.5, 5.625, 185.625), ...arc(199.5, 185.625, 5.625)];
    const round = sketchProfileFromDxf(dxf(section("ENTITIES", [...disc(0.2, 0.9, 80), ...circle]))).parts;
    expect([round.solids.length, round.roundHoles.length]).toEqual([2, 0]);
  });

  it("does not take much longer over many rings close to each other", () => {
    const circles = (turned: boolean) => Array.from({ length: 100 }, (_, index) => {
      const from = turned ? (index * 37) % 90 : 0;
      return [from, from + 180].flatMap((start): Pair[] => [[0, "ARC"], [8, "0"], [10, 0], [20, 0], [40, 500 - index * 0.02], [50, start], [51, start + 180]]);
    }).flat();
    const took = (source: string) => { const start = performance.now(); sketchProfileFromDxf(source); return performance.now() - start; };
    const [plain, turned] = [dxf(section("ENTITIES", circles(false))), dxf(section("ENTITIES", circles(true)))];
    took(plain);
    // Ring by ring in full it took 22 seconds; the time of a slow machine shows in the rings that are not turned.
    expect(took(turned)).toBeLessThan(500 + 10 * took(plain));
  });

  it("shows what a block holds on layer 0 on the layer it is inserted on", () => {
    const off = (name: string): Pair[] => [[0, "LAYER"], [2, name], [70, 0], [62, -7]];
    const block = (name: string, content: Pair[]): Pair[] => [[0, "BLOCK"], [8, "0"], [2, name], [10, 0], [20, 0], ...content, [0, "ENDBLK"]];
    const insert = (name: string, layer: string): Pair[] => [[0, "INSERT"], [8, layer], [2, name], [10, 0], [20, 0]];
    const drawing = (layers: Pair[], blocks: Pair[], entities: Pair[]) => dxf(section("TABLES", layers), section("BLOCKS", blocks), section("ENTITIES", entities));
    expect(sketchProfileFromDxf(drawing(off("0"), block("B", square("0")), insert("B", "CUT"))).width).toBeCloseTo(20, 6);
    // Also through a block in a block.
    expect(sketchProfileFromDxf(drawing(off("0"), [...block("B", square("0")), ...block("A", insert("B", "0"))], insert("A", "CUT"))).width).toBeCloseTo(20, 6);
    // What lies on a layer of its own, or on layer 0 itself, stays hidden with it.
    const mixed = [...square("0"), ...square("NOTES", 50)];
    expect(sketchProfileFromDxf(drawing([...off("0"), ...off("NOTES")], block("B", mixed), insert("B", "CUT"))).width).toBeCloseTo(20, 6);
    expect(() => sketchProfileFromDxf(drawing(off("0"), block("B", square("0")), insert("B", "0")))).toThrow("no closed outline");
    expect(() => sketchProfileFromDxf(drawing(off("CUT"), block("B", square("0")), insert("B", "CUT")))).toThrow("no closed outline");
  });
});
