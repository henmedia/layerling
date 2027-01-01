import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { seededRandom } from "@/lib/surfaceTextureCracks";
import type { ShellSide } from "@/types/layerling";

// Only the cells' geometry, with nothing but types from editorMeshCore: the egg's own geometry (eggOpenWall.ts) is loaded
// by editorMeshCore, so an import of it or of editorBooleans here would close a circle. The boolean is in shellOpenWall.ts.

/**
 * An open wall for any hollowed body (Discussion #1880): Voronoi cells cut right through the wall, as the vase's open
 * wall does, but on an egg, a ball, a box or a mesh as well. The vase knows its wall as a surface of revolution and lays
 * its cells out unrolled; a body of any shape has no such map, so the cells are laid out in space instead.
 *
 * Seeds are scattered over the outside of the body before it was hollowed, about one cell apart. Each seed's Voronoi
 * cell in space - everything nearer to it than to its neighbours - is a convex block, cut back by half the web on every
 * side towards a neighbour, so that a bar of the web's width stays between any two cells. The block reaches from outside
 * the body down through the wall, and no further than a little past it, so the cavity and the far side are left alone.
 * The blocks are taken out of the hollowed body in one boolean. An open side keeps a solid rim of the web's width, so
 * the opening ends in a clean edge and not in torn cells. The bottom, where the body stands on the plate, is kept the
 * same way: a floor stays closed and an egg keeps a small solid foot, so the first layer is whole.
 */

export type ShellOpenWall = {
  /** About how far apart the middles of neighbouring cells are, in mm. */
  cell: number;
  /** The width of the bars left standing between the cells, in mm. */
  web: number;
  /** Which of the random layouts: the same number gives the same cells again. */
  seed: number;
  /**
   * Printable without supports (Discussion #2499): every cell gets a pointed top, so that nothing above a cell is flatter
   * than 45 degrees, much like a teardrop hole. Left out for cells as they are.
   */
  supportFree?: boolean;
};

export const DEFAULT_SHELL_OPEN_WALL: ShellOpenWall = { cell: 12, web: 2.5, seed: 1 };
export const SHELL_OPEN_WALL_MIN_CELL = 4;
export const SHELL_OPEN_WALL_MAX_CELL = 60;
export const SHELL_OPEN_WALL_MIN_WEB = 0.8;
export const SHELL_OPEN_WALL_MAX_WEB = 20;
export const SHELL_OPEN_WALL_MAX_SEED = 9999;
/** More cells than this would take too long for a preview that follows the sliders; larger cells are asked for then. */
export const SHELL_OPEN_WALL_MAX_CELLS = 1500;

/** How many nearest seeds bound a cell. Further seeds cannot reach it on a surface that is about one cell apart. */
const NEIGHBOURS = 18;

/** The sides kept solid: the open ones and always the bottom the body stands on. */
export function openWallKeptSides(openSides: readonly ShellSide[]): ShellSide[] {
  return openSides.includes("bottom") ? [...openSides] : [...openSides, "bottom"];
}

/** The settings in their ranges, or null for a closed wall. The web always leaves room for an opening in a cell. */
export function normalizeShellOpenWall(value: Partial<ShellOpenWall> | null | undefined): ShellOpenWall | null {
  if (!value) return null;
  const number = (raw: unknown, fallback: number) => (typeof raw === "number" && Number.isFinite(raw) ? raw : fallback);
  const cell = Math.min(SHELL_OPEN_WALL_MAX_CELL, Math.max(SHELL_OPEN_WALL_MIN_CELL, number(value.cell, DEFAULT_SHELL_OPEN_WALL.cell)));
  const web = Math.min(SHELL_OPEN_WALL_MAX_WEB, cell * 0.6, Math.max(SHELL_OPEN_WALL_MIN_WEB, number(value.web, DEFAULT_SHELL_OPEN_WALL.web)));
  const seed = Math.min(SHELL_OPEN_WALL_MAX_SEED, Math.max(1, Math.round(number(value.seed, DEFAULT_SHELL_OPEN_WALL.seed))));
  return { cell, web, seed, ...(value.supportFree === true ? { supportFree: true } : {}) };
}

export type OpenWallSeed = { point: Vec3; normal: Vec3 };
type Box = { min: Vec3; max: Vec3 };

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const scaled = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];

export function meshBox(mesh: MeshData): Box {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const vertex of mesh.vertices) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], vertex[axis]);
      max[axis] = Math.max(max[axis], vertex[axis]);
    }
  }
  return { min, max };
}

/** The outward plane of an open side, measured against the world's axes as the Hollow tool measures them: [normal, offset]. */
function openSidePlane(side: ShellSide, box: Box): [Vec3, number] {
  switch (side) {
    case "top": return [[0, 1, 0], box.max[1]];
    case "bottom": return [[0, -1, 0], -box.min[1]];
    case "front": return [[0, 0, 1], box.max[2]];
    case "back": return [[0, 0, -1], -box.min[2]];
    case "right": return [[1, 0, 0], box.max[0]];
    case "left": return [[-1, 0, 0], -box.min[0]];
  }
}

/**
 * Seeds about `cell` apart all over the outside of the mesh: points are thrown at the triangles by their area, and one is
 * kept when no kept seed lies nearer than the least spacing. The seed number decides the throws, so a layout can be had
 * again. Seeds in the rim of an open side are left out, as nothing is cut there.
 */
export function openWallSeeds(
  mesh: MeshData,
  settings: ShellOpenWall,
  openSides: readonly ShellSide[] = [],
  accept?: (point: Vec3, normal: Vec3) => boolean,
): OpenWallSeed[] {
  const box = meshBox(mesh);
  const areas: number[] = [];
  const normals: Vec3[] = [];
  let total = 0;
  for (const [a, b, c] of mesh.faces) {
    const n = cross(sub(mesh.vertices[b], mesh.vertices[a]), sub(mesh.vertices[c], mesh.vertices[a]));
    const area = length(n) / 2;
    total += area;
    areas.push(total);
    normals.push(area > 0 ? scaled(n, 1 / (2 * area)) : [0, 0, 0]);
  }
  if (!(total > 0)) return [];
  // Kept seeds are at least this far apart. With a dense random throw their neighbours then stand about a cell apart.
  const spacing = settings.cell * 0.85;
  const rims = openSides.map((side) => openSidePlane(side, box));
  const random = seededRandom(0x9e3779b1 ^ Math.imul(settings.seed, 2654435761));
  const throws = Math.min(200_000, Math.ceil((total / (spacing * spacing)) * 24));
  // The cells of the spacing grid numbered within the body's box (with room to spare for the neighbours looked at), not
  // named by a text: up to 27 texts per throw and 200,000 throws (Antigravity, 04.12.2026; the same seeds).
  const lowX = Math.floor(box.min[0] / spacing) - 3, lowY = Math.floor(box.min[1] / spacing) - 3, lowZ = Math.floor(box.min[2] / spacing) - 3;
  const spanY = Math.floor(box.max[1] / spacing) - lowY + 4, spanZ = Math.floor(box.max[2] / spacing) - lowZ + 4;
  const cellKey = (cx: number, cy: number, cz: number) => ((cx - lowX) * spanY + (cy - lowY)) * spanZ + (cz - lowZ);
  const grid = new Map<number, OpenWallSeed[]>();
  const seeds: OpenWallSeed[] = [];
  for (let attempt = 0; attempt < throws && seeds.length <= SHELL_OPEN_WALL_MAX_CELLS; attempt += 1) {
    // The triangle by its share of the area, then a point spread evenly over it.
    const target = random() * total;
    let low = 0, high = areas.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (areas[middle] < target) low = middle + 1;
      else high = middle;
    }
    const [ia, ib, ic] = mesh.faces[low];
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const a = mesh.vertices[ia], b = mesh.vertices[ib], c = mesh.vertices[ic];
    const point: Vec3 = [
      a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]),
      a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]),
      a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]),
    ];
    if (rims.some(([normal, offset]) => dot(normal, point) > offset - settings.web - spacing / 2)) continue;
    if (accept && !accept(point, normals[low])) continue;
    const cx = Math.floor(point[0] / spacing), cy = Math.floor(point[1] / spacing), cz = Math.floor(point[2] / spacing);
    let crowded = false;
    for (let dx = -1; dx <= 1 && !crowded; dx += 1) {
      for (let dy = -1; dy <= 1 && !crowded; dy += 1) {
        for (let dz = -1; dz <= 1 && !crowded; dz += 1) {
          for (const other of grid.get(cellKey(cx + dx, cy + dy, cz + dz)) ?? []) {
            if (length(sub(other.point, point)) < spacing) { crowded = true; break; }
          }
        }
      }
    }
    if (crowded) continue;
    const seed = { point, normal: normals[low] };
    seeds.push(seed);
    const key = cellKey(cx, cy, cz);
    const bucket = grid.get(key);
    if (bucket) bucket.push(seed);
    else grid.set(key, [seed]);
  }
  return seeds;
}

type Face = Vec3[];

/** Cuts a convex block down to the side of the plane where dot(normal, x) <= offset; the cut face closes it again. */
export function clipConvex(faces: Face[], normal: Vec3, offset: number): Face[] {
  const eps = 1e-9;
  const kept: Face[] = [];
  const onPlane: Vec3[] = [];
  for (const face of faces) {
    const out: Vec3[] = [];
    for (let index = 0; index < face.length; index += 1) {
      const p = face[index];
      const q = face[(index + 1) % face.length];
      const dp = dot(normal, p) - offset;
      const dq = dot(normal, q) - offset;
      if (dp <= eps) out.push(p);
      if (Math.abs(dp) <= eps) onPlane.push(p);
      if ((dp < -eps && dq > eps) || (dp > eps && dq < -eps)) {
        const t = dp / (dp - dq);
        const crossing: Vec3 = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), p[2] + t * (q[2] - p[2])];
        out.push(crossing);
        onPlane.push(crossing);
      }
    }
    if (out.length >= 3) kept.push(out);
  }
  if (kept.length === 0) return [];
  if (onPlane.length >= 3) {
    // The new face: the crossings in order round their middle, as seen along the plane's normal.
    const middle = scaled(onPlane.reduce<Vec3>((sum, p) => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0]), 1 / onPlane.length);
    const helper: Vec3 = Math.abs(normal[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const axisU = cross(normal, helper);
    const axisV = cross(normal, axisU);
    const sorted = onPlane
      .map((p) => ({ p, angle: Math.atan2(dot(sub(p, middle), axisV), dot(sub(p, middle), axisU)) }))
      .sort((left, right) => left.angle - right.angle)
      .map((entry) => entry.p)
      .filter((p, index, all) => index === 0 || length(sub(p, all[index - 1])) > 1e-7);
    if (sorted.length >= 3) kept.push(sorted);
  }
  return kept;
}

/** Up in the editor's world: the build plate is the x-z plane. */
const UP: Vec3 = [0, 1, 0];

/**
 * The top of a cell's block made pointed (Discussion #2499), so that the hole it cuts needs no supports: two roof planes
 * at 45 degrees, one rising to each side along the wall, meet at a peak on the cell's top and cut off what lies above
 * them. Seen face on, the cell keeps its steep sides and loses its flat top, as a teardrop hole does; the peak stands
 * where the two 45-degree lines that just touch the cell would meet, so a cell that is pointed already stays as it is.
 * The cell only ever becomes smaller, so the bars between the cells keep their width. `part` is the part of the block in
 * the wall, which the peak is measured on, and `wallNormal` the outward normal of the wall at the cell. A wall lying
 * nearly flat has no ceiling over its holes and is left alone. `pitch` is how much a roof plane rises along the wall for
 * each mm across it: 1 for the 45 degrees, more for a steeper peak.
 */
export function pointedCellTop(faces: Face[], part: Face[], wallNormal: Vec3, up: Vec3 = UP, pitch = 1): Face[] {
  const roof = pointedRoof(faces, part, wallNormal, up, pitch);
  if (!roof) return faces;
  const { side, rise, peakAcross, peak } = roof;
  // The roof planes run through the wall: the ceiling they leave is nowhere flatter than 45 degrees, however it leans.
  const share = pitch === 1 ? Math.SQRT1_2 : 1 / Math.hypot(1, pitch);
  const across = scaled(side, pitch);
  const rising: Vec3 = scaled(sub(rise, across), share);
  const falling: Vec3 = scaled([rise[0] + across[0], rise[1] + across[1], rise[2] + across[2]], share);
  const cut = clipConvex(faces, rising, (peak - pitch * peakAcross) * share);
  return cut.length === 0 ? cut : clipConvex(cut, falling, (peak + pitch * peakAcross) * share);
}

/** Where the pointed top of a cell has its peak: the directions across and up the wall, and the peak measured along them. Null where it gets none. */
export function pointedRoof(faces: Face[], part: Face[], wallNormal: Vec3, up: Vec3 = UP, pitch = 1) {
  const along = cross(up, wallNormal);
  const run = length(along);
  if (run < 0.25 || faces.length === 0) return null;
  // The cell as seen face on: across the wall (horizontal) and up along the wall. Up is taken along the wall, not
  // straight up: the block reaches through the wall along its normal, and measured straight up a wall leaning inward
  // had its inner end so much lower than its outer one that the roof closed whole cells.
  const side = scaled(along, 1 / run);
  const rise = cross(wallNormal, side);
  const flat = (part.length > 0 ? part : faces).flat().map((p) => [dot(side, p), dot(rise, p)] as const);
  let rightRoof = -Infinity, leftRoof = -Infinity;
  for (const [across, up] of flat) {
    rightRoof = Math.max(rightRoof, up + pitch * across);
    leftRoof = Math.max(leftRoof, up - pitch * across);
  }
  // Where the two touching roof lines meet, and the height of the cell's top there: the peak. A cell's top can sink
  // a little from the outside of a curved wall to its inside, and its height at any one place is highest somewhere
  // between, so the lower of the two ends is taken: then no flat bit is left at the peak on either side of the wall.
  const peakAcross = (rightRoof - leftRoof) / (2 * pitch);
  const depths = (part.length > 0 ? part : faces).flat().map((p) => dot(wallNormal, p));
  const outside = Math.max(...depths), inside = Math.min(...depths);
  let peak = Infinity;
  for (const end of [outside, inside]) {
    const section = flat.filter((_, index) => Math.abs(depths[index] - end) < 1e-6);
    let top = -Infinity;
    for (const [a0, u0] of section) {
      for (const [a1, u1] of section) {
        if (a0 > peakAcross || a1 < peakAcross) continue;
        top = Math.max(top, a1 - a0 < 1e-9 ? Math.max(u0, u1) : u0 + ((peakAcross - a0) / (a1 - a0)) * (u1 - u0));
      }
    }
    if (top > -Infinity) peak = Math.min(peak, top);
  }
  return Number.isFinite(peak) ? { side, rise, peakAcross, peak } : null;
}

function boxFaces(box: Box): Face[] {
  const [x0, y0, z0] = box.min;
  const [x1, y1, z1] = box.max;
  const corner = (x: number, y: number, z: number): Vec3 => [x, y, z];
  return [
    [corner(x0, y0, z0), corner(x0, y1, z0), corner(x1, y1, z0), corner(x1, y0, z0)],
    [corner(x0, y0, z1), corner(x1, y0, z1), corner(x1, y1, z1), corner(x0, y1, z1)],
    [corner(x0, y0, z0), corner(x1, y0, z0), corner(x1, y0, z1), corner(x0, y0, z1)],
    [corner(x0, y1, z0), corner(x0, y1, z1), corner(x1, y1, z1), corner(x1, y1, z0)],
    [corner(x0, y0, z0), corner(x0, y0, z1), corner(x0, y1, z1), corner(x0, y1, z0)],
    [corner(x1, y0, z0), corner(x1, y1, z0), corner(x1, y1, z1), corner(x1, y0, z1)],
  ];
}

export type OpenWallCellOptions = {
  /** Extra keep-out planes `[normal, offset]` for this seed (`dot(normal, x) <= offset`). */
  clipsFor?: (seed: OpenWallSeed) => readonly [Vec3, number][];
  /** Per-seed outward clip distance past `seed.point` along `seed.normal`; omitted leaves the box bound as is. */
  outerReach?: number;
  /**
   * How far a finished block may reach from its seed: `out` past the wall along its normal, `side` along the wall each
   * way. Taken last, after the pointed top, so a block that never reached further is cut as it always was.
   */
  reach?: { out: number; side: number };
  /** Per-seed depth into the body along `-seed.normal`, measured after neighbour and keep-out clips; returns <= 0 to skip. */
  depthAt?: (seed: OpenWallSeed, faces: Face[]) => number;
  /** Print-up direction for `pointedCellTop` at this seed; defaults to world y-up. */
  upFor?: (seed: OpenWallSeed) => Vec3;
  /** How steep the pointed top of this cell is (`pointedCellTop`'s pitch); defaults to 1, 45 degrees seen face on. */
  pitchFor?: (seed: OpenWallSeed, faces: Face[], inWall: Face[]) => number;
  /** Optional filter/visitor on the finished convex polyhedron's faces; return false to drop a tiny or invalid cell. */
  onCell?: (faces: Face[], seed: OpenWallSeed) => boolean;
};

/** A cell's block cut back to what lies within reach of its seed (OpenWallCellOptions.reach). */
function withinReach(faces: Face[], seed: OpenWallSeed, { out, side }: { out: number; side: number }): Face[] {
  const across = cross(Math.abs(seed.normal[1]) < 0.9 ? UP : [1, 0, 0], seed.normal);
  const u = scaled(across, 1 / length(across));
  const v = cross(seed.normal, u);
  const planes: [Vec3, number][] = [[seed.normal, out]];
  // Eight sides along the wall: four let a corner of the square reach 1.4 times as far.
  for (let step = 0; step < 8; step += 1) {
    const angle = (step * Math.PI) / 4, cos = Math.cos(angle), sin = Math.sin(angle);
    planes.push([[u[0] * cos + v[0] * sin, u[1] * cos + v[1] * sin, u[2] * cos + v[2] * sin], side]);
  }
  let kept = faces;
  for (const [normal, distance] of planes) {
    if (kept.length === 0) break;
    kept = clipConvex(kept, normal, dot(normal, seed.point) + distance);
  }
  return kept;
}

/**
 * The corners of each cell's block that is to be cut out: the seed's Voronoi cell, cut back by half the web towards each
 * of its nearest seeds, reaching `depth` into the body below the seed and kept clear of the rim of each open side.
 */
export function openWallCells(
  seeds: readonly OpenWallSeed[],
  settings: ShellOpenWall,
  outer: Box,
  depth: number,
  openSides: readonly ShellSide[] = [],
  options?: OpenWallCellOptions,
): Vec3[][] {
  const reach = settings.cell * 2;
  const bounds: Box = { min: sub(outer.min, [reach, reach, reach]), max: [outer.max[0] + reach, outer.max[1] + reach, outer.max[2] + reach] };
  const rims = openSides.map((side) => openSidePlane(side, outer));
  const cells: Vec3[][] = [];
  // Only seeds nearer than four cells count: a grid of that size hands each seed those of its 27 squares, in the order of
  // the seeds, instead of every seed being measured against every other (Antigravity, 04.12.2026; the same cells).
  const near = settings.cell * 4;
  const placeOf = (point: Vec3) => [Math.floor(point[0] / near), Math.floor(point[1] / near), Math.floor(point[2] / near)];
  const squares = new Map<string, number[]>();
  const places = seeds.map((seed, index) => {
    const place = placeOf(seed.point);
    const key = place.join(",");
    const square = squares.get(key);
    if (square) square.push(index);
    else squares.set(key, [index]);
    return place;
  });
  for (const [index, seed] of seeds.entries()) {
    const [px, py, pz] = places[index];
    const around: number[] = [];
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      const square = squares.get(`${px + dx},${py + dy},${pz + dz}`);
      if (square) around.push(...square);
    }
    around.sort((left, right) => left - right);
    const nearest = around
      .map((other) => seeds[other])
      .filter((other) => other !== seed)
      .map((other) => ({ other, distance: length(sub(other.point, seed.point)) }))
      .filter((entry) => entry.distance > 1e-6 && entry.distance < settings.cell * 4)
      .sort((left, right) => left.distance - right.distance)
      .slice(0, NEIGHBOURS);
    let faces = boxFaces(bounds);
    for (const { other, distance } of nearest) {
      // The bisector of the two seeds, moved half the web towards this seed.
      const normal = scaled(sub(other.point, seed.point), 1 / distance);
      const middle = scaled([seed.point[0] + other.point[0], seed.point[1] + other.point[1], seed.point[2] + other.point[2]], 0.5);
      faces = clipConvex(faces, normal, dot(normal, middle) - settings.web / 2);
      if (faces.length === 0) break;
    }
    if (faces.length === 0) continue;
    if (!options?.depthAt) {
      // Keep 1.219.0's clip order (depth before rims) so hollowed bodies built with shellOpenWall stay bit-identical.
      if (length(seed.normal) > 0.5) faces = clipConvex(faces, scaled(seed.normal, -1), dot(scaled(seed.normal, -1), seed.point) + depth);
      if (faces.length === 0) continue;
    }
    for (const [normal, offset] of rims) {
      if (faces.length === 0) break;
      faces = clipConvex(faces, normal, offset - settings.web);
    }
    if (options?.clipsFor) {
      for (const [normal, offset] of options.clipsFor(seed)) {
        if (faces.length === 0) break;
        faces = clipConvex(faces, normal, offset);
      }
    }
    if (faces.length === 0) continue;
    if (options?.outerReach !== undefined && length(seed.normal) > 0.5) {
      faces = clipConvex(faces, seed.normal, dot(seed.normal, seed.point) + options.outerReach);
      if (faces.length === 0) continue;
    }
    if (options?.depthAt) {
      const cellDepth = options.depthAt(seed, faces);
      if (!(cellDepth > 0)) continue;
      // No deeper than through the wall and a little more, so the far side of a small body stays whole.
      if (length(seed.normal) > 0.5) faces = clipConvex(faces, scaled(seed.normal, -1), dot(scaled(seed.normal, -1), seed.point) + cellDepth);
      if (faces.length === 0) continue;
    }
    if (faces.length > 0 && settings.supportFree && length(seed.normal) > 0.5) {
      // The peak is measured on the part of the block inside the body, not on the part reaching out into the air.
      const inWall = clipConvex(faces, seed.normal, dot(seed.normal, seed.point));
      faces = pointedCellTop(faces, inWall, seed.normal, options?.upFor ? options.upFor(seed) : UP, options?.pitchFor ? options.pitchFor(seed, faces, inWall) : 1);
    }
    if (options?.reach && length(seed.normal) > 0.5) faces = withinReach(faces, seed, options.reach);
    if (faces.length === 0) continue;
    if (options?.onCell && !options.onCell(faces, seed)) continue;
    const corners: Vec3[] = [];
    for (const face of faces) for (const p of face) if (!corners.some((q) => length(sub(p, q)) < 1e-7)) corners.push(p);
    if (corners.length >= 4) cells.push(corners);
  }
  return cells;
}
