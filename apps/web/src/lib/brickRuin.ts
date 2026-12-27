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

/** Scalar Moller-Trumbore intersection of ray (from, way) with triangle at offset `t` in `mesh`. */
function rayTriangleHit(
  mesh: ArrayLike<number>,
  t: number,
  fx: number, fy: number, fz: number,
  wx: number, wy: number, wz: number,
): { at: number; in: boolean } | null {
  const ax = mesh[t], ay = mesh[t + 1], az = mesh[t + 2];
  const ex = mesh[t + 3] - ax, ey = mesh[t + 4] - ay, ez = mesh[t + 5] - az;
  const gx = mesh[t + 6] - ax, gy = mesh[t + 7] - ay, gz = mesh[t + 8] - az;
  const hx = wy * gz - wz * gy, hy = wz * gx - wx * gz, hz = wx * gy - wy * gx;
  const det = ex * hx + ey * hy + ez * hz;
  if (Math.abs(det) < 1e-12) return null;
  const sx = fx - ax, sy = fy - ay, sz = fz - az;
  const u = (sx * hx + sy * hy + sz * hz) / det;
  if (u < 0 || u > 1) return null;
  const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex;
  const v = (wx * qx + wy * qy + wz * qz) / det;
  if (v < 0 || u + v > 1) return null;
  return { at: (gx * qx + gy * qy + gz * qz) / det, in: det > 0 };
}

/**
 * 2D uniform grid over a triangle soup projected orthogonal to a fixed ray direction `way`: turns O(N*M) ray-mesh tests
 * into O(M + N * k) while running the exact same scalar Moller-Trumbore test on every candidate triangle.
 */
type RayGrid = {
  wx: number; wy: number; wz: number;
  ux: number; uy: number; uz: number;
  vx: number; vy: number; vz: number;
  minU: number; maxU: number; minV: number; maxV: number; maxW: number;
  invCellU: number; invCellV: number;
  gridSize: number;
  offsets: Int32Array;
  tris: Int32Array;
  mesh: ArrayLike<number>;
};

function buildRayGrid(mesh: ArrayLike<number>, way: Vec3): RayGrid | null {
  const triCount = Math.floor(mesh.length / 9);
  if (triCount < 64) return null;
  const [wx, wy, wz] = way;
  const wLen = Math.hypot(wx, wy, wz);
  if (wLen < 1e-12) return null;
  const nwx = wx / wLen, nwy = wy / wLen, nwz = wz / wLen;
  // Pick an orthonormal basis (U, V) perpendicular to W.
  const refX = Math.abs(nwx) < 0.8 ? 1 : 0;
  const refY = Math.abs(nwx) < 0.8 ? 0 : 1;
  let ux = nwy * 0 - nwz * refY;
  let uy = nwz * refX - nwx * 0;
  let uz = nwx * refY - nwy * refX;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen; uy /= uLen; uz /= uLen;
  const vx = nwy * uz - nwz * uy;
  const vy = nwz * ux - nwx * uz;
  const vz = nwx * uy - nwy * ux;

  const triBounds = new Float64Array(triCount * 4);
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity, maxW = -Infinity;
  for (let i = 0; i < triCount; i += 1) {
    const t = i * 9;
    const x0 = mesh[t], y0 = mesh[t + 1], z0 = mesh[t + 2];
    const x1 = mesh[t + 3], y1 = mesh[t + 4], z1 = mesh[t + 5];
    const x2 = mesh[t + 6], y2 = mesh[t + 7], z2 = mesh[t + 8];
    const u0 = x0 * ux + y0 * uy + z0 * uz, u1 = x1 * ux + y1 * uy + z1 * uz, u2 = x2 * ux + y2 * uy + z2 * uz;
    const v0 = x0 * vx + y0 * vy + z0 * vz, v1 = x1 * vx + y1 * vy + z1 * vz, v2 = x2 * vx + y2 * vy + z2 * vz;
    const w0 = x0 * nwx + y0 * nwy + z0 * nwz, w1 = x1 * nwx + y1 * nwy + z1 * nwz, w2 = x2 * nwx + y2 * nwy + z2 * nwz;
    const loU = Math.min(u0, u1, u2), hiU = Math.max(u0, u1, u2);
    const loV = Math.min(v0, v1, v2), hiV = Math.max(v0, v1, v2);
    const hiW = Math.max(w0, w1, w2);
    triBounds[i * 4] = loU;
    triBounds[i * 4 + 1] = hiU;
    triBounds[i * 4 + 2] = loV;
    triBounds[i * 4 + 3] = hiV;
    if (loU < minU) minU = loU;
    if (hiU > maxU) maxU = hiU;
    if (loV < minV) minV = loV;
    if (hiV > maxV) maxV = hiV;
    if (hiW > maxW) maxW = hiW;
  }
  const spanU = maxU - minU;
  const spanV = maxV - minV;
  const pad = Math.max(1e-6, Math.max(spanU, spanV) * 1e-6);
  minU -= pad; maxU += pad;
  minV -= pad; maxV += pad;
  const gridSize = Math.min(96, Math.max(8, Math.round(Math.sqrt(triCount / 4))));
  const invCellU = gridSize / Math.max(1e-9, maxU - minU);
  const invCellV = gridSize / Math.max(1e-9, maxV - minV);
  const cellCount = gridSize * gridSize;
  const counts = new Int32Array(cellCount);
  const clampCell = (v: number) => (v < 0 ? 0 : v >= gridSize ? gridSize - 1 : v);

  for (let i = 0; i < triCount; i += 1) {
    const gx0 = clampCell(Math.floor((triBounds[i * 4] - pad - minU) * invCellU));
    const gx1 = clampCell(Math.floor((triBounds[i * 4 + 1] + pad - minU) * invCellU));
    const gy0 = clampCell(Math.floor((triBounds[i * 4 + 2] - pad - minV) * invCellV));
    const gy1 = clampCell(Math.floor((triBounds[i * 4 + 3] + pad - minV) * invCellV));
    for (let gy = gy0; gy <= gy1; gy += 1) {
      const row = gy * gridSize;
      for (let gx = gx0; gx <= gx1; gx += 1) counts[row + gx] += 1;
    }
  }
  const offsets = new Int32Array(cellCount + 1);
  for (let c = 0; c < cellCount; c += 1) offsets[c + 1] = offsets[c] + counts[c];
  const tris = new Int32Array(offsets[cellCount]);
  const writePos = offsets.slice(0, cellCount);
  for (let i = 0; i < triCount; i += 1) {
    const gx0 = clampCell(Math.floor((triBounds[i * 4] - pad - minU) * invCellU));
    const gx1 = clampCell(Math.floor((triBounds[i * 4 + 1] + pad - minU) * invCellU));
    const gy0 = clampCell(Math.floor((triBounds[i * 4 + 2] - pad - minV) * invCellV));
    const gy1 = clampCell(Math.floor((triBounds[i * 4 + 3] + pad - minV) * invCellV));
    const triOffset = i * 9;
    for (let gy = gy0; gy <= gy1; gy += 1) {
      const row = gy * gridSize;
      for (let gx = gx0; gx <= gx1; gx += 1) {
        const cell = row + gx;
        tris[writePos[cell]++] = triOffset;
      }
    }
  }
  return { wx, wy, wz, ux, uy, uz, vx, vy, vz, minU, maxU, minV, maxV, maxW, invCellU, invCellV, gridSize, offsets, tris, mesh };
}

function crossingsInGrid(grid: RayGrid, from: Vec3) {
  const [fx, fy, fz] = from;
  const pu = fx * grid.ux + fy * grid.uy + fz * grid.uz;
  const pv = fx * grid.vx + fy * grid.vy + fz * grid.vz;
  if (pu < grid.minU || pu > grid.maxU || pv < grid.minV || pv > grid.maxV) return [];
  const gx = Math.min(grid.gridSize - 1, Math.max(0, Math.floor((pu - grid.minU) * grid.invCellU)));
  const gy = Math.min(grid.gridSize - 1, Math.max(0, Math.floor((pv - grid.minV) * grid.invCellV)));
  const cell = gy * grid.gridSize + gx;
  const start = grid.offsets[cell], end = grid.offsets[cell + 1];
  const found: { at: number; in: boolean }[] = [];
  for (let idx = start; idx < end; idx += 1) {
    const hit = rayTriangleHit(grid.mesh, grid.tris[idx], fx, fy, fz, grid.wx, grid.wy, grid.wz);
    if (hit) found.push(hit);
  }
  return found.sort((a, b) => a.at - b.at);
}

/** The distances at which a ray goes through a mesh; `in` tells those where it enters it. */
function crossings(mesh: ArrayLike<number>, from: Vec3, way: Vec3) {
  const [fx, fy, fz] = from;
  const [wx, wy, wz] = way;
  const found: { at: number; in: boolean }[] = [];
  for (let t = 0; t + 8 < mesh.length; t += 9) {
    const hit = rayTriangleHit(mesh, t, fx, fy, fz, wx, wy, wz);
    if (hit) found.push(hit);
  }
  return found.sort((a, b) => a.at - b.at);
}

const COVER_RAY: Vec3 = [0.5773, 0.5511, 0.6025];

/** Whether a point lies in a closed mesh; the ray goes askew, so it does not run along an edge. */
function makeCoversTest(mesh: ArrayLike<number>) {
  const grid = buildRayGrid(mesh, COVER_RAY);
  if (!grid) {
    return (point: Vec3) => {
      const [fx, fy, fz] = point;
      let count = 0;
      for (let t = 0; t + 8 < mesh.length; t += 9) {
        const hit = rayTriangleHit(mesh, t, fx, fy, fz, COVER_RAY[0], COVER_RAY[1], COVER_RAY[2]);
        if (hit && hit.at > 0) count += 1;
      }
      return (count & 1) === 1;
    };
  }
  return (point: Vec3) => {
    const [fx, fy, fz] = point;
    const pu = fx * grid.ux + fy * grid.uy + fz * grid.uz;
    const pv = fx * grid.vx + fy * grid.vy + fz * grid.vz;
    if (pu < grid.minU || pu > grid.maxU || pv < grid.minV || pv > grid.maxV) return false;
    const gx = Math.min(grid.gridSize - 1, Math.max(0, Math.floor((pu - grid.minU) * grid.invCellU)));
    const gy = Math.min(grid.gridSize - 1, Math.max(0, Math.floor((pv - grid.minV) * grid.invCellV)));
    const cell = gy * grid.gridSize + gx;
    const start = grid.offsets[cell], end = grid.offsets[cell + 1];
    let count = 0;
    for (let idx = start; idx < end; idx += 1) {
      const hit = rayTriangleHit(grid.mesh, grid.tris[idx], fx, fy, fz, grid.wx, grid.wy, grid.wz);
      if (hit && hit.at > 0) count += 1;
    }
    return (count & 1) === 1;
  };
}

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
  const bodyGrids = new Map<string, RayGrid | null>();
  const bodyHits = (from: Vec3, way: Vec3) => {
    if (body.length < 64 * 9) return crossings(body, from, way);
    const key = `${way[0]},${way[1]},${way[2]}`;
    let grid = bodyGrids.get(key);
    if (grid === undefined) {
      grid = buildRayGrid(body, way);
      bodyGrids.set(key, grid);
    }
    return grid ? crossingsInGrid(grid, from) : crossings(body, from, way);
  };
  bricks.forEach(({ center, u, v, n, size: [width, height, depth] }, brick) => {
    const hits = bodyHits(along(center, n, depth / 2), [-n[0], -n[1], -n[2]]);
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
  const coversShape = makeCoversTest(shape);
  const gone = new Set<number>();
  bricks.forEach(({ center }, index) => {
    const near = center.map((value) => Math.floor(value / Math.max(3, reach * 2)));
    const point = center.map((value, axis) => value + (reach / 2) * (noise(near[0] + axis * 31, near[1] * 57 + near[2], seed) + noise(index, axis, seed + 9))) as Vec3;
    if (coversShape(point)) gone.add(index);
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
