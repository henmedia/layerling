import { describe, expect, it } from "vitest";
import { overlapFreeSegments } from "@/lib/svgExport";

type Point = [number, number];
type Segment = readonly [Point, Point];

/**
 * What it did before: every point another segment may end on was looked for in all the 1 mm cells of the square round
 * a segment - 40,000 cells for an edge of 200 mm.
 */
function reference(segments: ReadonlyArray<Segment>, tolerance = 5e-3) {
  const cellSize = 1;
  const cells = new Map<string, Point[]>();
  const cellsAround = (x: number, y: number, reach: number) => {
    const found: Point[] = [];
    for (let cx = Math.floor((x - reach) / cellSize); cx <= Math.floor((x + reach) / cellSize); cx += 1) {
      for (let cy = Math.floor((y - reach) / cellSize); cy <= Math.floor((y + reach) / cellSize); cy += 1) found.push(...(cells.get(`${cx},${cy}`) ?? []));
    }
    return found;
  };
  const canonical = (point: Point): Point => {
    const near = cellsAround(point[0], point[1], tolerance).find((other) => Math.hypot(other[0] - point[0], other[1] - point[1]) <= tolerance);
    if (near) return near;
    const at = `${Math.floor(point[0] / cellSize)},${Math.floor(point[1] / cellSize)}`;
    cells.set(at, [...(cells.get(at) ?? []), point]);
    return point;
  };
  const snapped = segments.map(([a, b]) => [canonical(a), canonical(b)] as const).filter(([a, b]) => a !== b);
  const ids = new Map<Point, number>();
  const id = (point: Point) => ids.get(point) ?? ids.set(point, ids.size).get(point)!;
  const pieces = new Map<string, readonly [Point, Point]>();
  for (const [a, b] of snapped) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lengthSq = dx * dx + dy * dy;
    const between = cellsAround((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.sqrt(lengthSq) / 2 + tolerance)
      .filter((point) => point !== a && point !== b)
      .map((point) => ({ point, t: ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSq, off: Math.abs((point[0] - a[0]) * dy - (point[1] - a[1]) * dx) / Math.sqrt(lengthSq) }))
      .filter(({ t, off }) => t > 0 && t < 1 && off <= tolerance)
      .sort((first, second) => first.t - second.t);
    const chain = [a, ...between.map(({ point }) => point), b];
    for (let index = 0; index + 1 < chain.length; index += 1) {
      const key = [id(chain[index]!), id(chain[index + 1]!)].sort((first, second) => first - second).join(":");
      if (!pieces.has(key)) pieces.set(key, [chain[index]!, chain[index + 1]!]);
    }
  }
  return [...pieces.values()];
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("segments cut where another one ends on them", () => {
  it("cuts a long line at the end of a line that meets it, and keeps a line that comes twice once", () => {
    const pieces = overlapFreeSegments([[[0, 0], [200, 0]], [[80, 0.002], [80, 50]], [[200, 0.001], [0.001, 0]]]);
    expect(pieces).toEqual([[[0, 0], [80, 0.002]], [[80, 0.002], [200, 0]], [[80, 0.002], [80, 50]]]);
  });

  it("puts two points at the same place along a line, one on either side of it, in the order they came", () => {
    // Both lie 3 thousandths off the line at x = 50: neither is nearer along it, so the first met comes first.
    const above: Point = [50, 0.003];
    const below: Point = [50, -0.003];
    for (const order of [[above, below], [below, above]]) {
      const segments: Segment[] = [[[0, 0], [100, 0]], [order[0]!, [50, 30]], [order[1]!, [50, -30]]];
      expect(overlapFreeSegments(segments)).toEqual(reference(segments));
    }
  });

  it("gives the pieces the search through the cells gave, on plates with long edges and bores and on tangles", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const next = random(seed * 11);
      const width = 40 + next() * 200;
      const depth = 30 + next() * 120;
      const jitter = () => (next() < 0.5 ? (next() - 0.5) * 0.006 : 0);
      const plate: Segment[] = [];
      for (let line = 0; line < 3 + Math.floor(next() * 6); line += 1) {
        const y = -depth / 2 + next() * depth;
        plate.push([[-width / 2 + jitter(), y + jitter()], [width / 2 + jitter(), y + jitter()]]);
        const cut = -width / 2 + next() * width;
        plate.push([[-width / 2, y + jitter()], [cut, y + jitter()]], [[cut + jitter(), y], [cut + jitter(), depth / 2]]);
      }
      for (let bore = 0; bore < Math.floor(next() * 4); bore += 1) {
        const cx = (next() - 0.5) * width * 0.8, cy = (next() - 0.5) * depth * 0.8, sides = 8 + Math.floor(next() * 24);
        for (const lift of [0, 0.003]) {
          for (let side = 0; side < sides; side += 1) {
            const from = (side / sides) * Math.PI * 2, to = ((side + 1) / sides) * Math.PI * 2;
            plate.push([[cx + 6 * Math.cos(from) + lift, cy + 6 * Math.sin(from)], [cx + 6 * Math.cos(to) + lift, cy + 6 * Math.sin(to)]]);
          }
        }
      }
      plate.push([[-width / 2, -depth / 2], [width / 2, depth / 2]]);
      const grid = () => Math.floor(next() * 8) * 2.5;
      const tangle: Segment[] = Array.from({ length: 100 }, () => [[grid() + jitter(), grid()], [grid(), grid() + jitter()]] as Segment);
      for (const segments of [plate, tangle]) expect(overlapFreeSegments(segments)).toEqual(reference(segments));
    }
    expect(overlapFreeSegments([])).toEqual([]);
  });
});
