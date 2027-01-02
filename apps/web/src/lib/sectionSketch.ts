import * as THREE from "three";
import { dxfEntityEnds, dxfLoopEntities, type DxfEntity, type DxfPoint } from "@/lib/dxfExport";
import { placementWorkplaneCoordinates, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { loopArea, type SectionLoop, type SectionPoint } from "@/lib/sectionSvg";
import { sectionPointFromFrame, type SectionFrame, type SectionPlaneAxis } from "@/lib/sectionView";
import { ellipsePieces, sketchFromPieceRings, splitPiece, type SketchPiece } from "@/lib/svgSketch";
import type { SketchProfile } from "@/types/layerling";

/*
 * A sketch from the section view (#1022): the outlines a cut leaves become the lines of a new sketch,
 * drawn on the cut itself, so a part that has to fit another one starts from that part's own outline.
 * The cut's outlines are polygons of the meshes; the round parts are found again as the DXF export
 * finds them (a hole is a true circle, a fillet a true arc, a free curve arcs within 0.01 mm), and an
 * arc goes into the sketch as cubic curves of a quarter turn at most, as an imported SVG's arcs do.
 */

/** The most lines and curves a sketch from the cut may have (an SVG may bring more, a traced picture needs them). */
export const MAX_SECTION_SKETCH_SEGMENTS = 2500;

/**
 * How far under a clicked surface with no flat triangles in its plane "Sketch from face" (#2127) cuts the part.
 * Deep enough to miss the face's own triangles, shallow enough that a chamfer or fillet at its rim barely shows.
 */
export const FACE_SKETCH_DEPTH = 0.02;

/** A point of the cut in the frame's coordinates: projectSectionPoint undone. */
export function sectionPointInFrame(point: SectionPoint, axis: SectionPlaneAxis, offset: number): [number, number, number] {
  if (axis === "x") return [offset, -point.v, -point.u];
  if (axis === "y") return [point.u, offset, point.v];
  return [point.u, -point.v, offset];
}

type Point = { x: number; y: number };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function arcPieces(center: DxfPoint, radius: number, from: number, to: number, clockwise: boolean) {
  return ellipsePieces(new THREE.EllipseCurve(center[0], center[1], radius, radius, from, to, clockwise, 0));
}

/**
 * One outline's lines, arcs and circles as pieces running round it. An arc has no direction of its own,
 * so the pieces start at a line, which runs the way the outline does, and each arc is taken from the
 * end the last piece stopped at. An outline of arcs only (a Reuleaux triangle, an oval) has no line to
 * start at: its first arc is taken so that it stops where the second one begins.
 */
function outlinePieces(entities: readonly DxfEntity[]): SketchPiece[] {
  const firstLine = entities.findIndex((entity) => entity.type === "line");
  const ordered = firstLine > 0 ? [...entities.slice(firstLine), ...entities.slice(0, firstLine)] : entities;
  const pieces: SketchPiece[] = [];
  for (let index = 0; index < ordered.length; index += 1) {
    const entity = ordered[index];
    if (entity.type === "circle") {
      pieces.push(...arcPieces(entity.center, entity.radius, 0, Math.PI * 2, false));
      continue;
    }
    const ends = dxfEntityEnds(entity);
    if (!ends) continue;
    const a = { x: ends[0][0], y: ends[0][1] };
    const b = { x: ends[1][0], y: ends[1][1] };
    const cursor = pieces[pieces.length - 1]?.end;
    let forward = true;
    if (cursor) {
      forward = distance(cursor, a) <= distance(cursor, b);
    } else if (entity.type === "arc") {
      // Round a clockwise outline the first arc runs from its end to its start. With two arcs both ways close.
      const next = index + 1 < ordered.length ? dxfEntityEnds(ordered[index + 1]) : null;
      if (next) {
        const reach = (from: Point) => Math.min(...next.map(([x, y]) => distance(from, { x, y })));
        forward = reach(b) <= reach(a);
      }
    }
    if (entity.type === "line") {
      pieces.push(forward ? { start: a, end: b } : { start: b, end: a });
      continue;
    }
    const start = (entity.startAngle * Math.PI) / 180;
    const end = (entity.endAngle * Math.PI) / 180;
    pieces.push(...(forward ? arcPieces(entity.center, entity.radius, start, end, false) : arcPieces(entity.center, entity.radius, end, start, true)));
  }
  // A sketch outline needs three steps to count as closed (a D: one arc and one line).
  while (pieces.length > 0 && pieces.length < 3) {
    let longest = 0;
    pieces.forEach((piece, index) => {
      if (distance(piece.start, piece.end) > distance(pieces[longest].start, pieces[longest].end)) longest = index;
    });
    pieces.splice(longest, 1, ...splitPiece(pieces[longest]));
  }
  return pieces;
}

export type SectionSketch = {
  /** The sketch, in the coordinates of the workplane it is drawn on; null when the cut gave no closed outline or too many pieces. */
  profile: SketchProfile | null;
  /** Closed outlines in the sketch. */
  outlines: number;
  /** Outlines that did not close (a mesh with a gap), left out. */
  openLeftOut: number;
  /** More lines and curves than a sketch takes: nothing was made. */
  tooMany: boolean;
};

/** How far apart two outlines may lie, in mm, and still be the same one: two bodies' meshes meet to rounding. */
const SAME_OUTLINE = 0.002;

function runsAlong(points: readonly SectionPoint[], other: readonly SectionPoint[]) {
  const m = other.length;
  for (let pi = 0; pi < points.length; pi += 1) {
    const point = points[pi];
    let matched = false;
    for (let index = 0; index < m; index += 1) {
      const from = other[index];
      const to = other[index === m - 1 ? 0 : index + 1];
      const du = to.u - from.u;
      const dv = to.v - from.v;
      const length = du * du + dv * dv;
      const along = length > 0 ? Math.max(0, Math.min(1, ((point.u - from.u) * du + (point.v - from.v) * dv) / length)) : 0;
      if (Math.hypot(point.u - from.u - du * along, point.v - from.v - dv * along) <= SAME_OUTLINE) {
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

/**
 * The outlines without those of a hole that a body of another colour fills exactly (an inlay): there the rim of the hole
 * and the outline of the filling lie on one another, the one running round the other way. Both in the sketch, they
 * counted as two holes, and the finished body was open where the cut is solid all through.
 */
function withoutFilledHoles(loops: readonly SectionLoop[]) {
  if (loops.length < 2) return loops;
  const gone = new Set<number>();
  const box = ({ points }: SectionLoop): [number, number, number, number] => {
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (let i = 0; i < points.length; i += 1) {
      const { u, v } = points[i];
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    return [minU, maxU, minV, maxV];
  };
  const measured = loops.map((loop) => (loop.closed ? { area: loopArea(loop.points), box: box(loop) } : null));
  for (let a = 0; a < loops.length; a += 1) {
    for (let b = a + 1; b < loops.length && !gone.has(a); b += 1) {
      const one = measured[a];
      const other = measured[b];
      if (!one || !other || gone.has(b) || one.area * other.area >= 0) continue;
      if (
        Math.abs(one.box[0] - other.box[0]) > SAME_OUTLINE
        || Math.abs(one.box[1] - other.box[1]) > SAME_OUTLINE
        || Math.abs(one.box[2] - other.box[2]) > SAME_OUTLINE
        || Math.abs(one.box[3] - other.box[3]) > SAME_OUTLINE
      ) continue;
      if (!runsAlong(loops[a].points, loops[b].points) || !runsAlong(loops[b].points, loops[a].points)) continue;
      gone.add(a).add(b);
    }
  }
  return gone.size > 0 ? loops.filter((_, index) => !gone.has(index)) : loops;
}

/**
 * An outline without the lines that run out and back on themselves, as a cut can leave where bodies of two colours meet:
 * they enclose nothing, and the kernel refuses a sketch with one.
 */
function withoutLinesBack(points: readonly SectionPoint[]) {
  let left: SectionPoint[] | null = null;
  let list: readonly SectionPoint[] = points;
  for (let index = 0; index < list.length && list.length > 3;) {
    const n = list.length;
    const before = list[index === 0 ? n - 1 : index - 1];
    const tip = list[index];
    const after = list[index === n - 1 ? 0 : index + 1];
    const back = Math.hypot(before.u - tip.u, before.v - tip.v);
    const on = Math.hypot(after.u - tip.u, after.v - tip.v);
    if (Math.min(back, on) > 10 * SAME_OUTLINE) {
      const near = back < on ? before : after;
      const far = back < on ? after : before;
      const du = far.u - tip.u;
      const dv = far.v - tip.v;
      const length = Math.max(back, on);
      const along = (near.u - tip.u) * du + (near.v - tip.v) * dv;
      const aside = Math.abs((near.u - tip.u) * dv - (near.v - tip.v) * du);
      if (along > 0 && aside <= SAME_OUTLINE * length) {
        if (!left) {
          left = [...points];
          list = left;
        }
        left.splice(index, 1);
        // Out and back to the very same point: one of the two is enough.
        if (Math.hypot(before.u - after.u, before.v - after.v) <= SAME_OUTLINE) left.splice(left.indexOf(after), 1);
        // What is left may run back a piece further down.
        index = Math.max(0, index - 2);
        continue;
      }
    }
    index += 1;
  }
  return list;
}

/**
 * The cut's outlines as a sketch on `workplane`, the workplane on the cut (sectionPlacementWorkplane), so the
 * sketch's lines lie exactly where the cut is. `loops` are the outlines as sliceMeshContours gives them for
 * that axis and offset, in the frame of a turned section view when there is one.
 */
export function sectionSketchProfile(
  loops: readonly SectionLoop[],
  axis: SectionPlaneAxis,
  offset: number,
  frame: SectionFrame | null,
  workplane: PlacementWorkplane,
): SectionSketch {
  const rings: SketchPiece[][] = [];
  let openLeftOut = 0;
  let total = 0;
  for (const loop of withoutFilledHoles(loops)) {
    if (!loop.closed) {
      openLeftOut += 1;
      continue;
    }
    const flat = withoutLinesBack(loop.points).map((point): DxfPoint => {
      const [x, y, z] = sectionPointFromFrame(sectionPointInFrame(point, axis, offset), frame);
      const local = placementWorkplaneCoordinates(workplane, { x, y, z });
      return [local.x, local.z];
    });
    const ring = outlinePieces(dxfLoopEntities(flat));
    if (ring.length < 3) continue;
    total += ring.length;
    if (total > MAX_SECTION_SKETCH_SEGMENTS) return { profile: null, outlines: 0, openLeftOut, tooMany: true };
    rings.push(ring);
  }
  if (!rings.length) return { profile: null, outlines: 0, openLeftOut, tooMany: false };
  return {
    profile: sketchFromPieceRings(rings, ({ x, y }) => ({ x, z: y }), "cut"),
    outlines: rings.length,
    openLeftOut,
    tooMany: false,
  };
}

/**
 * A mesh's points for "Sketch from outline" (Discussion #2127): in the workplane's own terms, turned so that the
 * kernel's projection, which looks along its z axis, looks straight along the workplane's normal. A point comes out as
 * [x on the workplane, z on the workplane, minus its height over it]: a turn, not a mirror, so the triangles keep
 * their way round for a workplane whose axes run as the plate's do (x, normal, z). One whose axes are mirrored gets its
 * triangles turned round (`flip`), or the kernel would take the body for an inside-out one.
 */
export function meshOnWorkplane(vertices: ReadonlyArray<readonly [number, number, number]>, workplane: PlacementWorkplane) {
  const { xAxis: x, normal: n, zAxis: z } = workplane;
  const determinant = x.x * (n.y * z.z - n.z * z.y) - x.y * (n.x * z.z - n.z * z.x) + x.z * (n.x * z.y - n.y * z.x);
  return {
    vertices: vertices.map(([px, py, pz]): [number, number, number] => {
      const local = placementWorkplaneCoordinates(workplane, { x: px, y: py, z: pz });
      return [local.x, local.z, -local.y];
    }),
    flip: determinant < 0,
  };
}

/**
 * The outline of bodies seen straight onto the workplane (Discussion #2127) as a sketch on it. `loops` are the
 * closed outlines of the projection in the workplane's x and z, outer ones and holes alike, as the kernel's
 * cross-section gives them; round parts are found again as true arcs and circles, as for a cut.
 */
export function outlineSketchProfile(loops: ReadonlyArray<ReadonlyArray<readonly [number, number]>>): SectionSketch {
  const rings: SketchPiece[][] = [];
  let total = 0;
  for (const loop of loops) {
    if (loop.length < 3) continue;
    const ring = outlinePieces(dxfLoopEntities(loop.map(([x, z]): DxfPoint => [x, z])));
    if (ring.length < 3) continue;
    total += ring.length;
    if (total > MAX_SECTION_SKETCH_SEGMENTS) return { profile: null, outlines: 0, openLeftOut: 0, tooMany: true };
    rings.push(ring);
  }
  if (!rings.length) return { profile: null, outlines: 0, openLeftOut: 0, tooMany: false };
  return {
    profile: sketchFromPieceRings(rings, ({ x, y }) => ({ x, z: y }), "outline"),
    outlines: rings.length,
    openLeftOut: 0,
    tooMany: false,
  };
}
