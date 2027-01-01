/**
 * Tufted upholstery as a surface texture: cushions pulled down along seams and at the points where the seams meet, where
 * a button may sit - a chesterfield sofa, a quilted bag, a puffer jacket. Seen as a height over the surface, 0 (the seam's
 * floor at a button) to 1 (a cushion's top); surfaceTexture.ts lays it on a body and decides which way it goes.
 *
 * A tufting is a lattice: `W` across from button to button in a row, `H` up. Every style says how far a place lies from
 * the seams of its lattice and where the nearest button is (see locate); everything else - how plump the cushion is, what
 * the seam looks like, the folds, the button, what its face is made of - is the same for all of them.
 *
 * Millimetres in the pattern's plane: u to the right, v up.
 */

import type { TuftBall, TuftBallKind } from "@/lib/surfaceTextureTuftedBall";

/**
 * How the cushions lie: diamonds (chesterfield), squares, rows of cushions set off by half a cushion, hexagons, upright
 * channels, and level rolls with faint upright seams and gathers along the rolls' seams (a puffer jacket).
 */
export const TUFT_STYLES = ["diamond", "square", "offset", "hexagon", "channels", "puffer"] as const;
export type TuftStyle = (typeof TUFT_STYLES)[number];
/** The seam: a plain crease, a flat groove, a cord sewn in (piping) or a row of stitches. */
export const TUFT_SEAMS = ["crease", "flat", "cord", "stitched"] as const;
export type TuftSeam = (typeof TUFT_SEAMS)[number];
/** The button: none, a half ball, a flat disc with a rounded edge, a disc with a raised rim, a cut stone, a square stud. */
export const TUFT_BUTTONS = ["none", "round", "flat", "ring", "faceted", "square"] as const;
export type TuftButton = (typeof TUFT_BUTTONS)[number];
/** What the cushions are covered with. */
export const TUFT_SURFACES = ["smooth", "leather", "linen", "grooves", "knurl", "honeycomb", "dots"] as const;
export type TuftSurface = (typeof TUFT_SURFACES)[number];
/** What a button's face is made of: as the cushions, or rings round its middle, four holes to sew it on, or an image. */
export const TUFT_BUTTON_SURFACES = [...TUFT_SURFACES, "rings", "holes", "image"] as const;
export type TuftButtonSurface = (typeof TUFT_BUTTON_SURFACES)[number];

export type TuftSettings = {
  tuftStyle: TuftStyle;
  /** Diamonds: how far the seams bend, 0 (straight) to 1 (they leave each button upright, in an S to the next). */
  tuftCurve: number;
  /** How plump the cushions are, 0 (a soft swell) to 1 (full almost up to the seam). */
  tuftPuff: number;
  tuftSeam: TuftSeam;
  /** The seam's width, mm (a crease has none). */
  tuftSeamWidth: number;
  /** How deep the seams lie between two buttons, 0 (only the buttons pull the cushions down) to 1 (as deep as at a button). */
  tuftSeamDepth: number;
  /** Folds running out from the buttons (a puffer: gathers along its seams), 0 (none) to 1. */
  tuftFolds: number;
  tuftSurface: TuftSurface;
  tuftSurfaceSize: number;
  tuftSurfaceDepth: number;
  tuftButton: TuftButton;
  /** Across the button, mm. */
  tuftButtonSize: number;
  /** How high the button stands, as a share of the depth. */
  tuftButtonHeight: number;
  tuftButtonSurface: TuftButtonSurface;
  tuftButtonSurfaceSize: number;
  tuftButtonSurfaceDepth: number;
  depth: number;
  seed: number;
};

/** A cushion's height for its width where none is set. */
export const TUFT_RATIO: Record<TuftStyle, number> = { diamond: 1.2, square: 1, offset: 0.6, hexagon: Math.sqrt(3) / 2, channels: 2, puffer: 1 };

/** Where a cushion's middle lies in the lattice, in shares of its width and height. */
export const TUFT_MIDDLE: Record<TuftStyle, [number, number]> = { diamond: [0.5, 0], square: [0.5, 0.5], offset: [0.5, 0.5], hexagon: [0, 0], channels: [0.5, 0.5], puffer: [0.5, 0.5] };

/** From where to where a tufting reaches along u and v, mm; null: no end there (round a body). */
export type TuftRange = [number, number] | null;

/** A button takes at most this share of the way to where the next one's reach begins. */
const BUTTON_MOST = 0.85;
/** A puffer's upright seams are this deep beside its level ones. */
const PUFFER_UPRIGHT = 0.35;
/** A square stud's corners lie this much further out than its sides. */
const SQUARE_OUT = Math.SQRT2;
/** The facets of a cut stone: eight sides, its table this share of its radius. */
const TABLE = 0.45;
/** The image takes this share of a button's width, so its corners stay on it. */
const IMAGE_SHARE = 0.8;
/** Stitches: one is this many seam widths long, with its gap to the next. */
const STITCH_PITCH = 3.4;
const STITCH_SHARE = 0.72;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Distance to the nearest whole number. */
const off = (x: number) => Math.abs(x - Math.round(x));

function hash(i: number, j: number, k: number) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

/**
 * So close to a seam's line, a button's rim or the tufting's end, mm, a point still lies on it: they rise so steeply that a
 * point of the mesh a hair beside them stood up in a splinter.
 */
const SLACK = 0.03;

/** How a cushion rises from its seam (x = 0) to its middle (x = 1). */
function swell(x: number, puff: number) {
  const t = 1 - clamp01(x);
  return Math.pow(1 - t * t, 1.1 - 0.75 * puff);
}

/**
 * A place in the lattice: for up to two families of seams the distance to the nearest (mm), half the way to the next, how
 * far along that seam the nearest button lies, the seam's length from button to button and how much of it is sewn (a
 * puffer's upright seams are faint, and carry no cord or stitches); and the nearest button.
 */
type Place = {
  seams: number;
  away: Float64Array;
  half: Float64Array;
  along: Float64Array;
  length: Float64Array;
  share: Float64Array;
  /** From the nearest button, mm, its number across and up, how far its reach goes, and where in it the place lies (1: its border). */
  du: number;
  dv: number;
  i: number;
  j: number;
  reach: number;
  within: number;
  /** The cushion's middle (on a ball only, and for hexagons), and how large the lattice is there (see TuftBall.size). */
  mu: number;
  mv: number;
  size: number;
};
const PLACE: Place = { mu: 0, mv: 0, size: 1, seams: 0, away: new Float64Array(2), half: new Float64Array(2), along: new Float64Array(2), length: new Float64Array(2), share: new Float64Array(2), du: 0, dv: 0, i: 0, j: 0, reach: 1, within: 0 };

function seam(k: number, away: number, half: number, along: number, length: number, share = 1) {
  PLACE.away[k] = away;
  PLACE.half[k] = half;
  PLACE.along[k] = along;
  PLACE.length[k] = length;
  PLACE.share[k] = share;
  PLACE.seams = k + 1;
}

function button(u: number, v: number, x: number, y: number, W: number, H: number, reach: number, within: number) {
  PLACE.du = u - x * W;
  PLACE.dv = v - y * H;
  // Counted in halves: every style's buttons lie on whole or half steps.
  PLACE.i = Math.round(2 * x);
  PLACE.j = Math.round(2 * y);
  PLACE.reach = reach;
  PLACE.within = within;
}

/** How far a diamond's bent seam lies beside the straight one at `y`, in shares of the width. */
const bend = (curve: number, y: number) => (curve > 0 ? (-0.95 * curve * Math.sin(4 * Math.PI * y)) / (4 * Math.PI) : 0);

function locate(u: number, v: number, W: number, H: number, style: TuftStyle, curve: number) {
  const x = u / W, y = v / H;
  switch (style) {
    case "diamond": {
      // Two families of seams: x + y and x - y whole; a button where both are.
      const c = bend(curve, y);
      const a = x + y + c, b = x - y - c;
      const da = off(a), db = off(b);
      const slope = Math.hypot(1 / W, (1 - 0.95 * curve * Math.cos(4 * Math.PI * y)) / H);
      const length = Math.hypot(W, H) / 2;
      seam(0, da / slope, 0.5 / slope, db * length, length);
      seam(1, db / slope, 0.5 / slope, da * length, length);
      const ra = Math.round(a), rb = Math.round(b);
      button(u, v, (ra + rb) / 2, (ra - rb) / 2, W, H, 0.5 / Math.hypot(1 / W, 1 / H), 2 * Math.max(da, db));
      break;
    }
    case "offset": {
      const dy = off(y), dx = off(x + (Math.floor(y) & 1) * 0.5), d2 = off(2 * x);
      // Above and below a level seam the upright ones stand half a cushion apart: a button at each.
      seam(0, dy * H, H / 2, (d2 * W) / 2, W / 2);
      seam(1, dx * W, W / 2, dy * H, H);
      button(u, v, Math.round(2 * x) / 2, Math.round(y), W, H, Math.min(W / 4, H / 2), 2 * Math.max(d2, dy));
      break;
    }
    case "hexagon": {
      // Rows H apart, a corner up; the lattice stretched to a regular one. Its buttons sit on the corners.
      const scale = (TUFT_RATIO.hexagon * W) / H;
      const t = v * scale, rowH = TUFT_RATIO.hexagon * W, side = W / Math.sqrt(3);
      let row = Math.round(t / rowH), cx = 0, best = Infinity;
      for (const r of [row - 1, row, row + 1]) {
        const shift = (r & 1) * 0.5;
        const px = (Math.round(u / W - shift) + shift) * W;
        const d = (u - px) ** 2 + (t - r * rowH) ** 2;
        if (d < best) [best, row, cx] = [d, r, px];
      }
      const ou = u - cx, ov = t - row * rowH;
      PLACE.mu = cx;
      PLACE.mv = (row * rowH) / scale;
      const hex = Math.max(Math.abs(ou), Math.abs(ou * 0.5 + (ov * Math.sqrt(3)) / 2), Math.abs(-ou * 0.5 + (ov * Math.sqrt(3)) / 2));
      // The corner nearest in this hexagon: its top or bottom one, or one of the four beside them.
      const upright = Math.abs(ov) * 2 > Math.abs(ou) * Math.sqrt(3) + side;
      const ku = upright ? 0 : (Math.sign(ou) || 1) * (W / 2), kv = (Math.sign(ov) || 1) * (upright ? side : side / 2);
      const corner = Math.hypot(ou - ku, ov - kv), away = Math.max(0, W / 2 - hex);
      seam(0, away, W / 2, Math.min(side / 2, Math.sqrt(Math.max(0, corner * corner - away * away))), side);
      PLACE.du = ou - ku;
      PLACE.dv = (ov - kv) / scale;
      PLACE.i = Math.round((2 * (cx + ku)) / W);
      PLACE.j = Math.round((6 * (row * rowH + kv)) / (rowH * 2));
      PLACE.reach = (side / 2) * Math.min(1, 1 / scale);
      PLACE.within = clamp01(corner / (side / 2));
      break;
    }
    default: {
      const dx = off(x), dy = off(y);
      if (style === "puffer") {
        seam(0, dy * H, H / 2, dx * W, W);
        seam(1, dx * W, W / 2, dy * H, H, PUFFER_UPRIGHT);
      } else {
        seam(0, dx * W, W / 2, dy * H, H);
        if (style === "square") seam(1, dy * H, H / 2, dx * W, W);
      }
      button(u, v, Math.round(x), Math.round(y), W, H, Math.min(W, H) / 2, 2 * Math.max(dx, dy));
    }
  }
}

/** Half a button across, mm, as it fits between its neighbours. */
function buttonRadius(s: TuftSettings, reach: number) {
  return s.tuftButton === "none" ? 0 : Math.min(s.tuftButtonSize / 2, (BUTTON_MOST * reach) / (s.tuftButton === "square" ? SQUARE_OUT : 1));
}

/** How far beside a button it draws the cushions down, mm. */
function buttonPull(R: number, reach: number) {
  return Math.min(reach - R, Math.max(0.8 * R, 0.15 * reach));
}

/** How far from a button's middle a place lies, its rim at 1: round, eight-sided for a cut stone, square for a stud. */
function buttonShare(du: number, dv: number, R: number, form: TuftButton) {
  const a = Math.abs(du), b = Math.abs(dv);
  if (form === "square") return Math.max(a, b) / R;
  if (form === "faceted") return Math.max(a, b, (a + b) * Math.SQRT1_2) / R;
  return Math.hypot(a, b) / R;
}

/** How far outside a button's rim a place lies, mm (negative: inside). Round a stud's corners the lines of one distance are arcs: in squares they drew a crease out of each. */
function buttonAway(du: number, dv: number, R: number, form: TuftButton) {
  const inside = (buttonShare(du, dv, R, form) - 1) * R;
  return form === "square" && inside > 0 ? Math.hypot(Math.max(0, Math.abs(du) - R), Math.max(0, Math.abs(dv) - R)) : inside;
}

/** How much of a half round a rounded button is (1: all of it). */
const ROUNDED = 0.93;

/** A button's height over its floor, 0 to 1, at `t` from its middle to its rim. */
function buttonProfile(t: number, form: TuftButton) {
  // Nearly a half round: it meets the rim steeply, not upright, or a point a hair beside the rim stood up as a tooth.
  const rounded = (from: number) => (t <= from ? 1 : (Math.sqrt(1 - ROUNDED * ((t - from) / (1 - from)) ** 2) - Math.sqrt(1 - ROUNDED)) / (1 - Math.sqrt(1 - ROUNDED)));
  if (form === "round") return rounded(0);
  if (form === "ring") {
    const dip = clamp01((t - 0.48) / 0.2);
    return t < 0.74 ? 0.55 + 0.45 * dip * dip * (3 - 2 * dip) : rounded(0.74);
  }
  if (form === "faceted") return clamp01((1 - t) / (1 - TABLE));
  if (form === "square") return rounded(0.55);
  return rounded(0.7);
}

/** The middle of an irregular cell near (x, y) of a grid of cells of 1: which, and where. `around`: cells until the grid repeats across. */
function grainEdge(x: number, y: number, around: number, seed: number) {
  const gx = Math.floor(x), gy = Math.floor(y);
  let d1 = Infinity, x1 = 0, y1 = 0, near = 0;
  const px = GRAIN_X, py = GRAIN_Y;
  for (let j = -1, k = 0; j <= 1; j += 1) {
    for (let i = -1; i <= 1; i += 1, k += 1) {
      const c = gx + i, r = gy + j;
      const key = around > 0 ? ((c % around) + around) % around : c;
      px[k] = c + 0.15 + 0.7 * hash(key, r, seed) - x;
      py[k] = r + 0.15 + 0.7 * hash(key, r, seed + 7919) - y;
      const d = px[k] * px[k] + py[k] * py[k];
      if (d < d1) [d1, x1, y1, near] = [d, px[k], py[k], k];
    }
  }
  let edge = 1;
  for (let k = 0; k < 9; k += 1) {
    if (k === near) continue;
    const dx = px[k] - x1, dy = py[k] - y1;
    edge = Math.min(edge, (px[k] * px[k] + py[k] * py[k] - d1) / (2 * Math.hypot(dx, dy) || 1));
  }
  return edge;
}
const GRAIN_X = new Float64Array(9), GRAIN_Y = new Float64Array(9);

/**
 * What a cushion or a button's face is covered with at (x, y), in its own sizes: 1 on top, 0 at its deepest. `around`:
 * how many go round a body, so it closes at the seam (0: it does not go round).
 */
function cover(kind: TuftButtonSurface, x: number, y: number, around: number, seed: number) {
  const wave = (t: number) => 0.5 + 0.5 * Math.cos(2 * Math.PI * t);
  switch (kind) {
    case "leather":
      return clamp01(grainEdge(x, y, around, seed) / 0.22);
    case "linen": {
      const fx = x - Math.floor(x), fy = y - Math.floor(y);
      const sx = Math.sin(Math.PI * fx), sy = Math.sin(Math.PI * fy);
      return (Math.floor(x) + Math.floor(y)) & 1 ? sx * (0.55 + 0.45 * sy) : sy * (0.55 + 0.45 * sx);
    }
    case "grooves":
      return wave(x);
    case "knurl":
      return Math.min(1, 2 * Math.min(off(x + y), off(x - y)) * 1.15);
    case "honeycomb": {
      const r = Math.sqrt(3) / 2;
      let hex = 1;
      for (const row of [Math.floor(y / r), Math.floor(y / r) + 1]) {
        const ox = Math.abs(off(x - (row & 1) * 0.5)), oy = Math.abs(y - row * r);
        hex = Math.min(hex, Math.max(ox, ox * 0.5 + oy * r));
      }
      return clamp01((0.5 - hex) / 0.16);
    }
    case "dots": {
      const t = Math.hypot(off(x), off(y)) / 0.38;
      return t >= 1 ? 0 : Math.sqrt(1 - t * t);
    }
    default:
      return 1;
  }
}

/** Folds round a button at the angle `phi`, 0 to 1 (1: deepest): a few of uneven width, each button its own. */
function foldsRound(phi: number, i: number, j: number, seed: number) {
  const a = 2 * Math.PI * hash(i, j, seed), b = 2 * Math.PI * hash(i, j, seed + 101);
  const t = 0.5 + 0.28 * Math.cos(7 * phi + a) + 0.22 * Math.cos(11 * phi + b);
  return t * t;
}

/** Gathers along a puffer's seam at `x` cushions along it: as foldsRound, closing round a body with every whole cushion. */
function gathers(x: number, H: number, W: number, side: number, seed: number) {
  const n = Math.max(2, Math.round((3 * W) / H));
  const a = 2 * Math.PI * hash(side, 3, seed), b = 2 * Math.PI * hash(side, 5, seed), c = 2 * Math.PI * hash(side, 7, seed);
  const t = 0.5 + 0.22 * Math.cos(2 * Math.PI * n * x + a) + 0.16 * Math.cos(2 * Math.PI * (n + 1) * x + b) + 0.12 * Math.cos(2 * Math.PI * (2 * n + 1) * x + c);
  return t * t;
}

/**
 * What changes over a body, for the point asked about. `mirror`: seen from behind, u runs to the left (an image would come
 * out mirrored). `squeeze`: round a body that narrows (a lampshade, a dome), how long u is there for what it is on
 * average: a button stays round where the cushions get narrow, and towards a tip the tufting runs out. `edge`: on a face
 * of any outline how far inside it a place lies, mm (null: only the ranges end it).
 */
export type TuftPoint = { mirror: boolean; squeeze: number; edge: ((u: number, v: number) => number) | null };

/** What tuftedHeight needs of a place besides the settings. */
export type TuftFrame = {
  W: number;
  H: number;
  /** Where the lattice's (0, 0) lies. */
  u0: number;
  v0: number;
  /** How many cushions go round a body, 0 on a flat face. */
  around: number;
  /** Where the tufting ends across and up: a frame stays plain beyond, at `rest` (see tuftedHeight). */
  rangeU: TuftRange;
  rangeV: TuftRange;
  /** How far outside its range the floor at the tufting's end rises to the plain frame, mm. */
  wall: number;
  /** What changes from point to point, set before the height is asked for: see TuftPoint. */
  point: TuftPoint;
  /** Round a body that narrows: TuftPoint.squeeze as it is all round at the height `v`; null where it stays as wide. */
  narrow: ((v: number) => number) | null;
  /** An image for the buttons: its grey value at a share of its width and height, and how high it is for its width. */
  image: ((tu: number, tv: number) => number) | null;
  imageRatio: number;
  /** Laid evenly on a body like a ball: the chart of its this is the lattice of (see surfaceTextureTuftedBall.ts). */
  ball: { on: TuftBall; chart: number } | null;
};

/** Styles whose lattice has no seam along the ends of what it covers: there the cushions are drawn down to one. */
const ENDS_U: readonly TuftStyle[] = ["diamond", "offset", "hexagon", "puffer"];
const ENDS_V: readonly TuftStyle[] = ["diamond", "hexagon", "channels"];

/** How far inside a range a place lies, mm (negative: beyond its end). */
function inside(at: number, range: TuftRange) {
  return range ? Math.min(at - range[0], range[1] - at) : Infinity;
}

/** The plain frame's wall where nothing is sunk into the body, mm (see TuftFrame.wall). */
export const TUFT_FRAME_WALL = 0.4;

/** Where a body narrows to these shares of its mean width the tufting begins to run out, and is gone. */
const SQUEEZE_FULL = 0.5;
const SQUEEZE_NONE = 0.12;

/** Find a place of a frame in its lattice (see Place), its nearest button as large as it is there. */
function find(u: number, v: number, s: TuftSettings, f: TuftFrame) {
  locate(u - f.u0, v - f.v0, f.W, f.H, s.tuftStyle, s.tuftCurve);
  PLACE.size = 1;
  if (f.ball) {
    findOnBall(u, v, s, f, f.ball.on, f.ball.chart);
    return;
  }
  const { squeeze } = f.point;
  if (squeeze !== 1) {
    PLACE.du *= squeeze;
    PLACE.reach *= Math.min(1, squeeze);
  }
}

/**
 * The place just found on a ball: as large as it is there, and from its button as the button lies, so that is round and the
 * same from every chart. All buttons fit on the smallest cushion and come out as large.
 */
function findOnBall(u: number, v: number, s: TuftSettings, f: TuftFrame, ball: TuftBall, chart: number) {
  const { W, H } = f;
  PLACE.size = ball.size();
  for (let k = 0; k < PLACE.seams; k += 1) {
    PLACE.away[k] *= PLACE.size;
    PLACE.half[k] *= PLACE.size;
  }
  const x = (u - f.u0) / W, y = (v - f.v0) / H;
  if (s.tuftStyle === "diamond") {
    const a = Math.floor(x + y) + 0.5, b = Math.floor(x - y) + 0.5;
    PLACE.mu = ((a + b) / 2) * W;
    PLACE.mv = ((a - b) / 2) * H;
  } else if (s.tuftStyle !== "hexagon") {
    PLACE.mu = (Math.floor(x) + 0.5) * W;
    PLACE.mv = (Math.floor(y) + 0.5) * H;
  }
  BUTTON_AT[0] = u - PLACE.du;
  BUTTON_AT[1] = v - PLACE.dv;
  const from = ball.from(chart, BUTTON_AT[0], BUTTON_AT[1]);
  PLACE.du = from.du;
  PLACE.dv = from.dv;
  PLACE.i = from.i;
  PLACE.j = from.j;
  PLACE.reach *= ball.least;
}
/** Where the nearest button lies in the lattice of a ball's chart. */
const BUTTON_AT = new Float64Array(2);

/** How far inside the tufting a place lies, mm (see inside and TuftPoint.edge). */
function within(u: number, v: number, f: TuftFrame) {
  if (f.ball) return f.ball.on.within();
  return Math.min(inside(u, f.rangeU), inside(v, f.rangeV), f.point.edge ? f.point.edge(u, v) : Infinity);
}

/**
 * Whether the button nearest to (u, v), just found, lies whole within what the tufting covers. Where that runs out towards a
 * tip there is none: it would be left as an empty ring.
 */
function buttonWhole(u: number, v: number, R: number, f: TuftFrame) {
  if (f.ball) return f.ball.on.withinAt(f.ball.chart, BUTTON_AT[0], BUTTON_AT[1]) >= R - 1e-6;
  if (f.narrow && f.narrow(v - PLACE.dv) < SQUEEZE_FULL) return false;
  return within(u - PLACE.du / f.point.squeeze, v - PLACE.dv, f) >= R - 1e-6;
}

/** The height of a button at the place found, or -1 outside it. */
function buttonHeight(s: TuftSettings, f: TuftFrame, R: number, t: number) {
  const p = PLACE;
  const top = s.tuftButtonHeight * buttonProfile(t, s.tuftButton);
  const kind = s.tuftButtonSurface;
  if (kind === "smooth") return top;
  let value: number;
  const du = f.point.mirror ? -p.du : p.du;
  if (kind === "image") {
    if (!f.image) return top;
    // The whole image on the button, its longer side across IMAGE_SHARE of it.
    const width = 2 * R * IMAGE_SHARE * Math.min(1, 1 / f.imageRatio);
    const tu = du / width + 0.5, tv = p.dv / (width * f.imageRatio) + 0.5;
    value = tu < 0 || tu > 1 || tv < 0 || tv > 1 ? f.image(tu < 0.5 ? 0 : 1, tv < 0.5 ? 0 : 1) : f.image(tu, tv);
  } else if (kind === "holes") {
    const hole = Math.hypot(Math.abs(du) - 0.27 * R, Math.abs(p.dv) - 0.27 * R) / (0.17 * R);
    value = clamp01((hole - 0.65) / 0.35);
  } else if (kind === "rings") {
    value = 0.5 + 0.5 * Math.cos((2 * Math.PI * Math.hypot(du, p.dv)) / s.tuftButtonSurfaceSize);
  } else value = cover(kind, du / s.tuftButtonSurfaceSize, p.dv / s.tuftButtonSurfaceSize, 0, s.seed);
  // Towards the rim it runs out, so the button keeps its outline.
  const sunk = Math.min(1, s.tuftButtonSurfaceDepth / s.depth) * (1 - value) * clamp01((1 - t) / 0.15);
  return Math.max(0, top - sunk);
}

/**
 * The height of a tufting at (u, v), 0 to 1. `rest`: how high the plain surface beside it lies (0 when the cushions stand
 * out of the body, 1 when the seams are cut in, a half both ways).
 */
export function tuftedHeight(u: number, v: number, s: TuftSettings, f: TuftFrame, rest: number) {
  const gone = clamp01((f.point.squeeze - SQUEEZE_NONE) / (SQUEEZE_FULL - SQUEEZE_NONE));
  if (gone === 0) return rest;
  const height = cushionHeight(u, v, s, f, rest);
  return gone === 1 ? height : rest + (height - rest) * gone * gone * (3 - 2 * gone);
}

function cushionHeight(u: number, v: number, s: TuftSettings, f: TuftFrame, rest: number) {
  const { W, H } = f;
  const inU = inside(u, f.rangeU), inV = inside(v, f.rangeV), inEdge = f.ball ? f.ball.on.within() : f.point.edge ? f.point.edge(u, v) : Infinity;
  const inner = Math.min(inU, inV, inEdge);
  if (inner <= 0) return rest * clamp01(-inner / f.wall);
  const x = u - f.u0, y = v - f.v0;
  find(u, v, s, f);
  const p = PLACE;
  const R = buttonRadius(s, p.reach);
  const hasButton = R > 0 && buttonWhole(u, v, R, f);
  const t = hasButton ? buttonShare(p.du, p.dv, R, s.tuftButton) : Infinity;
  if (t < 1) return (1 - t) * R < SLACK ? 0 : buttonHeight(s, f, R, t);

  // The cushion between its seams, and how high the nearest seam's floor lies here.
  const smallest = p.seams > 1 ? Math.min(p.half[0], p.half[1]) : p.half[0];
  const r = s.tuftSeam === "crease" ? 0 : Math.min(s.tuftSeamWidth / 2, 0.45 * smallest);
  let cushion = 1, floor = 0;
  for (let k = 0; k < p.seams; k += 1) {
    const beside = p.share[k] < 1 ? 0 : r;
    const rise = swell((p.away[k] - beside - SLACK) / (p.half[k] - beside - SLACK), s.tuftPuff);
    cushion *= 1 - p.share[k] * (1 - rise);
    floor = Math.max(floor, swell((2 * p.along[k]) / p.length[k], 0.4));
  }
  floor *= 1 - s.tuftSeamDepth;
  let height = floor + (1 - floor) * cushion;

  if (s.tuftFolds > 0) {
    const puffer = s.tuftStyle === "puffer";
    const w = puffer ? (2 * p.away[0]) / H : p.within;
    if (w > 0 && w < 1) {
      const across = f.around > 0 ? ((p.i % (2 * f.around)) + 2 * f.around) % (2 * f.around) : p.i;
      const fold = puffer ? gathers(x / W, H, W, Math.floor((2 * y) / H), s.seed) : foldsRound(Math.atan2(p.dv, p.du), across, p.j, s.seed);
      // Gathers run out towards the roll's middle sooner than a button's folds do.
      height *= 1 - 0.55 * s.tuftFolds * fold * (puffer ? 9.48 * w * (1 - w) ** 3 : 6.75 * w * (1 - w) ** 2);
    }
  }

  // What is sewn along the seams.
  let sewn = false;
  if (r > 0 && s.tuftSeam !== "flat") {
    const thick = Math.min(0.6, (s.tuftSeam === "cord" ? r : 0.7 * r) / s.depth);
    for (let k = 0; k < p.seams; k += 1) {
      if (p.share[k] < 1 || p.away[k] >= r) continue;
      let round = 1 - (p.away[k] / r) ** 2;
      if (s.tuftSeam === "stitched") {
        // A whole number of stitches from button to button, the same from either side.
        const count = Math.max(1, Math.round(p.length[k] / (STITCH_PITCH * 2 * Math.min(s.tuftSeamWidth / 2, (0.45 * smallest) / p.size))));
        const at = (p.along[k] * count) / p.length[k] - 0.5;
        round -= (off(at) / (STITCH_SHARE / 2)) ** 2;
      }
      if (round > 0) {
        height = Math.max(height, floor + thick * Math.sqrt(round));
        sewn = true;
      }
    }
  }

  // The button draws the cushions down to its foot.
  if (hasButton) {
    const pull = buttonPull(R, p.reach);
    const near = 1 - clamp01((buttonAway(p.du, p.dv, R, s.tuftButton) - SLACK) / pull);
    height *= 1 - near * near;
  }
  // So does the end of the tufting, where no seam of its own runs along it.
  const end = Math.min(ENDS_U.includes(s.tuftStyle) ? inU / (W / 4) : 1, ENDS_V.includes(s.tuftStyle) ? inV / (Math.min(W, H) / 4) : 1, inEdge / (Math.min(W, H) / 4));
  if (end < 1) height *= swell(end - (4 * SLACK) / Math.min(W, H), s.tuftPuff);

  if (s.tuftSurface !== "smooth") {
    // A whole number to a cushion (an even one for linen, whose threads go over and under in turn).
    const fit = (length: number) => Math.max(2, 2 * Math.round(length / (2 * s.tuftSurfaceSize)));
    const nx = fit(W);
    const sunk = Math.min(0.6, s.tuftSurfaceDepth / s.depth);
    let value: number;
    if (f.ball) {
      // Each cushion is covered from its own middle: the lattice's charts turn and mirror it.
      const from = f.ball.on.from(f.ball.chart, p.mu + f.u0, p.mv + f.v0);
      value = cover(s.tuftSurface, from.du / s.tuftSurfaceSize + 2 * (from.i % 64), from.dv / s.tuftSurfaceSize + 2 * (from.j % 64), 0, s.seed);
    } else value = cover(s.tuftSurface, (x / W) * nx, (y / W) * nx, f.around * nx, s.seed);
    // It runs out towards a seam, so that stays one clean line, and what is sewn on it has no cover.
    if (!sewn) height -= sunk * (1 - value) * clamp01((height - floor) / (2 * sunk));
  }
  return clamp01(height);
}

/** How far inside a button's rim a point still counts as on the rim, mm: cut into the triangles the rim is a hair off its curve. */
const RIM_SLACK = 0.04;

/** Whether (u, v) lies on a button, inside its rim (the rim is the cushions' too): what is the buttons' when they are a part of their own. */
export function onTuftButton(u: number, v: number, s: TuftSettings, f: TuftFrame) {
  return tuftButtonAway(u, v, s, f) < -RIM_SLACK;
}

/** How far (u, v) lies outside the nearest button's rim, mm (negative: inside it); Infinity where there is none. */
export function tuftButtonAway(u: number, v: number, s: TuftSettings, f: TuftFrame) {
  if (within(u, v, f) <= 0) return Infinity;
  find(u, v, s, f);
  const R = buttonRadius(s, PLACE.reach);
  if (R <= 0 || !buttonWhole(u, v, R, f)) return Infinity;
  return buttonAway(PLACE.du, PLACE.dv, R, s.tuftButton);
}

/** Half a button across, how far beside it the cushions are drawn down, and half a sewn seam across, as they come out, mm (0: none). */
export function tuftSizes(s: TuftSettings, f: Pick<TuftFrame, "W" | "H" | "ball">) {
  locate(0, 0, f.W, f.H, s.tuftStyle, s.tuftCurve);
  const smallest = PLACE.seams > 1 ? Math.min(PLACE.half[0], PLACE.half[1]) : PLACE.half[0];
  const least = f.ball?.on.least ?? 1;
  PLACE.reach *= least;
  const button = buttonRadius(s, PLACE.reach);
  return { button, pull: button > 0 ? buttonPull(button, PLACE.reach) : 0, seam: s.tuftSeam === "crease" ? 0 : Math.min(s.tuftSeamWidth / 2, 0.45 * smallest * least) };
}

/** How many families of seams a style's mesh is cut along (see tuftSeamAway). */
export const TUFT_FAMILIES: Record<TuftStyle, number> = { diamond: 2, square: 2, offset: 2, hexagon: 3, channels: 1, puffer: 2 };

/**
 * How far (u, v) lies beside the nearest seam of family `k`, mm, with a sign for its side: the mesh is cut along 0, so a
 * seam's bottom is a line of points and not the grid's zigzag. The lines run on where the seam itself ends (between the
 * rows of set-off cushions, through a hexagon's middle): a cut there changes nothing.
 */
export function tuftSeamAway(u: number, v: number, k: number, s: TuftSettings, f: TuftFrame) {
  return seamAway(u, v, k, s, f) * (f.ball ? f.ball.on.size() : 1);
}

function seamAway(u: number, v: number, k: number, s: TuftSettings, f: TuftFrame) {
  const { W, H } = f;
  const x = (u - f.u0) / W, y = (v - f.v0) / H;
  const signed = (a: number) => a - Math.round(a);
  switch (s.tuftStyle) {
    case "diamond": {
      const c = bend(s.tuftCurve, y);
      const slope = Math.hypot(1 / W, (1 - 0.95 * s.tuftCurve * Math.cos(4 * Math.PI * y)) / H);
      return signed(k === 0 ? x + y + c : x - y - c) / slope;
    }
    case "offset":
      return k === 0 ? signed(y) * H : (signed(2 * x) * W) / 2;
    case "hexagon": {
      // Lines half a width apart in three directions, in the lattice stretched to a regular one.
      const t = y * TUFT_RATIO.hexagon * W;
      const across = k === 0 ? x * W : (k === 1 ? 0.5 : -0.5) * x * W + (Math.sqrt(3) / 2) * t;
      return (signed((2 * across) / W) * W) / 2;
    }
    case "puffer":
      return k === 0 ? signed(y) * H : signed(x) * W;
    default:
      return k === 0 ? signed(x) * W : signed(y) * H;
  }
}

/** How far (u, v) lies from the nearest seam anything is sewn along, mm. */
export function tuftSeamNear(u: number, v: number, s: TuftSettings, f: TuftFrame) {
  find(u, v, s, f);
  let near = Infinity;
  for (let k = 0; k < PLACE.seams; k += 1) if (PLACE.share[k] === 1) near = Math.min(near, PLACE.away[k]);
  return near;
}

/** How many straight creases run through a button's middle: between a cut stone's facets, over a square stud's corners. */
export function tuftButtonCreases(s: TuftSettings) {
  return s.tuftButton === "faceted" ? 4 : s.tuftButton === "square" ? 2 : 0;
}

/** How far (u, v) lies beside crease `k` of the nearest button, mm, with a sign for its side. */
export function tuftCreaseAway(u: number, v: number, k: number, s: TuftSettings, f: TuftFrame) {
  find(u, v, s, f);
  const a = s.tuftButton === "square" ? Math.PI / 4 + (k * Math.PI) / 2 : Math.PI / 8 + (k * Math.PI) / 4;
  return PLACE.dv * Math.cos(a) - PLACE.du * Math.sin(a);
}

/** How wide a strip along the ends of the tufting the cushions are drawn down in, mm: across, up and along an outline (0: a seam runs there). */
export function tuftEnds(s: TuftSettings, f: TuftFrame): [number, number, number] {
  const edge = Math.min(f.W, f.H) / 4;
  return [ENDS_U.includes(s.tuftStyle) ? f.W / 4 : 0, ENDS_V.includes(s.tuftStyle) ? edge : 0, edge];
}

/** The places a button's face bends at, mm from its rim inwards (negative), to cut the mesh along, in rings. */
export function tuftButtonRings(s: TuftSettings, R: number, steps: number) {
  if (!(R > 0)) return [];
  const rings = [0];
  // A rounded edge is steepest at the rim: the rings lie closer there.
  const edge = s.tuftButton === "round" ? 1 : s.tuftButton === "flat" ? 0.3 : s.tuftButton === "square" ? 0.45 : s.tuftButton === "ring" ? 0.26 : 0;
  for (let k = 1; edge > 0 && k <= steps; k += 1) rings.push(-R * edge * (1 - Math.cos((k / (steps + 1)) * (Math.PI / 2))));
  if (s.tuftButton === "faceted") rings.push(-R * (1 - TABLE));
  if (s.tuftButton === "ring") rings.push(-R * 0.26, -R * 0.36, -R * 0.52);
  return rings.sort((a, b) => a - b);
}

/** A tufting's lattice fitted between `from` and `to` along one way: its step as made and how many fit, whole ones or (by halves) half ones too. */
function fitted(from: number, to: number, size: number, halves = false) {
  const count = halves ? Math.max(1, Math.round((2 * (to - from)) / size) / 2) : Math.max(1, Math.round((to - from) / size));
  return (to - from) / count;
}

/** The cushions' width and height as asked for, mm. */
export function tuftAsked(s: TuftSettings & { spacing: number; tuftHeight: number }): [number, number] {
  return [s.spacing, s.tuftHeight > 0 ? s.tuftHeight : s.spacing * TUFT_RATIO[s.tuftStyle]];
}

/**
 * The lattice laid on a place: whole cushions across and up between the ends of what it covers, their size rounded as
 * needed. Round a body (`round`: how far round it is, and which u looks to the front) a whole number goes round, a cushion's middle in front. With no end
 * to a side it stays as asked, a cushion in the middle (`middle`).
 */
export function tuftFrame(s: TuftSettings & { spacing: number; tuftHeight: number }, rangeU: TuftRange, rangeV: TuftRange, middle: [number, number], round: { length: number; front: number } | null): TuftFrame {
  let [W, H] = tuftAsked(s);
  const [mu, mv] = TUFT_MIDDLE[s.tuftStyle];
  let u0: number, v0: number, around = 0;
  if (round) {
    around = Math.max(1, Math.round(round.length / W));
    W = round.length / around;
    u0 = round.front - mu * W;
  } else if (rangeU && rangeU[1] > rangeU[0]) {
    W = fitted(rangeU[0], rangeU[1], W);
    u0 = rangeU[0];
  } else u0 = middle[0] - mu * W;
  if (rangeV && rangeV[1] > rangeV[0]) {
    // Diamonds have a row of buttons at every half step; hexagons end between two rows.
    H = s.tuftStyle === "channels" ? rangeV[1] - rangeV[0] : fitted(rangeV[0], rangeV[1], H, s.tuftStyle === "diamond");
    v0 = rangeV[0] + (s.tuftStyle === "hexagon" ? H / 2 : 0);
  } else v0 = middle[1] - mv * H;
  return { W, H, u0, v0, around, rangeU, rangeV, wall: TUFT_FRAME_WALL, point: { mirror: false, squeeze: 1, edge: null }, narrow: null, image: null, imageRatio: 1, ball: null };
}

/** The styles that can be laid evenly on a body like a ball: their cushions are as wide as high and look no way. */
export const TUFT_BALL_STYLES: readonly TuftStyle[] = ["diamond", "square", "hexagon"];

/** What a ball is divided like for a style (see surfaceTextureTuftedBall.ts). */
export const tuftBallKind = (style: TuftStyle): TuftBallKind => (style === "hexagon" ? "football" : "cube");

/** The lattice of each of a ball's charts: they all are the same one. */
export function tuftBallFrames(on: TuftBall): TuftFrame[] {
  const half = on.kind === "cube" ? (on.W * on.count) / 2 : 0;
  const H = on.kind === "cube" ? on.W : on.W * TUFT_RATIO.hexagon;
  return Array.from({ length: on.charts }, (_, chart) => ({ W: on.W, H, u0: -half, v0: -half, around: 0, rangeU: null, rangeV: null, wall: TUFT_FRAME_WALL, point: { mirror: false, squeeze: 1, edge: null }, narrow: null, image: null, imageRatio: 1, ball: { on, chart } }));
}
