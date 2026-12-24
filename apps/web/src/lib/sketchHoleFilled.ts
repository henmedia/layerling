import { pointInPolygon } from "@/lib/sketchContainment";
import { cadSketchRegions, ringsInCorners, ringsTheWrongWay, sampledPath } from "@/lib/sketchCadProfile";
import { regionsWithHolesInCorners } from "@/lib/sketchCornerHoles";
import type { WorkplaneShape } from "@/types/layerling";

type Point = { x: number; z: number };

const GRID = 12;

function toLine(point: Point, line: readonly Point[]) {
  let nearest = Infinity;
  line.forEach((a, index) => {
    const b = line[(index + 1) % line.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    const square = dx * dx + dz * dz;
    const share = square > 0 ? Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.z - a.z) * dz) / square)) : 0;
    nearest = Math.min(nearest, Math.hypot(point.x - a.x - dx * share, point.z - a.z - dz * share));
  });
  return nearest;
}

/** Points well inside an outline and in none of the others, the ones furthest from every line. */
function pointsWithin(outline: readonly Point[], others: ReadonlyArray<readonly Point[]>): Point[] {
  const xs = outline.map((point) => point.x), zs = outline.map((point) => point.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const found: Array<Point & { room: number }> = [];
  const look = (point: Point) => {
    if (!pointInPolygon(point, outline) || others.some((other) => pointInPolygon(point, other))) return;
    const room = Math.min(...[outline, ...others].map((line) => toLine(point, line)));
    // On a line it says nothing: which side it falls on is chance.
    if (room > 1e-5 * Math.hypot(maxX - minX, maxZ - minZ)) found.push({ ...point, room });
  };
  for (let i = 0; i < GRID; i += 1) {
    for (let j = 0; j < GRID; j += 1) {
      look({ x: minX + ((i + 0.5) / GRID) * (maxX - minX), z: minZ + ((j + 0.5) / GRID) * (maxZ - minZ) });
    }
  }
  // A sliver lies between the points of the grid: the middle of each of its corners then.
  if (found.length === 0) outline.forEach((corner, index) => {
    const [last, next] = [outline.at(index - 1)!, outline[(index + 1) % outline.length]];
    look({ x: (last.x + corner.x + next.x) / 3, z: (last.z + corner.z + next.z) / 3 });
  });
  const most = Math.max(0, ...found.map((point) => point.room));
  return found.filter((point) => point.room >= most / 2);
}

/** The regions a sketch body is extruded from; none for one built another way. */
function extrudedRegions({ sketchProfile: profile, sketchOperation }: WorkplaneShape) {
  // A line, an outline set in and the others are built from outlines of their own.
  if (!profile || profile.stroke || profile.inset || profile.silhouette || profile.keyring || profile.flush || profile.back) return [];
  return sketchOperation && sketchOperation !== "extrude" ? [] : cadSketchRegions(profile);
}

/** The lines of the outlines in the order they go to the kernel, which numbers the edges in it, and which way each is walked. */
const lineOrder = (regions: ReturnType<typeof extrudedRegions>) =>
  regions.map(({ outer, holes }) => [outer, ...holes].map(({ steps }) => steps.map(({ segment, from: first }) => [segment.id, segment.startId === first.id])));

/**
 * Whether an outline lies across another in one of the two sketches, as a bar over a U, and the other one takes the outlines
 * as other bodies and holes: a bar pulled back into an arm is a hole there, with as many edges, but its own in another order.
 */
function acrossOtherwise(before: WorkplaneShape, now: WorkplaneShape) {
  let bars = 0;
  const [was, is] = [before, now].map(({ sketchProfile }) => {
    const across: Array<{ inner: number; outer: number }> = [];
    try {
      const order = sketchProfile ? JSON.stringify(lineOrder(cadSketchRegions(sketchProfile, across))) : null;
      bars += across.length;
      return order;
    } catch {
      // Open lines alone, built as a line: nothing lies across anything.
      return null;
    }
  });
  if (bars === 0) return false;
  // A line round the outlines, one set in and the others: how the bar was cut there before cannot be told from the sketch.
  return was !== is || [before, now].some((shape) => extrudedRegions(shape).length === 0);
}

/**
 * The order a sketch with a hole in a corner of its outline goes to the kernel in, both ways it may be built; null for
 * a sketch without one. The kernel numbers the edges in this order.
 */
function cornerHoleOrder(shape: WorkplaneShape): string | null {
  const regions = extrudedRegions(shape);
  const inCorners = regionsWithHolesInCorners(regions);
  if (!inCorners && regions.every((region) => ringsInCorners(region.outer.steps) === null)) return null;
  return JSON.stringify([regions.some((region) => ringsTheWrongWay(region).length > 0), lineOrder(regions), inCorners && lineOrder(inCorners)]);
}

/**
 * Whether the edges of a body built again from its sketch may have other numbers than those of the body before, though
 * they are as many: a hole in a corner of the outline that was filled and is cut now, or one whose points were dragged
 * so that it is walked the other way round or after another hole. Or a bar across a U that is a hole in the other sketch.
 * Never for a sketch without either.
 */
export function sketchEdgesRenumbered(before: WorkplaneShape, now: WorkplaneShape): boolean {
  return sketchHoleFilled(before) || cornerHoleOrder(before) !== cornerHoleOrder(now) || acrossOtherwise(before, now);
}

/**
 * Whether this extruded sketch body has a hole filled that shares a corner with its outline, as versions up to 1.212.0
 * built it where the drawing ran the same way round both. Built again from its sketch the hole is cut: as many edges,
 * but the hole's own in another order, so none of the old body's numbers may be used on the new one. Read off the top
 * of the body's mesh; a body without one is taken for such a one, as its edges are then found by their places.
 */
export function sketchHoleFilled(shape: WorkplaneShape): boolean {
  const regions = extrudedRegions(shape);
  const wrong = regions.map(ringsTheWrongWay);
  if (wrong.every((rings) => rings.length === 0)) return false;
  const positions = shape.importedMesh?.positions;
  if (!positions?.length) return true;
  const outers = regions.map((region) => sampledPath(region.outer));
  const drawn = box(outers.flat());
  const meshed = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  let top = -Infinity, foot = Infinity;
  for (let index = 0; index + 2 < positions.length; index += 3) {
    meshed.minX = Math.min(meshed.minX, positions[index]);
    meshed.maxX = Math.max(meshed.maxX, positions[index]);
    top = Math.max(top, positions[index + 1]);
    foot = Math.min(foot, positions[index + 1]);
    meshed.minZ = Math.min(meshed.minZ, positions[index + 2]);
    meshed.maxZ = Math.max(meshed.maxZ, positions[index + 2]);
  }
  const flat = (top - foot) * 1e-4;
  const cap: Point[][] = [];
  for (let index = 0; index + 8 < positions.length; index += 9) {
    if ([1, 4, 7].some((height) => positions[index + height] < top - flat)) continue;
    cap.push([0, 3, 6].map((corner) => ({
      x: drawn.minX + ((positions[index + corner] - meshed.minX) / (meshed.maxX - meshed.minX)) * (drawn.maxX - drawn.minX),
      z: drawn.minZ + ((positions[index + corner + 2] - meshed.minZ) / (meshed.maxZ - meshed.minZ)) * (drawn.maxZ - drawn.minZ),
    })));
  }
  const covered = (point: Point) => cap.some((triangle) => pointInPolygon(point, triangle));
  return wrong.some((rings, at) => {
    const all = (ringsInCorners(regions[at].outer.steps) ?? []).map((ring) => ({ ring, line: sampledPath(ring) }));
    return rings.some(({ steps, depth }) => {
      const own = all.find(({ ring }) => ring.steps[0] === steps[0])!;
      const inner = all.filter((other) => other !== own && other.ring.depth > depth).map(({ line }) => line);
      const free = regions.flatMap((region, index) => (index === at ? region.holes.map((hole) => sampledPath(hole)) : [outers[index]]));
      const points = pointsWithin(own.line, [...inner, ...free.filter((line) => line.every((point) => pointInPolygon(point, own.line)))]);
      // Nowhere to look: taken for filled, as without a mesh.
      if (points.length === 0) return true;
      return depth % 2 === 1 ? points.some(covered) : !points.every(covered);
    });
  });
}

function box(points: readonly Point[]) {
  const result = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const { x, z } of points) {
    result.minX = Math.min(result.minX, x);
    result.maxX = Math.max(result.maxX, x);
    result.minZ = Math.min(result.minZ, z);
    result.maxZ = Math.max(result.maxZ, z);
  }
  return result;
}
