import { orderedCadSketchPaths, type OrderedCadSketchPath } from "@/lib/sketchCadProfile";
import { isConstructionSegment } from "@/lib/sketchConstruction";
import type { SketchPoint, SketchProfile, SketchSegment, TextPath, TextPathPoint } from "@/types/layerling";

/*
 * A text's own curve (Discussion #1853): lines and Bezier curves through points, drawn in the sketch view, that the
 * baseline follows instead of a circle. This file knows the curve only; textGeometry.ts lays the letters along it.
 */

type Vec = { x: number; z: number };

export const MAX_TEXT_PATH_POINTS = 1000;
const MAX_TEXT_PATH_COORDINATE = 1e6;
/** A curve shorter than this has no room for a line of text, in mm. */
export const MIN_TEXT_PATH_LENGTH = 1;
/** Straight pieces a curved side is measured in. */
const CURVE_STEPS = 48;

function vec(value: unknown): Vec | null {
  const source = Array.isArray(value) ? { x: value[0], z: value[1] } : (value as { x?: unknown; z?: unknown } | null | undefined);
  if (!source || typeof source.x !== "number" || typeof source.z !== "number") return null;
  if (!Number.isFinite(source.x) || !Number.isFinite(source.z) || Math.abs(source.x) > MAX_TEXT_PATH_COORDINATE || Math.abs(source.z) > MAX_TEXT_PATH_COORDINATE) return null;
  return { x: source.x, z: source.z };
}

/** The curve as given - points as [x, z] or { x, z, in, out } -, or undefined when it is none a text can run along. */
export function normalizeTextPath(value: unknown): TextPath | undefined {
  if (!value || typeof value !== "object") return undefined;
  const source = value as { points?: unknown; closed?: unknown; upright?: unknown };
  if (!Array.isArray(source.points) || source.points.length < 2 || source.points.length > MAX_TEXT_PATH_POINTS) return undefined;
  const points: TextPathPoint[] = [];
  for (const raw of source.points) {
    const at = vec(raw);
    if (!at) return undefined;
    const handles = Array.isArray(raw) ? {} : (raw as { in?: unknown; out?: unknown });
    const before = handles.in === undefined ? null : vec(handles.in);
    const after = handles.out === undefined ? null : vec(handles.out);
    if ((handles.in !== undefined && !before) || (handles.out !== undefined && !after)) return undefined;
    points.push({ ...at, ...(before ? { in: before } : {}), ...(after ? { out: after } : {}) });
  }
  const path: TextPath = { points, ...(source.closed === true ? { closed: true } : {}), ...(source.upright === true ? { upright: true } : {}) };
  return textPathLength(path) >= MIN_TEXT_PATH_LENGTH ? path : undefined;
}

/** How far a curve can be scaled, from `least` to `most`, and still be one a text can run along and a file can hold. */
export function textPathScaleRange(path: TextPath): { least: number; most: number } {
  const reach = Math.max(...path.points.flatMap((point) => [point, point.in, point.out].flatMap((at) => (at ? [Math.abs(at.x), Math.abs(at.z)] : []))));
  // A hair inside both limits, so rounding does not carry it over.
  return { least: (MIN_TEXT_PATH_LENGTH * 1.01) / Math.max(1e-9, textPathLength(path)), most: (MAX_TEXT_PATH_COORDINATE * 0.99) / Math.max(1e-9, reach) };
}

/** The same curve, every point and handle times `factor`. */
export function scaledTextPath(path: TextPath, factor: number): TextPath {
  const scaled = (point: Vec) => ({ x: point.x * factor, z: point.z * factor });
  return { ...path, points: path.points.map((point) => ({ ...scaled(point), ...(point.in ? { in: scaled(point.in) } : {}), ...(point.out ? { out: scaled(point.out) } : {}) })) };
}

/** A curve through the points without corners, for callers that only know points (MCP). */
export function smoothTextPath(path: TextPath): TextPath {
  const { points, closed } = path;
  const count = points.length;
  if (count < 3) return path;
  return {
    ...path,
    points: points.map((point, index) => {
      const before = points[closed ? (index + count - 1) % count : Math.max(0, index - 1)];
      const after = points[closed ? (index + 1) % count : Math.min(count - 1, index + 1)];
      const direction = { x: after.x - before.x, z: after.z - before.z };
      const length = Math.hypot(direction.x, direction.z);
      if (length < 1e-9) return { x: point.x, z: point.z };
      // A third of the way to each neighbour, along the line between the two: long and short sides meet without a loop.
      const bound = (value: number) => Math.max(-MAX_TEXT_PATH_COORDINATE, Math.min(MAX_TEXT_PATH_COORDINATE, value));
      const handle = (other: Vec, sign: number) => {
        const reach = (sign * Math.hypot(other.x - point.x, other.z - point.z)) / 3 / length;
        return { x: bound(point.x + direction.x * reach), z: bound(point.z + direction.z * reach) };
      };
      return {
        x: point.x,
        z: point.z,
        ...(closed || index > 0 ? { in: handle(before, -1) } : {}),
        ...(closed || index < count - 1 ? { out: handle(after, 1) } : {}),
      };
    }),
  };
}

/**
 * The curve from an MCP call: points as [x, z] run smoothly through all of them, unless `smooth` is false or they bring
 * handles of their own ({ x, z, in, out }). Throws with a sentence for what is wrong.
 */
export function textPathFromParams(value: unknown): TextPath {
  const path = normalizeTextPath(value);
  if (!path) throw new Error(`textPath needs points: 2 to ${MAX_TEXT_PATH_POINTS} of [x, z] or { x, z, in, out } in mm, at least ${MIN_TEXT_PATH_LENGTH} mm long together; or null for a straight line of text`);
  const smooth = (value as { smooth?: unknown }).smooth !== false;
  return smooth && !path.points.some((point) => point.in || point.out) ? smoothTextPath(path) : path;
}

/** The curve a text starts with: a gentle wave a little longer than the line it has to carry. */
export function waveTextPath(lineLength: number): TextPath {
  const half = Math.max(5, lineLength * 0.52);
  const rise = half * 0.6;
  const round = (value: number) => Number(value.toFixed(3));
  return {
    points: [
      { x: round(-half), z: 0, out: { x: round(-half / 3), z: round(-rise) } },
      { x: round(half), z: 0, in: { x: round(half / 3), z: round(rise) } },
    ],
  };
}

function samples(path: TextPath): Vec[] {
  const { points } = path;
  const list: Vec[] = [{ x: points[0].x, z: points[0].z }];
  const sides = path.closed ? points.length : points.length - 1;
  for (let index = 0; index < sides; index += 1) {
    const from = points[index];
    const to = points[(index + 1) % points.length];
    // As in the sketch: a side without both handles is a straight line.
    if (!from.out || !to.in) {
      list.push({ x: to.x, z: to.z });
      continue;
    }
    for (let step = 1; step <= CURVE_STEPS; step += 1) {
      const t = step / CURVE_STEPS;
      const s = 1 - t;
      const at = (a: number, b: number, c: number, d: number) => s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
      list.push({ x: at(from.x, from.out.x, to.in.x, to.x), z: at(from.z, from.out.z, to.in.z, to.z) });
    }
  }
  return list;
}

export function textPathLength(path: TextPath): number {
  const list = samples(path);
  let length = 0;
  for (let index = 1; index < list.length; index += 1) length += Math.hypot(list[index].x - list[index - 1].x, list[index].z - list[index - 1].z);
  return length;
}

export type TextPathRun = {
  length: number;
  /** Where the middle of the line of text lies along the curve. */
  middle: number;
  /** The place a distance along the curve; past an open end it goes straight on, round a closed one it starts again. */
  at: (distance: number) => Vec;
  /** The way the curve runs over a stretch, as a unit vector: from one end of the stretch to the other. */
  direction: (from: number, to: number) => Vec;
  /** The curve as drawn, for the overlay. */
  line: Vec[];
};

/**
 * The curve in the direction the text is read: an open one from left to right (upright ones from the bottom up), a closed
 * one clockwise, the letters outside - whichever way it was drawn. `turned` runs it the other way, so the letters stand
 * on its other side. On a closed curve the middle of the text lies at the top, turned at the bottom.
 */
export function textPathRun(path: TextPath, turned: boolean): TextPathRun {
  const line = samples(path);
  const first = line[0];
  const last = line[line.length - 1];
  let backwards: boolean;
  if (path.closed) {
    // z runs down on the plate, so a clockwise outline has a positive area here.
    let area = 0;
    for (let index = 1; index < line.length; index += 1) area += line[index - 1].x * line[index].z - line[index].x * line[index - 1].z;
    backwards = area < 0;
  } else {
    const dx = last.x - first.x;
    const dz = last.z - first.z;
    backwards = Math.abs(dx) > 1e-3 * Math.max(1, Math.abs(dz)) ? dx < 0 : dz > 0;
  }
  if (backwards !== turned) line.reverse();
  const along = [0];
  for (let index = 1; index < line.length; index += 1) along.push(along[index - 1] + Math.hypot(line[index].x - line[index - 1].x, line[index].z - line[index - 1].z));
  const length = along[along.length - 1];
  const at = (distance: number): Vec => {
    const s = path.closed && length > 0 ? ((distance % length) + length) % length : distance;
    let low = 1;
    let high = along.length - 1;
    while (low < high) {
      const half = (low + high) >> 1;
      if (along[half] < s) low = half + 1;
      else high = half;
    }
    // Sides of no length (a doubled point) give no direction: the next one that has some.
    let from = low - 1;
    while (from > 0 && along[low] - along[from] < 1e-9) from -= 1;
    while (low < along.length - 1 && along[low] - along[from] < 1e-9) low += 1;
    const share = (s - along[from]) / Math.max(1e-9, along[low] - along[from]);
    return { x: line[from].x + (line[low].x - line[from].x) * share, z: line[from].z + (line[low].z - line[from].z) * share };
  };
  const direction = (from: number, to: number): Vec => {
    for (const reach of [0, 1e-3 * length]) {
      const a = at(from - reach);
      const b = at(to + reach);
      const size = Math.hypot(b.x - a.x, b.z - a.z);
      if (size > 1e-6) return { x: (b.x - a.x) / size, z: (b.z - a.z) / size };
    }
    return { x: 1, z: 0 };
  };
  let middle = length / 2;
  if (path.closed) {
    let best = 0;
    line.forEach((point, index) => {
      if (turned ? point.z > line[best].z + 1e-9 : point.z < line[best].z - 1e-9) best = index;
    });
    // A flat top has no single highest point: the middle of it, also where the curve starts on it.
    const count = line.length - 1;
    const reach = (step: 1 | -1) => {
      let distance = 0;
      for (let index = best % count, taken = 0; taken < count; taken += 1) {
        const next = (index + step + count) % count;
        if (Math.abs(line[next].z - line[best].z) > 1e-6) break;
        distance += Math.hypot(line[next].x - line[index].x, line[next].z - line[index].z);
        index = next;
      }
      return distance;
    };
    middle = along[best] + (reach(1) - reach(-1)) / 2;
  }
  return { length, middle, at, direction, line };
}

/** The curve as a sketch, to be edited in the sketch view. */
export function textPathSketch(path: TextPath, makeId: (prefix: string) => string): SketchProfile {
  const points: SketchPoint[] = path.points.map((point) => {
    const sides = point.in && point.out ? { a: { x: point.x - point.in.x, z: point.z - point.in.z }, b: { x: point.out.x - point.x, z: point.out.z - point.z } } : null;
    const lengths = sides ? Math.hypot(sides.a.x, sides.a.z) * Math.hypot(sides.b.x, sides.b.z) : 0;
    // "Smooth" mirrors one handle when the other is pulled: only for handles that mirror each other already.
    const mirrored = sides !== null && lengths > 1e-9 && Math.hypot(sides.a.x - sides.b.x, sides.a.z - sides.b.z) < 1e-3 * Math.sqrt(lengths);
    return {
      id: makeId("text-path"),
      x: point.x,
      z: point.z,
      ...(point.in ? { handleIn: { ...point.in } } : {}),
      ...(point.out ? { handleOut: { ...point.out } } : {}),
      mode: mirrored ? "smooth" : point.in || point.out ? "split" : "corner",
    };
  });
  const segments: SketchSegment[] = [];
  const sides = path.closed ? points.length : points.length - 1;
  for (let index = 0; index < sides; index += 1) {
    const from = points[index];
    const to = points[(index + 1) % points.length];
    segments.push({ id: makeId("text-path-segment"), startId: from.id, endId: to.id, kind: from.handleOut && to.handleIn ? "bezier" : "line" });
  }
  return { points, segments, images: [] };
}

export type TextPathProblem = "none" | "many";

/** The one line drawn in a sketch as a text's curve: drawn lines first, construction lines when there are no others. */
export function textPathFromSketch(profile: SketchProfile, upright: boolean): { path: TextPath } | { problem: TextPathProblem } {
  const chains = (source: SketchProfile): OrderedCadSketchPath[] => orderedCadSketchPaths(source).filter((path) => path.steps.length > 0);
  const drawn = chains(profile);
  const paths = drawn.length
    ? drawn
    : chains({ ...profile, segments: profile.segments.filter(isConstructionSegment).map((segment) => ({ ...segment, construction: undefined })) });
  if (paths.length === 0) return { problem: "none" };
  if (paths.length > 1) return { problem: "many" };
  const [chain] = paths;
  const points: TextPathPoint[] = [{ x: chain.steps[0].from.x, z: chain.steps[0].from.z }];
  chain.steps.forEach(({ segment, from, to }, index) => {
    const forward = segment.startId === from.id;
    const out = forward ? from.handleOut : from.handleIn;
    const into = forward ? to.handleIn : to.handleOut;
    const curved = (segment.kind ?? "line") !== "line" && out && into;
    const closing = chain.closed && index === chain.steps.length - 1;
    if (curved) points[points.length - 1].out = { x: out.x, z: out.z };
    if (closing) {
      if (curved) points[0].in = { x: into.x, z: into.z };
    } else points.push({ x: to.x, z: to.z, ...(curved ? { in: { x: into.x, z: into.z } } : {}) });
  });
  // The walk may start an open line at either end. Read the way its sides were drawn, an unchanged curve comes back as
  // it went in: read from its far end, Finish without a change made an undo step, and each visit turned it round again.
  const forward = chain.steps.filter(({ segment, from }) => segment.startId === from.id).length;
  if (!chain.closed && forward * 2 < chain.steps.length) {
    points.reverse();
    points.forEach((point) => {
      const { in: before, out: after } = point;
      delete point.in;
      delete point.out;
      if (after) point.in = after;
      if (before) point.out = before;
    });
  }
  const path = normalizeTextPath({ points, closed: chain.closed, upright });
  return path ? { path } : { problem: "none" };
}

/** Whether two curves are the same, point by point. */
export function sameTextPath(a: TextPath | undefined, b: TextPath | undefined): boolean {
  return a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}
