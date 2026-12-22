/**
 * Picture frame hangers (Discussion #2690): keyhole slots cut into the back of the top bar, so the frame hangs on a nail
 * or a screw in the wall. Each slot is a round hole for the head with a narrow slot above it; behind the slot's lip
 * a wider chamber runs its whole length, so the head slides up behind the lip and holds the frame. Plain data and
 * arithmetic here; pictureFrameShape.ts cuts the slots with the mesh kernel.
 *
 * The frame lies on its back on the print bed, so the slots open towards the bed. The chamber's flat ceiling is a short
 * bridge over the head's width, which prints without supports.
 *
 * Numbers in the generator's frame (frameGeometry.ts): the outline in (x, y) with the picture's top towards +y, the
 * height z from the back (0) towards the face.
 *
 * A frame for two pictures (framePair.ts): side by side, one slot sits in the middle of the whole top bar where that bar
 * runs straight through, and above each picture otherwise; two sit one above each picture. With a hinge each frame gets
 * the slots of a frame of its own.
 */

import { pictureFrameFaceHeight, pictureFrameOutline } from "@/lib/pictureFrame/frameGeometry";
import { pictureFramePair } from "@/lib/pictureFrame/framePair";
import { normalizePictureFrameSettings, pictureFrameDims, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";

/** Fixed measures of a keyhole slot, mm. */
export const PICTURE_FRAME_KEYHOLE = {
  /** The round hole the head goes through, and the chamber's width: for heads up to about 8 mm. */
  head: 8.5,
  /** The narrow slot the shank slides along: for shanks up to about 4 mm. */
  shank: 4.5,
  /** How far the head slides up from the round hole, at most and at least. */
  travel: 6,
  minTravel: 3,
  /** The lip at the back that the head hooks behind. */
  lip: 2,
  /** The chamber behind the lip, at most and at least; a low moulding gets a shallower one. */
  chamber: 3.5,
  minChamber: 2,
  /** The least material left between a slot and the frame's edges, the rabbet and the face. */
  wall: 1.5,
  /** The steepest the top bar may slope where a slot sits (an oval or an arch), in degrees. */
  maxSlope: 35,
  /** How far from the middle the two slots sit, as a share of the sight opening's width, and the least they move in to. */
  twoAt: 0.3,
  twoAtLeast: 0.1,
} as const;

/** One keyhole slot: the middle of its round hole, how far the head slides up from there, and its depths. */
export type PictureFrameKeyhole = { x: number; y: number; travel: number; lip: number; chamber: number };

export type PictureFrameHangerLayout = {
  keyholes: PictureFrameKeyhole[];
  /** Hangers were asked for but the moulding is too narrow, too low or too steep where they would go. */
  noRoom: boolean;
  /** The distance between the two slots' holes, mm (0 with one slot, none, or two on each of two frames). */
  spacing: number;
};

/** The point at the given x on the top of the outline, with the outward normal of the outline there. */
function topOfOutline(points: readonly [number, number][], x: number): { point: [number, number]; normal: [number, number] } | null {
  let best: { point: [number, number]; normal: [number, number] } | null = null;
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    // The outline runs counter-clockwise, so the top runs from right to left.
    if (!(a[0] >= x && b[0] <= x) || a[0] - b[0] < 1e-9) continue;
    const k = (a[0] - x) / (a[0] - b[0]);
    const y = a[1] + (b[1] - a[1]) * k;
    if (best && y <= best.point[1]) continue;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    best = { point: [x, y], normal: [(b[1] - a[1]) / len, -(b[0] - a[0]) / len] };
  }
  return best;
}

/** Where the keyhole slots of these settings go, or why they cannot. */
export function pictureFrameHangerLayout(input?: PictureFrameSettings | null): PictureFrameHangerLayout {
  const settings = normalizePictureFrameSettings(input);
  const none: PictureFrameHangerLayout = { keyholes: [], noRoom: false, spacing: 0 };
  if (settings.hangers === "none") return none;
  const dims = pictureFrameDims(settings);
  if (dims.tooSmall) return { ...none, noRoom: true };
  const k = PICTURE_FRAME_KEYHOLE;
  const outline = pictureFrameOutline(settings, dims);
  // The solid strip at the back runs from the rabbet's wall (lipU) to the outer edge (faceWidth, more with a pattern).
  const strip = dims.faceWidth - dims.lipU - 2 * k.wall;
  const middle = (dims.lipU + dims.faceWidth) / 2;
  // One slot sits in the middle. Two sit a share of the opening's width either side of it; on a curved top (an oval,
  // an arch) they move in until the bar is flat enough there.
  const place = (x: number): PictureFrameKeyhole | null => {
    const top = topOfOutline(outline.points, x);
    if (!top) return null;
    const cos = Math.max(0, Math.min(1, top.normal[1]));
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    if (cos < Math.cos((k.maxSlope * Math.PI) / 180)) return null;
    // The slot runs straight up, the way the frame hangs; on a sloping bar it reaches across more of the strip.
    const travel = Math.min(k.travel, (strip - k.head * sin) / cos - k.head);
    if (travel < k.minTravel) return null;
    const reach = ((travel + k.head) * cos + k.head * sin) / 2;
    // The slot's depth: the face over the strip it covers must stay a wall above the chamber.
    let lowest = Infinity;
    for (const outer of [dims.faceWidth, dims.faceWidth + dims.edgeAmplitude]) {
      for (let i = 0; i <= 24; i += 1) {
        const u = middle - reach + (2 * reach * i) / 24;
        lowest = Math.min(lowest, pictureFrameFaceHeight(settings, dims, 1 - u / outer, outer));
      }
    }
    const chamber = Math.min(k.chamber, lowest - k.wall - k.lip);
    if (chamber < k.minChamber) return null;
    const centre: [number, number] = [top.point[0] + top.normal[0] * middle, top.point[1] + top.normal[1] * middle];
    return { x: centre[0], y: centre[1] - travel / 2, travel, lip: k.lip, chamber };
  };
  let keyholes: PictureFrameKeyhole[] = [];
  const pair = pictureFramePair(settings);
  if (pair.kind === "joined") {
    const hole = place(0);
    if (!hole) return { ...none, noRoom: true };
    // The shared bar's middle: only a straight top bar runs through there with its whole width.
    if (settings.hangers === "center" && settings.outline === "rect") return { keyholes: [hole], noRoom: false, spacing: 0 };
    return { keyholes: [{ ...hole, x: hole.x - pair.shift }, { ...hole, x: pair.shift - hole.x }], noRoom: false, spacing: 2 * (pair.shift - hole.x) };
  }
  if (settings.hangers === "center") {
    const hole = place(0);
    if (!hole) return { ...none, noRoom: true };
    keyholes.push(hole);
  } else {
    let both: PictureFrameKeyhole[] | null = null;
    for (let share: number = k.twoAt; share >= k.twoAtLeast - 1e-9 && !both; share -= 0.02) {
      const left = place(-share * dims.sightWidth);
      const right = place(share * dims.sightWidth);
      // The two must stay apart: their chambers do not run into each other.
      if (left && right && right.x - left.x >= k.head + 2 * k.wall) both = [left, right];
    }
    if (!both) return { ...none, noRoom: true };
    keyholes.push(...both);
  }
  if (pair.kind === "hinge") keyholes = [-pair.shift, pair.shift].flatMap((shift) => keyholes.map((hole) => ({ ...hole, x: hole.x + shift })));
  return { keyholes, noRoom: false, spacing: keyholes.length === 2 ? Math.abs(keyholes[1].x - keyholes[0].x) : 0 };
}
