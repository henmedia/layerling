/**
 * Roof coverings for model buildings (see surfaceTexture.ts, Discussion #2333): asphalt shingles, wooden shakes,
 * slate, clay pantiles, S-shaped tiles, beaver-tail tiles and a standing-seam metal roof.
 *
 * A roof is laid in courses from the eave up the slope: `v` is the distance up the slope from the eave (mm), `u` the
 * distance along the eave. Every course is `P` mm high (the exposure, what a piece shows of itself) and made of pieces
 * side by side; each piece leans out over the course above it, so its lower edge (the butt) stands out most and its
 * upper end slips under the next course. Where a piece's butt is curved (a beaver tail) or uneven (a shake), the course
 * below shows through under it. The joints between pieces show the course below as well, deeper.
 * A metal roof has no courses: panels run up the slope with raised seams between them.
 *
 * Every value is 0 to 1, 1 the full depth (standing out the most), as the other patterns are.
 */

export const ROOF_KINDS = ["shingles", "shakes", "slate", "tiles", "sTile", "beaver", "metal"] as const;
export type RoofKind = (typeof ROOF_KINDS)[number];

/** An S-shaped tile's profile across, from its left side: down to the hollow's lowest place, up to the roll's top, and part of the way down again to its edge over the next tile. */
const S_TILE_START = 0.3;
const S_TILE_LOW = 0.3;
const S_TILE_TOP = 0.8;
const S_TILE_EDGE = 0.65;
/** The profile's share of the depth; the rest is how far a course stands out over the one below. */
const S_TILE_WAVE = 0.6;
const S_TILE_LEAN = 0.85;

/** The profile of an S-shaped tile at `t` across it, 0 to 1. */
function sTileWave(t: number) {
  const between = (from: number, to: number, share: number) => from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * share));
  if (t < S_TILE_LOW) return between(S_TILE_START, 0, t / S_TILE_LOW);
  if (t < S_TILE_TOP) return between(0, 1, (t - S_TILE_LOW) / (S_TILE_TOP - S_TILE_LOW));
  return between(1, S_TILE_EDGE, (t - S_TILE_TOP) / (1 - S_TILE_TOP));
}

/** Where across an S-shaped tile its profile is cut (see roofTileCuts in surfaceTexture.ts): `steps` places up its roll, the rest as closely. */
export function sTilePlaces(steps: number) {
  const part = (from: number, to: number) => {
    const count = Math.max(2, Math.round((steps * (to - from)) / (S_TILE_TOP - S_TILE_LOW)));
    return Array.from({ length: count }, (_, i) => from + ((to - from) * i) / count);
  };
  return [...part(0, S_TILE_LOW), ...part(S_TILE_LOW, S_TILE_TOP), ...part(S_TILE_TOP, 1)].slice(1);
}

/** The coverings that take a number of pieces of its own for every course of a cone: the others have waves or seams in line up the slope. */
export const ROOF_CONE_KINDS: readonly RoofKind[] = ["shingles", "shakes", "slate", "beaver"];

/**
 * How far along the courses of a cone begin, in their own pieces: course `j` this share times j(j + 1)/2. Going up a cone
 * the number of pieces falls by about as much in every course, so with half a piece along, or any other even step, the
 * joints of all courses came out in one line at some places round it. With a step that grows, the place where the joints
 * of two courses meet is another one for every two; the golden section keeps those places well apart.
 */
const TURN = 0.618034;

/** A cone's radius `v` mm up its slope from the eave: `radius` there, `rise` more for every mm further up (negative towards a tip). */
export type RoofCone = { radius: number; rise: number };

/** How a covering is laid: a piece's width in course heights, how far it leans, how much its butts and widths vary, half a piece along every other course. */
type RoofLay = { width: number; lean: number; widthVary: number; buttVary: number; half: boolean };
const ROOF_LAYS: Record<Exclude<RoofKind, "metal">, RoofLay> = {
  // Asphalt shingles: the tabs of a three-tab strip, twice as wide as they show high, thin.
  shingles: { width: 2, lean: 0.25, widthVary: 0, buttVary: 0, half: true },
  // Wooden shakes: split by hand, of every width, thick at the butt, their butts not quite in line.
  shakes: { width: 1, lean: 0.6, widthVary: 0.35, buttVary: 0.08, half: false },
  // Slate: about as wide as it shows high, thin, each lying a little its own way.
  slate: { width: 1.1, lean: 0.3, widthVary: 0, buttVary: 0, half: true },
  // Clay pantiles: one wave across each, the waves of all courses in line.
  tiles: { width: 1.1, lean: 0.3, widthVary: 0, buttVary: 0, half: false },
  // S-shaped tiles (Discussion #3022): a wide hollow and a narrow roll over the next tile, the rolls in line up the slope.
  sTile: { width: 1, lean: S_TILE_LEAN, widthVary: 0, buttVary: 0, half: false },
  // Beaver-tail tiles: flat, with a round lower end, every other course half a tile along.
  beaver: { width: 0.9, lean: 0.35, widthVary: 0, buttVary: 0, half: true },
};

/** A standing seam's half width, in a panel's width, and at least this many mm. */
const SEAM_SHARE = 0.05;
const SEAM_MIN = 0.25;
/** A metal panel lies this deep under its seams' tops (0 to 1), its two stiffening ribs this much above it. */
const METAL_PANEL = 0.15;
const METAL_RIB = 0.08;

function hash(i: number, j: number, k: number) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** A piece's width, mm: `width` if given, else the covering's own share of the course height (a metal panel's: the spacing). */
export function roofPieceWidth(kind: RoofKind, P: number, width: number) {
  if (width > 0) return width;
  return kind === "metal" ? P : ROOF_LAYS[kind].width * P;
}

/**
 * Round a body: the piece's width fitted so a whole number goes round `around` mm, and that number (0 if not round).
 * Shakes of every width still come out whole, as their joints are moved about each one's place.
 */
export function roofFit(kind: RoofKind, P: number, width: number, around: number | null) {
  const W = roofPieceWidth(kind, P, width);
  if (!around || around <= 0) return { W, count: 0 };
  const count = Math.max(kind === "metal" ? 3 : 4, Math.round(around / W));
  return { W: around / count, count };
}

/**
 * Course `j` of a cone (Discussion #3127): as many pieces as fit where it lies, and their width in the middle of the
 * course. Null where the cone is narrower than one piece within the course: there it stays plain.
 */
export function roofConeCourse(kind: RoofKind, P: number, width: number, cone: RoofCone, j: number) {
  const at = (v: number) => cone.radius + cone.rise * v;
  if (Math.min(at(j * P), at((j + 1) * P)) < roofPieceWidth(kind, P, width) / 2) return null;
  return roofFit(kind, P, width, 2 * Math.PI * at((j + 0.5) * P));
}

/** Piece `i` of a course, its number round a body taken once round. */
function wrap(i: number, count: number) {
  return count ? ((i % count) + count) % count : i;
}

/** How far course `j` begins along: every other one half a piece, shakes anywhere, a cone's each its own way (see TURN). */
function offsetAt(j: number, W: number, lay: RoofLay, seed: number, cone: boolean) {
  if (lay.half && cone) {
    const along = (TURN * j * (j + 1)) / 2;
    return (along - Math.floor(along)) * W;
  }
  if (lay.half) return j % 2 !== 0 ? W / 2 : 0;
  return lay.widthVary > 0 ? hash(j, 7, seed) * W : 0;
}

/** The left joint of piece `i` in course `j`: shakes' moved about their place by up to `widthVary` of a width. */
function jointAt(i: number, j: number, W: number, lay: RoofLay, count: number, seed: number, offset: number) {
  const jitter = lay.widthVary > 0 ? lay.widthVary * (hash(wrap(i, count), j, seed) - 0.5) * W : 0;
  return offset + i * W + jitter;
}

/** The piece at `u` in course `j`: its number, left and right joints. */
function pieceAt(u: number, j: number, W: number, lay: RoofLay, count: number, seed: number, cone: boolean) {
  const offset = offsetAt(j, W, lay, seed, cone);
  let i = Math.floor((u - offset) / W);
  let left = jointAt(i, j, W, lay, count, seed, offset);
  if (u < left) {
    i -= 1;
    left = jointAt(i, j, W, lay, count, seed, offset);
  }
  let right = jointAt(i + 1, j, W, lay, count, seed, offset);
  if (u >= right) {
    i += 1;
    left = right;
    right = jointAt(i + 1, j, W, lay, count, seed, offset);
  }
  return { i, left, right };
}

/** How far a piece's butt lies above its course's line, mm, `t` 0 to 1 across it: a beaver tail's round end, a shake's uneven one. */
function buttAt(kind: RoofKind, t: number, w: number, P: number, lay: RoofLay, key: number, j: number, seed: number) {
  if (kind === "beaver") {
    const r = Math.min(0.45 * P, 0.5 * w);
    const x = 2 * t - 1;
    return r * (1 - Math.sqrt(Math.max(0, 1 - x * x)));
  }
  if (lay.buttVary > 0) return lay.buttVary * P * (hash(key, j, seed + 11) + 0.5 * (hash(key, j, seed + 13) - 0.5) * (2 * t - 1));
  return 0;
}

/** A standing-seam metal roof: panels `W` wide running up the slope, a raised seam between two, two low ribs in each. */
function metalValue(u: number, W: number) {
  const x = u / W - Math.floor(u / W);
  const d = Math.min(x, 1 - x) * W;
  const half = Math.max(SEAM_MIN, SEAM_SHARE * W);
  if (d < half) return 1 - 0.1 * (d / half) ** 4;
  // The seam's flanks drop to the panel over a third of its half width, steep as a fold.
  const flank = 1 - smooth(half, half * 1.35, d);
  const rib = (at: number) => METAL_RIB * Math.exp(-((((x - at) * W) / (0.6 * half)) ** 2));
  return Math.max(METAL_PANEL + rib(1 / 3) + rib(2 / 3), flank);
}

/**
 * The roof at (u, v): `P` a course's height, `W` a piece's width as fitted (see roofFit), `gap` the joint's width, mm.
 * `count`: how many pieces go round a body (0: not round). `cone`: every course has pieces of its own number and width,
 * `courseOf` giving them (see roofConeCourse); `u` is then still measured with `W` and `count`.
 */
export function roofValue(kind: RoofKind, u: number, v: number, P: number, W: number, gap: number, count: number, seed: number, courseOf?: (j: number) => { W: number; count: number } | null) {
  if (kind === "metal") return metalValue(u, W);
  const lay = ROOF_LAYS[kind];
  // Where a cone is too narrow for a piece it lies as deep as the joints show it.
  const plain = 1 - lay.lean - 0.15;
  const round = W * count;
  let j = Math.floor(v / P);
  let y = v - j * P;
  if (courseOf) {
    const course = courseOf(j);
    if (!course) return plain;
    u *= (course.W * course.count) / round;
    ({ W, count } = course);
  }
  let piece = pieceAt(u, j, W, lay, count, seed, Boolean(courseOf));
  let w = piece.right - piece.left;
  let key = wrap(piece.i, count);
  // Under a curved or uneven butt the course below shows, its piece there higher up its own height.
  const butt = buttAt(kind, (u - piece.left) / w, w, P, lay, key, j, seed);
  if (y < butt) {
    j -= 1;
    y += P;
    if (courseOf) {
      const course = courseOf(j);
      if (!course) return plain;
      u *= (course.W * course.count) / (W * count);
      ({ W, count } = course);
    }
    piece = pieceAt(u, j, W, lay, count, seed, Boolean(courseOf));
    w = piece.right - piece.left;
    key = wrap(piece.i, count);
  }
  const t = (u - piece.left) / w;
  // The piece leans out from the course above it down to its butt, the full depth there.
  let h = 1 - lay.lean * (y / P);
  if (kind === "tiles") {
    // A pantile's wave: low at its sides, where it laps over the next tile, high in its middle.
    const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * t);
    h = 0.35 * h + 0.65 * wave;
  } else if (kind === "sTile") {
    h = (1 - S_TILE_WAVE) * h + S_TILE_WAVE * sTileWave(t);
  } else if (kind === "shakes") {
    // Each shake its own thickness, with the split grain running up it.
    h *= 0.82 + 0.18 * hash(key, j, seed + 3);
    const grain = Math.sin(2 * Math.PI * (t * (3 + 3 * hash(key, j, seed + 5)) + hash(key, j, seed + 9)));
    h -= 0.08 * smooth(0.4, 1, grain);
  } else if (kind === "slate") {
    // Each slate a little thicker or thinner, and tilted to one side.
    h *= 0.88 + 0.12 * hash(key, j, seed + 3);
    h += 0.08 * (hash(key, j, seed + 5) - 0.5) * (2 * t - 1);
  }
  // In a joint the course below shows, near its top end.
  if (kind !== "tiles" && kind !== "sTile" && gap > 0 && Math.min(u - piece.left, piece.right - u) < gap / 2) h = 1 - lay.lean * ((y + P) / P) - 0.15;
  return Math.min(1, Math.max(0, h));
}
