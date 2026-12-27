import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";

/**
 * A wall with loose bricks broken off where a shape covers it (Discussion #3107): the bricks in the shape go, those that
 * lost what they lay on fall after them, and the wall behind breaks along the joints, in flat faces only. So what is left
 * of the wall is the wall with straight-sided holes, an exact body, and the bricks that stay are not touched.
 *
 * Everything is in the scene's frame (y up). A wall is seen in its own directions: u along the courses, v up, n out.
 */
type Vec3 = [number, number, number];
type Vec2 = [number, number];

export type RuinSettings = {
  /** How ragged the edge is, 0 (as the shape has it) to 1. */
  ragged: number;
  seed: number;
  /** Whether the wall breaks with its bricks, or only the bricks come off. */
  wall: boolean;
};
export const RUIN_DEFAULTS: Readonly<RuinSettings> = Object.freeze({ ragged: 0.5, seed: 1, wall: true });

export function normalizeRuinSettings(value: Partial<Record<keyof RuinSettings, unknown>> | null | undefined): RuinSettings {
  const number = (key: "ragged" | "seed", low: number, high: number) => {
    const given = value?.[key];
    return typeof given === "number" && Number.isFinite(given) ? Math.min(high, Math.max(low, given)) : RUIN_DEFAULTS[key];
  };
  return { ragged: number("ragged", 0, 1), seed: Math.round(number("seed", 1, 999_999)), wall: value?.wall !== false };
}

/** A brick as a block: its middle, its directions along the course, up and out of the wall, and its size along them. */
export type RuinBrick = { center: Vec3; u: Vec3; v: Vec3; n: Vec3; size: Vec3 };
/** A straight-sided piece to cut out of the wall: outlines in the wall's (u, v), from `from` to `to` along n. */
export type RuinCut = { rings: Vec2[][]; u: Vec3; v: Vec3; n: Vec3; from: number; to: number };
export type RuinResult = {
  /** The bricks that go, by their place in the list given. */
  gone: number[];
  cuts: RuinCut[];
  /** The wall that is left, as triangles; null when it stays as it was. */
  body: Float64Array | null;
  /** Why nothing was done: the shape covers no brick, or nothing would be left. */
  problem: "miss" | "nothingLeft" | null;
};

/** A brick falls when less than this share of what it lay on is left. */
const SUPPORT = 0.4;
/** A wall this share of the whole body thick or more is no wall but a solid block: it breaks only as deep as the shape goes. */
const BLOCK = 0.5;
/** How far the cuts reach past the wall's two faces, mm. */
const PAST = 0.01;

const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (a: Vec3, b: Vec3, by: number): Vec3 => [a[0] + b[0] * by, a[1] + b[1] * by, a[2] + b[2] * by];

/** A number from -1 to 1, always the same one for the same place and seed. */
function noise(a: number, b: number, c: number) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}

/** The distances at which a ray goes through a mesh; `in` tells those where it enters it. */
function crossings(mesh: ArrayLike<number>, from: Vec3, way: Vec3) {
  const found: { at: number; in: boolean }[] = [];
  for (let t = 0; t + 8 < mesh.length; t += 9) {
    const a: Vec3 = [mesh[t], mesh[t + 1], mesh[t + 2]];
    const e: Vec3 = [mesh[t + 3] - a[0], mesh[t + 4] - a[1], mesh[t + 5] - a[2]], f: Vec3 = [mesh[t + 6] - a[0], mesh[t + 7] - a[1], mesh[t + 8] - a[2]];
    const h = cross(way, f), det = dot(e, h);
    if (Math.abs(det) < 1e-12) continue;
    const s = along(from, a, -1), u = dot(s, h) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(s, e), v = dot(way, q) / det;
    if (v < 0 || u + v > 1) continue;
    found.push({ at: dot(f, q) / det, in: det > 0 });
  }
  return found.sort((a, b) => a.at - b.at);
}

/** Whether a point lies in a closed mesh; the ray goes askew, so it does not run along an edge. */
const covers = (mesh: ArrayLike<number>, point: Vec3) => crossings(mesh, point, [0.5773, 0.5511, 0.6025]).filter(({ at }) => at > 0).length % 2 === 1;

type Rect = [left: number, bottom: number, right: number, top: number];
type Wall = { u: Vec3; v: Vec3; n: Vec3; /** Its face lies at this distance along n. */ d: number; thick: number; /** What a standing brick keeps behind it: the wall, or of a solid block one brick's length. */ skin: number; solid: boolean; cells: Cell[] };
/** A brick's place on its wall: itself (`own`), and with half the joints round it, as far as the wall goes where the course ends (`room`). */
type Cell = { brick: number; own: Rect; room: Rect; below: Cell[] };

const middleOf = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const shared = (a: Rect, b: Rect) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]);

/** Right-handed (u, v, n) with v pointing upward in the scene so course support follows gravity. */
function wallFrame(u: Vec3, v: Vec3, n: Vec3): [Vec3, Vec3] {
  let [wu, wv]: [Vec3, Vec3] = [u, v];
  if (dot(cross(wu, wv), n) < 0) wu = [-wu[0], -wu[1], -wu[2]];
  if (wv[1] < -1e-6) { wu = [-wu[0], -wu[1], -wu[2]]; wv = [-wv[0], -wv[1], -wv[2]]; }
  return [wu, wv];
}

/** The walls the bricks lie on. One that was moved off its wall has none: it only goes or stays itself. */
function wallsOf(body: ArrayLike<number>, bricks: readonly RuinBrick[]): Wall[] {
  const walls: Wall[] = [];
  const depths = new Map<Wall, number[]>();
  const placed = new Map<Wall, { brick: number; center: Vec3; u: Vec3; v: Vec3; n: Vec3; width: number; height: number }[]>();
  bricks.forEach(({ center, u, v, n, size: [width, height, depth] }, brick) => {
    const hits = crossings(body, along(center, n, depth / 2), [-n[0], -n[1], -n[2]]);
    const face = hits.findIndex(({ at, in: enters }) => enters && at > -1e-3 && at < depth + 0.5);
    if (face < 0) return;
    const d = dot(center, n) + depth / 2 - hits[face].at;
    let wall = walls.find((known) => dot(known.n, n) > 0.99999 && Math.abs(known.d - d) < 0.05);
    if (!wall) {
      const [wu, wv] = wallFrame(u, v, n);
      walls.push((wall = { u: wu, v: wv, n, d, thick: 0, skin: 0, solid: false, cells: [] }));
      placed.set(wall, []);
    }
    const back = hits.slice(face + 1).find((hit) => !hit.in);
    if (back) depths.set(wall, [...(depths.get(wall) ?? []), back.at - hits[face].at]);
    placed.get(wall)!.push({ brick, center, u, v, n, width, height });
  });
  for (const wall of walls) {
    const entries = placed.get(wall)!;
    // Choose the most common upright right-handed frame on this plane so one turned brick cannot tilt the whole wall.
    const votes: { u: Vec3; v: Vec3; n: Vec3; count: number }[] = [];
    for (const entry of entries) {
      const [wu, wv] = wallFrame(entry.u, entry.v, entry.n);
      const match = votes.find((candidate) => dot(candidate.u, wu) > 0.999 && dot(candidate.v, wv) > 0.999);
      if (match) match.count += 1;
      else votes.push({ u: wu, v: wv, n: entry.n, count: 1 });
    }
    const chosen = votes.reduce((best, candidate) =>
      candidate.count > best.count || (candidate.count === best.count && candidate.v[1] > best.v[1] + 1e-6) ? candidate : best,
    );
    wall.u = chosen.u;
    wall.v = chosen.v;
    wall.n = chosen.n;
    for (const { brick, center, u, v, width, height } of entries) {
      const [x, y] = [dot(center, wall.u), dot(center, wall.v)];
      const halfU = (Math.abs(dot(u, wall.u)) * width + Math.abs(dot(v, wall.u)) * height) / 2;
      const halfV = (Math.abs(dot(u, wall.v)) * width + Math.abs(dot(v, wall.v)) * height) / 2;
      const own: Rect = [x - halfU, y - halfV, x + halfU, y + halfV];
      wall.cells.push({ brick, own, room: [...own], below: [] });
    }
    wall.thick = middleOf(depths.get(wall) ?? [0]);
    let [low, high] = [Infinity, -Infinity];
    for (let i = 0; i + 2 < body.length; i += 3) {
      const at = dot([body[i], body[i + 1], body[i + 2]], wall.n);
      [low, high] = [Math.min(low, at), Math.max(high, at)];
    }
    wall.solid = wall.thick >= BLOCK * (high - low);
    wall.skin = wall.solid ? Math.min(wall.thick, middleOf(wall.cells.map(({ own }) => own[2] - own[0]))) : wall.thick;
  }
  return walls;
}

/** Gives every brick its room and the bricks it lies on. */
function layOut(walls: Wall[]) {
  const sides = [[0, 2, -1], [1, 3, -1], [2, 0, 1], [3, 1, 1]] as const;
  const gapsOf = (wall: Wall, cell: Cell) => sides.map(([side, facing, way]) => {
    const [low, high] = side % 2 ? [0, 2] : [1, 3];
    let gap = Infinity;
    for (const other of wall.cells) {
      const apart = way * (other.own[facing] - cell.own[side]);
      if (other !== cell && apart > -1e-3 && apart < gap && Math.min(other.own[high], cell.own[high]) - Math.max(other.own[low], cell.own[low]) > 1e-3) gap = apart;
    }
    return gap;
  });
  const gaps = walls.map((wall) => wall.cells.map((cell) => gapsOf(wall, cell)));
  const joint = middleOf(gaps.flat(2).filter((gap) => Number.isFinite(gap))) || 1;
  walls.forEach((wall, w) => wall.cells.forEach((cell, c) => {
    sides.forEach(([side, , way], k) => {
      const gap = gaps[w][c][k];
      // Past the end of a course the room takes in what the wall still has there: its corner, a sloping top. Under it only the joint.
      cell.room[side] += way * (gap < 1.6 * joint ? gap / 2 : side === 1 ? 2 * joint : wall.skin + joint);
    });
    cell.below = wall.cells.filter((other) => other !== cell && Math.abs(cell.own[1] - other.own[3]) < 1.6 * joint && shared(other.own, cell.own) > 0.05);
  }));
}

const box = ([left, bottom, right, top]: Rect): Vec2[] => [[left, bottom], [right, bottom], [right, top], [left, top]];

/** `body` and `shape` as triangles, nine numbers each. */
export function ruinedBricks(runtime: ManifoldToplevel, body: ArrayLike<number>, bricks: readonly RuinBrick[], shape: ArrayLike<number>, input: RuinSettings): RuinResult {
  const { ragged, seed, wall: breaks } = normalizeRuinSettings(input);
  const none = (problem: RuinResult["problem"]): RuinResult => ({ gone: [], cuts: [], body: null, problem });
  const walls = wallsOf(body, bricks);
  layOut(walls);

  // Half the raggedness is shared by bricks near each other, half is each brick's own.
  const reach = ragged * 1.5 * (middleOf(bricks.map(({ size }) => size[0])) || 0);
  const gone = new Set<number>();
  bricks.forEach(({ center }, index) => {
    const near = center.map((value) => Math.floor(value / Math.max(3, reach * 2)));
    const point = center.map((value, axis) => value + (reach / 2) * (noise(near[0] + axis * 31, near[1] * 57 + near[2], seed) + noise(index, axis, seed + 9))) as Vec3;
    if (covers(shape, point)) gone.add(index);
  });
  if (!gone.size) return none("miss");
  const cells = walls.flatMap((wall) => wall.cells);
  const settle = () => {
    for (let again = true; again; ) {
      again = false;
      for (const cell of cells) {
        if (gone.has(cell.brick) || !cell.below.length) continue;
        const lay = cell.below.reduce((sum, other) => sum + shared(other.own, cell.own), 0);
        const lies = cell.below.reduce((sum, other) => sum + (gone.has(other.brick) ? 0 : shared(other.own, cell.own)), 0);
        if (lies < SUPPORT * lay) again = Boolean(gone.add(cell.brick));
      }
    }
  };
  settle();
  if (!breaks || !walls.length) return { gone: [...gone], cuts: [], body: null, problem: null };

  /** How deep a wall breaks: through, or in a solid block as deep as the shape goes. */
  const depthOf = (wall: Wall) => {
    if (!wall.solid) return wall.thick;
    let deepest = 0;
    for (let i = 0; i + 2 < shape.length; i += 3) deepest = Math.max(deepest, wall.d - dot([shape[i], shape[i + 1], shape[i + 2]], wall.n));
    return Math.min(wall.thick, deepest);
  };

  /** What of each wall goes with its bricks, but for what has a standing brick of another wall before it. */
  const cutsOf = (): RuinCut[] => {
    const temp: { delete: () => void }[] = [];
    const track = <T extends { delete: () => void }>(item: T) => {
      temp.push(item);
      return item;
    };
    try {
      return walls.flatMap((wall) => {
        const off = wall.cells.filter((cell) => gone.has(cell.brick));
        const depth = off.length ? depthOf(wall) : 0;
        if (depth <= 1e-3) return [];
        const standing = wall.cells.filter((cell) => !gone.has(cell.brick)).map((cell) => box(cell.room));
        for (const other of walls) {
          if (other === wall || Math.abs(dot(other.n, wall.n)) > 0.99) continue;
          for (const cell of other.cells) {
            if (gone.has(cell.brick)) continue;
            const [left, bottom, right, top] = cell.room;
            const corners = [left, right].flatMap((u) => [bottom, top].flatMap((v) => [other.d, other.d - other.skin].map((n): Vec3 => along(along([other.u[0] * u, other.u[1] * u, other.u[2] * u], other.v, v), other.n, n))));
            const out = corners.map((corner) => dot(corner, wall.n));
            if (Math.max(...out) < wall.d - depth + 1e-3 || Math.min(...out) > wall.d - 1e-3) continue;
            const [us, vs] = [wall.u, wall.v].map((way) => corners.map((corner) => dot(corner, way)));
            standing.push(box([Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)]));
          }
        }
        let section: CrossSection = track(new runtime.CrossSection(off.map((cell) => box(cell.room)), "NonZero"));
        if (standing.length) section = track(section.subtract(track(new runtime.CrossSection(standing, "NonZero"))));
        return section.decompose().map(track).filter((part) => part.area() > 1e-4)
          .map((part) => ({ rings: track(part.simplify(1e-4)).toPolygons() as Vec2[][], u: wall.u, v: wall.v, n: wall.n, from: wall.d - depth - PAST, to: wall.d + PAST }));
      });
    } finally {
      new Set(temp).forEach((item) => item.delete());
    }
  };
  const solid = ({ rings, u, v, n, from, to }: RuinCut) => {
    const crossSection = new runtime.CrossSection(rings, "EvenOdd");
    try {
      const extruded = crossSection.extrude(to - from);
      try {
        return extruded.transform([...u, 0, ...v, 0, ...n, 0, ...n.map((value) => value * from), 1] as never);
      } finally {
        extruded.delete();
      }
    } finally {
      crossSection.delete();
    }
  };
  const subtractCuts = (whole: Manifold, list: readonly RuinCut[]) => {
    const solids: Manifold[] = [];
    try {
      for (const cut of list) solids.push(solid(cut));
      const merged = runtime.Manifold.union(solids);
      try {
        return whole.subtract(merged);
      } finally {
        merged.delete();
      }
    } finally {
      solids.forEach((item) => item.delete());
    }
  };

  let whole: Manifold | null = null;
  let left: Manifold | null = null;
  let unitProbe: Manifold | null = null;
  try {
    const soup = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(body), triVerts: Uint32Array.from({ length: body.length / 3 }, (_, index) => index) });
    soup.merge();
    whole = new runtime.Manifold(soup);
    unitProbe = runtime.Manifold.cube([0.05, 0.05, 0.05], true);
    const ground = whole.boundingBox().min[1];
    let cuts: RuinCut[] = [];
    left = whole;
    for (let round = 0; round < 12; round += 1) {
      settle();
      cuts = cutsOf();
      if (!cuts.length) break;
      const nextLeft = subtractCuts(whole, cuts);
      if (left && left !== whole) left.delete();
      left = nextLeft;
      // What hangs loose of the part on the ground falls, and the bricks on it.
      const pieces = left.decompose();
      try {
        const standing = pieces.filter((piece) => piece.boundingBox().min[1] < ground + 1e-3);
        const standingBoxes = standing.map((piece) => ({ piece, box: piece.boundingBox() }));
        const loose = pieces.filter((piece) => !standing.includes(piece));
        const before = gone.size;
        for (const wall of walls) {
          for (const { brick, own } of wall.cells) {
            if (gone.has(brick)) continue;
            const behind = along(along([wall.u[0] * (own[0] + own[2]) / 2, wall.u[1] * (own[0] + own[2]) / 2, wall.u[2] * (own[0] + own[2]) / 2], wall.v, (own[1] + own[3]) / 2), wall.n, wall.d - Math.min(0.1, wall.thick / 2));
            const nearby = standingBoxes.filter(({ box: { min, max } }) =>
              behind[0] >= min[0] - 0.03 && behind[0] <= max[0] + 0.03
              && behind[1] >= min[1] - 0.03 && behind[1] <= max[1] + 0.03
              && behind[2] >= min[2] - 0.03 && behind[2] <= max[2] + 0.03,
            );
            let supported = false;
            if (nearby.length) {
              const probe = unitProbe.translate(behind);
              try {
                for (const { piece } of nearby) {
                  const hit = piece.intersect(probe);
                  try {
                    if (hit.volume() > 0) {
                      supported = true;
                      break;
                    }
                  } finally {
                    hit.delete();
                  }
                }
              } finally {
                probe.delete();
              }
            }
            if (!supported) gone.add(brick);
          }
        }
        if (gone.size !== before) continue;
        // Pieces no brick lies on go as they are, each as the block it fills on the wall it is a part of.
        for (const piece of loose) {
          if (piece.volume() < 1e-6) continue;
          const wall = walls.reduce((best, other) => {
            const depth = ({ n, d }: Wall) => { const { min, max } = piece.boundingBox(); return Math.abs(d - dot(n, [0, 1, 2].map((axis) => (min[axis] + max[axis]) / 2))); };
            return depth(other) < depth(best) ? other : best;
          });
          const { u, v, n } = wall;
          const laid = piece.transform([u[0], v[0], n[0], 0, u[1], v[1], n[1], 0, u[2], v[2], n[2], 0, 0, 0, 0, 1] as never);
          try {
            const { min, max } = laid.boundingBox();
            const projected = laid.project();
            try {
              const outline = projected.offset(PAST, "Miter");
              try {
                const parts = outline.decompose();
                try {
                  cuts.push(...parts.map((part) => ({ rings: part.toPolygons() as Vec2[][], u, v, n, from: min[2] - PAST, to: max[2] + PAST })));
                } finally {
                  parts.forEach((part) => part.delete());
                }
              } finally {
                outline.delete();
              }
            } finally {
              projected.delete();
            }
          } finally {
            laid.delete();
          }
        }
        if (loose.length) {
          const finalLeft = subtractCuts(whole, cuts);
          if (left && left !== whole) left.delete();
          left = finalLeft;
        }
        break;
      } finally {
        pieces.forEach((piece) => piece.delete());
      }
    }
    if (left.volume() < 1e-3) return none("nothingLeft");
    const { triVerts, vertProperties, numProp } = left.getMesh();
    const positions = new Float64Array(triVerts.length * 3);
    triVerts.forEach((vertex, index) => positions.set(vertProperties.subarray(vertex * numProp, vertex * numProp + 3), index * 3));
    return { gone: [...gone], cuts, body: cuts.length ? positions : null, problem: null };
  } finally {
    if (left && left !== whole) left.delete();
    whole?.delete();
    unitProbe?.delete();
  }
}
