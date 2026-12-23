import type * as THREE from "three";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";

type Point = [number, number, number];

/**
 * The edges of a saved body turned and mirrored by `change` around their bounding box's middle,
 * so `matchingEdgeIds` compares them against a body that was turned or mirrored since the step was laid
 * without re-preparing the old body in another pose (keeping its stored `edgeIds` exact).
 */
export function edgesCarriedByPose(edges: readonly CadModifierEdge[], change: THREE.Matrix4 | null): CadModifierEdge[] {
  if (!change || !edges.length) return edges as CadModifierEdge[];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const edge of edges) {
    for (let i = 0; i + 2 < edge.points.length; i += 3) {
      const x = edge.points[i], y = edge.points[i + 1], z = edge.points[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (!Number.isFinite(minX)) return edges as CadModifierEdge[];
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
  const e = change.elements;
  return edges.map((edge) => {
    const points = new Array<number>(edge.points.length);
    for (let i = 0; i + 2 < edge.points.length; i += 3) {
      const dx = edge.points[i] - cx;
      const dy = edge.points[i + 1] - cy;
      const dz = edge.points[i + 2] - cz;
      points[i] = cx + e[0] * dx + e[4] * dy + e[8] * dz;
      points[i + 1] = cy + e[1] * dx + e[5] * dy + e[9] * dz;
      points[i + 2] = cz + e[2] * dx + e[6] * dy + e[10] * dz;
    }
    return { ...edge, points };
  });
}

function edgePoints(edge: CadModifierEdge): Point[] {
  const points: Point[] = [];
  for (let index = 0; index + 2 < edge.points.length; index += 3) points.push([edge.points[index], edge.points[index + 1], edge.points[index + 2]]);
  return points;
}

/** Every point of the edges, moved into the box of all of them scaled to 0..1 per axis. */
function normalizer(edges: readonly CadModifierEdge[]) {
  const min: Point = [Infinity, Infinity, Infinity];
  const max: Point = [-Infinity, -Infinity, -Infinity];
  edges.forEach((edge) => edgePoints(edge).forEach((point) => point.forEach((value, axis) => {
    min[axis] = Math.min(min[axis], value);
    max[axis] = Math.max(max[axis], value);
  })));
  return (point: Point): Point => point.map((value, axis) => (value - min[axis]) / Math.max(1e-6, max[axis] - min[axis])) as Point;
}

function meanNearest(from: readonly Point[], to: readonly Point[]) {
  if (!from.length || !to.length) return Infinity;
  return from.reduce((sum, [x, y, z]) => sum + Math.min(...to.map(([u, v, w]) => Math.hypot(x - u, y - v, z - w))), 0) / from.length;
}

/**
 * The angle threshold needed so every selectable stored edge in `pickedIds` stays in the candidate set when
 * rematching or relaying a saved treatment (e.g. a polygon's 19.7 deg edges saved after lowering the threshold below 25 deg).
 * Uses the same +1e-3 angle tolerance as `selectableCadModifierEdge`, leaves `baseAngle` unchanged when every stored edge
 * already meets it, and ignores smooth edges below 1 deg.
 */
export function sharpAngleForEdges(
  edges: readonly CadModifierEdge[],
  pickedIds: readonly number[],
  baseAngle: number,
): number {
  const picked = new Set(pickedIds);
  let lowest = baseAngle;
  for (const edge of edges) {
    if (!picked.has(edge.id) || !edge.selectable || !edge.manifold || edge.boundary || edge.angle + 1e-3 < 1) continue;
    if (edge.angle + 1e-3 >= baseAngle) continue;
    if (edge.angle < lowest) lowest = edge.angle;
  }
  return lowest < baseAngle ? Math.max(1, Math.floor(lowest)) : baseAngle;
}

/**
 * The picked edges of a body built anew from its changed sketch, by their numbers (#1804). A corner of the outline
 * dragged elsewhere takes its edges with it, so they do not lie where they lay, and in a frame that has grown the
 * others do not either. But a body built the same way from an outline with as many pieces has as many edges, and the
 * kernel numbers them in the same order: edge 7 is the edge 7 was. Taken only when both bodies have the same number
 * of edges and each picked edge is, under its number, still an edge that can be picked and of the same kind, straight
 * or curved. An edge that could not be picked on the old body either (a corner edge the kernel took along) is passed
 * over: the kernel takes it along again. Null otherwise.
 */
export function sameNumberedEdgeIds(
  oldEdges: readonly CadModifierEdge[],
  pickedIds: readonly number[],
  newEdges: readonly CadModifierEdge[],
  candidateIds: readonly number[],
  oldCandidateIds: readonly number[],
): number[] | null {
  if (oldEdges.length !== newEdges.length) return null;
  const straight = (edge: CadModifierEdge) => edge.points.length <= 6;
  const oldCandidates = new Set(oldCandidateIds);
  const newCandidates = new Set(candidateIds);
  const oldById = new Map(oldEdges.map((edge) => [edge.id, edge]));
  const newById = new Map(newEdges.map((edge) => [edge.id, edge]));
  const matched: number[] = [];
  for (const id of pickedIds) {
    if (!oldCandidates.has(id)) continue;
    const before = oldById.get(id);
    const after = newById.get(id);
    if (!before || !after || !newCandidates.has(id) || straight(before) !== straight(after)) return null;
    matched.push(id);
  }
  return matched.length ? matched : null;
}

const WALK_STEPS = 16;
/** How far apart, both ways together, an edge and its partner may lie after a fillet or chamfer got another size. */
const ALONG_REACH = 0.15;

/** Points in even steps along a line of points, both ends among them. */
function walked(line: readonly Point[]): Point[] {
  if (line.length < 2) return [...line];
  const lengths = line.slice(1).map((point, index) => Math.hypot(point[0] - line[index][0], point[1] - line[index][1], point[2] - line[index][2]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (total < 1e-12) return [line[0]];
  const points: Point[] = [];
  let piece = 0;
  let before = 0;
  for (let step = 0; step <= WALK_STEPS; step += 1) {
    const at = (total * step) / WALK_STEPS;
    while (piece < lengths.length - 1 && before + lengths[piece] < at) {
      before += lengths[piece];
      piece += 1;
    }
    const share = lengths[piece] > 1e-12 ? Math.min(1, Math.max(0, (at - before) / lengths[piece])) : 0;
    const from = line[piece];
    const to = line[piece + 1];
    points.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share]);
  }
  return points;
}

function toSegment([x, y, z]: Point, [ax, ay, az]: Point, [bx, by, bz]: Point) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const square = dx * dx + dy * dy + dz * dz;
  const share = square > 1e-18 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / square)) : 0;
  return Math.hypot(x - ax - dx * share, y - ay - dy * share, z - az - dz * share);
}

/** How far the points lie from a line of points, on average. */
function meanToLine(points: readonly Point[], line: readonly Point[]) {
  if (!points.length || !line.length) return Infinity;
  if (line.length === 1) return meanNearest(points, line);
  return points.reduce((sum, point) => {
    let nearest = Infinity;
    for (let index = 0; index + 1 < line.length; index += 1) nearest = Math.min(nearest, toSegment(point, line[index], line[index + 1]));
    return sum + nearest;
  }, 0) / points.length;
}

/** How far apart (mm) an edge may lie on two joins of the same body and still be the same edge: ten times what the joins move a face. */
const SAME_EDGE_REACH = 0.02;

/** Whether each number names the same edge on two joins of one body in the same place: it runs where the other runs, from end to end. */
export function numbersNameSameEdges(former: readonly CadModifierEdge[], today: readonly CadModifierEdge[], ids: readonly number[]): boolean {
  const onLine = (points: readonly Point[], line: readonly Point[]) => points.every((point) => line.some((from, index) => index + 1 < line.length && toSegment(point, from, line[index + 1]) <= SAME_EDGE_REACH));
  return ids.every((id) => {
    const [before, now] = [former, today].map((edges) => edges.find((edge) => edge.id === id));
    if (!before || !now) return false;
    const [was, is] = [edgePoints(before), edgePoints(now)];
    return onLine(walked(was), is) && onLine(walked(is), was);
  });
}

/**
 * The edges of a rebuilt body that lie where the picked edges of the old one lay, each body taken in its own
 * bounds, so a body stretched in between still finds them. The kernel numbers the edges of a stretched body
 * otherwise: the seam of an oval tube comes first, the top rim of a round one (forum, 621213). Null when an
 * edge finds no partner.
 *
 * `along`: for a body whose older fillet or chamfer got another size (Discussion #175). Its edges are the old ones cut
 * shorter or longer at their ends, and a straight edge is two points only: measured point to point, an edge that lost
 * 3 mm at each end was already "gone". So both edges are walked in even steps and measured to the line of the other,
 * which a shortened edge still lies on. The rounding's own edges move with its size, a corner arc of 3 mm to where one
 * of 7 mm lies, so an edge may lie a little further off than otherwise; in return the edge found must have no old edge
 * nearer to it than the one that asks, or a neighbour would stand in for an edge that is gone.
 */
export function matchingEdgeIds(
  oldEdges: readonly CadModifierEdge[],
  pickedIds: readonly number[],
  newEdges: readonly CadModifierEdge[],
  candidateIds: readonly number[],
  along = false,
): number[] | null {
  const oldPlace = normalizer(oldEdges);
  const newPlace = normalizer(newEdges);
  const placed = (edge: CadModifierEdge, place: (point: Point) => Point) => {
    const points = edgePoints(edge).map(place);
    return along ? { points: walked(points), line: points } : { points, line: null };
  };
  const apart = (from: { points: Point[]; line: Point[] | null }, to: { points: Point[]; line: Point[] | null }) => (
    to.line ? meanToLine(from.points, to.line) : meanNearest(from.points, to.points)
  );
  const candidateSet = new Set(candidateIds);
  const candidates = newEdges.filter((edge) => candidateSet.has(edge.id)).map((edge) => ({ id: edge.id, ...placed(edge, newPlace) }));
  const oldById = new Map(oldEdges.map((edge) => [edge.id, edge]));
  // Every old edge placed once, and only when `along` asks for the others: each picked edge is held against all of them.
  let oldPlaced: Map<number, ReturnType<typeof placed>> | null = null;
  const placedOld = (edge: CadModifierEdge) => {
    if (!along) return placed(edge, oldPlace);
    oldPlaced ??= new Map(oldEdges.map((entry) => [entry.id, placed(entry, oldPlace)]));
    return oldPlaced.get(edge.id) ?? placed(edge, oldPlace);
  };
  const taken = new Set<number>();
  const matched: number[] = [];
  for (const id of pickedIds) {
    const old = oldById.get(id);
    if (!old) return null;
    const own = placedOld(old);
    let best: { id: number; distance: number } | null = null;
    for (const candidate of candidates) {
      if (taken.has(candidate.id)) continue;
      const distance = apart(own, candidate) + apart(candidate, own);
      if (!best || distance < best.distance) best = { id: candidate.id, distance };
    }
    // Further off than a twentieth of the body: that edge is gone, not moved.
    if (!best || best.distance > (along ? ALONG_REACH : 0.1)) return null;
    if (along) {
      const found = candidates.find((candidate) => candidate.id === best!.id)!;
      const nearer = oldEdges.some((other) => {
        if (other.id === id) return false;
        const theirs = placedOld(other);
        return apart(theirs, found) + apart(found, theirs) < best!.distance - 1e-9;
      });
      if (nearer) return null;
    }
    taken.add(best.id);
    matched.push(best.id);
  }
  return matched;
}
