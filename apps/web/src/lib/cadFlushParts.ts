import type { OcctKernel, ShapeHandle } from "occt-wasm";

/**
 * How far apart two faces of a group's parts may lie, in mm, to be meant as one: rounding, never a size anybody typed.
 * Align, Drop and the snaps measure a hollowed or imported body on its mesh, whose corners have some seven digits, so a
 * part laid flush with it lies a few millionths of a millimetre off (Issue #3147).
 */
export const FLUSH_NOISE = 1e-5;
/** Below this two faces are one: the kernel then merges the faces and the edges between them. From about 1e-11 mm on it
 * still merges the faces but leaves the edges in two pieces, and from 2e-7 mm on it leaves both. */
const FLUSH_EXACT = 1e-12;
/** Two parts with more faces than this together are joined as they lie: threads and dense meshes have no flush walls to win. */
const MOST_FACES = 600;
/** How exactly two faces must point the same way. A larger angle leaves them apart further on whatever is done. */
const PARALLEL = 1e-9;
/** Faces this near to each other, in mm, can become one; two walls in one plane at the ends of a plate need not. */
const TOUCHING = 1e-3;

type Vec = readonly [number, number, number];
type Box = ReturnType<OcctKernel["getBoundingBox"]>;
type Face =
  | { kind: "plane"; handle: ShapeHandle; at: Vec; along: Vec; box?: Box }
  | { kind: "cylinder"; handle: ShapeHandle; at: Vec; along: Vec; radius: number; box?: Box };
/** Along `along`, the part would have to move by `by` for one pair of faces to become one. */
type Wish = { along: Vec; by: number };

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
const scaled = (a: Vec, by: number): Vec => [a[0] * by, a[1] * by, a[2] * by];
const parallel = (a: Vec, b: Vec) => length(cross(a, b)) <= PARALLEL;

/** Two directions square to `axis` and to each other, along the axes of the world where they can be. */
function across(axis: Vec): [Vec, Vec] {
  const sizes = axis.map(Math.abs);
  const least = sizes.indexOf(Math.min(...sizes));
  const world: Vec = [least === 0 ? 1 : 0, least === 1 ? 1 : 0, least === 2 ? 1 : 0];
  const raw = minus(world, scaled(axis, dot(world, axis)));
  const one = scaled(raw, 1 / length(raw));
  return [one, cross(axis, one)];
}

/** The flat and round faces of a body. */
function plainFaces(cad: OcctKernel, handles: readonly ShapeHandle[]): Face[] {
  return handles.flatMap((handle): Face[] => {
    const kind = cad.surfaceType(handle);
    if (kind !== "plane" && kind !== "cylinder") return [];
    const data = cad.surfaceData(handle);
    if (data.kind === "plane") {
      return [{ kind: "plane", handle, at: [data.location.x, data.location.y, data.location.z], along: [data.normal.x, data.normal.y, data.normal.z] }];
    }
    if (data.kind === "cylinder") {
      return [{ kind: "cylinder", handle, at: [data.location.x, data.location.y, data.location.z], along: [data.axis.x, data.axis.y, data.axis.z], radius: data.radius }];
    }
    return [];
  });
}

function touch(cad: OcctKernel, a: Face, b: Face) {
  const one = a.box ??= cad.getBoundingBox(a.handle, { precise: false });
  const two = b.box ??= cad.getBoundingBox(b.handle, { precise: false });
  return one.xmin <= two.xmax + TOUCHING && two.xmin <= one.xmax + TOUCHING
    && one.ymin <= two.ymax + TOUCHING && two.ymin <= one.ymax + TOUCHING
    && one.zmin <= two.zmax + TOUCHING && two.zmin <= one.zmax + TOUCHING;
}

/** What every pair of faces that is one but for rounding asks for. */
function wishesOf(cad: OcctKernel, body: readonly Face[], part: readonly Face[]): Wish[] {
  const wishes: Wish[] = [];
  for (const own of part) for (const other of body) {
    if (own.kind !== other.kind || !parallel(own.along, other.along)) continue;
    const off = minus(other.at, own.at);
    if (own.kind === "plane") {
      const by = dot(off, other.along);
      if (Math.abs(by) <= FLUSH_NOISE && touch(cad, own, other)) wishes.push({ along: other.along, by });
    } else if (other.kind === "cylinder" && Math.abs(own.radius - other.radius) <= PARALLEL) {
      const aside = minus(off, scaled(other.along, dot(off, other.along)));
      if (length(aside) <= FLUSH_NOISE && touch(cad, own, other)) {
        for (const along of across(other.along)) wishes.push({ along, by: dot(aside, along) });
      }
    }
  }
  return wishes;
}

/**
 * One move for each direction that is asked for. Faces that are one already are kept so. Where the pairs disagree, a part
 * is larger or smaller than the other by the rounding: then the move most of them ask for, the shortest of these.
 */
function movesOf(wishes: readonly Wish[]) {
  const directions: Array<{ along: Vec; moves: Array<{ by: number; count: number }> }> = [];
  for (const { along, by } of wishes) {
    let direction = directions.find((known) => parallel(known.along, along));
    if (!direction) directions.push(direction = { along, moves: [] });
    const signed = dot(direction.along, along) < 0 ? -by : by;
    const same = direction.moves.find((move) => Math.abs(move.by - signed) <= FLUSH_EXACT);
    if (same) same.count += 1;
    else direction.moves.push({ by: signed, count: 1 });
  }
  return directions.map(({ along, moves }) => {
    const kept = moves.find((move) => Math.abs(move.by) <= FLUSH_EXACT);
    if (kept) return { along, by: 0, count: Infinity };
    const best = [...moves].sort((a, b) => b.count - a.count || Math.abs(a.by) - Math.abs(b.by) || a.by - b.by)[0];
    return { along, ...best };
  }).sort((a, b) => (a.count === b.count ? 0 : b.count - a.count));
}

/** Whether a stored treatment has to be prepared with the parts of its group where they lie, as it was numbered. */
export function numberedOnLooseParts(entry: { feature: { flushParts?: true } }): boolean {
  return entry.feature.flushParts !== true;
}

/**
 * How far `part` has to move so that its walls and those of `body` that lie in one plane, or round one axis, but for
 * rounding do so exactly; null when there is nothing to move. The kernel takes faces as one only within 1e-7 mm: a frame
 * standing on a plate of its own size, 0.000002 mm off, kept a seam round the wall, and every upright edge came in two
 * pieces (Issue #3147). A fuzzy join does not help: it closes the gap and leaves the two faces.
 */
export function flushMove(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle): Vec | null {
  if (cad.subShapeCount(body, "face") + cad.subShapeCount(part, "face") > MOST_FACES) return null;
  const handles: ShapeHandle[] = [];
  try {
    const facesOf = (shape: ShapeHandle) => {
      const faces = cad.getSubShapes(shape, "face");
      handles.push(...faces);
      return plainFaces(cad, faces);
    };
    const moves = movesOf(wishesOf(cad, facesOf(body), facesOf(part)));
    let move: Vec = [0, 0, 0];
    const settled: Vec[] = [];
    for (const { along, by } of moves) {
      // What of this direction the ones before it leave free.
      const free = settled.reduce((rest, taken) => minus(rest, scaled(taken, dot(rest, taken))), along);
      const size = length(free);
      if (size < 0.1) continue;
      const missing = by - dot(along, move);
      move = minus(move, scaled(free, -missing / (size * size)));
      settled.push(scaled(free, 1 / size));
    }
    const far = length(move);
    return far > FLUSH_EXACT && far <= 4 * FLUSH_NOISE ? move : null;
  } finally {
    for (const handle of handles) cad.release(handle);
  }
}
