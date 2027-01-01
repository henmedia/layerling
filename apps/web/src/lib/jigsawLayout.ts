/**
 * Where a jigsaw puzzle is cut: a grid over the body's outline, its corners moved a little, a tab on every edge that has
 * room for one. A body need not be a rectangle, so the grid is only the start: what a cell leaves at the border is
 * joined to a neighbour where it is too small or too thin to be a piece, a tab stands only where there is body all round
 * it, and no two tabs come near one another. What comes out is one closed outline of lines and arcs per piece
 * (jigsawCurves.ts), each half the play inside the cuts, so the gap between two pieces is the play all along.
 *
 * All in the plane of the plate, in millimetres. Used for the preview in the panel and for the pieces themselves.
 */
import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import { doubleArea, jigsawEdge, jigsawGrip, offsetLoop, pathPoints, reversedPath, segmentDirection, type JigsawPoint, type JigsawSegment, type JigsawTab, type JigsawTabShape } from "@/lib/jigsawCurves";

export type JigsawLayoutOptions = {
  columns: number;
  rows: number;
  /** The gap between two pieces, in mm. */
  play: number;
  /** How wide a tab's head is, as a share of the shorter side of a piece. */
  tabSize: number;
  tabShape: JigsawTabShape;
  /** 0: every piece alike, 1: as different as they get. */
  irregular: number;
  /** Which of the layouts: the same number gives the same puzzle again. */
  seed: number;
};

/** One face of the cut: an outline to cut along and the holes in it, and the same in the middle of the cuts, before the play is taken off. */
export type JigsawRegion = { loops: JigsawSegment[][]; middle: JigsawSegment[][] };

export type JigsawPiece = {
  /** Which region of the cut it comes out of; two pieces can come out of one, on either side of a gap in the body. */
  region: number;
  /** Its outline as it is cut, the first one round it, then its holes. */
  polygons: JigsawPoint[][];
  area: number;
  /** Where in the grid most of it lies, for its number and for spreading it out. */
  column: number;
  row: number;
  /** How many tabs hold it to its neighbours. */
  tabs: number;
};

export type JigsawLayout = {
  regions: JigsawRegion[];
  pieces: JigsawPiece[];
  /** The middle of every cut, for the preview. */
  cuts: JigsawPoint[][];
  /** The size of a cell of the grid. */
  cell: { width: number; height: number };
  /** How many pieces the grid alone would make: more than `pieces` where small ones were joined. */
  cells: number;
  /** The widest and the narrowest head of a tab, 0 without any. */
  tabWidth: { min: number; max: number };
};

export type JigsawLayoutError = "tooSmall" | "onePiece" | "failed";

export const MIN_JIGSAW_COUNT = 1;
export const MAX_JIGSAW_COUNT = 40;
/** The most pieces of the grid. */
export const MAX_JIGSAW_PIECES = 400;
export const MIN_JIGSAW_PLAY = 0.05;
export const MAX_JIGSAW_PLAY = 1;
export const MIN_JIGSAW_TAB_SIZE = 0.2;
export const MAX_JIGSAW_TAB_SIZE = 0.4;
/** The shortest side a piece of the grid may have, in mm. */
export const MIN_JIGSAW_PIECE = 8;
/** The narrowest head of a tab, in mm: below it the neck breaks. */
const MIN_HEAD = 2.8;
/** How far a tab's head must at least reach over its neck once the play is off, in mm. */
const MIN_GRIP = 0.3;
/** A cell that keeps less of its area than this is joined to a neighbour, and so is one nowhere this wide (a share of its shorter side). */
const MIN_AREA_SHARE = 0.42;
const MIN_WIDTH_SHARE = 0.36;
/** A piece whose neighbours' sockets left it less than this share of a cell is joined after all. */
const LEFT_AREA_SHARE = 0.3;
/** What a cut leaves of the body smaller than this, in square mm, is no piece at all. */
const CRUMB = 0.02;
/** How often the cuts are laid again to mend what they left. */
const MAX_ROUNDS = 16;
/** How much body stays round a tab: at least so many mm, and at least this share of a piece's shorter side. */
const MIN_WALL = 1;
const WALL_SHARE = 0.07;
/** And what is left of that once a wide play is off, in mm: the cuts are laid by their middle. */
const LEAST_LEFT = 0.8;
/** How far the grid's corners move at most, as a share of a cell, and how far a tab leaves the middle of its edge. */
const CORNER_MOVE = 0.1;
const TAB_MOVE = 0.13;

/** A number from 0 to 1 that only depends on the seed and on what it is asked for, so one setting changes no other thing. */
export function jigsawRandom(seed: number, ...keys: number[]) {
  let hash = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  for (const key of keys) {
    hash = Math.imul(hash ^ (key + 0x7f4a7c15), 0x85ebca6b) >>> 0;
    hash = (hash ^ (hash >>> 13)) >>> 0;
    hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
    hash = (hash ^ (hash >>> 16)) >>> 0;
  }
  return hash / 0x100000000;
}

const between = (a: JigsawPoint, b: JigsawPoint, share: number): JigsawPoint => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
const distance = (a: JigsawPoint, b: JigsawPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function distanceToLine(p: JigsawPoint, a: JigsawPoint, b: JigsawPoint) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const size = dx * dx + dy * dy;
  const t = size > 0 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / size)) : 0;
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
}

function insidePolygons(polygons: readonly (readonly JigsawPoint[])[], p: JigsawPoint) {
  let inside = false;
  for (const polygon of polygons) {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
      const a = polygon[i];
      const b = polygon[j];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
  }
  return inside;
}

/** The body's outline sorted into squares, so that asking whether a point has body all round it looks at the lines near it only. */
class OutlineIndex {
  private readonly buckets = new Map<number, [JigsawPoint, JigsawPoint][]>();
  private readonly rows = new Map<number, [JigsawPoint, JigsawPoint][]>();

  constructor(polygons: readonly (readonly JigsawPoint[])[], private readonly origin: JigsawPoint, private readonly size: number) {
    for (const polygon of polygons) {
      polygon.forEach((a, index) => {
        const b = polygon[(index + 1) % polygon.length];
        const line: [JigsawPoint, JigsawPoint] = [a, b];
        const [x0, x1] = [this.cell(Math.min(a[0], b[0]), 0), this.cell(Math.max(a[0], b[0]), 0)];
        const [y0, y1] = [this.cell(Math.min(a[1], b[1]), 1), this.cell(Math.max(a[1], b[1]), 1)];
        for (let y = y0; y <= y1; y += 1) {
          const row = this.rows.get(y);
          if (row) row.push(line);
          else this.rows.set(y, [line]);
          for (let x = x0; x <= x1; x += 1) {
            const bucket = this.buckets.get(x * 100003 + y);
            if (bucket) bucket.push(line);
            else this.buckets.set(x * 100003 + y, [line]);
          }
        }
      });
    }
  }

  private cell(value: number, axis: 0 | 1) {
    return Math.floor((value - this.origin[axis]) / this.size);
  }

  inside(p: JigsawPoint) {
    let inside = false;
    for (const [a, b] of this.rows.get(this.cell(p[1], 1)) ?? []) {
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  /** The parts of an open line of points that lie within the outline. */
  partsInside(points: readonly JigsawPoint[]) {
    const parts: JigsawPoint[][] = [];
    let current: JigsawPoint[] | null = null;
    for (let i = 0; i + 1 < points.length; i += 1) {
      const [a, b] = [points[i], points[i + 1]];
      const shares = [0, ...this.crossings(a, b), 1];
      for (let k = 0; k + 1 < shares.length; k += 1) {
        if (shares[k + 1] - shares[k] < 1e-9) continue;
        if (!this.inside(between(a, b, (shares[k] + shares[k + 1]) / 2))) {
          current = null;
          continue;
        }
        if (!current) {
          current = [between(a, b, shares[k])];
          parts.push(current);
        }
        current.push(between(a, b, shares[k + 1]));
      }
    }
    return parts;
  }

  /** Whether the outline comes closer to the point than `reach`. */
  near(p: JigsawPoint, reach: number) {
    for (let x = this.cell(p[0] - reach, 0); x <= this.cell(p[0] + reach, 0); x += 1) {
      for (let y = this.cell(p[1] - reach, 1); y <= this.cell(p[1] + reach, 1); y += 1) {
        for (const [a, b] of this.buckets.get(x * 100003 + y) ?? []) if (distanceToLine(p, a, b) < reach) return true;
      }
    }
    return false;
  }

  /** Where the line from `a` to `b` crosses the outline, as shares of its length. */
  crossings(a: JigsawPoint, b: JigsawPoint) {
    const seen = new Set<[JigsawPoint, JigsawPoint]>();
    const shares: number[] = [];
    const [x0, x1] = [this.cell(Math.min(a[0], b[0]), 0), this.cell(Math.max(a[0], b[0]), 0)];
    const [y0, y1] = [this.cell(Math.min(a[1], b[1]), 1), this.cell(Math.max(a[1], b[1]), 1)];
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) {
        for (const line of this.buckets.get(x * 100003 + y) ?? []) {
          if (seen.has(line)) continue;
          seen.add(line);
          const [c, d] = line;
          const turn = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
          if (Math.abs(turn) < 1e-12) continue;
          const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / turn;
          const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / turn;
          if (t > 0 && t < 1 && u >= 0 && u <= 1) shares.push(t);
        }
      }
    }
    return shares.sort((one, two) => one - two);
  }
}

/** What the body leaves of a cell: one connected part of it. */
type Atom = { id: number; cell: number; area: number; thin: boolean; polygons: JigsawPoint[][] };

/** An edge of the grid, or the part of one between two gaps in the body. */
type Edge = {
  id: number;
  start: number;
  end: number;
  from: JigsawPoint;
  to: JigsawPoint;
  /** The cells to its left and right. */
  left: number;
  right: number;
  /** Where the body is along it, from its start in mm; null for one that misses the body. */
  span: [number, number] | null;
  /** The parts of the body on either side, where there is any. */
  atoms: [number, number] | null;
  /** The middle of the whole grid edge along this one: where its tab would like to stand. */
  middle: number;
  upright: boolean;
  /** Its number across and up in the grid. */
  place: [number, number];
  /** Which part of that grid edge it is, where the body has gaps along it. */
  part: number;
  path: JigsawSegment[];
  points: JigsawPoint[];
  /** The points of the tab alone. */
  tab: JigsawPoint[] | null;
  tabWidth: number;
};

function findRoot(parents: number[], id: number): number {
  let root = id;
  while (parents[root] !== root) root = parents[root];
  while (parents[id] !== root) [parents[id], id] = [root, parents[id]];
  return root;
}

/** The narrowest head a tab may have for this shape and play: it must hold and its neck must not break. */
export function smallestJigsawHead(shape: JigsawTabShape, play: number) {
  let width = MIN_HEAD;
  while (jigsawGrip(shape, width, play) < MIN_GRIP || 0.12 * width < play / 2 + 0.1) width += 0.1;
  return width;
}

/**
 * Lays the cuts over an outline. `outline` is the body seen from above, its holes included; the caller keeps it.
 */
export function layoutJigsaw(runtime: ManifoldToplevel, outline: CrossSection, options: JigsawLayoutOptions): JigsawLayout | { error: JigsawLayoutError } {
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(value: T) => {
    made.push(value);
    return value;
  };
  try {
    return layoutOf(runtime, outline, options, keep);
  } finally {
    made.forEach((value) => value.delete());
  }
}

function layoutOf(runtime: ManifoldToplevel, outline: CrossSection, options: JigsawLayoutOptions, keep: <T extends { delete: () => void }>(value: T) => T): JigsawLayout | { error: JigsawLayoutError } {
  const { columns, rows, play, tabShape, seed } = options;
  const irregular = Math.min(1, Math.max(0, options.irregular));
  const bounds = outline.bounds();
  const [x0, y0] = bounds.min;
  const width = bounds.max[0] - x0;
  const height = bounds.max[1] - y0;
  const cell = { width: width / columns, height: height / rows };
  const short = Math.min(cell.width, cell.height);
  if (!(short > 0) || columns * rows < 2) return { error: columns * rows < 2 ? "onePiece" : "tooSmall" };
  const smallestHead = smallestJigsawHead(tabShape, play);
  if (short < MIN_JIGSAW_PIECE || smallestHead > MAX_JIGSAW_TAB_SIZE * short) return { error: "tooSmall" };
  const body = keep(outline.simplify(0.01));
  const bodyPolygons = body.toPolygons() as JigsawPoint[][];
  const index = new OutlineIndex(bodyPolygons, [x0, y0], short / 2);
  const wall = Math.max(MIN_WALL, LEAST_LEFT + play, WALL_SHARE * short);
  // The outer frame lies clear of the body, and its corners' offsets with it.
  const margin = Math.max(3, 4 * play);

  // A line of the grid that ran along the outline would leave a strip as thin as paper beside it: it moves aside, as a
  // whole and at most a little. What counts is how far the outline runs along the line within reach of it.
  const settled = (line: number, count: number, axis: 0 | 1) => {
    const size = axis === 0 ? cell.width : cell.height;
    const start = bounds.min[axis] + line * size;
    if (line === 0 || line === count) return start;
    const reach = Math.max(1.5, 0.06 * short);
    const beside = (at: number) => {
      let sum = 0;
      for (const polygon of bodyPolygons) {
        polygon.forEach((a, i) => {
          const b = polygon[(i + 1) % polygon.length];
          const [low, high] = [Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis])];
          if (high < at - reach || low > at + reach) return;
          const share = high - low < 1e-9 ? 1 : (Math.min(high, at + reach) - Math.max(low, at - reach)) / (high - low);
          sum += share * Math.abs(a[1 - axis] - b[1 - axis]);
        });
      }
      return sum;
    };
    let best = { at: start, cost: beside(start) };
    // Crossed square on, the outline runs along the line hardly at all.
    if (best.cost < 2 * reach) return start;
    for (const share of [0.04, -0.04, 0.08, -0.08, 0.12, -0.12, 0.16, -0.16]) {
      const at = start + share * size;
      const cost = beside(at) + Math.abs(share) * size * 0.2;
      if (cost < best.cost - 1e-6) best = { at, cost };
    }
    return best.at;
  };
  const columnLines = Array.from({ length: columns + 1 }, (_, line) => settled(line, columns, 0));
  const rowLines = Array.from({ length: rows + 1 }, (_, line) => settled(line, rows, 1));

  // The corners of the grid. Those at the border lie outside the body and only move along it.
  const nodes: JigsawPoint[] = [];
  const nodeOf = (column: number, row: number) => row * (columns + 1) + column;
  const move = (size: number, ...keys: number[]) => (jigsawRandom(seed, ...keys) - 0.5) * 2 * CORNER_MOVE * irregular * size;
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const inner = { across: column > 0 && column < columns, up: row > 0 && row < rows };
      nodes.push([
        column === 0 ? x0 - margin : column === columns ? x0 + width + margin : columnLines[column] + (inner.across ? move(cell.width, 1, column, row) : 0),
        row === 0 ? y0 - margin : row === rows ? y0 + height + margin : rowLines[row] + (inner.up ? move(cell.height, 2, column, row) : 0),
      ]);
    }
  }
  const cellOf = (column: number, row: number) => row * columns + column;

  // What the body leaves of every cell.
  const atoms: Atom[] = [];
  const atomsOf: number[][] = Array.from({ length: columns * rows }, () => []);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const corners = [nodes[nodeOf(column, row)], nodes[nodeOf(column + 1, row)], nodes[nodeOf(column + 1, row + 1)], nodes[nodeOf(column, row + 1)]];
      const square = keep(runtime.CrossSection.ofPolygons([corners]));
      const part = keep(body.intersect(square));
      if (part.isEmpty()) continue;
      for (const piece of part.decompose()) {
        keep(piece);
        const area = piece.area();
        if (area < 1e-4) continue;
        const inner = keep(piece.offset(-(MIN_WIDTH_SHARE * short) / 2, "Miter", 2));
        const id = atoms.length;
        atoms.push({ id, cell: cellOf(column, row), area, thin: inner.area() <= 0, polygons: piece.toPolygons() as JigsawPoint[][] });
        atomsOf[cellOf(column, row)].push(id);
      }
    }
  }
  if (!atoms.length) return { error: "failed" };

  const atomAt = (cellIndex: number, p: JigsawPoint) => {
    const here = cellIndex < 0 ? [] : atomsOf[cellIndex];
    const holding = here.find((id) => insidePolygons(atoms[id].polygons, p));
    if (holding !== undefined || here.length < 1) return holding ?? -1;
    // A hair beside every part: the nearest one.
    const reach = (id: number) => Math.min(...atoms[id].polygons.flatMap((polygon) => polygon.map((a, i) => distanceToLine(p, a, polygon[(i + 1) % polygon.length]))));
    const nearest = here.map((id) => ({ id, reach: reach(id) })).sort((one, two) => one.reach - two.reach)[0];
    return nearest.reach < 0.05 ? nearest.id : -1;
  };

  // The edges between the cells, cut up where the body has a gap along them.
  const edges: Edge[] = [];
  const addEdge = (start: number, end: number, left: number, right: number, upright: boolean, place: [number, number]) => {
    const from = nodes[start];
    const to = nodes[end];
    const span = distance(from, to);
    const shares = [0, ...index.crossings(from, to), 1];
    const spans: { from: number; to: number; atoms: [number, number] }[] = [];
    for (let i = 0; i + 1 < shares.length; i += 1) {
      const [a, b] = [shares[i], shares[i + 1]];
      if ((b - a) * span < 1e-3) continue;
      const middle = between(from, to, (a + b) / 2);
      if (!index.inside(middle)) continue;
      const aside: JigsawPoint = [(-(to[1] - from[1]) / span) * 0.02, ((to[0] - from[0]) / span) * 0.02];
      const sides: [number, number] = [atomAt(left, [middle[0] + aside[0], middle[1] + aside[1]]), atomAt(right, [middle[0] - aside[0], middle[1] - aside[1]])];
      if (sides[0] < 0 || sides[1] < 0) continue;
      const last = spans[spans.length - 1];
      // Touched by the outline in a single point: still one cut.
      if (last && (a - last.to) * span < 1e-3) last.to = b;
      else spans.push({ from: a, to: b, atoms: sides });
    }
    const stops = [start];
    const at = [0];
    for (let i = 0; i + 1 < spans.length; i += 1) {
      const share = (spans[i].to + spans[i + 1].from) / 2;
      nodes.push(between(from, to, share));
      stops.push(nodes.length - 1);
      at.push(share);
    }
    stops.push(end);
    at.push(1);
    // The middle between the grid's own corners, not that of an edge drawn out beyond the body.
    const real: [number, number] = [Math.max(0, spans[0]?.from ?? 0), Math.min(1, spans[spans.length - 1]?.to ?? 1)];
    for (let i = 0; i + 1 < stops.length; i += 1) {
      const part = spans[i];
      edges.push({
        id: edges.length,
        start: stops[i],
        end: stops[i + 1],
        from: nodes[stops[i]],
        to: nodes[stops[i + 1]],
        left,
        right,
        span: part ? [(part.from - at[i]) * span, (part.to - at[i]) * span] : null,
        atoms: part ? part.atoms : null,
        middle: ((spans.length === 1 ? (real[0] + real[1]) / 2 : part ? (part.from + part.to) / 2 : 0.5) - at[i]) * span,
        upright,
        place,
        part: i,
        path: [],
        points: [],
        tab: null,
        tabWidth: 0,
      });
    }
  };
  for (let row = 1; row < rows; row += 1) for (let column = 0; column < columns; column += 1) addEdge(nodeOf(column, row), nodeOf(column + 1, row), cellOf(column, row), cellOf(column, row - 1), false, [column, row]);
  for (let column = 1; column < columns; column += 1) for (let row = 0; row < rows; row += 1) addEdge(nodeOf(column, row), nodeOf(column, row + 1), cellOf(column - 1, row), cellOf(column, row), true, [column, row]);

  const parents = atoms.map((atom) => atom.id);
  const root = (id: number) => findRoot(parents, id);
  const isCut = (edge: Edge) => edge.atoms !== null && root(edge.atoms[0]) !== root(edge.atoms[1]);
  const areaOf = atoms.map((atom) => atom.area);
  const wide = atoms.map((atom) => !atom.thin);
  const join = (one: number, two: number) => {
    const [a, b] = [root(one), root(two)];
    if (a === b) return;
    parents[b] = a;
    areaOf[a] += areaOf[b];
    wide[a] ||= wide[b];
  };
  /** The neighbour a piece shares the longest cut with, the smaller one where two are about as long. */
  const neighbourOf = (id: number) => {
    const shared = new Map<number, number>();
    for (const edge of edges) {
      if (!edge.atoms || !edge.span) continue;
      const [a, b] = edge.atoms.map(root);
      if (a === b || (a !== id && b !== id)) continue;
      const other = a === id ? b : a;
      shared.set(other, (shared.get(other) ?? 0) + edge.span[1] - edge.span[0]);
    }
    let best: number | null = null;
    let score = 0;
    shared.forEach((reach, other) => {
      const value = reach / Math.sqrt(areaOf[other] + cell.width * cell.height);
      if (value > score) {
        best = other;
        score = value;
      }
    });
    return best as number | null;
  };
  const smallestArea = MIN_AREA_SHARE * cell.width * cell.height;
  const joinSmall = () => {
    for (;;) {
      const small = atoms.map((atom) => atom.id).filter((id) => root(id) === id && (areaOf[id] < smallestArea || !wide[id])).sort((one, two) => areaOf[one] - areaOf[two]);
      const joined = small.some((id) => {
        const other = neighbourOf(id);
        if (other === null) return false;
        join(other, id);
        return true;
      });
      if (!joined) return;
    }
  };
  joinSmall();

  const plain = (edge: Edge) => {
    edge.path = [{ kind: "line", a: edge.from, b: edge.to }];
    edge.points = [edge.from, edge.to];
    edge.tab = null;
    edge.tabWidth = 0;
  };
  edges.forEach(plain);
  const edgesOfCell: Edge[][] = Array.from({ length: columns * rows }, () => []);
  for (const edge of edges) {
    edgesOfCell[edge.left].push(edge);
    edgesOfCell[edge.right].push(edge);
  }
  /** Whether every point stays `reach` clear of an open line of points; lines away from them all are passed over at once. */
  const clearOf = (points: readonly JigsawPoint[], line: readonly JigsawPoint[], reach: number) => {
    let [left, bottom, right, top] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of points) {
      left = Math.min(left, p[0] - reach);
      bottom = Math.min(bottom, p[1] - reach);
      right = Math.max(right, p[0] + reach);
      top = Math.max(top, p[1] + reach);
    }
    for (let i = 0; i + 1 < line.length; i += 1) {
      const a = line[i];
      const b = line[i + 1];
      if ((a[0] < left && b[0] < left) || (a[0] > right && b[0] > right) || (a[1] < bottom && b[1] < bottom) || (a[1] > top && b[1] > top)) continue;
      for (const p of points) if (distanceToLine(p, a, b) < reach) return false;
    }
    return true;
  };
  const roomFor = (edge: Edge, points: readonly JigsawPoint[], tab: readonly JigsawPoint[]) => {
    if (tab.some((p) => index.near(p, wall) || !index.inside(p))) return false;
    for (const other of [...edgesOfCell[edge.left], ...edgesOfCell[edge.right]]) {
      if (other === edge || !isCut(other)) continue;
      if (!clearOf(tab, other.points, wall)) return false;
      if (other.tab && !clearOf(other.tab, points, wall)) return false;
    }
    return true;
  };
  /** Edges that keep to the straight line between their corners, as their bow cut a sliver off beside the outline. */
  const straight = new Set<number>();
  const wanted = Math.max(smallestHead, Math.min(MAX_JIGSAW_TAB_SIZE, Math.max(MIN_JIGSAW_TAB_SIZE, options.tabSize)) * short);
  const placeTab = (edge: Edge) => {
    if (!edge.span) return;
    const reach = distance(edge.from, edge.to);
    const [column, row] = edge.place;
    const keys = [edge.upright ? 1 : 0, column, row, edge.part];
    const random = (what: number) => jigsawRandom(seed, 10 + what, ...keys);
    // With no irregularity the tabs take turns, so every inner piece has two tabs across from one another and two sockets.
    const regular = (column + row) % 2 === 0 ? 1 : -1;
    const flipped = irregular > 0 && random(0) < 0.5 * Math.min(1, irregular * 2);
    const side = (flipped ? -regular : regular) as 1 | -1;
    const size = wanted * (1 - 0.12 * irregular * random(1));
    const middle = edge.middle + (random(2) - 0.5) * 2 * TAB_MOVE * irregular * short;
    const lean = (random(3) - 0.5) * 2 * 0.09 * irregular;
    const bow = (what: number) => (straight.has(edge.id) ? 0 : irregular * (0.03 + 0.13 * random(what)));
    const bows: [number, number] = [bow(4), bow(5)];
    for (const share of [1, 0.88, 0.76, 0.64, 0.52]) {
      const head = Math.max(smallestHead, size * share);
      const [low, high] = [edge.span[0] + 0.5 * head + wall, edge.span[1] - 0.5 * head - wall];
      if (low <= high) {
        const start = Math.min(high, Math.max(low, middle));
        const steps = [start];
        for (let away = head / 3; start - away > low || start + away < high; away += head / 3) {
          if (start + away < high) steps.push(start + away);
          if (start - away > low) steps.push(start - away);
        }
        // Along the whole edge first in the wanted size, then the other way, then smaller.
        for (const way of [side, -side as 1 | -1]) {
          for (const at of steps) {
            const tab: JigsawTab = { at, width: head, side: way, lean: lean * head };
            const curve = jigsawEdge(edge.from, edge.to, tab, tabShape, bows);
            if (!curve.tab || at < 0.8 * head || reach - at < 0.8 * head) continue;
            const tabPoints = pathPoints(curve.path.slice(curve.tab[0], curve.tab[1] + 1));
            const points = pathPoints(curve.path);
            if (!roomFor(edge, points, tabPoints)) continue;
            edge.path = curve.path;
            edge.points = points;
            edge.tab = tabPoints;
            edge.tabWidth = head;
            return;
          }
        }
      }
      if (head <= smallestHead) return;
    }
  };
  // In an order of its own for every layout, so no side of the puzzle is served first.
  const order = [...edges].sort((one, two) => jigsawRandom(seed, 30, one.id) - jigsawRandom(seed, 30, two.id));

  /** How many tabs hold each piece. */
  const tabCounts = () => {
    const counts = new Map<number, number>();
    for (const edge of edges) {
      if (!edge.atoms || !edge.tab || !isCut(edge)) continue;
      for (const id of edge.atoms) counts.set(root(id), (counts.get(root(id)) ?? 0) + 1);
    }
    return counts;
  };
  // A piece no tab holds would only lie beside the others, and two halves of a puzzle with none between them fall
  // apart: the smallest pieces along such a cut are joined until every body holds together.
  const placeTabs = () => {
    edges.forEach(plain);
    order.forEach((edge) => {
      if (isCut(edge)) placeTab(edge);
    });
    while (joinUnheld());
  };
  const joinUnheld = () => {
    const held = atoms.map((atom) => root(atom.id));
    const groups = atoms.map((atom) => atom.id);
    for (const edge of edges) if (edge.atoms && edge.tab && isCut(edge)) groups[findRoot(groups, held[edge.atoms[0]])] = findRoot(groups, held[edge.atoms[1]]);
    let best: { pair: [number, number]; area: number } | null = null;
    for (const edge of edges) {
      if (!edge.atoms || !isCut(edge)) continue;
      const [a, b] = edge.atoms.map((id) => held[id]);
      if (findRoot(groups, a) === findRoot(groups, b)) continue;
      const area = areaOf[a] + areaOf[b];
      if (!best || area < best.area) best = { pair: [a, b], area };
    }
    if (!best) return false;
    join(best.pair[0], best.pair[1]);
    edges.forEach((edge) => {
      if (edge.atoms && !isCut(edge)) plain(edge);
      // Room has come free beside it.
      else if (edge.atoms && !edge.tab) placeTab(edge);
    });
    return true;
  };

  // The faces the cuts leave between them, walked round edge by edge, each to its left.
  const facesOfCuts = (): { regions: JigsawRegion[]; regionCells: Set<number>[] } | null => {
    type Half = { from: number; to: number; path: JigsawSegment[]; cell: number; next: Half | null; done: boolean };
    const leaving = new Map<number, { half: Half; angle: number }[]>();
    const halves: Half[] = [];
    const addHalf = (half: Half) => {
      halves.push(half);
      const direction = segmentDirection(half.path[0], false);
      const list = leaving.get(half.from) ?? [];
      list.push({ half, angle: Math.atan2(direction[1], direction[0]) });
      leaving.set(half.from, list);
    };
    const twins = new Map<Half, Half>();
    const addBoth = (from: number, to: number, path: JigsawSegment[], left: number, right: number) => {
      const there: Half = { from, to, path, cell: left, next: null, done: false };
      const back: Half = { from: to, to: from, path: reversedPath(path), cell: right, next: null, done: false };
      twins.set(there, back);
      twins.set(back, there);
      addHalf(there);
      addHalf(back);
    };
    for (const edge of edges) if (!edge.atoms || isCut(edge)) addBoth(edge.start, edge.end, edge.path, edge.left, edge.right);
    const frame: number[] = [];
    for (let column = 0; column < columns; column += 1) frame.push(nodeOf(column, 0));
    for (let row = 0; row < rows; row += 1) frame.push(nodeOf(columns, row));
    for (let column = columns; column > 0; column -= 1) frame.push(nodeOf(column, rows));
    for (let row = rows; row > 0; row -= 1) frame.push(nodeOf(0, row));
    const cellBeside = (node: number) => {
      const column = node % (columns + 1);
      const row = Math.floor(node / (columns + 1));
      if (row === 0 && column < columns) return cellOf(column, 0);
      if (column === columns && row < rows) return cellOf(columns - 1, row);
      if (row === rows && column > 0) return cellOf(column - 1, rows - 1);
      return cellOf(0, row - 1);
    };
    frame.forEach((node, i) => {
      const next = frame[(i + 1) % frame.length];
      addBoth(node, next, [{ kind: "line", a: nodes[node], b: nodes[next] }], cellBeside(node), -1);
    });
    leaving.forEach((list) => list.sort((one, two) => one.angle - two.angle));
    for (const half of halves) {
      // At the far end, the first way to the right of the way back: the face to the left goes on there.
      const list = leaving.get(half.to) ?? [];
      const back = list.findIndex((entry) => entry.half === twins.get(half));
      half.next = list[(back - 1 + list.length) % list.length].half;
    }
    const loops: { half: Half; path: JigsawSegment[]; cells: Set<number>; area: number; points: JigsawPoint[] }[] = [];
    for (const half of halves) {
      if (half.done) continue;
      const path: JigsawSegment[] = [];
      const cells = new Set<number>();
      for (let at: Half | null = half; at && !at.done; at = at.next) {
        at.done = true;
        path.push(...at.path);
        cells.add(at.cell);
      }
      if (cells.has(-1)) continue;
      const points = pathPoints(path).slice(1);
      loops.push({ half, path, cells, points, area: doubleArea(points) / 2 });
    }

    const regions: JigsawRegion[] = [];
    const regionCells: Set<number>[] = [];
    const outers = loops.filter((loop) => loop.area > 1e-6);
    const holes = loops.filter((loop) => loop.area <= 1e-6);
    const holesOf = outers.map(() => [] as typeof holes);
    for (const hole of holes) {
      const holding = outers
        .map((outer, i) => ({ i, outer }))
        .filter(({ outer }) => insidePolygons([outer.points], hole.points[0]))
        .sort((one, two) => one.outer.area - two.outer.area)[0];
      if (holding) holesOf[holding.i].push(hole);
    }
    for (const [i, outer] of outers.entries()) {
      const moved = [outer, ...holesOf[i]].map((loop) => offsetLoop(loop.path, play / 2));
      if (moved.some((loop) => loop === null)) return null;
      regions.push({ loops: moved as JigsawSegment[][], middle: [outer, ...holesOf[i]].map((loop) => loop.path) });
      regionCells.push(new Set([outer, ...holesOf[i]].flatMap((loop) => [...loop.cells])));
    }

    return { regions, regionCells };
  };

  // The pieces: what the body leaves of every region.
  type Part = JigsawPiece & { root: number };
  const piecesOf = (regions: JigsawRegion[], regionCells: Set<number>[]) => {
    const counts = tabCounts();
    const pieces: Part[] = [];
    for (const [i, region] of regions.entries()) {
      const cut = keep(runtime.CrossSection.ofPolygons(region.loops.map((loop) => pathPoints(loop).slice(1))));
      const part = keep(outline.intersect(cut));
      if (part.isEmpty()) continue;
      for (const piece of part.decompose()) {
        keep(piece);
        const area = piece.area();
        if (area < CRUMB) continue;
        const polygons = (piece.toPolygons() as JigsawPoint[][]).sort((one, two) => Math.abs(doubleArea(two)) - Math.abs(doubleArea(one)));
        // The part of a cell it holds most of names it: its place in the grid, and how many tabs hold it.
        let most = 0;
        let held = -1;
        for (const id of [...regionCells[i]].flatMap((at) => atomsOf[at])) {
          const atom = keep(runtime.CrossSection.ofPolygons(atoms[id].polygons));
          const shared = keep(piece.intersect(atom)).area();
          if (shared > most) {
            most = shared;
            held = id;
          }
        }
        const at = held < 0 ? 0 : atoms[held].cell;
        pieces.push({ region: i, polygons, area, column: at % columns, row: Math.floor(at / columns), tabs: held < 0 ? 0 : (counts.get(root(held)) ?? 0), root: held < 0 ? -1 : root(held) });
      }
    }
    return pieces;
  };
  /**
   * What the finished cuts came to is looked over once more: an edge can cut off a corner of the outline its straight
   * line only came near, and sockets can take most of a small piece. Such an edge is straightened, or its two pieces
   * joined. Whether anything had to change.
   */
  const mend = (pieces: Part[]) => {
    const largest = new Map<number, Part>();
    for (const piece of pieces) if (piece.area > (largest.get(piece.root)?.area ?? 0)) largest.set(piece.root, piece);
    for (const piece of pieces) {
      if (piece.root < 0) continue;
      if (largest.get(piece.root) === piece) {
        const other = piece.area < LEFT_AREA_SHARE * cell.width * cell.height ? neighbourOf(piece.root) : null;
        if (other === null) continue;
        join(other, piece.root);
        return true;
      }
      const beside = edges.filter((edge) => isCut(edge) && edge.atoms!.some((id) => root(id) === piece.root)
        && piece.polygons[0].some((p) => !clearOf([p], edge.points, play / 2 + 0.05)));
      const bowed = beside.filter((edge) => !straight.has(edge.id));
      if (bowed.length) {
        bowed.forEach((edge) => straight.add(edge.id));
        return true;
      }
      if (beside.length) {
        join(beside[0].atoms![0], beside[0].atoms![1]);
        return true;
      }
    }
    return false;
  };

  let faces: ReturnType<typeof facesOfCuts> = null;
  let pieces: Part[] = [];
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    placeTabs();
    faces = facesOfCuts();
    if (!faces) return { error: "failed" };
    pieces = piecesOf(faces.regions, faces.regionCells);
    if (!mend(pieces)) break;
  }
  if (!faces || pieces.length < 2) return { error: "onePiece" };
  pieces.sort((one, two) => two.row - one.row || one.column - two.column);

  const cuts = edges.filter(isCut).flatMap((edge) => index.partsInside(edge.points));
  const widths = edges.filter((edge) => edge.tab && isCut(edge)).map((edge) => edge.tabWidth);
  return {
    regions: faces.regions,
    pieces: pieces.map(({ root: _root, ...piece }) => piece),
    cuts,
    cell,
    cells: atoms.length,
    tabWidth: { min: widths.length ? Math.min(...widths) : 0, max: widths.length ? Math.max(...widths) : 0 },
  };
}
