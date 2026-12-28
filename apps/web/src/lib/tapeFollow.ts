import * as THREE from "three";

/**
 * Where the corners and edges of a body went when its size or one of its settings changed (Discussion #3165). A
 * measurement keeps a place as parts of the body's size, which is right for a body that is only stretched. A slot, a wall
 * or a web keeps a measure of its own: its corner then lies at other parts of the size, and the measurement was lost or,
 * worse, stayed beside the corner with a wrong number.
 *
 * Both bodies are given by their edges, chained where they run on smoothly, in the body's own axes and in millimetres.
 * The same shape is built the same way at every size, so its edges come in the same order. That is only taken for granted
 * after a look: every corner of the one body must go to one corner of the other and no two to the same, and a straight
 * edge must stay straight and point the way it did. A body of another form fails that, and its measurements are judged as before.
 */
export type TapeEdgePaths = ReadonlyArray<readonly THREE.Vector3[]>;

const AXES = ["x", "y", "z"] as const;

/** Below this part of its length an edge does not run along an axis at all. */
const LEVEL = 1e-3;

function reachOf(paths: TapeEdgePaths, part: number, least: number) {
  const box = new THREE.Box3();
  paths.forEach((path) => path.forEach((point) => box.expandByPoint(point)));
  return Math.max(least, box.isEmpty() ? 0 : box.getSize(new THREE.Vector3()).length() * part);
}

/** A number for every corner, the same for corners that lie within `reach` of each other. */
function cornerNumbers(reach: number) {
  const cells = new Map<string, Array<{ point: THREE.Vector3; id: number }>>();
  let count = 0;
  const cell = reach * 4;
  return (point: THREE.Vector3) => {
    const [cx, cy, cz] = AXES.map((axis) => Math.floor(point[axis] / cell));
    for (let x = cx - 1; x <= cx + 1; x += 1) for (let y = cy - 1; y <= cy + 1; y += 1) for (let z = cz - 1; z <= cz + 1; z += 1) {
      const known = cells.get(`${x},${y},${z}`)?.find((entry) => entry.point.distanceTo(point) <= reach);
      if (known) return known.id;
    }
    const key = `${cx},${cy},${cz}`;
    const list = cells.get(key) ?? [];
    list.push({ point, id: count });
    cells.set(key, list);
    count += 1;
    return count - 1;
  };
}

/** Whether a straight edge still points the way it did: along the same axes, and to the same side on each. */
function sameWay(a: readonly THREE.Vector3[], b: readonly THREE.Vector3[]) {
  const before = a[1].clone().sub(a[0]).normalize();
  const after = b[1].clone().sub(b[0]).normalize();
  return AXES.every((axis) => {
    const was = Math.abs(before[axis]) > LEVEL;
    const is = Math.abs(after[axis]) > LEVEL;
    return was === is && (!was || before[axis] * after[axis] > 0);
  });
}

export type TapeEdgeMatch = {
  /** Where a point went that lies on an edge of the body as it was; null for one that lies on none. */
  point(place: THREE.Vector3, corner: boolean): THREE.Vector3 | null;
  /** The whole edge as it is now, for one measured whole; null when it is none of the body's edges. */
  edge(points: readonly THREE.Vector3[]): THREE.Vector3[] | null;
};

/** The point of a polyline nearest to `place`: the piece, how far along it, how far along the whole, and how far off. */
function nearestOnPath(path: readonly THREE.Vector3[], place: THREE.Vector3) {
  const best = { off: Infinity, along: 0, total: 0, point: path[0].clone() };
  const line = new THREE.Line3();
  const at = new THREE.Vector3();
  let walked = 0;
  for (let index = 0; index + 1 < path.length; index += 1) {
    line.set(path[index], path[index + 1]);
    const length = line.distance();
    const part = length > 0 ? line.closestPointToPointParameter(place, true) : 0;
    line.at(part, at);
    const off = at.distanceTo(place);
    if (off < best.off) {
      best.off = off;
      best.along = walked + part * length;
      best.point.copy(at);
    }
    walked += length;
  }
  best.total = walked;
  return best;
}

function pointAlong(path: readonly THREE.Vector3[], length: number) {
  let left = length;
  for (let index = 0; index + 1 < path.length; index += 1) {
    const side = path[index].distanceTo(path[index + 1]);
    if (left <= side && side > 0) return path[index].clone().lerp(path[index + 1], left / side);
    left -= side;
  }
  return path[path.length - 1].clone();
}

export function matchTapeEdges(before: TapeEdgePaths, after: TapeEdgePaths): TapeEdgeMatch | null {
  if (before.length === 0 || before.length !== after.length || [...before, ...after].some((path) => path.length < 2)) return null;
  const oldReach = reachOf(before, 1e-5, 1e-6);
  const newReach = reachOf(after, 1e-5, 1e-6);
  const isClosed = (path: readonly THREE.Vector3[], within: number) => path.length > 3 && path[0].distanceTo(path[path.length - 1]) <= within;
  const closed = before.map((path) => isClosed(path, oldReach));
  const oldCorner = cornerNumbers(oldReach);
  const newCorner = cornerNumbers(newReach);
  const wentTo = new Map<number, number>();
  const cameFrom = new Map<number, number>();
  for (let index = 0; index < before.length; index += 1) {
    const from = before[index];
    const to = after[index];
    if (closed[index] !== isClosed(to, newReach)) return null;
    // Where a closed edge begins says nothing about the form.
    if (closed[index]) continue;
    if ((from.length === 2) !== (to.length === 2) || (from.length === 2 && !sameWay(from, to))) return null;
    for (const [corner, place] of [[oldCorner(from[0]), newCorner(to[0])], [oldCorner(from[from.length - 1]), newCorner(to[to.length - 1])]]) {
      if ((wentTo.get(corner) ?? place) !== place || (cameFrom.get(place) ?? corner) !== corner) return null;
      wentTo.set(corner, place);
      cameFrom.set(place, corner);
    }
  }
  // A corner on the drawn edge is where the pointer took it, but for the rounding of the kept place.
  const reach = reachOf(before, 2e-4, 1e-4);
  const nearestEdge = (place: THREE.Vector3) => {
    let best: { index: number; hit: ReturnType<typeof nearestOnPath> } | null = null;
    before.forEach((path, index) => {
      const hit = nearestOnPath(path, place);
      if (!best || hit.off < best.hit.off) best = { index, hit };
    });
    return best as { index: number; hit: ReturnType<typeof nearestOnPath> } | null;
  };
  const moveOn = (index: number, place: THREE.Vector3, along: number, total: number) => {
    const to = after[index];
    if (!closed[index]) return pointAlong(to, total > 0 ? (along / total) * nearestOnPath(to, to[0]).total : 0);
    // A closed edge begins anywhere: the place goes where the box round the edge takes it, and onto the edge from there.
    const from = new THREE.Box3().setFromPoints(before[index] as THREE.Vector3[]);
    const into = new THREE.Box3().setFromPoints(to as THREE.Vector3[]);
    const moved = new THREE.Vector3();
    AXES.forEach((axis) => {
      const span = from.max[axis] - from.min[axis];
      moved[axis] = span > reach ? into.min[axis] + ((place[axis] - from.min[axis]) / span) * (into.max[axis] - into.min[axis]) : (into.min[axis] + into.max[axis]) / 2;
    });
    return nearestOnPath(to, moved).point;
  };
  return {
    point(place, corner) {
      if (corner) {
        for (let index = 0; index < before.length; index += 1) {
          if (closed[index]) continue;
          const path = before[index];
          if (path[0].distanceTo(place) <= reach) return after[index][0].clone();
          if (path[path.length - 1].distanceTo(place) <= reach) return after[index][after[index].length - 1].clone();
        }
      }
      const found = nearestEdge(place);
      return found && found.hit.off <= reach ? moveOn(found.index, place, found.hit.along, found.hit.total) : null;
    },
    edge(points) {
      const index = before.findIndex((path) => points.every((point) => nearestOnPath(path, point).off <= reach)
        && path.every((point) => nearestOnPath(points, point).off <= reach));
      if (index < 0) return null;
      const to = after[index].map((point) => point.clone());
      if (!closed[index] && points[0].distanceTo(before[index][0]) > points[0].distanceTo(before[index][before[index].length - 1])) to.reverse();
      return to;
    },
  };
}
