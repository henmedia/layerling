import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { PICTURE_FRAME_KEYHOLE } from "@/lib/pictureFrame/frameHangers";

/*
 * The keyhole hanger as a shape of its own (Discussion #2788): the picture frame's keyhole slot (Discussion #2690,
 * pictureFrame/frameHangers.ts) as a hole one can put into the back of any part, so it hangs on a nail or a screw in
 * the wall. Seen from below it is a round hole for the screw's head with a narrow slot running on from it; behind the
 * slot's lip a chamber as wide as the head runs the slot's whole length, so the head slides along behind the lip and
 * holds the part.
 *
 * The shape's box gives the main measures: its width is the head hole's diameter (and the chamber's width), its length
 * the whole keyhole from the round end of the head hole to the round end of the chamber, its height the depth of the
 * pocket. Two settings of its own give the rest: the width of the slot for the screw's shank, and the thickness of the
 * lip the head hooks behind. The pocket opens at the bottom (y = 0), the way a part lying on its back on the print
 * bed gets it; the chamber's flat ceiling is a short bridge over the head's width, which prints without supports. The
 * slot runs towards -z, so seen from above it points away from the viewer.
 */

/** The same keyhole the picture frame cuts: for heads up to about 8 mm and shanks up to about 4 mm. */
export const DEFAULT_KEYHOLE_HEAD = PICTURE_FRAME_KEYHOLE.head;
export const DEFAULT_KEYHOLE_SHANK = PICTURE_FRAME_KEYHOLE.shank;
export const DEFAULT_KEYHOLE_LIP = PICTURE_FRAME_KEYHOLE.lip;
export const DEFAULT_KEYHOLE_LENGTH = PICTURE_FRAME_KEYHOLE.head + PICTURE_FRAME_KEYHOLE.travel;
export const DEFAULT_KEYHOLE_DEPTH = PICTURE_FRAME_KEYHOLE.lip + PICTURE_FRAME_KEYHOLE.chamber;
/** The least that is left of the head hole round the slot, of the chamber over the lip, and the thinnest lip. */
export const MIN_KEYHOLE_MARGIN = 0.2;
export const MIN_KEYHOLE_LIP = 0.2;
/** Segments of a full circle when the shape does not give its own count. */
const DEFAULT_KEYHOLE_SEGMENTS = 48;

type Point = { x: number; y: number };

function finiteOr(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** The shank slot's width, kept narrower than the head hole so the head cannot pull through it. */
export function normalizeKeyholeShank(value: unknown, head: number = DEFAULT_KEYHOLE_HEAD) {
  // Below 0.05 mm the slot is half the head hole at most, so it stays narrower than the hole it opens into.
  const most = Math.max(Math.min(0.05, head / 2), head - MIN_KEYHOLE_MARGIN);
  return Math.min(most, Math.max(Math.min(0.1, most), finiteOr(value, DEFAULT_KEYHOLE_SHANK)));
}

/** The lip's thickness, kept thinner than the pocket so a chamber is left behind it. */
export function normalizeKeyholeLip(value: unknown, depth: number = DEFAULT_KEYHOLE_DEPTH) {
  // The same for the lip: at most half a very shallow pocket, so a chamber is left behind it.
  const most = Math.max(Math.min(0.05, depth / 2), depth - MIN_KEYHOLE_MARGIN);
  return Math.min(most, Math.max(Math.min(MIN_KEYHOLE_LIP, most), finiteOr(value, DEFAULT_KEYHOLE_LIP)));
}

export type KeyholeMeasures = {
  /** The head hole's and the chamber's diameter. */
  head: number;
  /** The shank slot's width. */
  shank: number;
  /** How far the head slides from the middle of the round hole to the far end. */
  travel: number;
  /** The lip's thickness and the chamber's height behind it. */
  lip: number;
  chamber: number;
};

/**
 * The keyhole's measures from its box and settings. A box shorter than it is wide gets a round hole without travel,
 * as wide as the box is long, so the body never reaches out of its box.
 */
export function keyholeMeasures(shape: { width: number; depth?: number; height: number; keyholeShank?: number; keyholeLip?: number }): KeyholeMeasures {
  const width = Math.max(0.01, finiteOr(shape.width, DEFAULT_KEYHOLE_HEAD));
  const length = Math.max(0.01, finiteOr(shape.depth, DEFAULT_KEYHOLE_LENGTH));
  const height = Math.max(0.01, finiteOr(shape.height, DEFAULT_KEYHOLE_DEPTH));
  const head = Math.min(width, length);
  const lip = normalizeKeyholeLip(shape.keyholeLip, height);
  return { head, shank: normalizeKeyholeShank(shape.keyholeShank, head), travel: Math.max(0, length - head), lip, chamber: Math.max(0, height - lip) };
}

function arc(cx: number, cy: number, radius: number, from: number, to: number, steps: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = from + ((to - from) * i) / steps;
    points.push({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
  }
  return points;
}

/**
 * The keyhole's outlines in its own plan, x across and y along the slot, the head hole's middle at the origin: the
 * opening at the bottom (the head hole and the shank slot) and the chamber above it. Both share the head hole's near
 * half, so they are given as three runs that all go counter-clockwise from (r, 0) or towards it: `near` the half
 * circle both share, from (-r, 0) round to (r, 0); `opening` the rest of the opening from (r, 0) back to (-r, 0); and
 * `chamber` the rest of the chamber from (r, 0) back to (-r, 0).
 */
export function keyholeOutlines(measures: KeyholeMeasures, segments = DEFAULT_KEYHOLE_SEGMENTS) {
  const r = measures.head / 2;
  const s = measures.shank / 2;
  const half = Math.max(4, Math.ceil(Math.max(6, segments) / 2));
  const near = arc(0, 0, r, Math.PI, 2 * Math.PI, half);
  // Where the slot's sides leave the head hole; a slot that ends inside the hole leaves the hole round.
  const meet = Math.sqrt(Math.max(0, r * r - s * s));
  let opening: Point[];
  if (measures.travel > meet + 1e-3) {
    const side = Math.acos(Math.min(1, s / r));
    const sideSteps = Math.max(2, Math.ceil((half * side) / Math.PI));
    // An even count, so the slot's far end has a point straight on its axis.
    const endSteps = 2 * Math.max(2, Math.ceil((half * Math.min(1, s / r)) / 2));
    opening = [
      ...arc(0, 0, r, 0, side, sideSteps).slice(0, -1),
      { x: s, y: meet },
      ...arc(0, measures.travel, s, 0, Math.PI, endSteps),
      { x: -s, y: meet },
      ...arc(0, 0, r, Math.PI - side, Math.PI, sideSteps).slice(1),
    ];
  } else {
    opening = arc(0, 0, r, 0, Math.PI, half);
  }
  const chamber = [{ x: r, y: 0 }, ...arc(0, measures.travel, r, 0, Math.PI, half), { x: -r, y: 0 }];
  return { near, opening, chamber };
}

/**
 * The keyhole as a closed, watertight body in the shape's frame: centred in x and z, from y = 0 (the opening) to
 * y = height, the slot running towards -z. Without travel it is the round hole alone, a cylinder of the full depth.
 */
export function createKeyholeGeometry(shape: { width: number; depth?: number; height: number; keyholeShank?: number; keyholeLip?: number; sides?: number }): THREE.BufferGeometry {
  const measures = keyholeMeasures(shape);
  const height = measures.lip + measures.chamber;
  const segments = Math.max(8, Math.round(finiteOr(shape.sides, DEFAULT_KEYHOLE_SEGMENTS)));
  const { near, opening, chamber } = keyholeOutlines(measures, segments);
  const flat = measures.travel < 1e-3 || measures.chamber < 1e-3;
  const centre = measures.travel / 2;
  const positions: number[] = [];
  const indices: number[] = [];
  const known = new Map<string, number>();
  // Plan (x, y) at height h to the shape's frame: (x, h, -(y - centre)), a turn, so faces keep pointing out.
  const vertex = (point: Point, h: number) => {
    const key = `${point.x.toFixed(6)}|${point.y.toFixed(6)}|${h.toFixed(6)}`;
    const found = known.get(key);
    if (found !== undefined) return found;
    const index = positions.length / 3;
    positions.push(point.x, h, -(point.y - centre));
    known.set(key, index);
    return index;
  };
  // A wall along a counter-clockwise run from h0 up to h1, facing out.
  const wall = (run: Point[], h0: number, h1: number) => {
    for (let i = 0; i + 1 < run.length; i += 1) {
      const a0 = vertex(run[i], h0);
      const b0 = vertex(run[i + 1], h0);
      const a1 = vertex(run[i], h1);
      const b1 = vertex(run[i + 1], h1);
      if (a0 === b0) continue;
      indices.push(a0, b0, b1, a0, b1, a1);
    }
  };
  // A flat face over a closed outline at height h, facing up or down.
  const cap = (outline: Point[], h: number, up: boolean) => {
    const faces = THREE.ShapeUtils.triangulateShape(outline.map((point) => new THREE.Vector2(point.x, point.y)), []);
    // The triangulation winds all its triangles one way; which way is read from their area together, not one by one,
    // so a triangle of no area (three points in a line, as the slot's end can give) still closes the face.
    const area = faces.reduce((sum, [a, b, c]) => {
      const pa = outline[a];
      const pb = outline[b];
      const pc = outline[c];
      return sum + (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x);
    }, 0);
    for (const [a, b, c] of faces) {
      const ia = vertex(outline[a], h);
      const ib = vertex(outline[b], h);
      const ic = vertex(outline[c], h);
      // Counter-clockwise in the plan faces up.
      if ((area > 0) === up) indices.push(ia, ib, ic);
      else indices.push(ia, ic, ib);
    }
  };
  const loop = (first: Point[], second: Point[]) => [...first, ...second.slice(1, -1)];
  if (flat) {
    const round = loop(near, opening);
    wall([...round, round[0]], 0, height);
    cap(round, 0, false);
    cap(round, height, true);
  } else {
    // The near half circle is one straight wall through both layers, split at the lip so every edge meets one other face.
    wall(near, 0, measures.lip);
    wall(near, measures.lip, height);
    wall(opening, 0, measures.lip);
    wall(chamber, measures.lip, height);
    cap(loop(near, opening), 0, false);
    // The chamber's floor round the opening: between the chamber's far side and the opening's far side, facing down.
    cap([...chamber, ...[...opening].reverse().slice(1, -1)], measures.lip, false);
    cap(loop(near, chamber), height, true);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return toCreasedNormals(geometry);
}
