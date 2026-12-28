import type * as THREE from "three";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { GRIDFINITY_FLOOR } from "@/lib/gridfinityGeometry";
import { shellGridFloor } from "@/lib/shellGridLimits";
import { shellOpenSides } from "@/lib/shellLimits";
import { poseMatrix } from "@/lib/shellRebuildPose";
import { shellStackFloor, shellStackRoom } from "@/lib/shellStackLimits";
import { preservesEdgeTreatmentSize, resizedImportedCoordinates, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { EdgeTreatmentFeature, WorkplaneShape } from "@/types/layerling";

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
 * Whether `oldParts` and `freshParts` were prepared through the same part representations (`"brep"`, `"exact"`, or `"mesh"`).
 * When a preserved B-Rep (e.g. an offset or filleted body) falls back to its retessellated mesh on resize, or an opened group
 * collapses to one mesh, edge numbers come from a different builder and must be matched by place instead of `sameNumberedEdgeIds`.
 */
export function samePreparedPartKinds(oldParts: readonly string[], freshParts: readonly string[]): boolean {
  return oldParts.length === freshParts.length && oldParts.every((kind, index) => kind === freshParts[index]);
}

/**
 * The edges of `before` where they lie on `restored`, the same body at another size. A body stretches along its own axes,
 * which `matchingEdgeIds` does not know: of one turned by 30 degrees it found no edge again. And with "Keep edge size when
 * resizing" on, its chamfers stay as wide as they were while the rest stretches, so by its share of the body an edge
 * beside one is somewhere else, up to a quarter of the body off, and counted as gone. Null for such a body that was no
 * longer at the size its mesh was made in.
 */
export function edgesCarriedByResize(edges: readonly CadModifierEdge[], before: WorkplaneShape, restored: WorkplaneShape): CadModifierEdge[] | null {
  const keepsSize = preservesEdgeTreatmentSize(restored);
  const mesh = restored.importedMesh;
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
  if (keepsSize && !(mesh && near(shapeWidth(before), mesh.baseWidth) && near(before.height, mesh.baseHeight) && near(shapeDepth(before), mesh.baseDepth))) return null;
  const stretch = [shapeWidth(restored) / shapeWidth(before), restored.height / before.height, shapeDepth(restored) / shapeDepth(before)];
  if (!stretch.every((factor) => Number.isFinite(factor) && factor > 0)) return null;
  // Into the body's own frame (middle at x = z = 0, bottom at y = 0), resized there as its mesh is, and turned as it stands now.
  const back = poseMatrix(before).invert().elements;
  const on = poseMatrix(restored).elements;
  const turned = (m: readonly number[], x: number, y: number, z: number) => [0, 1, 2].map((row) => m[row] * x + m[row + 4] * y + m[row + 8] * z);
  const middle = (before.elevation ?? 0) + before.height / 2;
  return edges.map((edge) => {
    const own: number[] = [];
    for (let i = 0; i + 2 < edge.points.length; i += 3) {
      const [x, y, z] = turned(back, edge.points[i] - before.x, edge.points[i + 1] - middle, edge.points[i + 2] - before.z);
      own.push(x, y + before.height / 2, z);
    }
    const resized = keepsSize ? resizedImportedCoordinates(restored, own) : own.map((value, index) => value * stretch[index % 3]);
    const points: number[] = [];
    for (let i = 0; i + 2 < resized.length; i += 3) points.push(...turned(on, resized[i], resized[i + 1] - restored.height / 2, resized[i + 2]));
    return { ...edge, points };
  });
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

/** Further off than this, both ways together (a twentieth of the body each way), an edge is gone, not moved. */
const GONE_REACH = 0.1;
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

/** How far a round rim and its counterpart cut into other pieces may lie apart, both ways together. */
const RIM_REACH = 0.05;
/** How far the points of an arc may lie off its circle, as a share of the radius: the rim of a mesh of 16 sides is a wave 1.1 % off. */
const ARC_SHARE = 0.025;
/** How far the circles of two arcs of one rim may differ, as a share of the radius: halves of a rim of 16 sides differ by 0.5 %, while a thin wall has two rims close by. */
const SAME_SHARE = 0.01;
/** How much of its circle a line of arcs has to go round to be a whole rim, one narrow notch in it at most: half a rim lies close to its circle on a large plate, and so does the bow of a D-shaped hole. */
const WHOLE_SHARE = 0.85;
/** Two ends of edges that meet, in mm. */
const TOUCHING = 2e-3;

/** Edges that make up one round line: a circle, an arc, or arcs of one circle that run on into each other. `onCircle`: how many edges lie on that circle in all, apart from it as well. `share`: how much of the circle it goes round. */
type RoundLine = { ids: number[]; line: Point[]; onCircle: number; circle: boolean; share: number };
type Arc = { id: number; line: Point[]; center: Point; normal: Point; radius: number; closed: boolean };

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: Point) => Math.hypot(...a);
const meets = (a: Point, b: Point) => length(minus(a, b)) <= TOUCHING;

/** The circle an edge runs along, or null for one that is straight, bent otherwise or not flat. */
function arcOf(edge: CadModifierEdge): Arc | null {
  const line = edgePoints(edge);
  if (line.length < 4) return null;
  const closed = meets(line[0], line[line.length - 1]);
  // Even steps, so that a stretch with many points does not pull the circle to itself.
  const points = walked(line);
  const a = points[0], b = points[Math.round(points.length / 3)], c = points[Math.round((points.length * 2) / 3)];
  const across = cross(minus(b, a), minus(c, a));
  const area = length(across);
  const reach = Math.max(length(minus(b, a)), length(minus(c, a)), length(minus(c, b)));
  if (!(area > 1e-3 * reach * reach)) return null;
  const normal = across.map((value) => value / area) as Point;
  const u = minus(b, a).map((value) => value / length(minus(b, a))) as Point;
  const v = cross(normal, u);
  // The circle through all points (Kasa): x² + y² = 2 p x + 2 q y + r.
  const flat = points.slice(0, closed ? -1 : undefined).map((point) => [dot(minus(point, a), u), dot(minus(point, a), v)]);
  const mean = [0, 1].map((axis) => flat.reduce((sum, point) => sum + point[axis], 0) / flat.length);
  let xx = 0, xy = 0, yy = 0, xz = 0, yz = 0;
  for (const point of flat) {
    const x = point[0] - mean[0], y = point[1] - mean[1], z = x * x + y * y;
    xx += x * x; xy += x * y; yy += y * y; xz += x * z; yz += y * z;
  }
  const det = xx * yy - xy * xy;
  if (!(Math.abs(det) > 1e-12 * xx * yy)) return null;
  const p = (xz * yy - yz * xy) / (2 * det), q = (yz * xx - xz * xy) / (2 * det);
  const radius = Math.sqrt(p * p + q * q + (xx + yy) / flat.length);
  const center = a.map((value, axis) => value + (p + mean[0]) * u[axis] + (q + mean[1]) * v[axis]) as Point;
  const slack = radius * ARC_SHARE;
  if (!points.every((point) => Math.abs(length(minus(point, center)) - radius) <= slack && Math.abs(dot(minus(point, a), normal)) <= slack)) return null;
  return { id: edge.id, line, center, normal, radius, closed };
}

/** Every circle and arc of a body, arcs in one plane with one centre and one radius that run on into each other as one line. */
function roundLines(edges: readonly CadModifierEdge[]): RoundLine[] {
  const arcs = edges.map(arcOf).filter((arc) => arc !== null);
  const open = arcs.filter((arc) => !arc.closed);
  const ends = (line: Point[]) => [
    { at: line[0], into: minus(line[1], line[0]) },
    { at: line[line.length - 1], into: minus(line[line.length - 2], line[line.length - 1]) },
  ];
  const sameCircle = (arc: Arc, other: Arc) => {
    const slack = arc.radius * SAME_SHARE;
    const between = minus(other.center, arc.center);
    return Math.abs(other.radius - arc.radius) <= slack && length(between) <= slack
      // Two rims a low step apart lie on two circles, however large they are.
      && Math.abs(dot(between, arc.normal)) <= Math.max(TOUCHING, arc.radius * 1e-4)
      && Math.abs(dot(other.normal, arc.normal)) >= 1 - 1e-3;
  };
  const onCircle = (arc: Arc) => arcs.filter((other) => sameCircle(arc, other)).length;
  /** The one arc that goes on where this one ends; none, or several, and the line ends there. */
  const next = (arc: Arc, end: { at: Point; into: Point }) => {
    const going = open.filter((other) => other !== arc && sameCircle(arc, other)
      && ends(other.line).some(({ at, into }) => meets(at, end.at) && dot(into, end.into) < -0.5 * length(into) * length(end.into)));
    return going.length === 1 ? going[0] : null;
  };
  const found: RoundLine[] = arcs.filter((arc) => arc.closed).map((arc) => ({ ids: [arc.id], line: arc.line, onCircle: onCircle(arc), circle: true, share: 1 }));
  const used = new Set<Arc>();
  for (const first of open) {
    if (used.has(first)) continue;
    used.add(first);
    const ids = [first.id];
    let line = first.line;
    // On from the last point, then, the line turned round, on from the first.
    for (let turn = 0; turn < 2; turn += 1) {
      let last = turn === 0 ? first : open.find((arc) => arc.id === ids[0])!;
      for (;;) {
        const going = next(last, ends(line)[1]);
        if (!going || used.has(going)) break;
        used.add(going);
        ids.push(going.id);
        const onward = meets(going.line[0], line[line.length - 1]) ? going.line : [...going.line].reverse();
        line = [...line, ...onward.slice(1)];
        last = going;
      }
      line = [...line].reverse();
    }
    const run = line.reduce((sum, point, index) => sum + (index ? length(minus(point, line[index - 1])) : 0), 0);
    found.push({ ids, line, onCircle: onCircle(first), circle: false, share: run / (2 * Math.PI * first.radius) });
  }
  return found;
}

/** What keeps its thickness at the ends of one axis when a hollow body gets another size, in mm: at its start and its end. */
type HollowBand = { old: readonly [number, number]; fresh: readonly [number, number] };
/** One way a hollow body's inside may have moved: a band for each axis, x, y (up) and z. */
export type HollowBands = readonly [HollowBand, HollowBand, HollowBand];

/**
 * How high the part at the bottom of a hollowed body is that stays as it is at every height, in mm: the floor as thick as
 * the kernel makes it (the shell branch of cadModifier.worker.ts), and of a hollow stacking foot, whose floor is only a wall
 * thick, the foot and its widening, which end where the floor of a solid one lies.
 */
const shellFootHeight = ({ amount: wall, openings, shellFloor, shellGrid, shellStack }: EdgeTreatmentFeature) => {
  if (shellOpenSides(openings).includes("bottom")) return 0;
  const raised = shellStack ? shellStackFloor(shellStack, wall) : 0;
  // A Gridfinity floor stands on a solid foot, whatever foot is asked for.
  if (shellGrid) return Math.max(0, raised - GRIDFINITY_FLOOR) + shellGridFloor(shellGrid);
  return shellStack ? raised : shellFloor ?? wall;
};
const lastShell = (shape: WorkplaneShape) => {
  const features = shape.edgeTreatments ?? [];
  const at = features.map((feature) => feature.kind).lastIndexOf("shell");
  if (at < 0) return null;
  const shell = features[at];
  // Edges rounded after the hollowing lie their radius further in than the wall: one radius, or several on top of each other.
  const radii = features.slice(at + 1).map((feature) => Math.max(Math.abs(feature.amount), Math.abs(feature.endAmount ?? 0), Math.abs(feature.sideAmount ?? 0)));
  // No wall lies across an open top, so a floor may reach almost up to it. Only the dividers of a stackable box end below
  // it, to leave the foot of the next one its room; a Gridfinity floor and a loose insert do without that.
  const room = shell.shellStack && shell.shellDividers && !shell.shellDividers.insert && !shell.shellGrid ? shellStackRoom(shell.shellStack) : 0;
  const top = shellOpenSides(shell.openings).includes("top") ? room : shell.amount;
  return { wall: shell.amount, floor: shellFootHeight(shell), top, deeper: [0, Math.max(0, ...radii), radii.reduce((sum, radius) => sum + radius, 0)] };
};
const quarterTurned = (angle: number | undefined) => Math.abs((angle ?? 0) - Math.round((angle ?? 0) / 90) * 90) < 1e-3;
const upright = (shape: WorkplaneShape) => Math.abs(shape.rotationX ?? 0) < 1e-3 && Math.abs(shape.rotationZ ?? 0) < 1e-3 && !shape.mirrorY;

/**
 * For `matchingEdgeIds`: what stays as thick as it is between a hollow body and the same body hollowed again at another
 * size or with other walls. A floor of 1 mm lies at a sixth of a body 6 mm high and at more than a fifth of one 4.5 mm
 * high; taken for stretched along, its edges counted as gone and the body kept its squashed walls (issue #2768).
 * Null where one of the two is not hollowed. Empty for a hollow body whose walls do not run along the axes: nothing is
 * known of its inside then but that it is hollow.
 */
export function hollowWallBands(old: WorkplaneShape, fresh: WorkplaneShape): HollowBands[] | null {
  const was = lastShell(old);
  const is = lastShell(fresh);
  if (!was || !is) return null;
  // The edges are read as the body stands, and a body turned before it was hollowed has its turn in its mesh.
  const hollowedFrom = (fresh.edgeTreatmentHistory ?? []).filter((entry) => entry.feature.kind === "shell").at(-1)?.before;
  const along = [old, fresh].every((shape) => upright(shape) && quarterTurned(shape.rotation))
    && [hollowedFrom?.rotation, hollowedFrom?.rotationX, hollowedFrom?.rotationZ].every(quarterTurned);
  if (!along) return [];
  const bands = (deeper: number, deeperNow: number): HollowBands => {
    const side: HollowBand = { old: [was.wall + deeper, was.wall + deeper], fresh: [is.wall + deeperNow, is.wall + deeperNow] };
    return [side, { old: [was.floor + deeper, was.top + deeper], fresh: [is.floor + deeperNow, is.top + deeperNow] }, side];
  };
  return was.deeper
    .map((deeper, index) => [deeper, is.deeper[index]] as const)
    .filter(([deeper, now], index, all) => all.findIndex(([other, otherNow]) => other === deeper && otherNow === now) === index)
    .map(([deeper, now]) => bands(deeper, now));
}

const edgeBounds = (edges: readonly CadModifierEdge[]) => {
  const min: Point = [Infinity, Infinity, Infinity];
  const max: Point = [-Infinity, -Infinity, -Infinity];
  for (const edge of edges) for (const point of edgePoints(edge)) point.forEach((value, axis) => {
    min[axis] = Math.min(min[axis], value);
    max[axis] = Math.max(max[axis], value);
  });
  return { min, max };
};

type PlacedLine = { points: Point[]; min: Point; max: Point };
const placedLine = (points: Point[]): PlacedLine => ({
  points,
  min: [0, 1, 2].map((axis) => points.reduce((least, point) => Math.min(least, point[axis]), Infinity)) as Point,
  max: [0, 1, 2].map((axis) => points.reduce((most, point) => Math.max(most, point[axis]), -Infinity)) as Point,
});
/** How far apart two lines lie, both ways together, or Infinity where that is `limit` or more. */
const linesApart = (one: PlacedLine, other: PlacedLine, limit: number) => {
  const gap = Math.hypot(...[0, 1, 2].map((axis) => Math.max(0, one.min[axis] - other.max[axis], other.min[axis] - one.max[axis])));
  if (gap * 2 >= limit) return Infinity;
  const there = meanNearest(one.points, other.points);
  return there + gap >= limit ? Infinity : there + meanNearest(other.points, one.points);
};

/**
 * `matchingEdgeIds` for a hollow body made again at another size. Its outside is stretched along, its inside keeps its
 * distance to the outside, and of a round wall neither says which edge is which: so each old edge is laid on the new body
 * every way it may have gone, and the nearest counts. An edge found that another old edge lies nearer to is that one's:
 * rather none than a rounding on the wrong side of the wall.
 */
function matchingHollowEdgeIds(oldEdges: readonly CadModifierEdge[], pickedIds: readonly number[], newEdges: readonly CadModifierEdge[], candidateIds: readonly number[], bands: readonly HollowBands[]): number[] | null {
  const was = edgeBounds(oldEdges);
  const is = edgeBounds(newEdges);
  const oldSize = was.max.map((value, axis) => Math.max(1e-6, value - was.min[axis]));
  const newSize = is.max.map((value, axis) => Math.max(1e-6, value - is.min[axis]));
  const stretched = (value: number, axis: number) => (value - was.min[axis]) / oldSize[axis];
  const kept = (value: number, axis: number, { old, fresh }: HollowBand) => {
    const middle = oldSize[axis] - old[0] - old[1];
    const middleNow = newSize[axis] - fresh[0] - fresh[1];
    // Walls that meet leave no inside to speak of.
    if (middle < 1e-6 || middleNow < 1e-6) return stretched(value, axis);
    const from = value - was.min[axis];
    const at = from <= old[0] ? from * fresh[0] / Math.max(1e-9, old[0])
      : from >= oldSize[axis] - old[1] ? newSize[axis] - (oldSize[axis] - from) * fresh[1] / Math.max(1e-9, old[1])
        : fresh[0] + (from - old[0]) * middleNow / middle;
    return at / newSize[axis];
  };
  const ways: Array<(point: Point) => Point> = [
    (point) => point.map(stretched) as Point,
    ...bands.map((band) => (point: Point) => point.map((value, axis) => kept(value, axis, band[axis])) as Point),
  ];
  const oldById = new Map(oldEdges.map((edge) => [edge.id, edge]));
  const laid = new Map<number, PlacedLine[]>();
  const laidOld = (edge: CadModifierEdge) => {
    const known = laid.get(edge.id);
    if (known) return known;
    const points = edgePoints(edge);
    const made = ways.map((way) => placedLine(points.map(way)));
    laid.set(edge.id, made);
    return made;
  };
  const apart = (lines: readonly PlacedLine[], to: PlacedLine, limit: number) => lines.reduce((least, line) => Math.min(least, linesApart(line, to, least)), limit);
  const candidateSet = new Set(candidateIds);
  const candidates = newEdges.filter((edge) => candidateSet.has(edge.id)).map((edge) => ({
    id: edge.id,
    line: placedLine(edgePoints(edge).map((point) => point.map((value, axis) => (value - is.min[axis]) / newSize[axis]) as Point)),
  }));
  const taken = new Set<number>();
  const matched: number[] = [];
  for (const id of pickedIds) {
    const old = oldById.get(id);
    if (!old) return null;
    let best: (typeof candidates)[number] | null = null;
    let distance = Infinity;
    for (const candidate of candidates) {
      if (taken.has(candidate.id)) continue;
      const here = apart(laidOld(old), candidate.line, distance);
      if (here < distance) {
        distance = here;
        best = candidate;
      }
    }
    if (!best || distance > GONE_REACH) return null;
    const found = best.line;
    const reach = distance - 1e-6;
    if (reach > 0 && oldEdges.some((other) => other.id !== id && apart(laidOld(other), found, reach) < reach)) return null;
    taken.add(best.id);
    matched.push(best.id);
  }
  return matched;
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
 *
 * `hollow`: the bands of a hollow body (`hollowWallBands`), whose walls stay as thick as they are while the rest stretches.
 *
 * A round rim can be one circle on one body and two arcs on the other: a mesh body built with exact edges has it whole
 * (withExactEdgeSession in the CAD worker). Then it is found as a whole, all pieces for all pieces, or not at all: one
 * piece for the other would leave half a rim sharp. Arcs for arcs and circles for circles are not touched by this.
 */
export function matchingEdgeIds(
  oldEdges: readonly CadModifierEdge[],
  pickedIds: readonly number[],
  newEdges: readonly CadModifierEdge[],
  candidateIds: readonly number[],
  along = false,
  hollow: readonly HollowBands[] | null = null,
): number[] | null {
  const oldLines = roundLines(oldEdges);
  const newLines = roundLines(newEdges);
  const meet = (one: RoundLine[], other: RoundLine[]) => one.some(({ circle }) => circle) && other.some(({ circle }) => !circle);
  if (!meet(oldLines, newLines) && !meet(newLines, oldLines)) return matchingSingleEdgeIds(oldEdges, pickedIds, newEdges, candidateIds, along, hollow);
  const lineOf = (lines: readonly RoundLine[], id: number) => lines.find(({ ids }) => ids.includes(id));
  const whole = new Map<number, number[]>();
  if (!hollow || along) {
    const [oldPlace, newPlace] = [normalizer(oldEdges), normalizer(newEdges)];
    const before = oldLines.map((line) => ({ ...line, line: line.line.map(oldPlace) }));
    const now = newLines.map((line) => ({ ...line, line: line.line.map(newPlace) }));
    const between = (a: RoundLine, b: RoundLine) => meanToLine(walked(a.line), b.line) + meanToLine(walked(b.line), a.line);
    for (const rim of before) {
      // A rim parted by notches lies in lines that do not touch: which of them are one rim is not told.
      if (rim.share < WHOLE_SHARE || rim.onCircle > rim.ids.length || !rim.ids.every((id) => pickedIds.includes(id))) continue;
      let best: { line: RoundLine; distance: number } | null = null;
      for (const line of now) {
        const distance = between(rim, line);
        if (!best || distance < best.distance) best = { line, distance };
      }
      if (!best || best.distance > RIM_REACH || best.line.circle === rim.circle) continue;
      // Every piece can be picked, and the rim is no other old one's.
      const { line, distance } = best;
      if (line.share < WHOLE_SHARE || line.onCircle > line.ids.length || !line.ids.every((id) => candidateIds.includes(id)) || before.some((other) => other !== rim && between(other, line) <= distance + 1e-9)) continue;
      rim.ids.forEach((id, index) => whole.set(id, index === 0 ? line.ids : []));
    }
  }
  const taken = new Set([...whole.values()].flat());
  const rest = pickedIds.filter((id) => !whole.has(id));
  const single = rest.length ? matchingSingleEdgeIds(oldEdges, rest, newEdges, candidateIds.filter((id) => !taken.has(id)), along, hollow) : [];
  if (!single) return null;
  const cutOtherwise = rest.some((id, index) => {
    const from = lineOf(oldLines, id);
    const to = lineOf(newLines, single[index]);
    return from && to && from.circle !== to.circle;
  });
  if (cutOtherwise) return null;
  const singles = new Map(rest.map((id, index) => [id, single[index]]));
  return pickedIds.flatMap((id) => whole.get(id) ?? [singles.get(id)!]);
}

/** `matchingEdgeIds` edge by edge, one new one for each old one. */
function matchingSingleEdgeIds(
  oldEdges: readonly CadModifierEdge[],
  pickedIds: readonly number[],
  newEdges: readonly CadModifierEdge[],
  candidateIds: readonly number[],
  along: boolean,
  hollow: readonly HollowBands[] | null,
): number[] | null {
  if (hollow && !along) return matchingHollowEdgeIds(oldEdges, pickedIds, newEdges, candidateIds, hollow);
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
    if (!best || best.distance > (along ? ALONG_REACH : GONE_REACH)) return null;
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
