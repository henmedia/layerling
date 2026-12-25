/**
 * Two pictures in one frame (Discussion #2883): side by side with one shared bar between them, or two whole frames with a
 * hinge, which stand on a shelf like an open book.
 *
 * Both start from the frame of one picture. Side by side, that frame is cut straight down through its right bar and its
 * mirror image is put against the cut, so the moulding's shape runs into itself in the middle and the top and bottom bars
 * run through without a step. The shared bar is as wide as the moulding, or a little wider where the two rabbets need a
 * wall between them.
 *
 * With a hinge the two frames stand a gap apart, and knuckles on their facing sides take turns along one axis: the outer
 * ones on the left frame, the ones between on the right. A piece of 1.75 mm filament is the pin. It sits tight in the
 * left frame's knuckles and turns in the right one's, as in the lid's hinge, so nothing needs to be printed in place and
 * each frame can be printed by itself. The axis lies just above the highest point of the face, so the frames fold forward,
 * towards the pictures, until they lie face to face like a closed book; the knuckles then stand out at the front between
 * them. With hingeFlat off the axis lies as high as the moulding's outer edge lets it: nothing stands out, but the faces
 * meet about half way. Each knuckle runs down into its frame at 45 degrees and prints without supports with the frame on
 * its back.
 *
 * Numbers in the generator's frame (frameGeometry.ts), with x = 0 in the middle between the two pictures. Plain data and
 * arithmetic here; pictureFrameShape.ts builds the mesh, frameSolid.ts the exact body.
 */

import { filamentPinGrip } from "@/lib/hingeGeometry";
import { pictureFrameAcrossSamples, pictureFrameCornerRadius, pictureFrameFaceHeight, pictureFrameOutline } from "@/lib/pictureFrame/frameGeometry";
import { normalizePictureFrameSettings, pictureFrameDims, type NormalizedPictureFrameSettings, type PictureFrameDims, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";

/** Fixed measures of the shared bar and the hinge, mm. */
export const PICTURE_FRAME_PAIR = {
  /** The least material between a rabbet and the middle of the shared bar. */
  halfWall: 1.5,
  /** A knuckle's outside radius; a very low moulding gets a smaller one. */
  knuckle: 3.5,
  /** The pin: a piece of filament. */
  pin: 1.75,
  /** The play between knuckles, to the other frame, and round the pin in the knuckles that turn on it. */
  play: 0.3,
  gap: 0.4,
  /** How far a knuckle reaches into its frame. */
  overlap: 1,
  /** A hinge that closes flat: half the play between the two closed faces, and the least height a knuckle holds on to its frame. */
  closed: 0.2,
  hold: 6,
  /** Knuckles in a hinge, and the longest and shortest one of them. */
  knuckles: 3,
  longest: 15,
  shortest: 5,
  /** From this many times its own length of straight side on, a frame gets two hinges instead of one. */
  twoFrom: 2.2,
} as const;

/** One knuckle: which frame it belongs to, and where it begins and ends along the axis. */
export type PictureFrameKnuckle = { side: "left" | "right"; from: number; to: number };

export type PictureFrameHinge = {
  /** The axis' height from the back, the knuckles' outside radius, and the radius of the bore in each frame's knuckles. */
  axis: number;
  /** Whether the frames close flat: the axis then lies above the face and the knuckles stand out at the front. */
  flat: boolean;
  /** How high the frame is at the least where the knuckles enter it. */
  edge: number;
  radius: number;
  tight: number;
  loose: number;
  /** Where each frame's side begins, from the axis, and how far its knuckles reach. */
  wall: number;
  reach: number;
  knuckles: PictureFrameKnuckle[];
  /** Where each pin begins and ends along the axis: one per hinge. */
  pins: { from: number; to: number }[];
};

export type PictureFramePair = {
  /** How it is built: a hinge that has no straight side to sit on gives way to the shared bar. */
  kind: "one" | "joined" | "hinge";
  /** Each picture's middle lies this far from x = 0. */
  shift: number;
  /** Side by side: from the sight opening to the middle of the shared bar (Infinity where nothing is cut). */
  half: number;
  hinge: PictureFrameHinge | null;
  /** A hinge was asked for but the outline has no straight side long enough for one. */
  noRoom: boolean;
  /** The whole frame's outside width. */
  outerWidth: number;
};

/** The straight stretch of a frame's right outer side, as y from and to; null where it is round all over. */
function straightSide(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims): [number, number] | null {
  const h = dims.sightHeight / 2;
  if (settings.outline === "oval") return null;
  if (settings.outline === "rounded") {
    const flat = h - pictureFrameCornerRadius(settings, dims);
    return [-flat, flat];
  }
  // A mitred corner carries the straight side on to the frame's outer edge.
  if (settings.outline === "rect") return [-h - dims.faceWidth, h + dims.faceWidth];
  const outline = pictureFrameOutline(settings, dims);
  const right = outline.points.filter(([x]) => Math.abs(x - dims.sightWidth / 2) < 1e-9).map(([, y]) => y);
  return [-h - dims.faceWidth, Math.max(...right)];
}

/** The highest point of the face as built: a broken edge or a curved profile can stay below the moulding's height. */
function highestFace(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims) {
  const widths = [dims.faceWidth, dims.faceWidth + dims.edgeAmplitude];
  return Math.max(...pictureFrameAcrossSamples(settings, dims).flatMap((t) => widths.map((width) => pictureFrameFaceHeight(settings, dims, t, width))));
}

function hingeOf(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims): PictureFrameHinge | null {
  const k = PICTURE_FRAME_PAIR;
  const side = straightSide(settings, dims);
  if (!side) return null;
  const length = side[1] - side[0];
  const gaps = (k.knuckles - 1) * k.gap;
  const each = Math.min(k.longest, (length - gaps) / k.knuckles);
  if (each < k.shortest) return null;
  const whole = k.knuckles * each + gaps;
  // The knuckles' top stays below the face where they enter it, also where a patterned edge stands out.
  let top = Infinity;
  for (const outer of [dims.faceWidth, dims.faceWidth + dims.edgeAmplitude]) {
    for (let i = 0; i <= 8; i += 1) {
      const u = dims.faceWidth - k.overlap + ((outer - dims.faceWidth + k.overlap) * i) / 8;
      top = Math.min(top, pictureFrameFaceHeight(settings, dims, 1 - u / outer, outer));
    }
  }
  const flat = settings.hingeFlat;
  const radius = flat ? k.knuckle : Math.min(k.knuckle, top / 2);
  const wall = radius + k.gap;
  const middles = length >= k.twoFrom * whole ? [side[0] + length / 4, side[1] - length / 4] : [(side[0] + side[1]) / 2];
  const knuckles: PictureFrameKnuckle[] = [];
  const pins: PictureFrameHinge["pins"] = [];
  for (const middle of middles) {
    const start = middle - whole / 2;
    for (let i = 0; i < k.knuckles; i += 1) {
      const from = start + i * (each + k.gap);
      knuckles.push({ side: i % 2 ? "right" : "left", from, to: from + each });
    }
    pins.push({ from: start, to: start + whole });
  }
  return {
    axis: flat ? highestFace(settings, dims) + k.closed : top - radius,
    flat,
    edge: top,
    radius,
    tight: k.pin / 2 + filamentPinGrip(k.play),
    loose: k.pin / 2 + k.play,
    wall,
    reach: wall + dims.edgeAmplitude + k.overlap,
    knuckles,
    pins,
  };
}

/** How the two pictures of these settings are put together. */
export function pictureFramePair(input?: PictureFrameSettings | null): PictureFramePair {
  const settings = normalizePictureFrameSettings(input);
  const dims = pictureFrameDims(settings);
  if (settings.pictures === "single") return { kind: "one", shift: 0, half: Infinity, hinge: null, noRoom: false, outerWidth: dims.outerWidth };
  const hinge = settings.pictures === "hinge" ? hingeOf(settings, dims) : null;
  if (hinge) {
    const shift = dims.outerWidth / 2 + hinge.wall;
    return { kind: "hinge", shift, half: Infinity, hinge, noRoom: false, outerWidth: 2 * shift + dims.outerWidth };
  }
  const half = Math.max(dims.faceWidth / 2, dims.lipU + PICTURE_FRAME_PAIR.halfWall);
  const shift = dims.sightWidth / 2 + half;
  return { kind: "joined", shift, half, hinge: null, noRoom: settings.pictures === "hinge", outerWidth: 2 * shift + dims.outerWidth };
}

/**
 * A right frame's knuckle seen along the axis, as (x from the axis, height from the back), counter-clockwise: round
 * towards the other frame, flat on top, and running down into its own frame at 45 degrees below, no lower than the back.
 * The round is a chain of pieces, `steps` of them from the top to the 45 degree line; `arc` says where it begins and ends
 * in the list. A left one is its mirror image.
 *
 * On a hinge that closes flat the round also comes down on the frame's side as far as the axis. There it is flat, so when
 * the frames are closed nothing of a knuckle reaches past the face into the other frame. Where the moulding is much lower
 * at its outer edge than at its highest, the underside goes straight down first, so the knuckle holds on to the frame.
 */
export function pictureFrameKnuckleOutline(hinge: PictureFrameHinge, steps = 24): { points: [number, number][]; arc: [number, number] } {
  const { axis, radius: r, reach } = hinge;
  const points: [number, number][] = [];
  // From the top (from the frame's side, closing flat) round the far side to where a 45 degree line leaves the round.
  const first = hinge.flat ? 0 : Math.PI / 2;
  const count = hinge.flat ? 2 * Math.ceil((steps * 5) / 6) : steps;
  for (let i = 0; i <= count; i += 1) {
    const a = first + ((5 * Math.PI) / 4 - first) * (i / count);
    points.push([r * Math.cos(a), axis + r * Math.sin(a)]);
  }
  const x = points[count][0];
  let z = points[count][1];
  if (hinge.flat) {
    const lowest = Math.max(0, hinge.edge - PICTURE_FRAME_PAIR.hold - PICTURE_FRAME_PAIR.overlap);
    if (z - (reach - x) > lowest + 1e-6) {
      z = lowest + (reach - x);
      points.push([x, z]);
    }
  }
  const drop = z - (reach - x);
  if (drop >= -1e-6) points.push([reach, Math.max(0, drop)]);
  else points.push([x + z, 0], [reach, 0]);
  points.push([reach, hinge.flat ? axis : axis + r]);
  return { points, arc: [0, count] };
}
