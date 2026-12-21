/**
 * Picture frame turn buttons (Discussion #2883): small bars on the back that hold the backing board in the rabbet, as on
 * a shop-bought frame, so the backing need not be glued in. Each bar turns on a pin in a round pocket cut into the back
 * of the moulding beside the rabbet. Turned along the rabbet's wall it lies wholly in its pocket and the backing comes
 * out; turned a quarter turn it reaches over the backing's edge and holds it. Nothing bends, so nothing wears.
 *
 * The bars print in place with the frame, which lies on its back: each bar lies on the print bed in its pocket, turned
 * along the wall, and its pin rises from its top through a hole in the pocket's ceiling into a chamber behind it. At its
 * end the pin widens at 45 degrees into a head; the chamber widens the same way, `TURN_PLAY` (square to the slope) off
 * it, so the head keeps the bar in its pocket and both print without supports. The pocket's and the chamber's flat
 * ceilings are short bridges. A small bump on the bar's top sits in one of four grooves in the ceiling, a quarter turn
 * apart, and keeps the bar from turning by itself: between them it rides on the ceiling a little harder than its play
 * lets it, as the lid's turn button does (lidTurnButton.ts).
 *
 * The bar's top is level with the backing's back when the stack lies against the lip, so a turned bar presses the
 * backing in: the room the rabbet keeps behind the backing for its holders (PICTURE_FRAME_BUILD.holderRoom) and its
 * play are the bar's thickness.
 *
 * A frame for two pictures side by side (framePair.ts) shares the buttons on the bar between them: each sits in its middle
 * and, turned across, holds both backings at once. Where that bar is too wide for one button to reach both, and too narrow
 * for one on each side, the other three sides hold the backing. With a hinge each frame has the buttons of its own.
 *
 * Numbers in the generator's frame (frameGeometry.ts): the outline in (x, y) with the picture's top towards +y, the
 * height z from the back (0) towards the face. Plain data and arithmetic here; pictureFrameShape.ts builds the mesh,
 * frameSolid.ts the exact body.
 */

import { pictureFrameFaceHeight, pictureFrameOutline } from "@/lib/pictureFrame/frameGeometry";
import { pictureFrameHangerLayout, PICTURE_FRAME_KEYHOLE } from "@/lib/pictureFrame/frameHangers";
import { pictureFramePair } from "@/lib/pictureFrame/framePair";
import { normalizePictureFrameSettings, pictureFrameDims, PICTURE_FRAME_BUILD, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";

/** The play round the pin, over the bar and off the head, mm. */
const TURN_PLAY = 0.3;

/** Fixed measures of a turn button, mm. */
export const PICTURE_FRAME_TURN = {
  play: TURN_PLAY,
  /** The bar's width, and its longest and shortest half length (from the pin to a round end). */
  width: 8,
  maxHalf: 12,
  /** The least the bar reaches over the backing when it is turned. */
  minReach: 3,
  /** How far the bar's side keeps off the rabbet's wall when it is turned along it. */
  edgeGap: 0.5,
  /** The room round the bar's round ends in its pocket. */
  pocketPlay: 0.5,
  /** The pin's radius, the frame's neck round it, and the head's height. */
  pin: 2,
  neck: 1,
  head: 1.2,
  /** The detent bump: its length along the radius, its width, and how much harder than its play it rides. */
  bumpLength: 1,
  bumpWidth: 1.4,
  bumpGrip: 0.13,
  /** The least material left round a pocket and a chamber: to the frame's outer edge, to the face, to the next pocket. */
  wall: 1.5,
  /** The steepest a side may slope where a button sits (on an oval or an arch), in degrees. */
  maxSlope: 35,
} as const;

/** The heights of a turn button and its cuts, from the back. */
export type PictureFrameTurnHeights = {
  /** The bar's top, the pocket's ceiling, where the frame's neck ends and the chamber begins. */
  barTop: number;
  ceiling: number;
  neckTop: number;
  /** Where the pin's head begins to widen, and its top; the chamber's top. */
  headStart: number;
  headTop: number;
  chamberTop: number;
  /** The detent bump's top, and the grooves' top. */
  bumpTop: number;
  grooveTop: number;
  /** The radius of the pin's hole, the chamber's widest radius, and how far the bump's middle is from the pin. */
  hole: number;
  chamberRadius: number;
  detent: number;
};

/** One turn button: where its pin is, which way the rabbet's wall runs there, and its bar's half length. */
export type PictureFrameTurnButton = {
  x: number;
  y: number;
  /** The unit normal out of the sight opening at the button (towards the frame's outer edge). */
  nx: number;
  ny: number;
  /** From the pin to a round end of the bar; the pocket's radius is this and its play. */
  half: number;
  /** How far the turned bar reaches over the backing. */
  reach: number;
};

export type PictureFrameTurnLayout = {
  buttons: PictureFrameTurnButton[];
  heights: PictureFrameTurnHeights;
  /** Turn buttons were asked for but the moulding has no room for any. */
  noRoom: boolean;
};

/** The heights of every turn button of a frame with these settings. */
export function pictureFrameTurnHeights(): PictureFrameTurnHeights {
  const k = PICTURE_FRAME_TURN;
  const g = k.play;
  // The bar's top is the backing's back with the stack against the lip: the holders' room and the stack's play.
  const barTop = PICTURE_FRAME_BUILD.holderRoom + PICTURE_FRAME_BUILD.stackPlay;
  const ceiling = barTop + g;
  const neckTop = ceiling + k.neck;
  const hole = k.pin + g;
  // The chamber widens at 45 degrees from the hole at the neck's top; the head's slope lies the play (square to it)
  // inside it, so its horizontal distance is the play times root two and the head starts that much minus the hole's play higher.
  const headStart = neckTop + g * Math.SQRT2 - g;
  const headTop = headStart + k.head;
  const chamberTop = headTop + g;
  // The bar can drop by the head's play and rise by its play under the ceiling; the bump stands a little higher than both.
  const bumpTop = barTop + g + g * Math.SQRT2 + k.bumpGrip;
  return {
    barTop,
    ceiling,
    neckTop,
    headStart,
    headTop,
    chamberTop,
    bumpTop,
    grooveTop: bumpTop + g,
    hole,
    chamberRadius: hole + (chamberTop - neckTop),
    detent: hole + 0.6 + k.bumpLength / 2,
  };
}

/** Where a ray from `from` along `dir` leaves the closed outline, with the outline's outward normal there. */
function leave(points: readonly [number, number][], from: [number, number], dir: [number, number]) {
  let best: { t: number; point: [number, number]; normal: [number, number] } | null = null;
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const ex = b[0] - a[0], ey = b[1] - a[1];
    const det = dir[0] * -ey - dir[1] * -ex;
    if (Math.abs(det) < 1e-12) continue;
    const rx = a[0] - from[0], ry = a[1] - from[1];
    const t = (rx * -ey - ry * -ex) / det;
    const s = (dir[0] * ry - dir[1] * rx) / det;
    if (t <= 1e-9 || s < -1e-9 || s > 1 + 1e-9) continue;
    if (best && t >= best.t) continue;
    const len = Math.hypot(ex, ey);
    // The outline runs counter-clockwise, so (ey, -ex) points out.
    best = { t, point: [from[0] + dir[0] * t, from[1] + dir[1] * t], normal: [ey / len, -ex / len] };
  }
  return best;
}

/** How far a point is from a closed line. */
function distanceTo(points: readonly [number, number][], [x, y]: [number, number]) {
  let nearest = Infinity;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    const ex = bx - ax, ey = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    nearest = Math.min(nearest, Math.hypot(x - ax - ex * t, y - ay - ey * t));
  });
  return nearest;
}

/** Where the turn buttons of these settings go, or why they cannot. */
export function pictureFrameTurnLayout(input?: PictureFrameSettings | null): PictureFrameTurnLayout {
  const settings = normalizePictureFrameSettings(input);
  const heights = pictureFrameTurnHeights();
  const none: PictureFrameTurnLayout = { buttons: [], heights, noRoom: false };
  if (settings.turnButtons === "none") return none;
  const dims = pictureFrameDims(settings);
  if (dims.tooSmall) return { ...none, noRoom: true };
  const k = PICTURE_FRAME_TURN;
  const outline = pictureFrameOutline(settings, dims);
  // The pin sits half the bar's width and a gap out from the rabbet's wall; the bar reaches as far as the moulding
  // lets its pocket go, short of a wall to the outer edge.
  const out = k.width / 2 + k.edgeGap;
  const half = Math.min(k.maxHalf, dims.faceWidth - dims.lipU - out - k.pocketPlay - k.wall);
  if (half - out < k.minReach) return { ...none, noRoom: true };
  const radius = half + k.pocketPlay;
  // The face over the pin and its chamber must stay a wall above them.
  const pinAt = dims.lipU + out;
  let lowest = Infinity;
  for (const outer of [dims.faceWidth, dims.faceWidth + dims.edgeAmplitude]) {
    for (let i = 0; i <= 24; i += 1) {
      const u = pinAt - heights.chamberRadius + (2 * heights.chamberRadius * i) / 24;
      lowest = Math.min(lowest, pictureFrameFaceHeight(settings, dims, 1 - u / outer, outer));
    }
  }
  if (lowest < heights.chamberTop + k.wall) return { ...none, noRoom: true };
  const pair = pictureFramePair(settings);
  // Everything below is worked out on the left picture of a frame for two, about its own middle; the right one mirrors it.
  const keyholes = pictureFrameHangerLayout(settings).keyholes.map((hole) => ({ ...hole, x: hole.x + pair.shift }));
  const reachOfKeyhole = PICTURE_FRAME_KEYHOLE.head / 2 + PICTURE_FRAME_KEYHOLE.travel / 2 + PICTURE_FRAME_KEYHOLE.wall;
  const placed: PictureFrameTurnButton[] = [];
  // A button of the left picture's own keeps its pocket a wall short of the shared bar's middle.
  const middle = dims.sightWidth / 2 + pair.half;
  const fits = (button: PictureFrameTurnButton) =>
    (button.x === pair.shift || button.x + radius + k.wall <= middle) &&
    keyholes.every((hole) => Math.hypot(hole.x - button.x, hole.y + hole.travel / 2 - button.y) >= radius + reachOfKeyhole) &&
    placed.every((other) => Math.hypot(other.x - button.x, other.y - button.y) >= 2 * radius + k.wall);
  // A button at a share of a side's length from its middle: found by a ray from the opening's middle line.
  const at = (side: "bottom" | "top" | "left" | "right", share: number): PictureFrameTurnButton | null => {
    const vertical = side === "bottom" || side === "top";
    const sign = side === "top" || side === "right" ? 1 : -1;
    const from: [number, number] = vertical ? [share * dims.sightWidth, 0] : [0, share * dims.sightHeight];
    const hit = leave(outline.points, from, vertical ? [0, sign] : [sign, 0]);
    if (!hit) return null;
    const along = vertical ? hit.normal[1] * sign : hit.normal[0] * sign;
    if (along < Math.cos((k.maxSlope * Math.PI) / 180)) return null;
    return {
      x: hit.point[0] + hit.normal[0] * pinAt,
      y: hit.point[1] + hit.normal[1] * pinAt,
      nx: hit.normal[0],
      ny: hit.normal[1],
      half,
      reach: half - out,
    };
  };
  // The button both pictures share, in the middle of the bar between them, at a share of the side's length.
  const shared = (share: number): PictureFrameTurnButton | null => {
    const y = share * dims.sightHeight;
    const hit = leave(outline.points, [0, y], [1, 0]);
    if (!hit) return null;
    const out = middle - hit.point[0] - dims.lipU;
    if (out < k.width / 2 + k.edgeGap || half - out < k.minReach) return null;
    // On a round outline the bar between the pictures ends sooner: the pocket keeps a wall to its outer edge.
    for (const end of [y - radius, y + radius]) if (distanceTo(outline.points, [middle, end]) > dims.faceWidth - k.wall) return null;
    for (let i = 0; i <= 24; i += 1) {
      const u = pair.half - (heights.chamberRadius * i) / 24;
      if (pictureFrameFaceHeight(settings, dims, 1 - u / dims.faceWidth, dims.faceWidth) < heights.chamberTop + k.wall) return null;
    }
    return { x: pair.shift, y, nx: 1, ny: 0, half, reach: half - out };
  };
  // One button in the middle of each side, or two a quarter of the side's length either side of it. Where a keyhole
  // hanger is in the way (the middle of the top bar) the side takes the other choice, and failing that none.
  const choices = settings.turnButtons === "two" ? [[-0.25, 0.25], [0]] : [[0], [-0.25, 0.25]];
  for (const side of ["bottom", "top", "left", "right"] as const) {
    for (const shares of choices) {
      let candidates = shares.map((share) => at(side, share));
      if (pair.kind === "joined" && side === "right" && !candidates.every((candidate) => candidate && fits(candidate))) candidates = shares.map(shared);
      if (candidates.some((candidate) => !candidate)) continue;
      const kept = placed.length;
      let ok = true;
      for (const candidate of candidates as PictureFrameTurnButton[]) {
        if (!fits(candidate)) {
          ok = false;
          break;
        }
        placed.push(candidate);
      }
      if (ok) break;
      placed.length = kept;
    }
  }
  if (!placed.length) return { ...none, noRoom: true };
  if (pair.kind === "one") return { buttons: placed, heights, noRoom: false };
  const buttons = placed.flatMap((button) => {
    if (button.x === pair.shift) return [{ ...button, x: 0 }];
    return [{ ...button, x: button.x - pair.shift }, { ...button, x: pair.shift - button.x, nx: -button.nx }];
  });
  return { buttons, heights, noRoom: false };
}

/** A closed outline of a stadium round (x, y): `half` from the middle to each round end along (tx, ty), `width` wide. */
export function pictureFrameTurnBar(x: number, y: number, tx: number, ty: number, half: number, width: number, steps = 16): [number, number][] {
  const r = width / 2;
  const straight = Math.max(0, half - r);
  const points: [number, number][] = [];
  const base = Math.atan2(ty, tx);
  for (const end of [1, -1]) {
    const cx = x + tx * straight * end, cy = y + ty * straight * end;
    for (let i = 0; i <= steps; i += 1) {
      const a = base + (end === 1 ? -Math.PI / 2 : Math.PI / 2) + (Math.PI * i) / steps;
      points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return points;
}

/** A closed outline of a rectangle `length` along (dx, dy) and `width` across, its middle at (x, y). */
export function pictureFrameTurnBox(x: number, y: number, dx: number, dy: number, length: number, width: number): [number, number][] {
  const l = length / 2, w = width / 2;
  return [
    [x - dx * l + dy * w, y - dy * l - dx * w],
    [x + dx * l + dy * w, y + dy * l - dx * w],
    [x + dx * l - dy * w, y + dy * l + dx * w],
    [x - dx * l - dy * w, y - dy * l + dx * w],
  ];
}

/** The four directions (unit vectors) a button's bump can point in at rest: along the wall either way, into and out of the opening. */
export function pictureFrameTurnStops(button: PictureFrameTurnButton): [number, number][] {
  return [[-button.ny, button.nx], [button.ny, -button.nx], [button.nx, button.ny], [-button.nx, -button.ny]];
}

/** The direction the bar lies along as it prints: along the rabbet's wall. Its bump points this way. */
export function pictureFrameTurnAlong(button: PictureFrameTurnButton): [number, number] {
  return [-button.ny, button.nx];
}
