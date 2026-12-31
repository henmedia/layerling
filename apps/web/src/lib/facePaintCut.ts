/**
 * The edges of paint kept per face (paint.ts, "faces") cut into a mesh built anew with larger triangles.
 *
 * Such paint names whole faces of the mesh it was read with. Hollowed, rounded or resized, a body gets a new mesh whose
 * flat sides are a few large triangles: asked by its middle alone (colorsOfFacesBelow), a triangle took one colour or
 * none, and a small patch in the middle of a side was lost. Here a triangle that the edge of a colour runs through is
 * divided along it: the old painted faces lying on it are laid into its plane, joined per colour, clipped to it, and each
 * piece is cut into triangles again, so what the old mesh's triangles looked like does not matter. Corners the pieces
 * put on an edge are put into the face across it too (closeSeams), so a closed mesh stays closed. A triangle no edge of a
 * colour runs through is left as it is, and so is one where that does not work out: its colour is that of its middle.
 */
import * as THREE from "three";
import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import { MeshBVH } from "three-mesh-bvh";
import type { MeshData } from "@/lib/editorMeshCore";
import { DirectedEdgeTable } from "@/lib/edgeTable";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { closeSeams } from "@/lib/meshSeams";

/** Pieces narrower than this (mm) are no paint to see or print: they go to the piece beside them, and make no cut. */
const MIN_PIECE = 0.02;
/** Corners of the pieces closer than this (mm) to each other, to a corner or to a side of the triangle are put onto it. */
const SNAP = MIN_PIECE / 10;
/** A corner this close (mm) to a side of another piece's outline lies on it: both were cut out of the same outline. */
const ON_SIDE = 1e-5;
/** Old faces turned away further than this from a triangle are not the surface it lies on (as colorsOfFacesBelow has it). */
const SAME_FACING = 0.9;
/**
 * What a cut takes, in milliseconds on a normal PC: for each painted face, each edge of a colour and each triangle an edge
 * runs through. Counted first, not timed, so the same body comes out the same; the clock (Clock) only stops what takes
 * longer than reckoned.
 */
const FACE_TIME = 0.0025;
const EDGE_TIME = 0.035;
const TRIANGLE_TIME = 0.2;
/** ... and for each side of the outlines of solids laid on a triangle (cutAlongSolids). */
const SOLID_SIDE_TIME = 0.001;
/** The most a cut may take: beyond, whole triangles take the colour at their middle. */
export const PAINT_CUT_TIME = 3000;
/** ... and for the preview of a fillet, made again at every size: it has to follow the hand. */
export const PAINT_CUT_PREVIEW_TIME = 300;
/** How far beyond its limit a cut may be reckoned once it has begun, and a preview run by the clock. */
const TIME_SLACK = 1.2;
/** ... and a finished body by the clock: what was reckoned to fit is cut on a slow or busy PC too, so that the same body
 * comes out the same everywhere. */
const FINISHED_SLACK = 3;
/** Sides looked at to say how many edges the colours have before anything is worked out. */
const SAMPLES = 6000;
/** Cells along each side of the grid roomBeside looks in. */
const ROOM_CELLS = 128;
/** A facet of more corners than this is measured by its area: a wall divided along much paint, or a flat side. */
const FACET_CORNERS = 192;
/** Times faces beside which the mesh stayed open are left whole and it is tried again. */
const MAX_ROUNDS = 4;

/** A mesh with its faces divided along the edges of the paint: `source` and `color` for each face it has now. */
export type PaintCutMesh = { positions: number[]; faces: number[]; source: number[]; colors: (string | null)[]; corners: Int32Array };

type Point2 = [number, number];
/** What of a triangle has one colour (null: none), as outlines turned the way it faces; no outlines for all of it. */
type Piece = { color: string | null; polygons: Point2[][] };
/** A triangle of a piece, by the numbers of its corners. */
type FlatPiece = { color: string | null; corners: [number, number, number] };
type Edges = { from: Int32Array; to: Int32Array };

/** Thrown out of a cut that takes longer than it may. */
class OutOfTime extends Error {}
/** Looked at in every loop that grows with the paint: ends the cut (OutOfTime) when its time is over. */
class Clock {
  private readonly end: number;
  private steps = 0;
  constructor(time: number) {
    this.end = performance.now() + time;
  }
  /** Where a step can take long, as one of the kernel's does. */
  look() {
    if (performance.now() > this.end) throw new OutOfTime();
  }
  /** For many short steps: looks at every 256th. */
  tick() {
    this.steps += 1;
    if ((this.steps & 255) === 0) this.look();
  }
}

/** The edges round the painted faces of each colour, by corner of `ids`: those with no face of the same colour across. */
function colourEdges(faces: readonly number[], corner: (at: number) => number, colourOf: (face: number) => string, clock: Clock): Edges {
  const byColour = new Map<string, number[]>();
  faces.forEach((face, at) => {
    const colour = colourOf(face);
    const list = byColour.get(colour);
    if (list) list.push(at);
    else byColour.set(colour, [at]);
  });
  const from: number[] = [];
  const to: number[] = [];
  byColour.forEach((list) => {
    // Counted, not only looked up: at an edge of more than two faces as many go as have a partner, so the rest still joins up.
    const table = new DirectedEdgeTable(list.length * 3);
    const count = new Int32Array(table.capacity);
    const each = (visit: (a: number, b: number) => void) => {
      for (const at of list) {
        clock.tick();
        for (let side = 0; side < 3; side += 1) {
          const a = corner(at * 3 + side), b = corner(at * 3 + ((side + 1) % 3));
          if (a !== b) visit(a, b);
        }
      }
    };
    each((a, b) => { count[table.slot(a, b)] += 1; });
    each((a, b) => {
      const slot = table.find(a, b);
      const across = table.find(b, a);
      if (across >= 0) {
        const pairs = Math.min(count[slot], count[across]);
        count[slot] -= pairs;
        count[across] -= pairs;
      }
      if (count[slot] <= 0) return;
      count[slot] -= 1;
      from.push(a);
      to.push(b);
    });
  });
  return { from: Int32Array.from(from), to: Int32Array.from(to) };
}

/**
 * Edges running as often into a corner as out of it, joined into closed outlines of corners. `at`: where a corner lies;
 * where outlines meet in a corner, each goes on along the edge furthest to its left, so none crosses another.
 */
function outlines(edges: ReadonlyArray<readonly [number, number]>, clock: Clock, at?: (corner: number) => Point2): number[][] {
  const next = new Map<number, number[]>();
  for (const [a, b] of edges) {
    const list = next.get(a);
    if (list) list.push(b);
    else next.set(a, [b]);
  }
  const loops: number[][] = [];
  const onward = (before: number, corner: number) => {
    const list = next.get(corner);
    if (!list?.length) return undefined;
    if (list.length === 1 || !at) return list.pop();
    const [x, y] = at(corner);
    const [px, py] = at(before);
    const back = Math.atan2(py - y, px - x);
    let best = 0;
    let least = Infinity;
    // Clockwise from the way back: the first edge met is the one furthest left of the way forward.
    list.forEach((to, index) => {
      const [tx, ty] = at(to);
      let turn = back - Math.atan2(ty - y, tx - x);
      while (turn <= 1e-12) turn += Math.PI * 2;
      if (turn < least) {
        least = turn;
        best = index;
      }
    });
    return list.splice(best, 1)[0];
  };
  for (const [start, list] of next) {
    while (list.length) {
      const way = [start];
      let before = start;
      let to = list.pop()!;
      while (to !== start) {
        clock.tick();
        way.push(to);
        const after = onward(before, to);
        if (after === undefined) return loops;
        before = to;
        to = after;
      }
      // Where it came by a corner twice, what lies between is an outline of its own.
      const open: number[] = [];
      const place = new Map<number, number>();
      for (const corner of way) {
        const seen = place.get(corner);
        if (seen !== undefined) {
          const loop = open.splice(seen);
          loop.forEach((entry) => place.delete(entry));
          if (loop.length >= 3) loops.push(loop);
        }
        place.set(corner, open.length);
        open.push(corner);
      }
      if (open.length >= 3) loops.push(open);
    }
  }
  return loops;
}

/** Twice the area of an outline, and its length. */
function measure(polygons: ReadonlyArray<ReadonlyArray<readonly [number, number]>>) {
  let area = 0;
  let length = 0;
  for (const polygon of polygons) {
    for (let index = 0; index < polygon.length; index += 1) {
      const [x1, y1] = polygon[index];
      const [x2, y2] = polygon[(index + 1) % polygon.length];
      area += x1 * y2 - x2 * y1;
      length += Math.hypot(x2 - x1, y2 - y1);
    }
  }
  return { area: area / 2, length };
}

/**
 * Whether a triangle, its box `reach` wider, comes near any of the edges in `ends` (nine numbers each): a quick look in a
 * grid of the room, asked for every face of the new mesh, most of which are near none. True for one too large to say.
 */
function roomBeside(ends: ArrayLike<number>, clock: Clock) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < ends.length; index += 1) {
    low[index % 3] = Math.min(low[index % 3], ends[index]);
    high[index % 3] = Math.max(high[index % 3], ends[index]);
  }
  const size = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2], 1e-6) / (ROOM_CELLS - 1);
  const cell = (value: number, axis: number) => Math.floor((value - low[axis]) / size);
  const taken = new Uint8Array(ROOM_CELLS ** 3);
  const from = [0, 0, 0];
  const to = [0, 0, 0];
  for (let at = 0; at < ends.length; at += 9) {
    clock.tick();
    // Piece by piece, each about a cell long: the box of a long slanting edge is most of the room.
    const pieces = Math.max(1, Math.ceil(Math.hypot(ends[at + 3] - ends[at], ends[at + 4] - ends[at + 1], ends[at + 5] - ends[at + 2]) / size));
    for (let piece = 0; piece < pieces; piece += 1) {
      for (let axis = 0; axis < 3; axis += 1) {
        const start = ends[at + axis], run = ends[at + 3 + axis] - start;
        const one = start + run * (piece / pieces), two = start + run * ((piece + 1) / pieces);
        from[axis] = Math.max(0, cell(Math.min(one, two), axis));
        to[axis] = Math.min(ROOM_CELLS - 1, cell(Math.max(one, two), axis));
      }
      for (let x = from[0]; x <= to[0]; x += 1) for (let y = from[1]; y <= to[1]; y += 1) for (let z = from[2]; z <= to[2]; z += 1) taken[(x * ROOM_CELLS + y) * ROOM_CELLS + z] = 1;
    }
  }
  return (vertices: MeshData["vertices"], [a, b, c]: readonly [number, number, number], reach: number) => {
    let cells = 1;
    for (let axis = 0; axis < 3; axis += 1) {
      const p = vertices[a][axis], q = vertices[b][axis], r = vertices[c][axis];
      from[axis] = Math.max(0, cell(Math.min(p, q, r) - reach, axis));
      to[axis] = Math.min(ROOM_CELLS - 1, cell(Math.max(p, q, r) + reach, axis));
      if (from[axis] > to[axis]) return false;
      cells *= to[axis] - from[axis] + 1;
    }
    if (cells > 512) return true;
    for (let x = from[0]; x <= to[0]; x += 1) {
      for (let y = from[1]; y <= to[1]; y += 1) {
        for (let z = from[2]; z <= to[2]; z += 1) if (taken[(x * ROOM_CELLS + y) * ROOM_CELLS + z]) return true;
      }
    }
    return false;
  };
}

/** A triangle laid flat: its corners in millimetres along two axes of its plane, turned the way it faces. */
class FlatTriangle {
  readonly origin = new THREE.Vector3();
  readonly u = new THREE.Vector3();
  readonly v = new THREE.Vector3();
  readonly normal = new THREE.Vector3();
  readonly corners: Point2[] = [[0, 0], [0, 0], [0, 0]];
  /** The lines of its sides, a*x + b*y >= c inside, a and b of length 1. */
  readonly sides: [number, number, number][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  /** Its box, `reach` wider. */
  readonly box = new THREE.Box3();

  /** False for a triangle narrower than two pieces, of `piece` (mm) at the least. */
  set(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, reach: number, piece = MIN_PIECE) {
    this.box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c).expandByScalar(reach);
    this.origin.copy(a);
    this.u.subVectors(b, a);
    this.v.subVectors(c, a);
    this.normal.crossVectors(this.u, this.v);
    const twice = this.normal.length();
    const longest = Math.max(this.u.length(), this.v.length(), b.distanceTo(c));
    if (!(twice > 0) || twice / longest < piece * 2) return false;
    this.normal.divideScalar(twice);
    this.u.normalize();
    this.v.crossVectors(this.normal, this.u);
    [a, b, c].forEach((corner, index) => { this.corners[index] = this.flat(corner); });
    for (let side = 0; side < 3; side += 1) {
      const [x1, y1] = this.corners[side];
      const [x2, y2] = this.corners[(side + 1) % 3];
      const length = Math.hypot(x2 - x1, y2 - y1);
      const nx = -(y2 - y1) / length, ny = (x2 - x1) / length;
      this.sides[side] = [nx, ny, nx * x1 + ny * y1];
    }
    return true;
  }

  flat(point: THREE.Vector3): Point2 {
    const x = point.x - this.origin.x, y = point.y - this.origin.y, z = point.z - this.origin.z;
    return [x * this.u.x + y * this.u.y + z * this.u.z, x * this.v.x + y * this.v.y + z * this.v.z];
  }

  height(point: THREE.Vector3) {
    return (point.x - this.origin.x) * this.normal.x + (point.y - this.origin.y) * this.normal.y + (point.z - this.origin.z) * this.normal.z;
  }

  /** Whether a box, one of the tree's, comes near the triangle: not beyond one of its sides, nor off its plane. */
  near(box: THREE.Box3, reach: number) {
    if (!box.intersectsBox(this.box)) return false;
    const { origin: o, u, v, normal } = this;
    const x = (box.min.x + box.max.x) / 2, y = (box.min.y + box.max.y) / 2, z = (box.min.z + box.max.z) / 2;
    const dx = box.max.x - x, dy = box.max.y - y, dz = box.max.z - z;
    const height = (x - o.x) * normal.x + (y - o.y) * normal.y + (z - o.z) * normal.z;
    if (Math.abs(height) > reach + dx * Math.abs(normal.x) + dy * Math.abs(normal.y) + dz * Math.abs(normal.z)) return false;
    for (const [a, b, offset] of this.sides) {
      const nx = a * u.x + b * v.x, ny = a * u.y + b * v.y, nz = a * u.z + b * v.z;
      if ((x - o.x) * nx + (y - o.y) * ny + (z - o.z) * nz + dx * Math.abs(nx) + dy * Math.abs(ny) + dz * Math.abs(nz) < offset) return false;
    }
    return true;
  }

  /** Whether a line runs through the triangle, further than a piece's width inside its sides and within `reach` of its plane. */
  crossedBy(from: THREE.Vector3, to: THREE.Vector3, reach: number) {
    const [x1, y1] = this.flat(from);
    const [x2, y2] = this.flat(to);
    let start = 0;
    let end = 1;
    for (const [nx, ny, offset] of this.sides) {
      const one = nx * x1 + ny * y1 - offset - MIN_PIECE;
      const two = nx * x2 + ny * y2 - offset - MIN_PIECE;
      if (one <= 0 && two <= 0) return false;
      if (one < 0) start = Math.max(start, one / (one - two));
      else if (two < 0) end = Math.min(end, one / (one - two));
    }
    if (start >= end) return false;
    const low = this.height(from), high = this.height(to);
    return Math.abs(low + (high - low) * start) <= reach && Math.abs(low + (high - low) * end) <= reach;
  }

  /** Whether an old face lies on the triangle: over more than a line of it, and there within `reach` of its plane. */
  carries(points: readonly THREE.Vector3[], reach: number) {
    // Most lie wholly on it, with nothing to clip: answered without making a list for each of a large mesh's faces.
    let low = Infinity, high = -Infinity, inside = true;
    for (const point of points) {
      const height = this.height(point);
      low = Math.min(low, height);
      high = Math.max(high, height);
      if (!inside) continue;
      const x = point.x - this.origin.x, y = point.y - this.origin.y, z = point.z - this.origin.z;
      const u = x * this.u.x + y * this.u.y + z * this.u.z, v = x * this.v.x + y * this.v.y + z * this.v.z;
      for (const side of this.sides) inside = inside && side[0] * u + side[1] * v >= side[2];
    }
    if (low > reach || high < -reach) return false;
    if (inside) return low >= -reach && high <= reach;
    let polygon = points.map((point): [number, number, number] => [...this.flat(point), this.height(point)]);
    for (const [nx, ny, offset] of this.sides) {
      const cut: [number, number, number][] = [];
      for (let index = 0; index < polygon.length; index += 1) {
        const from = polygon[index];
        const to = polygon[(index + 1) % polygon.length];
        const one = nx * from[0] + ny * from[1] - offset;
        const two = nx * to[0] + ny * to[1] - offset;
        if (one >= 0) cut.push(from);
        if ((one > 0 && two < 0) || (one < 0 && two > 0)) {
          const t = one / (one - two);
          cut.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t]);
        }
      }
      polygon = cut;
      if (polygon.length < 3) return false;
    }
    return polygon.every(([, , height]) => Math.abs(height) <= reach) && measure([polygon.map(([x, y]): Point2 => [x, y])]).area > 1e-9;
  }
}

/** What lies beside an outline is asked for this far (mm) outside it. */
const OUTSIDE = 1e-3;
/** A side is looked for this close (mm) to such a point: the one along the outline lies OUTSIDE away. */
const BESIDE = 1.5 * OUTSIDE;

/** The sides of outlines in a grid of the plane: says inside whose outline, close to its edge, a point lies. */
class FlatSides {
  private readonly cells = new Map<number, number[]>();
  /** From, to and owner of each side, five numbers. */
  private readonly sides: number[] = [];
  private readonly size: number;
  constructor(outlines: readonly (readonly Point2[])[], private readonly clock: Clock) {
    // Cells so large that a side lies in about eight on average, however long the sides are and whichever way they run.
    const count = outlines.reduce((sum, outline) => sum + outline.length, 0);
    this.size = Math.max(measure(outlines).length / (count * 8 + 200), BESIDE * 2);
  }
  private cell(x: number, y: number) {
    return Math.floor(x / this.size) * 0x4000000 + Math.floor(y / this.size);
  }
  add(outlines: readonly (readonly Point2[])[], owner: number) {
    for (const outline of outlines) {
      outline.forEach(([x, y], index) => {
        const [toX, toY] = outline[(index + 1) % outline.length];
        const side = this.sides.length;
        this.sides.push(x, y, toX, toY, owner);
        const steps = Math.max(1, Math.ceil(Math.hypot(toX - x, toY - y) / this.size));
        // Step by step, each at most a cell long: the box round it lies in four cells at most, BESIDE wider in nine.
        for (let step = 0; step < steps; step += 1) {
          this.clock.tick();
          const x1 = x + ((toX - x) * step) / steps, x2 = x + ((toX - x) * (step + 1)) / steps;
          const y1 = y + ((toY - y) * step) / steps, y2 = y + ((toY - y) * (step + 1)) / steps;
          const endX = Math.floor((Math.max(x1, x2) + BESIDE) / this.size), endY = Math.floor((Math.max(y1, y2) + BESIDE) / this.size);
          for (let cx = Math.floor((Math.min(x1, x2) - BESIDE) / this.size); cx <= endX; cx += 1) {
            for (let cy = Math.floor((Math.min(y1, y2) - BESIDE) / this.size); cy <= endY; cy += 1) {
              const key = cx * 0x4000000 + cy;
              const list = this.cells.get(key);
              if (!list) this.cells.set(key, [side]);
              else if (list[list.length - 1] !== side) list.push(side);
            }
          }
        }
      });
    }
  }
  /** The owner of the nearest side within BESIDE of a point, if it has the point on its left, the inside; or -1. */
  inside(px: number, py: number): number {
    const { sides } = this;
    let owner = -1;
    let least = BESIDE;
    for (const side of this.cells.get(this.cell(px, py)) ?? []) {
      this.clock.tick();
      const x = sides[side], y = sides[side + 1], runX = sides[side + 2] - x, runY = sides[side + 3] - y;
      const length = Math.hypot(runX, runY);
      const distance = (runX * (py - y) - runY * (px - x)) / length;
      const along = (runX * (px - x) + runY * (py - y)) / length;
      // Beside the side itself: beyond its end the line it lies on says nothing.
      if (along < 0 || along > length) continue;
      // Where two outlines meet, both have a side here: the one the point is inside of counts.
      const nearer = Math.abs(distance) < least - 1e-6;
      if (!nearer && !(distance > 0 && distance < least + 1e-6)) continue;
      least = Math.min(least, Math.abs(distance));
      owner = distance > 0 ? sides[side + 4] : -1;
    }
    return owner;
  }
}

/**
 * The pieces of a triangle by colour (null: none), as outlines turned the way it faces; or the one colour all of it has.
 * With `solid` the outlines are those of solids cut through, whichever way they run, and what none of them covers goes to
 * the piece beside it.
 */
function piecesOf(runtime: ManifoldToplevel, flat: FlatTriangle, painted: Iterable<readonly [string, Point2[][]]>, clock: Clock, solid = false): Piece[] {
  const made: Array<{ delete(): void }> = [];
  const keep = <T extends { delete(): void }>(entry: T) => {
    made.push(entry);
    return entry;
  };
  try {
    const whole = keep(new runtime.CrossSection([flat.corners], "NonZero"));
    let rest = whole;
    const regions: { color: string | null; region: CrossSection }[] = [];
    for (const [color, loops] of painted) {
      clock.look();
      // Corners in a straight line, left of the old mesh's triangles, go first.
      const outline = keep(keep(new runtime.CrossSection(loops, solid ? "NonZero" : "Positive")).simplify(1e-5));
      const region = keep(outline.intersect(rest));
      if (region.isEmpty()) continue;
      const same = regions.find((entry) => entry.color === color);
      if (same) same.region = keep(same.region.add(region));
      else regions.push({ color, region });
      rest = keep(rest.subtract(region));
    }
    if (!rest.isEmpty()) regions.push({ color: null, region: rest });
    // Pieces too narrow go to the one they lie longest against.
    const wide: { color: string | null; parts: CrossSection[]; outlines: Point2[][] }[] = [];
    const narrow: { part: CrossSection; outlines: Point2[][] }[] = [];
    let largest: { color: string | null; area: number } = { color: null, area: -1 };
    for (const { color, region } of regions) {
      clock.look();
      const parts: CrossSection[] = [];
      const outlines: Point2[][] = [];
      // A hole that touches the outline round it now and then comes as a part of its own, of less than no area, or not at
      // all: then the region stays in one.
      const apart = region.decompose().map(keep);
      const total = apart.reduce((sum, part) => sum + Math.abs(part.area()), 0);
      for (const part of Math.abs(total - region.area()) <= 1e-4 * total ? apart : [region]) {
        clock.tick();
        const own = part.toPolygons() as Point2[][];
        const size = measure(own);
        if (size.area > largest.area) largest = { color, area: size.area };
        // The border between two solids is where it is: a thin triangle's end beyond it is kept.
        if ((2 * size.area) / size.length < (solid ? SNAP : MIN_PIECE)) {
          narrow.push({ part, outlines: own });
        } else {
          parts.push(part);
          for (const outline of own) outlines.push(outline);
        }
      }
      if (parts.length) wide.push({ color, parts, outlines });
    }
    const bare = solid && wide.length > 1 ? wide.findIndex(({ color }) => color === null) : -1;
    if (bare >= 0) wide.splice(bare, 1)[0].parts.forEach((part) => narrow.push({ part, outlines: part.toPolygons() as Point2[][] }));
    if (wide.length === 0) return [{ color: largest.color, polygons: [] }];
    if (wide.length === 1) return [{ color: wide[0].color, polygons: [] }];
    if (narrow.length) {
      // Looked up just outside each side of a narrow piece, not cut with the wide ones: there can be thousands of both.
      const known = new FlatSides([...wide, ...narrow].flatMap(({ outlines }) => outlines), clock);
      wide.forEach(({ outlines }, owner) => known.add(outlines, owner));
      for (const { part, outlines } of narrow) {
        const shared = wide.map(() => 0);
        for (const outline of outlines) {
          outline.forEach(([x, y], index) => {
            const [toX, toY] = outline[(index + 1) % outline.length];
            const length = Math.hypot(toX - x, toY - y);
            if (!(length > 0)) return;
            const steps = Math.min(32, Math.ceil(length / 0.25));
            for (let step = 0; step < steps; step += 1) {
              const along = (step + 0.5) / steps;
              const owner = known.inside(x + (toX - x) * along + ((toY - y) / length) * OUTSIDE, y + (toY - y) * along - ((toX - x) / length) * OUTSIDE);
              if (owner >= 0) shared[owner] += length / steps;
            }
          });
        }
        const best = shared.indexOf(Math.max(...shared));
        wide[best].parts.push(part);
        known.add(outlines, best);
      }
    }
    clock.look();
    return wide.map(({ color, parts }) => ({ color, polygons: (parts.length === 1 ? parts[0] : keep(runtime.CrossSection.union(parts))).toPolygons() as Point2[][] }));
  } finally {
    made.forEach((entry) => entry.delete());
  }
}

/** Points of a flat triangle with one number for all within SNAP of each other: its corners first, those beside a side on it. */
class FlatNodes {
  readonly points: Point2[] = [];
  private readonly cells = new Map<string, number[]>();

  constructor(private readonly flat: FlatTriangle) {
    flat.corners.forEach((corner) => this.add(corner));
  }

  private add(point: Point2) {
    const key = `${Math.floor(point[0] / SNAP)},${Math.floor(point[1] / SNAP)}`;
    const list = this.cells.get(key);
    if (list) list.push(this.points.length);
    else this.cells.set(key, [this.points.length]);
    this.points.push(point);
    return this.points.length - 1;
  }

  private near([x, y]: Point2) {
    const cx = Math.floor(x / SNAP), cy = Math.floor(y / SNAP);
    let best = -1;
    let least = SNAP;
    for (let i = cx - 1; i <= cx + 1; i += 1) {
      for (let j = cy - 1; j <= cy + 1; j += 1) {
        for (const node of this.cells.get(`${i},${j}`) ?? []) {
          const distance = Math.hypot(this.points[node][0] - x, this.points[node][1] - y);
          if (distance > least) continue;
          least = distance;
          best = node;
        }
      }
    }
    return best;
  }

  private onSide(point: Point2): Point2 {
    let [x, y] = point;
    let bestSide = -1;
    let bestDist = SNAP;
    for (let i = 0; i < 3; i += 1) {
      const [nx, ny, offset] = this.flat.sides[i];
      const dist = Math.abs(nx * x + ny * y - offset);
      if (dist < bestDist) {
        bestDist = dist;
        bestSide = i;
      }
    }
    if (bestSide >= 0) {
      const [nx, ny, offset] = this.flat.sides[bestSide];
      const inside = nx * x + ny * y - offset;
      x -= nx * inside;
      y -= ny * inside;
    }
    return [x, y];
  }

  register(point: Point2) {
    const placed = this.onSide(point);
    if (this.near(placed) < 0) this.add(placed);
  }

  of(point: Point2) {
    const placed = this.onSide(point);
    const known = this.near(placed);
    return known >= 0 ? known : this.add(placed);
  }
}

/**
 * The pieces of one triangle as triangles that meet corner to corner: the corners the pieces have between them, those
 * hardly apart made one, stand on every outline they touch. Null when they do not fill the triangle.
 */
function trianglesOf(runtime: ManifoldToplevel, flat: FlatTriangle, pieces: readonly Piece[], clock: Clock): { points: Point2[]; triangles: FlatPiece[] } | null {
  const nodes = new FlatNodes(flat);
  const every = pieces.flatMap(({ polygons }) => polygons.flat());
  // Sorted along the axis the sides run along less, so few corners lie between the ends of one.
  let sumX = 0;
  let sumY = 0;
  for (const { polygons } of pieces) {
    for (const polygon of polygons) {
      polygon.forEach(([x, y], index) => {
        const [toX, toY] = polygon[(index + 1) % polygon.length];
        sumX += Math.abs(toX - x);
        sumY += Math.abs(toY - y);
      });
    }
  }
  const axis = sumX <= sumY ? 0 : 1;
  for (const point of every) {
    clock.tick();
    nodes.register(point);
  }
  const along = every.map((point) => {
    clock.tick();
    return { point, node: nodes.of(point) };
  }).sort((left, right) => left.point[axis] - right.point[axis]);
  const firstFrom = (value: number) => {
    let low = 0;
    let high = along.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (along[middle].point[axis] < value) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  const triangles: FlatPiece[] = [];
  let area = 0;
  for (const { color, polygons } of pieces) {
    // Each side of an outline from corner to corner; one that runs there and back again is none.
    const sides = new Map<string, [number, number][]>();
    const side = (from: number, to: number) => {
      if (from === to || sides.get(`${to},${from}`)?.pop()) return;
      const list = sides.get(`${from},${to}`);
      if (list) list.push([from, to]);
      else sides.set(`${from},${to}`, [[from, to]]);
    };
    for (const polygon of polygons) {
      polygon.forEach((from, index) => {
        const to = polygon[(index + 1) % polygon.length];
        const dx = to[0] - from[0], dy = to[1] - from[1];
        const length = Math.hypot(dx, dy);
        const between: [number, number][] = [];
        if (length > 0) {
          const end = Math.max(from[axis], to[axis]) + ON_SIDE;
          for (let at = firstFrom(Math.min(from[axis], to[axis]) - ON_SIDE); at < along.length && along[at].point[axis] <= end; at += 1) {
            clock.tick();
            const { point: [x, y], node } = along[at];
            const run = ((x - from[0]) * dx + (y - from[1]) * dy) / length;
            if (run > 0 && run < length && Math.abs((x - from[0]) * dy - (y - from[1]) * dx) / length < ON_SIDE) between.push([run, node]);
          }
          between.sort((left, right) => left[0] - right[0]);
        }
        let last = nodes.of(from);
        for (const [, node] of between) {
          side(last, node);
          last = node;
        }
        side(last, nodes.of(to));
      });
    }
    const loops = outlines([...sides.values()].flat(), clock, (node) => nodes.points[node]);
    if (!loops.length) continue;
    const corners = loops.flat();
    clock.look();
    for (const triangle of runtime.triangulate(loops.map((loop) => loop.map((node) => nodes.points[node])), SNAP / 10)) {
      const own = triangle.map((index) => corners[index]) as [number, number, number];
      // Where an outline touches itself or another, a triangle can run from a corner and back to it: nothing.
      if (own[0] === own[1] || own[1] === own[2] || own[2] === own[0]) continue;
      const turned = measure([own.map((node) => nodes.points[node])]).area;
      if (turned < -SNAP * SNAP) return null;
      area += turned;
      triangles.push({ color, corners: own });
    }
  }
  const whole = measure([flat.corners]).area;
  return Math.abs(area - whole) > 1e-3 * whole + SNAP * SNAP ? null : { points: nodes.points, triangles: withoutLines(nodes.points, triangles, clock) };
}

/**
 * The triangles without those drawn out to a line (three corners along a side): the one across the long side of such a
 * triangle is divided at its third corner instead; at the edge of them all the face beyond is, by closeSeams.
 */
function withoutLines(points: readonly Point2[], triangles: readonly FlatPiece[], clock: Clock): FlatPiece[] {
  const all: (FlatPiece | null)[] = [...triangles];
  const beside = new Map<string, number>();
  const take = (index: number) => all[index]!.corners.forEach((corner, side) => beside.set(`${corner},${all[index]!.corners[(side + 1) % 3]}`, index));
  const drop = (index: number) => {
    all[index]!.corners.forEach((corner, side) => {
      const key = `${corner},${all[index]!.corners[(side + 1) % 3]}`;
      if (beside.get(key) === index) beside.delete(key);
    });
    all[index] = null;
  };
  /** The side of a triangle its third corner lies on, or -1. */
  const lineSide = (corners: readonly [number, number, number]) => {
    const lengths = corners.map((corner, side) => {
      const [from, to] = [points[corner], points[corners[(side + 1) % 3]]];
      return Math.hypot(to[0] - from[0], to[1] - from[1]);
    });
    const longest = lengths.indexOf(Math.max(...lengths));
    return 2 * Math.abs(measure([corners.map((corner) => points[corner])]).area) < SNAP / 10 * lengths[longest] ? longest : -1;
  };
  all.forEach((_, index) => take(index));
  const waiting = all.map((_, index) => index);
  // Each step takes one such triangle away; the pieces it leaves can be another, so there is an end to it.
  for (let steps = triangles.length * 4; waiting.length && steps > 0; steps -= 1) {
    clock.tick();
    const index = waiting.pop()!;
    const piece = all[index];
    const side = piece ? lineSide(piece.corners) : -1;
    if (!piece || side < 0) continue;
    const [from, to, third] = [piece.corners[side], piece.corners[(side + 1) % 3], piece.corners[(side + 2) % 3]];
    const across = beside.get(`${to},${from}`);
    drop(index);
    if (across === undefined) continue;
    const { color, corners } = all[across]!;
    const far = corners.find((corner) => corner !== from && corner !== to)!;
    drop(across);
    if (far === third) continue;
    // The one across ran from `to` to `from`: now by way of the third corner.
    for (const made of [[to, third, far], [third, from, far]] as [number, number, number][]) {
      all.push({ color, corners: made });
      take(all.length - 1);
      waiting.push(all.length - 1);
    }
  }
  return all.filter((piece): piece is FlatPiece => piece !== null);
}

/** Whether two faces have the same three corners. */
function sameFace(mesh: MeshData, face: readonly number[], other: MeshData, otherFace: readonly number[]) {
  for (const corner of face) {
    const at = mesh.vertices[corner];
    let there = false;
    for (const candidate of otherFace) {
      const [x, y, z] = other.vertices[candidate];
      if (Math.abs(at[0] - x) < SNAP && Math.abs(at[1] - y) < SNAP && Math.abs(at[2] - z) < SNAP) there = true;
    }
    if (!there) return false;
  }
  return true;
}

/** About how many edges the colours have, from some sides of the painted faces: whether the face beyond has their colour. */
function colourEdgeGuess(painted: MeshData, colors: readonly (string | null)[], old: readonly number[], tree: MeshBVH, clock: Clock) {
  const [a, b, c, out] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  const samples = Math.min(SAMPLES, old.length * 3);
  let edges = 0;
  for (let sample = 0; sample < samples; sample += 1) {
    clock.tick();
    const side = Math.floor((sample * old.length * 3) / samples);
    const face = old[Math.floor(side / 3)];
    const corners = painted.faces[face];
    a.fromArray(painted.vertices[corners[side % 3]]);
    b.fromArray(painted.vertices[corners[(side + 1) % 3]]);
    c.fromArray(painted.vertices[corners[(side + 2) % 3]]);
    // A little beyond the middle of the side, away from the third corner.
    out.addVectors(a, b).multiplyScalar(0.5);
    out.addScaledVector(c.sub(out), -0.02);
    const beyond = tree.closestPointToPoint(out, hit);
    if (beyond && colors[beyond.faceIndex] !== colors[face]) edges += 1;
  }
  return samples ? (edges / samples) * old.length * 3 : 0;
}

/**
 * `mesh` with its faces divided along the edges of the paint of `painted` (both in one frame; `colors`: the colour of
 * each painted face, null for none; `tree`: the painted mesh's, its faces in their order), and the colour of each face:
 * for one left whole that of the painted face `below` its middle. `reachOf` says how far (mm) from a face of `mesh` and of
 * `painted` the other may lie and still be the same surface. Null when no edge of a colour runs through a face, or when the
 * mesh would not stay closed; "tooLong" when it would take longer than `time` (PAINT_CUT_TIME), or does.
 */
export function cutAlongFacePaint(
  runtime: ManifoldToplevel,
  mesh: MeshData,
  painted: MeshData,
  colors: readonly (string | null)[],
  below: readonly (number | undefined)[],
  tree: MeshBVH,
  reachOf: (face: number, old: number | null) => number,
  time = PAINT_CUT_TIME,
): PaintCutMesh | null | "tooLong" {
  try {
    return cutInTime(runtime, mesh, painted, colors, below, tree, reachOf, time);
  } catch (error) {
    if (error instanceof OutOfTime) return "tooLong";
    throw error;
  }
}

function cutInTime(
  runtime: ManifoldToplevel,
  mesh: MeshData,
  painted: MeshData,
  colors: readonly (string | null)[],
  below: readonly (number | undefined)[],
  tree: MeshBVH,
  reachOf: (face: number, old: number | null) => number,
  time: number,
): PaintCutMesh | null | "tooLong" {
  const clock = new Clock(time * (time < PAINT_CUT_TIME ? TIME_SLACK : FINISHED_SLACK));
  // A face of the old mesh still there as it was has one colour: only the others are looked at, and in a mesh that did
  // not change there are none.
  const changed: number[] = [];
  for (let face = 0; face < mesh.faces.length; face += 1) {
    clock.tick();
    const under = below[face];
    if (under === undefined || !sameFace(mesh, mesh.faces[face], painted, painted.faces[under])) changed.push(face);
  }
  if (!changed.length) return null;
  const old: number[] = [];
  colors.forEach((color, face) => { if (color) old.push(face); });
  if (!old.length) return null;
  if (old.length * FACE_TIME > time || old.length * FACE_TIME + colourEdgeGuess(painted, colors, old, tree, clock) * EDGE_TIME > time) return "tooLong";
  const rank = new Int32Array(colors.length);
  // The painted faces' corners, those at one place with one number.
  const loose = new Float64Array(old.length * 9);
  for (let at = 0; at < old.length; at += 1) {
    clock.tick();
    rank[old[at]] = at;
    for (let side = 0; side < 3; side += 1) {
      const vertex = painted.vertices[painted.faces[old[at]][side]];
      for (let axis = 0; axis < 3; axis += 1) loose[at * 9 + side * 3 + axis] = vertex[axis];
    }
  }
  const welded = weldFlatOnGrid(loose, 1e-6);
  const place = (corner: number, target: THREE.Vector3) => target.fromArray(loose, welded.first[corner] * 3);
  const edges = colourEdges(old, (at) => welded.ids[at], (face) => colors[face]!, clock);
  const edgeCount = edges.from.length;
  if (!edgeCount) return null;
  const found = below.map((face) => (face === undefined ? null : colors[face]));

  // The edges of the colours as flat triangles in a tree: a face none of them comes near is not looked at further.
  const lines = new THREE.BufferGeometry();
  const ends = new Float32Array(edgeCount * 9);
  const one = new THREE.Vector3(), two = new THREE.Vector3(), three = new THREE.Vector3();
  for (let edge = 0; edge < edgeCount; edge += 1) {
    place(edges.from[edge], one).toArray(ends, edge * 9);
    place(edges.to[edge], two).toArray(ends, edge * 9 + 3);
    two.toArray(ends, edge * 9 + 6);
  }
  lines.setAttribute("position", new THREE.BufferAttribute(ends, 3));
  clock.look();
  const lineTree = new MeshBVH(lines, { indirect: true });
  const beside = roomBeside(ends, clock);
  const flat = new FlatTriangle();
  const setFlat = (face: number, reach: number) => {
    const [a, b, c] = mesh.faces[face];
    return flat.set(one.fromArray(mesh.vertices[a]), two.fromArray(mesh.vertices[b]), three.fromArray(mesh.vertices[c]), reach);
  };
  const cut = new Map<number, Piece[]>();
  try {
    const crossed = changed.filter((face) => {
      clock.tick();
      const reach = reachOf(face, null);
      return beside(mesh.vertices, mesh.faces[face], reach) && setFlat(face, reach) && lineTree.shapecast({
        intersectsBounds: (box) => box.intersectsBox(flat.box),
        intersectsTriangle: (_, edge) => {
          clock.tick();
          return flat.crossedBy(place(edges.from[edge], one), place(edges.to[edge], two), reach);
        },
      });
    });
    // Up to here it was quick; what is left is the kernel's work.
    if (old.length * FACE_TIME + edgeCount * EDGE_TIME + crossed.length * TRIANGLE_TIME > time * TIME_SLACK) return "tooLong";
    for (const face of crossed) {
      clock.look();
      const reach = reachOf(face, null);
      setFlat(face, reach);
      // The painted old faces lying on it, each colour's edges among them alone.
      const on: number[] = [];
      const points = [one, two, three];
      const across = new THREE.Vector3(), along = new THREE.Vector3();
      tree.shapecast({
        intersectsBounds: (box) => flat.near(box, reach),
        intersectsTriangle: (_, index) => {
          clock.tick();
          if (!colors[index]) return false;
          painted.faces[index].forEach((corner, side) => points[side].fromArray(painted.vertices[corner]));
          across.subVectors(two, one).cross(along.subVectors(three, one));
          if (across.dot(flat.normal) > SAME_FACING * across.length() && flat.carries(points, reachOf(face, index))) on.push(index);
          return false;
        },
      });
      const byColour = new Map<string, number[]>();
      for (const index of on) {
        const list = byColour.get(colors[index]!);
        if (list) list.push(index);
        else byColour.set(colors[index]!, [index]);
      }
      const loops = new Map<string, Point2[][]>();
      byColour.forEach((list, color) => {
        const corners = (at: number) => welded.ids[rank[list[Math.floor(at / 3)]] * 3 + (at % 3)];
        const around = colourEdges(list, corners, () => color, clock);
        const pairs = Array.from(around.from, (from, edge): [number, number] => [from, around.to[edge]]);
        loops.set(color, outlines(pairs, clock).map((loop) => loop.map((corner) => flat.flat(place(corner, one)))));
      });
      cut.set(face, piecesOf(runtime, flat, loops, clock));
    }
  } finally {
    lines.dispose();
  }
  return dividedClosed(runtime, mesh, found, cut, flat, setFlat, clock);
}

/** `mesh` divided as `cut` has it and closed, `found` the colours of the faces left whole; null where that does not work out. */
function dividedClosed(runtime: ManifoldToplevel, mesh: MeshData, found: readonly (string | null)[], cut: Map<number, Piece[]>, flat: FlatTriangle, setFlat: (face: number, reach: number) => boolean, clock: Clock): PaintCutMesh | null {
  let crowdedMesh: boolean | null = null;
  const crowded = () => {
    if (crowdedMesh === null) {
      const asItCame = closeSeams(mesh.vertices.flat(), mesh.faces.flat(), 1e-6);
      crowdedMesh = !asItCame.closed && openFaces(asItCame.faces, true).length === 0;
    }
    return crowdedMesh;
  };
  const made = new Map<number, ReturnType<typeof trianglesOf>>();
  const trianglesIn = (face: number, pieces: readonly Piece[]) => {
    if (!made.has(face)) made.set(face, setFlat(face, 0) ? trianglesOf(runtime, flat, pieces, clock) : null);
    return made.get(face)!;
  };
  // A face whose pieces do not work out, or beside which the mesh would stay open, is left whole, its colour that of its middle.
  for (let round = 0; round < MAX_ROUNDS && [...cut.values()].some((pieces) => pieces.length > 1); round += 1) {
    const divided = dividedMesh(mesh, found, cut, trianglesIn, (face) => (setFlat(face, 0) ? flat : null), crowded, clock);
    if (!divided.open.length) return divided.mesh;
    let left = 0;
    for (const face of divided.open) if (cut.delete(face)) left += 1;
    if (!left) return null;
  }
  return null;
}

/** An outline without what lies further than a millimetre outside the box of a triangle: that takes the kernel longest. */
function besideTriangle(outline: Point2[], corners: readonly Point2[]): Point2[] {
  for (const axis of [0, 1]) {
    for (const sign of [1, -1]) {
      const most = Math.max(...corners.map((corner) => sign * corner[axis])) + 1;
      if (outline.every((point) => sign * point[axis] <= most)) continue;
      outline = outline.flatMap((from, index) => {
        const to = outline[(index + 1) % outline.length];
        const [one, two] = [most - sign * from[axis], most - sign * to[axis]];
        const part = one / (one - two);
        return [...(one >= 0 ? [from] : []), ...((one > 0 && two < 0) || (one < 0 && two > 0) ? [[from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part] as Point2] : [])];
      });
    }
  }
  return outline;
}

/** The solids a face runs through, the first that covers a place has it: the colour of each, and its outlines beside the face, seen along the face's normal. */
export type SolidsOnFace = readonly { color: string; loops: readonly (readonly THREE.Vector3[])[] }[];

/**
 * `mesh` with the faces named in `on` divided where one solid ends and the next begins: `mesh` with the colour of each
 * piece (null for a face that is not divided), itself null where nothing is or it would not stay closed, and `whole`, the
 * colours of the faces named that lie in one colour alone. "tooLong" when it would take longer than `time`, or does.
 */
export function cutAlongSolids(runtime: ManifoldToplevel, mesh: MeshData, on: ReadonlyMap<number, SolidsOnFace>, time = PAINT_CUT_TIME): { mesh: PaintCutMesh | null; whole: Map<number, string> } | "tooLong" {
  let sides = 0;
  on.forEach((solids) => solids.forEach(({ loops }) => loops.forEach((loop) => { sides += loop.length; })));
  if (on.size * TRIANGLE_TIME + sides * SOLID_SIDE_TIME > time) return "tooLong";
  const clock = new Clock(time * FINISHED_SLACK);
  const flat = new FlatTriangle();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const setFlat = (face: number, reach: number) => {
    const corners = mesh.faces[face];
    return flat.set(a.fromArray(mesh.vertices[corners[0]]), b.fromArray(mesh.vertices[corners[1]]), c.fromArray(mesh.vertices[corners[2]]), reach, SNAP);
  };
  try {
    const cut = new Map<number, Piece[]>();
    const whole = new Map<number, string>();
    on.forEach((solids, face) => {
      clock.look();
      if (!setFlat(face, 0)) return;
      const pieces = piecesOf(runtime, flat, solids.map(({ color, loops }) => [color, loops.map((loop) => besideTriangle(loop.map((point) => flat.flat(point)), flat.corners)).filter((loop) => loop.length > 2)] as const).filter(([, loops]) => loops.length), clock, true);
      if (pieces.length > 1) cut.set(face, pieces);
      else if (pieces[0].color) whole.set(face, pieces[0].color);
    });
    return { mesh: dividedClosed(runtime, mesh, new Array<null>(mesh.faces.length).fill(null), cut, flat, setFlat, clock), whole };
  } catch (error) {
    if (error instanceof OutOfTime) return "tooLong";
    throw error;
  }
}

/** One go at dividing `mesh` as `cut` has it, and the faces beside which it stayed open. */
function dividedMesh(mesh: MeshData, found: readonly (string | null)[], cut: Map<number, Piece[]>, trianglesIn: (face: number, pieces: readonly Piece[]) => ReturnType<typeof trianglesOf>, laidFlat: (face: number) => FlatTriangle | null, crowded: () => boolean, clock: Clock): { mesh: PaintCutMesh; open: number[] } {
  const positions: number[] = [];
  mesh.vertices.forEach(([x, y, z]) => positions.push(x, y, z));
  const faces: number[] = [];
  const from: number[] = [];
  const colors: (string | null)[] = [];
  for (let face = 0; face < mesh.faces.length; face += 1) {
    clock.tick();
    const pieces = cut.get(face);
    const flat = pieces && pieces.length > 1 ? laidFlat(face) : null;
    const made = flat && trianglesIn(face, pieces!);
    if (!flat || !made) {
      if (flat) cut.delete(face);
      faces.push(...mesh.faces[face]);
      from.push(face);
      colors.push(pieces?.length === 1 ? pieces[0].color : found[face]);
      continue;
    }
    // The triangle's own corners are the mesh's.
    const base = positions.length / 3 - 3;
    made.points.slice(3).forEach(([x, y]) => positions.push(
      flat.origin.x + flat.u.x * x + flat.v.x * y,
      flat.origin.y + flat.u.y * x + flat.v.y * y,
      flat.origin.z + flat.u.z * x + flat.v.z * y,
    ));
    for (const { color, corners } of made.triangles) {
      for (const corner of corners) faces.push(corner < 3 ? mesh.faces[face][corner] : base + corner);
      from.push(face);
      colors.push(color);
    }
  }
  clock.look();
  const closed = closeSeams(positions, faces);
  clock.look();
  const open = closed.closed ? [] : openFaces(closed.faces, crowded()).map((face) => from[closed.source[face]]);
  // Which of the mesh's own corners each corner is, where it is one (they come first, so a corner welded to one lies on it).
  const own = new Map<string, number>();
  mesh.vertices.forEach(([x, y, z], corner) => { if (!own.has(`${x},${y},${z}`)) own.set(`${x},${y},${z}`, corner); });
  const corners = new Int32Array(closed.positions.length / 3).fill(-1);
  for (let corner = 0; corner < corners.length; corner += 1) {
    corners[corner] = own.get(`${closed.positions[corner * 3]},${closed.positions[corner * 3 + 1]},${closed.positions[corner * 3 + 2]}`) ?? -1;
  }
  return {
    mesh: { positions: closed.positions, faces: closed.faces, source: closed.source.map((piece) => from[piece]), colors: closed.source.map((piece) => colors[piece]), corners },
    open: [...new Set(open)],
  };
}

/**
 * The faces with an edge that has no partner, or more than one; with `crowded`, of a mesh that has edges of more than two
 * faces as it came (two bodies touching along one), only those with an edge used more often one way than the other.
 */
export function openFaces(faces: readonly number[], crowded: boolean): number[] {
  const table = new DirectedEdgeTable(faces.length);
  const count = new Int32Array(table.capacity);
  const next = (side: number) => (side % 3 === 2 ? side - 2 : side + 1);
  for (let side = 0; side < faces.length; side += 1) {
    count[table.slot(faces[side], faces[next(side)])] += 1;
  }
  const open: number[] = [];
  for (let side = 0; side < faces.length; side += 1) {
    const across = table.find(faces[next(side)], faces[side]);
    const own = count[table.find(faces[side], faces[next(side)])];
    if (across < 0 || (crowded ? count[across] !== own : count[across] > 1 || own > 1)) open.push(Math.floor(side / 3));
  }
  return open;
}

/** What facetRises says of each face. */
export type FacetRises = { rise: Float32Array; axis: (THREE.Vector3 | null)[] };

/**
 * How far (mm) each face of a mesh of a round surface may lie from the surface it stands for: the rise of an arc over a
 * facet, by how far the facet beside it is turned (up to 40°, beyond that it is an edge) and how wide the narrower of the
 * two is. One much wider than those beside it is a flat side next to a fillet: 0, as for any flat side. Faces in one plane are one facet: a
 * facet divided along paint is as wide as before. Round both ways, as on a ball, the two rises add up; round one
 * way only, as on a cylinder or a cone, `axis` is the direction it does not bend in, midway between the facet's sides: on a
 * wide facet of a cone the two run well apart.
 */
export function facetRises(mesh: MeshData): FacetRises {
  const count = mesh.faces.length;
  const loose = new Float64Array(count * 9);
  const normals = mesh.faces.map(([a, b, c], face) => {
    const [p, q, r] = [a, b, c].map((corner) => new THREE.Vector3().fromArray(mesh.vertices[corner]));
    [p, q, r].forEach((point, side) => point.toArray(loose, face * 9 + side * 3));
    return q.sub(p).cross(r.sub(p));
  });
  const { ids } = weldFlatOnGrid(loose, 1e-4);
  const next = (side: number) => (side % 3 === 2 ? side - 2 : side + 1);
  const table = new DirectedEdgeTable(count * 3);
  const faceAt = new Int32Array(table.capacity);
  for (let side = 0; side < ids.length; side += 1) faceAt[table.slot(ids[side], ids[next(side)])] = Math.floor(side / 3);
  // The faces across each side, and the facets: faces hardly turned against each other.
  const facet = Int32Array.from({ length: count }, (_, face) => face);
  const facetOf = (face: number) => {
    let top = face;
    while (facet[top] !== top) top = facet[top] = facet[facet[top]];
    return top;
  };
  const turned: { side: number; across: number; turn: number }[] = [];
  for (let side = 0; side < ids.length; side += 1) {
    const slot = table.find(ids[next(side)], ids[side]);
    const face = Math.floor(side / 3);
    if (slot < 0 || faceAt[slot] <= face) continue;
    const turn = normals[face].angleTo(normals[faceAt[slot]]);
    if (turn <= 1e-3) facet[facetOf(face)] = facetOf(faceAt[slot]);
    else if (turn < THREE.MathUtils.degToRad(40)) turned.push({ side, across: faceAt[slot], turn });
  }
  const corners = new Map<number, number[]>();
  const areas = new Float64Array(count);
  for (let face = 0; face < count; face += 1) {
    const own = facetOf(face);
    areas[own] += normals[face].length() / 2;
    const list = corners.get(own) ?? corners.set(own, []).get(own)!;
    if (list.length <= FACET_CORNERS) list.push(face * 3, face * 3 + 1, face * 3 + 2);
  }
  // The longest edge between each two facets, and how long they run beside each other.
  const between = new Map<number, { side: number; longest: number; total: number; turn: number; facets: [number, number] }>();
  const from = new THREE.Vector3(), along = new THREE.Vector3(), point = new THREE.Vector3();
  for (const { side, across, turn } of turned) {
    const facets: [number, number] = [facetOf(Math.floor(side / 3)), facetOf(across)];
    if (facets[0] === facets[1]) continue;
    const length = along.fromArray(loose, next(side) * 3).distanceTo(from.fromArray(loose, side * 3));
    const key = Math.min(...facets) * count + Math.max(...facets);
    const known = between.get(key);
    if (!known) between.set(key, { side, longest: length, total: length, turn, facets });
    else {
      known.total += length;
      if (length > known.longest) Object.assign(known, { side, longest: length, turn });
    }
  }
  const rise = new Float32Array(count);
  const axis: (THREE.Vector3 | null)[] = new Array(count).fill(null);
  const found: { own: number; rise: number; along: THREE.Vector3 }[] = [];
  for (const { side, longest, total, turn, facets } of between.values()) {
    if (!(longest > 1e-9)) continue;
    from.fromArray(loose, side * 3);
    along.fromArray(loose, next(side) * 3).sub(from).divideScalar(longest);
    // How far a facet reaches across from the edge: the chord of an arc of the turn.
    const widths = facets.map((own) => {
      const list = corners.get(own)!;
      if (list.length > FACET_CORNERS) return areas[own] / total;
      return list.reduce((far, corner) => {
        point.fromArray(loose, corner * 3).sub(from);
        return Math.max(far, point.addScaledVector(along, -point.dot(along)).length());
      }, 0);
    });
    const narrow = Math.min(...widths);
    facets.forEach((own, index) => {
      if (widths[index] <= 4 * narrow) found.push({ own, rise: (narrow / 2) * Math.tan(turn / 4), along: along.clone() });
    });
  }
  // The largest rise of each facet, and the largest across it.
  found.sort((left, right) => right.rise - left.rise);
  const first = new Map<number, THREE.Vector3>();
  const second = new Set<number>();
  for (const { own, rise: height, along: edge } of found) {
    const known = first.get(own);
    if (!known) {
      first.set(own, edge);
      axis[own] = edge.clone();
    } else if (Math.abs(known.dot(edge)) > 0.7) {
      axis[own]!.addScaledVector(edge, Math.sign(known.dot(edge)));
      continue;
    } else if (second.has(own)) continue;
    else second.add(own);
    rise[own] += height;
  }
  first.forEach((_, own) => axis[own]!.normalize());
  for (const own of second) axis[own] = null;
  for (let face = 0; face < count; face += 1) {
    rise[face] = rise[facetOf(face)];
    axis[face] = axis[facetOf(face)];
  }
  return { rise, axis };
}
