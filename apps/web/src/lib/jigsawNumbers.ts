/**
 * The numbers in the underside of the pieces of a jigsaw puzzle: figures of straight bars, which come out of a first
 * layer readable where a font's thin curves fill up, and give a CAD body flat walls.
 */
import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import { doubleArea, type JigsawPoint } from "@/lib/jigsawCurves";

/** Which bars a figure has: top, upper left, upper right, middle, lower left, lower right, bottom. */
const FIGURES = ["1110111", "0010010", "1011101", "1011011", "0111010", "1101011", "1101111", "1010010", "1111111", "1111011"];
/** A figure's width, the gap to the next and a bar's thickness, as shares of its height. */
const WIDTH = 0.56;
const GAP = 0.22;
const BAR = 0.15;
/** How high the figures are at least and at most, in mm. */
const MIN_HEIGHT = 3.5;
const MAX_HEIGHT = 9;

function figureBars(figure: number, height: number): JigsawPoint[][] {
  const [w, b] = [WIDTH * height, BAR * height];
  const middle = (height - b) / 2;
  const bar = (x0: number, y0: number, x1: number, y1: number): JigsawPoint[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const bars = [
    bar(0, height - b, w, height),
    bar(0, middle, b, height),
    bar(w - b, middle, w, height),
    bar(0, middle, w, middle + b),
    bar(0, 0, b, middle + b),
    bar(w - b, 0, w, middle + b),
    bar(0, 0, w, b),
  ];
  return bars.filter((_, index) => FIGURES[figure][index] === "1");
}

/** The point of a piece farthest from its edge, and how far: a grid over it, made finer round the best spot. */
export function roomiestSpot(polygons: readonly (readonly JigsawPoint[])[]): { at: JigsawPoint; room: number } | null {
  const outer = polygons[0];
  if (!outer?.length) return null;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of outer) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const roomAt = (x: number, y: number) => {
    let inside = false;
    let room = Infinity;
    for (const polygon of polygons) {
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
        const [ax, ay] = polygon[i];
        const [bx, by] = polygon[j];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
        const [dx, dy] = [bx - ax, by - ay];
        const size = dx * dx + dy * dy;
        const t = size > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / size)) : 0;
        room = Math.min(room, Math.hypot(x - ax - dx * t, y - ay - dy * t));
      }
    }
    return inside ? room : -room;
  };
  let best = { at: [(x0 + x1) / 2, (y0 + y1) / 2] as JigsawPoint, room: -Infinity };
  let step = Math.max(x1 - x0, y1 - y0) / 12;
  for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) {
    const room = roomAt(x, y);
    if (room > best.room) best = { at: [x, y], room };
  }
  for (let round = 0; round < 6; round += 1) {
    const [cx, cy] = best.at;
    step /= 2;
    for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
      const room = roomAt(cx + dx * step, cy + dy * step);
      if (room > best.room) best = { at: [cx + dx * step, cy + dy * step], room };
    }
  }
  return best.room > 0 ? best : null;
}

/**
 * The outlines of a piece's number, mirrored so that it reads the right way round in the view from below, where the piece has room
 * for it and stands on `foot`, what the body has of its underside. Null where it does not fit.
 */
export function jigsawLabelLoops(runtime: ManifoldToplevel, polygons: readonly (readonly JigsawPoint[])[], foot: CrossSection, number: number): JigsawPoint[][] | null {
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(value: T) => {
    made.push(value);
    return value;
  };
  try {
    const own = keep(runtime.CrossSection.ofPolygons(polygons.map((polygon) => [...polygon])));
    const standing = keep(own.intersect(foot));
    const largest = standing.decompose().map(keep).sort((one, two) => two.area() - one.area())[0];
    if (!largest) return null;
    const spot = roomiestSpot((largest.toPolygons() as JigsawPoint[][]).sort((one, two) => Math.abs(doubleArea(two)) - Math.abs(doubleArea(one))));
    if (!spot) return null;
    const figures = String(number).split("").map(Number);
    const wide = figures.length * WIDTH + (figures.length - 1) * GAP;
    const height = Math.min(MAX_HEIGHT, (0.85 * spot.room * 2) / Math.hypot(wide, 1));
    if (height < MIN_HEIGHT) return null;
    const bars = figures.flatMap((figure, index) => figureBars(figure, height).map((bar) => bar.map(([x, y]): JigsawPoint => [
      // Upside down as seen from above: turned over away from the reader, or seen in the view from below, it reads right.
      spot.at[0] + x + index * (WIDTH + GAP) * height - (wide * height) / 2,
      spot.at[1] - (y - height / 2),
    ]).reverse()));
    const label = keep(runtime.CrossSection.union(bars.map((bar) => keep(runtime.CrossSection.ofPolygons([bar])))));
    // Whole on the piece's foot, or not at all.
    if (keep(label.subtract(standing)).area() > 1e-3) return null;
    return label.toPolygons() as JigsawPoint[][];
  } finally {
    made.forEach((value) => value.delete());
  }
}
