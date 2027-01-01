import { colorWithoutName } from "@/lib/cssColorNames";
import { projectDrawingMeshes, type DrawingMesh, type DrawingPoint, type DrawingPoint3 } from "@/lib/drawingProjection";

export type SvgProjectionPolygon = ReadonlyArray<readonly [number, number]>;

export type SvgProjectionLayer = {
  name: string;
  color: string;
  polygons: ReadonlyArray<SvgProjectionPolygon>;
};

function xmlEscape(value: string) {
  return value
    // Control characters (other than tab, line feed and carriage return) and U+FFFE/U+FFFF non-characters are not
    // allowed in XML 1.0 at all, not even escaped: a name holding one would make the whole file unreadable.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function svgNumber(value: number) {
  const rounded = Math.abs(value) < 1e-9 ? 0 : Number(value.toFixed(6));
  return String(rounded);
}

/** The box round a list of points, in one pass: Math.min(...points) runs out of stack at some hundred thousand points. */
function pointBounds(points: ReadonlyArray<readonly [number, number]>) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

function safeFillColor(value: string) {
  const color = colorWithoutName(value).trim();
  return /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgb|hsl)a?\([\d.,%\s/+-]+\))$/i.test(color) ? color : "#0098c7";
}

export function toSvgProjection(layers: ReadonlyArray<SvgProjectionLayer>, title = "Layerling design") {
  const cleanLayers = layers.flatMap((layer) => {
    const polygons = layer.polygons.filter(
      (polygon) => polygon.length >= 3 && polygon.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)),
    );
    return polygons.length ? [{ ...layer, polygons }] : [];
  });
  let pointCount = 0;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  cleanLayers.forEach((layer) => layer.polygons.forEach((polygon) => polygon.forEach(([x, y]) => {
    pointCount += 1;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  })));
  if (!pointCount) throw new Error("SVG projection contains no readable contours");

  const width = maxX - minX;
  const height = maxY - minY;
  if (width <= 0 || height <= 0) throw new Error("SVG projection does not enclose a visible area");

  const body = cleanLayers.map((layer) => {
    const pathData = layer.polygons
      .map((polygon) => polygon.map(([x, y], index) => `${index === 0 ? "M" : "L"}${svgNumber(x)} ${svgNumber(y)}`).join(" ") + " Z")
      .join(" ");
    return `  <path data-name="${xmlEscape(layer.name)}" d="${pathData}" fill="${safeFillColor(layer.color)}" fill-rule="evenodd"/>`;
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${svgNumber(width)}mm" height="${svgNumber(height)}mm" viewBox="${svgNumber(minX)} ${svgNumber(minY)} ${svgNumber(width)} ${svgNumber(height)}">`,
    `  <title>${xmlEscape(title)}</title>`,
    "  <desc>Top-view vector projection exported by Layerling</desc>",
    ...body,
    "</svg>",
  ].join("\n");
}

export type SvgEdgeBody = { name: string; color: string; mesh: DrawingMesh };

/** Looking down with the front at the bottom of the page, as the top view and the 2D drawing show it. */
const TOP_VIEW: DrawingPoint3 = [90, 0, 0];

type SvgPolyline = { points: DrawingPoint[]; closed: boolean };

/** A point that stays, with the millimetre square it lies in and the order it came in. */
type Kept = { point: DrawingPoint; cx: number; cy: number; order: number };

/**
 * Looks up the points that may lie within `reach` of a segment: every one that does, and some beside it. A short list
 * of those in the segment's width or height is taken as it is; otherwise the segment is followed through a grid of
 * about as many cells as there are points, so thousands of long lines side by side do not each go through them all.
 */
function pointsBeside(kept: readonly Kept[], reach: number) {
  const sorted = ([0, 1] as const).map((axis) => [...kept].sort((first, second) => first.point[axis] - second.point[axis]));
  const firstFrom = (axis: 0 | 1, value: number) => {
    const list = sorted[axis]!;
    let low = 0;
    let high = list.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (list[middle]!.point[axis] < value) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  const side = Math.max(1, Math.ceil(Math.sqrt(kept.length)));
  const minX = sorted[0]![0]?.point[0] ?? 0, minY = sorted[1]![0]?.point[1] ?? 0;
  const width = Math.max((sorted[0]![kept.length - 1]?.point[0] ?? 0) - minX, reach) / side;
  const height = Math.max((sorted[1]![kept.length - 1]?.point[1] ?? 0) - minY, reach) / side;
  const column = (x: number) => Math.max(0, Math.min(side - 1, Math.floor((x - minX) / width)));
  const row = (y: number) => Math.max(0, Math.min(side - 1, Math.floor((y - minY) / height)));
  let grid: Array<Kept[] | undefined> | null = null;
  return (a: DrawingPoint, b: DrawingPoint): readonly Kept[] => {
    const ranges = ([0, 1] as const).map((axis) => [firstFrom(axis, Math.min(a[axis], b[axis]) - reach), firstFrom(axis, Math.max(a[axis], b[axis]) + reach * 1.001)] as const);
    const axis = ranges[0]![1] - ranges[0]![0] <= ranges[1]![1] - ranges[1]![0] ? 0 : 1;
    const [start, end] = ranges[axis]!;
    if (end - start <= 64) return sorted[axis]!.slice(start, end);
    if (!grid) {
      grid = new Array<Kept[] | undefined>(side * side);
      for (const entry of kept) (grid[row(entry.point[1]) * side + column(entry.point[0])] ??= []).push(entry);
    }
    const found: Kept[] = [];
    const [left, right] = a[0] <= b[0] ? [a, b] : [b, a];
    const slope = right[0] - left[0] > reach ? (right[1] - left[1]) / (right[0] - left[0]) : null;
    const last = column(right[0] + reach);
    for (let at = column(left[0] - reach); at <= last; at += 1) {
      let y0 = left[1], y1 = right[1];
      if (slope !== null) {
        const from = minX + at * width - reach;
        const inside = (x: number) => Math.max(left[0], Math.min(right[0], x));
        y0 = left[1] + (inside(from) - left[0]) * slope;
        y1 = left[1] + (inside(from + width + reach * 2) - left[0]) * slope;
      }
      const upper = row(Math.max(y0, y1) + reach);
      for (let line = row(Math.min(y0, y1) - reach); line <= upper; line += 1) {
        const cell = grid[line * side + at];
        if (cell) for (const entry of cell) found.push(entry);
      }
    }
    return found;
  };
}

/**
 * The drawing projection splits an edge where its visibility changes, so the same line can come
 * whole and in pieces, as the top and the bottom rim of a bore do, and two bodies' ends of one line
 * can lie a hair apart - and the top and the bottom rim of a bore cut through a rounded top are
 * cut into triangles each their own way, so they run up to a few thousandths of a millimetre apart.
 * Points closer than `tolerance` become one, every segment is split where another one ends on it,
 * and each piece is kept once, so the pieces meet end to end.
 */
export function overlapFreeSegments(segments: ReadonlyArray<readonly [DrawingPoint, DrawingPoint]>, tolerance = 5e-3) {
  // Points already kept, in cells as wide as the tolerance: each holds few, however closely drawn a part is.
  const near = new Map<number, Kept[]>();
  const nearCell = (value: number) => Math.floor(value / tolerance);
  const nearKey = (x: number, y: number) => x * 67_108_864 + y;
  // Of several points within reach the first by millimetre square, then as they came.
  const before = (first: Kept, second: Kept) => first.cx - second.cx || first.cy - second.cy || first.order - second.order;
  const kept: Kept[] = [];
  const canonical = (point: DrawingPoint): DrawingPoint => {
    const x = nearCell(point[0]), y = nearCell(point[1]);
    let best: Kept | null = null;
    for (let nx = x - 1; nx <= x + 1; nx += 1) for (let ny = y - 1; ny <= y + 1; ny += 1) {
      for (const entry of near.get(nearKey(nx, ny)) ?? []) {
        if (Math.hypot(entry.point[0] - point[0], entry.point[1] - point[1]) <= tolerance && (!best || before(entry, best) < 0)) best = entry;
      }
    }
    if (best) return best.point;
    const entry = { point, cx: Math.floor(point[0]), cy: Math.floor(point[1]), order: kept.length };
    kept.push(entry);
    const cell = near.get(nearKey(x, y));
    if (cell) cell.push(entry);
    else near.set(nearKey(x, y), [entry]);
    return point;
  };
  const snapped = segments.map(([a, b]) => [canonical(a), canonical(b)] as const).filter(([a, b]) => a !== b);
  // A point within the tolerance of a segment lies within it of the segment's box; twice that leaves room for rounding.
  const reach = tolerance * 2;
  const pointsNear = pointsBeside(kept, reach);
  const ids = new Map<DrawingPoint, number>();
  const id = (point: DrawingPoint) => ids.get(point) ?? ids.set(point, ids.size).get(point)!;
  const pieces = new Map<string, readonly [DrawingPoint, DrawingPoint]>();
  for (const [a, b] of snapped) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lengthSq = dx * dx + dy * dy;
    const length = Math.sqrt(lengthSq);
    const between: { entry: Kept; t: number }[] = [];
    for (const entry of pointsNear(a, b)) {
      const point = entry.point;
      if (point === a || point === b) continue;
      const t = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSq;
      const off = Math.abs((point[0] - a[0]) * dy - (point[1] - a[1]) * dx) / length;
      if (t > 0 && t < 1 && off <= tolerance) between.push({ entry, t });
    }
    // Along the segment; two points at the same place along it in the order the cells gave them: by cell, then as they came.
    between.sort((first, second) => first.t - second.t || before(first.entry, second.entry));
    const chain = [a, ...between.map(({ entry }) => entry.point), b];
    for (let index = 0; index + 1 < chain.length; index += 1) {
      const from = chain[index]!;
      const to = chain[index + 1]!;
      const key = [id(from), id(to)].sort((first, second) => first - second).join(":");
      if (!pieces.has(key)) pieces.set(key, [from, to]);
    }
  }
  return [...pieces.values()];
}

/** Millimetres: lines this close in a picture of the view are one, apart by rounding only; the smallest detail stays. */
const SAME_LINE = 2e-4;

/** Millimetres: loose ends this close are joined, and loose bits this short are left out - far below a laser's kerf. */
const LOOSE_END_REACH = 0.02;

/**
 * Joins the loose ends that lie closer than `reach` to each other, the nearest first. Where a body's outline
 * turns sharply, or two bodies' walls stand one on the other, the projection can give a few thousandths of a
 * millimetre of the line to the neighbour only; without the join the outline stays open, and a laser program
 * cannot fill it.
 */
export function joinedLooseEnds(segments: ReadonlyArray<readonly [DrawingPoint, DrawingPoint]>, reach = LOOSE_END_REACH) {
  const degree = new Map<DrawingPoint, number>();
  const neighbors = new Map<DrawingPoint, Set<DrawingPoint>>();
  const connect = (from: DrawingPoint, to: DrawingPoint) => {
    let list = neighbors.get(from);
    if (!list) neighbors.set(from, (list = new Set()));
    list.add(to);
  };
  segments.forEach(([a, b]) => {
    degree.set(a, (degree.get(a) ?? 0) + 1);
    degree.set(b, (degree.get(b) ?? 0) + 1);
    connect(a, b);
    connect(b, a);
  });
  const ends = [...degree].filter(([, count]) => count === 1).map(([point]) => point);
  // Only the pairs within reach are kept: a drawing of many loose ends made a list of every pair of them first.
  // Walked along x, each end only against the ends within reach to its right (Antigravity round 33); a pair keeps the
  // order of the ends in the list and ties go as before, so the same bridges come out.
  const pairs: Array<{ a: DrawingPoint; b: DrawingPoint; gap: number; first: number; second: number }> = [];
  const order = ends.map((_, index) => index).sort((p, q) => ends[p][0] - ends[q][0] || p - q);
  for (let at = 0; at < order.length; at += 1) {
    const p = order[at];
    for (let after = at + 1; after < order.length; after += 1) {
      const q = order[after];
      if (ends[q][0] - ends[p][0] > reach) break;
      const [first, second] = p < q ? [p, q] : [q, p];
      const [a, b] = [ends[first], ends[second]];
      if (neighbors.get(a)?.has(b)) continue;
      if (Math.abs(b[0] - a[0]) > reach || Math.abs(b[1] - a[1]) > reach) continue;
      const gap = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (gap <= reach) pairs.push({ a, b, gap, first, second });
    }
  }
  pairs.sort((one, two) => one.gap - two.gap || one.first - two.first || one.second - two.second);
  const joined = new Set<DrawingPoint>();
  const bridges: Array<readonly [DrawingPoint, DrawingPoint]> = [];
  for (const { a, b } of pairs) {
    if (joined.has(a) || joined.has(b)) continue;
    joined.add(a);
    joined.add(b);
    bridges.push([a, b]);
  }
  return [...segments, ...bridges];
}

type GraphEdge = readonly [number, number];

/** Edges that lie on no loop: taking one away splits its part of the drawing in two. */
function bridgeEdges(nodeCount: number, edges: readonly GraphEdge[]) {
  const around: Array<Array<{ to: number; edge: number }>> = Array.from({ length: nodeCount }, () => []);
  edges.forEach(([a, b], edge) => {
    around[a]!.push({ to: b, edge });
    around[b]!.push({ to: a, edge });
  });
  const order = new Array<number>(nodeCount).fill(-1);
  const low = new Array<number>(nodeCount).fill(0);
  const found = new Set<number>();
  let counter = 0;
  for (let root = 0; root < nodeCount; root += 1) {
    if (order[root] !== -1) continue;
    order[root] = low[root] = counter++;
    const stack: Array<{ node: number; via: number; next: number }> = [{ node: root, via: -1, next: 0 }];
    while (stack.length) {
      const frame = stack[stack.length - 1]!;
      const steps = around[frame.node]!;
      if (frame.next < steps.length) {
        const { to, edge } = steps[frame.next++]!;
        if (edge === frame.via) continue;
        if (order[to] === -1) {
          order[to] = low[to] = counter++;
          stack.push({ node: to, via: edge, next: 0 });
        } else {
          low[frame.node] = Math.min(low[frame.node]!, order[to]!);
        }
        continue;
      }
      stack.pop();
      const parent = stack[stack.length - 1];
      if (!parent) continue;
      low[parent.node] = Math.min(low[parent.node]!, low[frame.node]!);
      if (low[frame.node]! > order[parent.node]!) found.add(frame.via);
    }
  }
  return found;
}

/**
 * The areas the edges close in: every face of the drawing with a positive area, walked with the face on the
 * left, and how many of them each edge borders - one on the outline of an area, two between two of them.
 */
function enclosedFaces(points: readonly DrawingPoint[], edges: readonly GraphEdge[]) {
  const around = new Map<number, number[]>();
  const edgeOf = new Map<string, number>();
  edges.forEach(([a, b], index) => {
    around.set(a, [...(around.get(a) ?? []), b]);
    around.set(b, [...(around.get(b) ?? []), a]);
    edgeOf.set(`${a}:${b}`, index);
    edgeOf.set(`${b}:${a}`, index);
  });
  around.forEach((neighbours, node) => {
    const [x, y] = points[node]!;
    const angle = (other: number) => Math.atan2(points[other]![1] - y, points[other]![0] - x);
    neighbours.sort((first, second) => angle(first) - angle(second));
  });
  const walked = new Set<string>();
  const faces: number[][] = [];
  const uses = new Array<number>(edges.length).fill(0);
  for (const [a, b] of edges) {
    for (const [start, end] of [[a, b], [b, a]] as const) {
      if (walked.has(`${start}:${end}`)) continue;
      const loop: number[] = [];
      const loopEdges: number[] = [];
      let from = start;
      let to = end;
      while (!walked.has(`${from}:${to}`)) {
        walked.add(`${from}:${to}`);
        loop.push(from);
        loopEdges.push(edgeOf.get(`${from}:${to}`)!);
        const neighbours = around.get(to)!;
        const next = neighbours[(neighbours.indexOf(from) - 1 + neighbours.length) % neighbours.length]!;
        from = to;
        to = next;
      }
      let area = 0;
      loop.forEach((node, index) => {
        const [x0, y0] = points[node]!;
        const [x1, y1] = points[loop[(index + 1) % loop.length]!]!;
        area += x0 * y1 - x1 * y0;
      });
      if (area / 2 <= 1e-9) continue;
      faces.push(loop);
      loopEdges.forEach((edge) => { uses[edge] += 1; });
    }
  }
  return { faces, uses };
}

/**
 * What one body shows from above as lines for a laser or plotter: the outline of every area it shows,
 * closed, so the area can be filled; a crease between two of its own areas once, as a line inside; and
 * edges that close nothing as open lines - but not a stub of a few thousandths of a millimetre, the end of a
 * neighbour's line that stood a hair off this body's.
 */
function bodyLines(segments: ReadonlyArray<readonly [DrawingPoint, DrawingPoint]>): SvgPolyline[] {
  const points: DrawingPoint[] = [];
  const ids = new Map<DrawingPoint, number>();
  const id = (point: DrawingPoint) => {
    let found = ids.get(point);
    if (found === undefined) {
      found = points.length;
      ids.set(point, found);
      points.push(point);
    }
    return found;
  };
  const edges = joinedLooseEnds(overlapFreeSegments(segments)).map(([a, b]): GraphEdge => [id(a), id(b)]);
  const loose = bridgeEdges(points.length, edges);
  const closing = edges.filter((_, index) => !loose.has(index));
  const { uses } = enclosedFaces(points, closing);
  const outline = closing.filter((_, index) => uses[index] === 1);
  const inside = [...closing.filter((_, index) => uses[index] !== 1), ...edges.filter((_, index) => loose.has(index))];
  const loops = enclosedFaces(points, outline).faces.map((face): SvgPolyline => ({ points: face.map((node) => points[node]!), closed: true }));
  const lines = chainSegments(inside.map(([a, b]) => [points[a]!, points[b]!] as const))
    .filter((line) => line.closed || line.points.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - line.points[index]![0], point[1] - line.points[index]![1]), 0) >= LOOSE_END_REACH);
  return [...loops, ...lines];
}

/**
 * Drops the points a line passes straight through: the pieces a split left behind. Each point is held against the last
 * point kept before it (the line's last point for the first one of a loop) and the point after it (the first one kept
 * for the last point of a loop), as cleanDxfLoop in dxfExport.ts does: held against its first neighbours, every point
 * of a finely meshed gentle arc passed at once and the arc became its chord. A point where the line turns back (the
 * tip of a spike) stays, and a loop keeps at least three points.
 */
export function withoutStraightPoints(line: SvgPolyline): SvgPolyline {
  const points = line.points;
  const total = points.length;
  if (total < 3) return line;
  const kept: DrawingPoint[] = [];
  for (let index = 0; index < total; index += 1) {
    const point = points[index]!;
    const isEnd = !line.closed && (index === 0 || index === total - 1);
    const roomLeft = !line.closed || kept.length + total - index - 1 >= 3;
    if (!isEnd && roomLeft) {
      const before = kept.length > 0 ? kept[kept.length - 1]! : points[total - 1]!;
      const after = index + 1 < total ? points[index + 1]! : kept[0]!;
      const span = Math.hypot(after[0] - before[0], after[1] - before[1]);
      const off = span > 0 ? Math.abs((point[0] - before[0]) * (after[1] - before[1]) - (point[1] - before[1]) * (after[0] - before[0])) / span : 0;
      const ahead = (point[0] - before[0]) * (after[0] - point[0]) + (point[1] - before[1]) * (after[1] - point[1]);
      const repeat = point[0] === before[0] && point[1] === before[1];
      if (repeat || (span > 0 && off <= 1e-6 && ahead >= 0)) continue;
    }
    kept.push(point);
  }
  return { ...line, points: kept };
}

/** Joins segments that meet end to end into lines, and into closed loops where they come round. */
function chainSegments(segments: ReadonlyArray<readonly [DrawingPoint, DrawingPoint]>): SvgPolyline[] {
  const key = ([x, y]: DrawingPoint) => `${Math.round(x * 10000)},${Math.round(y * 10000)}`;
  const around = new Map<string, { at: DrawingPoint; steps: Array<{ segment: number; to: DrawingPoint }> }>();
  const link = (from: DrawingPoint, to: DrawingPoint, segment: number) => {
    const node = around.get(key(from)) ?? { at: from, steps: [] };
    node.steps.push({ segment, to });
    around.set(key(from), node);
  };
  segments.forEach(([a, b], segment) => {
    link(a, b, segment);
    link(b, a, segment);
  });
  const used = new Set<number>();
  const result: SvgPolyline[] = [];
  const walk = (start: DrawingPoint) => {
    for (const first of around.get(key(start))?.steps ?? []) {
      if (used.has(first.segment)) continue;
      used.add(first.segment);
      const points = [start, first.to];
      let at = first.to;
      while (key(at) !== key(start) && around.get(key(at))?.steps.length === 2) {
        const onward = around.get(key(at))!.steps.find((step) => !used.has(step.segment));
        if (!onward) break;
        used.add(onward.segment);
        points.push(onward.to);
        at = onward.to;
      }
      const closed = points.length > 3 && key(at) === key(start);
      result.push({ points: closed ? points.slice(0, -1) : points, closed });
    }
  };
  // Ends and forks first, so a line runs from one to the next; what is left goes round in loops.
  around.forEach((node) => {
    if (node.steps.length !== 2) walk(node.at);
  });
  around.forEach((node) => walk(node.at));
  return result;
}

/**
 * The top view as a drawing shows it: the edges one can see from above, each body's in its own
 * colour as an unfilled line - holes, pockets, engraved text and parts standing on others included,
 * where a silhouette would only show the outline. In millimetres at 1:1, the plate's x and z as in
 * the silhouette export. Throws where the drawing projection does (too many triangles or edges).
 */
export function toSvgTopEdges(bodies: ReadonlyArray<SvgEdgeBody>, title = "Layerling design") {
  const projection = projectDrawingMeshes(bodies.map((body) => body.mesh), TOP_VIEW, true);
  const [centerX, centerY] = projection.center;
  // Back from the drawing's centred coordinates to the plate's: x stays, the page's y is the plate's z.
  const onPlate = ([x, y]: DrawingPoint): DrawingPoint => [x + centerX, y - centerY];
  const segments = bodies.map(() => [] as Array<readonly [DrawingPoint, DrawingPoint]>);
  // A line goes to every body seen beside it, so where two bodies meet each gets the line and stays closed.
  projection.lines.forEach((line) => {
    if (line.hidden) return;
    const sides: Array<number | null> = line.sides ?? [];
    const beside = [...new Set(sides.filter((side): side is number => side !== null))];
    const owners = beside.length ? beside : line.source !== undefined ? [line.source] : [];
    owners.forEach((owner) => segments[owner]?.push([onPlate(line.a), onPlate(line.b)]));
  });
  const drawn = bodies
    .map((body, index) => ({ body, lines: bodyLines(segments[index]!).map(withoutStraightPoints) }))
    .filter(({ lines }) => lines.length > 0);
  const points = drawn.flatMap(({ lines }) => lines.flatMap((line) => line.points));
  if (!points.length) throw new Error("SVG top view contains no visible edges");
  const bounds = pointBounds(points);
  const minX = bounds.minX;
  const minY = bounds.minY;
  const width = bounds.maxX - minX;
  const height = bounds.maxY - minY;
  if (width <= 0 || height <= 0) throw new Error("SVG projection does not enclose a visible area");

  const body = drawn.map(({ body: { name, color }, lines }) => {
    const pathData = lines
      .map((line) => line.points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${svgNumber(x)} ${svgNumber(y)}`).join(" ") + (line.closed ? " Z" : ""))
      .join(" ");
    // Even-odd, as the silhouette export: a laser program that fills an area (xTool's Engrave) leaves out
    // what lies inside it - another body standing on it, a bore - where nonzero, the SVG default, fills it.
    return `  <path data-name="${xmlEscape(name)}" d="${pathData}" fill="none" fill-rule="evenodd" stroke="${safeFillColor(color)}" stroke-width="0.1" stroke-linejoin="round" stroke-linecap="round"/>`;
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${svgNumber(width)}mm" height="${svgNumber(height)}mm" viewBox="${svgNumber(minX)} ${svgNumber(minY)} ${svgNumber(width)} ${svgNumber(height)}">`,
    `  <title>${xmlEscape(title)}</title>`,
    "  <desc>Top view of the visible edges exported by Layerling</desc>",
    ...body,
    "</svg>",
  ].join("\n");
}

/**
 * What a picture of the current view shows: the edges one sees, those and the hidden ones dashed, only the outline,
 * or every triangle edge one sees, the mesh the bodies are printed from (Discussion #2103).
 */
export type SvgViewLines = "edges" | "hidden" | "outline" | "mesh";

/**
 * The design as the view looks at it, as lines (Discussion #2103): a picture for an illustration, a manual or a pen
 * plotter rather than something to cut. Seen square from the camera's direction, without perspective, at 1:1 in
 * millimetres, each body's lines in its colour. `camera` is the view's quaternion (x, y, z, w). "edges" draws the
 * edges one can see, "hidden" adds the ones behind as thin dashed lines, "outline" only the lines with nothing of the
 * design on one side of them: the outer contour and what one sees through openings, "mesh" every triangle edge one
 * can see, thinner. Throws where the drawing projection does (too many triangles or edges).
 */
export function toSvgViewEdges(bodies: ReadonlyArray<SvgEdgeBody>, camera: [number, number, number, number], lines: SvgViewLines = "edges", title = "Layerling design") {
  const projection = projectDrawingMeshes(bodies.map((body) => body.mesh), { camera }, lines === "outline", lines === "mesh");
  const seen = bodies.map(() => [] as Array<readonly [DrawingPoint, DrawingPoint]>);
  const behind = bodies.map(() => [] as Array<readonly [DrawingPoint, DrawingPoint]>);
  projection.lines.forEach((line) => {
    if (line.source === undefined) return;
    if (line.hidden) {
      if (lines === "hidden") behind[line.source]?.push([line.a, line.b]);
      return;
    }
    if (lines === "outline" && !(line.sides ?? [0, 0]).some((side) => side === null)) return;
    seen[line.source]?.push([line.a, line.b]);
  });
  // Seen along a wall, its lower edge lies under its upper one: a plotter would draw there twice.
  const chained = (segments: ReadonlyArray<readonly [DrawingPoint, DrawingPoint]>) => chainSegments(lines === "mesh" ? segments : overlapFreeSegments(segments, SAME_LINE)).map(withoutStraightPoints);
  const drawn = bodies
    .map((body, index) => ({ body, seen: chained(seen[index]!), behind: chained(behind[index]!) }))
    .filter((entry) => entry.seen.length > 0 || entry.behind.length > 0);
  const points = drawn.flatMap((entry) => [...entry.seen, ...entry.behind].flatMap((line) => line.points));
  if (!points.length) throw new Error("SVG view contains no visible edges");
  const margin = 2;
  const bounds = pointBounds(points);
  const minX = bounds.minX - margin;
  const minY = bounds.minY - margin;
  const width = bounds.maxX - minX + margin;
  const height = bounds.maxY - minY + margin;
  const pathData = (polylines: SvgPolyline[]) => polylines
    .map((line) => line.points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${svgNumber(x)} ${svgNumber(y)}`).join(" ") + (line.closed ? " Z" : ""))
    .join(" ");
  // Hidden lines first, so the ones in sight lie over them.
  const paths = [
    ...drawn.filter((entry) => entry.behind.length).map(({ body, behind: polylines }) =>
      `  <path data-name="${xmlEscape(body.name)}" data-hidden="true" d="${pathData(polylines)}" fill="none" stroke="${safeFillColor(body.color)}" stroke-width="0.13" stroke-dasharray="1.5 0.8" stroke-linejoin="round" stroke-linecap="round"/>`),
    ...drawn.filter((entry) => entry.seen.length).map(({ body, seen: polylines }) =>
      `  <path data-name="${xmlEscape(body.name)}" d="${pathData(polylines)}" fill="none" stroke="${safeFillColor(body.color)}" stroke-width="${lines === "mesh" ? "0.1" : "0.25"}" stroke-linejoin="round" stroke-linecap="round"/>`),
  ];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${svgNumber(width)}mm" height="${svgNumber(height)}mm" viewBox="${svgNumber(minX)} ${svgNumber(minY)} ${svgNumber(width)} ${svgNumber(height)}">`,
    `  <title>${xmlEscape(title)}</title>`,
    `  <desc>The current view as lines (${lines}), exported by Layerling</desc>`,
    ...paths,
    "</svg>",
  ].join("\n");
}
