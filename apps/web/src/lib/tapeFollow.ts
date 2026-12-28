import * as THREE from "three";

/**
 * Where the corners and edges of a body went when its size or one of its settings changed (Discussion #3165). A
 * measurement keeps a place as parts of the body's size, which is right for a body that is only stretched. A slot, a wall
 * or a web keeps a measure of its own: its corner then lies at other parts of the size, and the measurement was lost or,
 * worse, stayed beside the corner with a wrong number.
 *
 * Both bodies are given by their edges, chained where they run on smoothly, in the body's own axes and in millimetres; in
 * what order does not matter. One corner is laid on one of the other body and the edges are walked from there, each onto
 * the one that leaves its corner to the same side. Only a walk that takes every edge to one of its own counts, so a body
 * of another form has no answer, and its measurements are judged as before.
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

/** An edge as it leaves a corner: straight or not, to which side on each axis, and the corner it runs to. */
type Leaving = { path: number; end: 0 | 1; way: string; direction: THREE.Vector3; to: number };

function cornersOf(paths: TapeEdgePaths, closed: boolean[], reach: number) {
  const numberOf = cornerNumbers(reach);
  const corners: Array<{ point: THREE.Vector3; leaving: Leaving[]; look: string }> = [];
  paths.forEach((path, index) => {
    if (closed[index]) return;
    const ends = [path[0], path[path.length - 1]];
    const numbers = ends.map((point) => {
      const number = numberOf(point);
      corners[number] ??= { point, leaving: [], look: "" };
      return number;
    });
    ([0, 1] as const).forEach((end) => {
      const direction = ends[1 - end].clone().sub(ends[end]).normalize();
      const way = `${path.length === 2 ? "straight" : "bent"}${AXES.map((axis) => (Math.abs(direction[axis]) <= LEVEL ? "0" : direction[axis] > 0 ? "+" : "-")).join("")}`;
      corners[numbers[end]].leaving.push({ path: index, end, way, direction, to: numbers[1 - end] });
    });
  });
  corners.forEach((corner) => {
    corner.leaving.sort((a, b) => (a.way < b.way ? -1 : a.way > b.way ? 1 : a.direction.x - b.direction.x || a.direction.y - b.direction.y || a.direction.z - b.direction.z));
    corner.look = corner.leaving.map((edge) => edge.way).join(" ");
  });
  return corners;
}

type Partner = { path: number; turned: boolean };

/** The edges with ends, each with the one it became, or null. */
function walkOpenEdges(before: TapeEdgePaths, after: TapeEdgePaths, closedBefore: boolean[], closedAfter: boolean[], partners: Partner[]): boolean {
  const old = cornersOf(before, closedBefore, reachOf(before, 1e-5, 1e-6));
  const now = cornersOf(after, closedAfter, reachOf(after, 1e-5, 1e-6));
  if (old.length !== now.length) return false;
  const byLook = new Map<string, number[]>();
  now.forEach((corner, index) => byLook.set(corner.look, [...(byLook.get(corner.look) ?? []), index]));
  const inBox = (paths: TapeEdgePaths) => {
    const box = new THREE.Box3();
    paths.forEach((path) => path.forEach((point) => box.expandByPoint(point)));
    const size = box.getSize(new THREE.Vector3());
    return (point: THREE.Vector3) => new THREE.Vector3(...AXES.map((axis) => (point[axis] - box.min[axis]) / Math.max(1e-6, size[axis])));
  };
  const oldPlace = inBox(before);
  const newPlace = inBox(after);
  const wentTo = new Map<number, number>();
  const taken = new Set<number>();
  /** From one corner laid on another, over every edge that hangs together with it. */
  const walk = (from: number, onto: number) => {
    const went = new Map([[from, onto]]);
    const came = new Set([onto]);
    const found = new Map<number, Partner>();
    const open = [from];
    while (open.length > 0) {
      const corner = open.pop()!;
      const a = old[corner];
      const b = now[went.get(corner)!];
      if (a.look !== b.look) return null;
      for (let index = 0; index < a.leaving.length; index += 1) {
        const edge = a.leaving[index];
        const other = b.leaving[index];
        const partner = { path: other.path, turned: edge.end !== other.end };
        const known = found.get(edge.path);
        if (known && (known.path !== partner.path || known.turned !== partner.turned)) return null;
        found.set(edge.path, partner);
        const there = went.get(edge.to);
        if (there !== undefined) {
          if (there !== other.to) return null;
        } else {
          if (came.has(other.to) || taken.has(other.to)) return null;
          went.set(edge.to, other.to);
          came.add(other.to);
          open.push(edge.to);
        }
      }
    }
    return { went, found };
  };
  for (let corner = 0; corner < old.length; corner += 1) {
    if (wentTo.has(corner)) continue;
    // Several parts of one form, such as the slots of a grating: the one nearest to the same place first.
    const place = oldPlace(old[corner].point);
    const candidates = (byLook.get(old[corner].look) ?? []).filter((index) => !taken.has(index))
      .map((index) => ({ index, off: newPlace(now[index].point).distanceToSquared(place) }))
      .sort((a, b) => a.off - b.off);
    let done: ReturnType<typeof walk> = null;
    for (const { index } of candidates) {
      done = walk(corner, index);
      if (done) break;
    }
    if (!done) return false;
    done.went.forEach((to, from) => {
      wentTo.set(from, to);
      taken.add(to);
    });
    done.found.forEach((partner, path) => { partners[path] = partner; });
  }
  return true;
}

/** The edges without ends, such as rims: told by the order of their middles and of their sizes along each axis. */
function pairClosedEdges(before: TapeEdgePaths, after: TapeEdgePaths, closedBefore: boolean[], closedAfter: boolean[], partners: Partner[]): boolean {
  const ranked = (paths: TapeEdgePaths, closed: boolean[]) => {
    const reach = reachOf(paths, 1e-4, 1e-5);
    const rims = paths.flatMap((path, index) => {
      if (!closed[index]) return [];
      const box = new THREE.Box3().setFromPoints(path as THREE.Vector3[]);
      return [{ index, values: [...box.getCenter(new THREE.Vector3()).toArray(), ...box.getSize(new THREE.Vector3()).toArray()] }];
    });
    const levels = [0, 1, 2, 3, 4, 5].map((part) => rims.map((rim) => rim.values[part]).sort((a, b) => a - b)
      .filter((value, index, all) => index === 0 || value - all[index - 1] > reach));
    return new Map(rims.map((rim) => [rim.values.map((value, part) => levels[part].filter((level) => level <= value).length).join(","), rim.index]));
  };
  const old = ranked(before, closedBefore);
  const now = ranked(after, closedAfter);
  const count = closedBefore.filter(Boolean).length;
  if (old.size !== count || now.size !== count || closedAfter.filter(Boolean).length !== count) return false;
  for (const [key, index] of old) {
    const partner = now.get(key);
    if (partner === undefined) return false;
    partners[index] = { path: partner, turned: false };
  }
  return true;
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
  const closedOf = (paths: TapeEdgePaths) => {
    const reach = reachOf(paths, 1e-5, 1e-6);
    return paths.map((path) => path.length > 3 && path[0].distanceTo(path[path.length - 1]) <= reach);
  };
  const closed = closedOf(before);
  const closedAfter = closedOf(after);
  const partners: Partner[] = [];
  if (!pairClosedEdges(before, after, closed, closedAfter, partners) || !walkOpenEdges(before, after, closed, closedAfter, partners)) return null;
  const became = partners.map(({ path, turned }) => (turned ? [...after[path]].reverse() : after[path]));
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
    const to = became[index];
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
          if (path[0].distanceTo(place) <= reach) return became[index][0].clone();
          if (path[path.length - 1].distanceTo(place) <= reach) return became[index][became[index].length - 1].clone();
        }
      }
      const found = nearestEdge(place);
      return found && found.hit.off <= reach ? moveOn(found.index, place, found.hit.along, found.hit.total) : null;
    },
    edge(points) {
      const index = before.findIndex((path) => points.every((point) => nearestOnPath(path, point).off <= reach)
        && path.every((point) => nearestOnPath(points, point).off <= reach));
      if (index < 0) return null;
      const to = became[index].map((point) => point.clone());
      if (!closed[index] && points[0].distanceTo(before[index][0]) > points[0].distanceTo(before[index][before[index].length - 1])) to.reverse();
      return to;
    },
  };
}
