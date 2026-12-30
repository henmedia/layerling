import * as THREE from "three";
import { circleOfEdgePoints, pointOnCircle } from "@/lib/tapeCircle";

/**
 * Where the corners and edges of a body went when its size or one of its settings changed (Discussion #3165). A
 * measurement keeps a place as parts of the body's size, which is right for a body that is only stretched. A slot, a wall
 * or a web keeps a measure of its own: its corner then lies at other parts of the size, and the measurement was lost or,
 * worse, stayed beside the corner with a wrong number.
 *
 * Both bodies are given by their edges, chained where they run on smoothly, in the body's own axes and in millimetres; in
 * what order does not matter. One corner is laid on one of the other body and the edges are walked from there, each onto
 * the one that sets out from its corner to the same side. Only a walk that takes every edge to one of its own counts, so a body
 * of another form has no answer, and its measurements are judged as before.
 */
export type TapeEdgePaths = ReadonlyArray<readonly THREE.Vector3[]>;

const AXES = ["x", "y", "z"] as const;

/** How many corners may be walked in all to find the parts of a body again: a moment's work, and some megabytes. */
const MOST_CORNERS_WALKED = 100_000;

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

/**
 * How two edges that leave a corner to the same side lie to each other, seen along each axis: which is the steeper. A
 * stretch along the axes never changes that, whatever it does to the angles.
 */
function steeper(a: THREE.Vector3, b: THREE.Vector3) {
  const signs = [[a.y * b.x, b.y * a.x], [a.z * b.x, b.z * a.x], [a.z * b.y, b.z * a.y]].map(([one, other]) => (Math.abs(Math.abs(one) - Math.abs(other)) <= 1e-5 ? 0 : Math.abs(one) > Math.abs(other) ? 1 : -1));
  return { signs, order: signs.find((sign) => sign !== 0) ?? 0 };
}

const signsOf = (direction: THREE.Vector3) => AXES.map((axis) => (Math.abs(direction[axis]) <= LEVEL ? "0" : direction[axis] > 0 ? "+" : "-")).join("");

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
      // The way it sets out, not where it ends: the two arcs of a keyhole run between the same two corners.
      const direction = path[end === 0 ? 1 : path.length - 2].clone().sub(ends[end]).normalize();
const chord = ends[1 - end].clone().sub(ends[end]).normalize();
      // Both, for a bent one: the two tips of a heart send their arcs out alike, and only one of them lies below the other.
      const way = path.length === 2 ? `straight${signsOf(direction)}` : `bent${signsOf(direction)}${signsOf(chord)}`;
      corners[numbers[end]].leaving.push({ path: index, end, way, direction, to: numbers[1 - end] });
    });
  });
  corners.forEach((corner) => {
    corner.leaving.sort((a, b) => (a.way < b.way ? -1 : a.way > b.way ? 1 : steeper(a.direction, b.direction).order));
    corner.look = corner.leaving.map((edge, index, all) => (
      all[index - 1]?.way === edge.way ? `${edge.way}/${steeper(all[index - 1].direction, edge.direction).signs.join("")}` : edge.way
    )).join(" ");
  });
  return corners;
}

/** Two edges that set out along one line: nothing at this corner tells them apart. */
const sameSide = (edge: Leaving, other: Leaving | undefined) => other?.way === edge.way && steeper(edge.direction, other.direction).order === 0;

type Partner = { path: number; turned: boolean };
type Corners = ReturnType<typeof cornersOf>;

/** The corners that hang together by edges, as lists of their numbers. */
function partsOf(corners: Corners) {
  const partOf: number[] = [];
  const parts: number[][] = [];
  corners.forEach((_, first) => {
    if (partOf[first] !== undefined) return;
    const part = [first];
    partOf[first] = parts.length;
    for (let next = 0; next < part.length; next += 1) corners[part[next]].leaving.forEach(({ to }) => {
      if (partOf[to] !== undefined) return;
      partOf[to] = parts.length;
      part.push(to);
    });
    parts.push(part);
  });
  return { partOf, parts };
}

/** Whether a box holds another one whole and is larger than it. */
function holds(outer: THREE.Box3, inner: THREE.Box3, reach: number) {
  return outer.clone().expandByScalar(reach).containsBox(inner) && !inner.clone().expandByScalar(reach).containsBox(outer);
}

/** For each of some places a text saying the how manieth it is along each axis; places level with each other share one. */
function ranksOf(places: number[][], reach: number) {
  const levels = (places[0] ?? []).map((_, axis) => places.map((place) => place[axis]).sort((a, b) => a - b)
    .filter((value, index, all) => index === 0 || value - all[index - 1] > reach));
  return places.map((place) => place.map((value, axis) => levels[axis].filter((level) => level <= value).length).join(","));
}

/**
 * The edges with ends, each with the one it became. Nothing is guessed: two edges that set out along one line are told
 * apart from their other ends or not at all, and a part that fits onto itself or onto another in two ways has no
 * answer. Parts of one form, such as the slots of a grating, are told by their order along each axis.
 */
function walkOpenEdges(before: TapeEdgePaths, after: TapeEdgePaths, closedBefore: boolean[], closedAfter: boolean[], partners: Partner[]): boolean {
  const old = cornersOf(before, closedBefore, reachOf(before, 1e-5, 1e-6));
  const now = cornersOf(after, closedAfter, reachOf(after, 1e-5, 1e-6));
  if (old.length !== now.length) return false;
  const byLook = new Map<string, number[]>();
  now.forEach((corner, index) => {
    const alike = byLook.get(corner.look);
    if (alike) alike.push(index);
    else byLook.set(corner.look, [index]);
  });
  const oldParts = partsOf(old).parts;
  const { partOf, parts: newParts } = partsOf(now);
  if (oldParts.length !== newParts.length) return false;

  /** From one corner laid on another, over the whole part. */
  const walk = (part: number[], from: number, onto: number) => {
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
        if (sameSide(edge, a.leaving[index - 1]) || sameSide(edge, a.leaving[index + 1])) continue;
        const other = b.leaving[index];
        const partner = { path: other.path, turned: edge.end !== other.end };
        const known = found.get(edge.path);
        if (known && (known.path !== partner.path || known.turned !== partner.turned)) return null;
        found.set(edge.path, partner);
        const there = went.get(edge.to);
        if (there !== undefined) {
          if (there !== other.to) return null;
        } else {
          if (came.has(other.to)) return null;
          went.set(edge.to, other.to);
          came.add(other.to);
          open.push(edge.to);
        }
      }
    }
    // Edges along one line, as where two parts of a body touch: told by the two corners they run between.
    for (const from of part) for (const edge of old[from].leaving) {
      if (found.has(edge.path)) continue;
      const [a, b] = [went.get(from), went.get(edge.to)];
      if (a === undefined || b === undefined) continue;
      const alike = now[a].leaving.filter((other) => other.to === b && other.way === edge.way);
      if (alike.length !== 1) return null;
      found.set(edge.path, { path: alike[0].path, turned: edge.end !== alike[0].end });
    }
    const edges = new Set(part.flatMap((corner) => old[corner].leaving.map((edge) => edge.path)));
    const reached = new Set([...found.values()].map((partner) => partner.path));
    return went.size === part.length && found.size === edges.size && reached.size === edges.size ? found : null;
  };

  const alike = (corner: number) => byLook.get(old[corner].look)?.length ?? 0;
  const startOf = (corners: number[]) => corners.reduce((best, corner) => (alike(corner) < alike(best) ? corner : best));
  // Every part is laid on every other of its form: with thousands of one form, as in a perforated wall, that is too much.
  if (oldParts.reduce((sum, corners) => sum + corners.length * alike(startOf(corners)), 0) > MOST_CORNERS_WALKED) return false;
  const groups = new Map<string, Array<{ part: number; onto: Map<number, Map<number, Partner>> }>>();
  for (let part = 0; part < oldParts.length; part += 1) {
    const corners = oldParts[part];
    const from = startOf(corners);
    const onto = new Map<number, Map<number, Partner>>();
    for (const corner of byLook.get(old[from].look) ?? []) {
      if (newParts[partOf[corner]].length !== corners.length) continue;
      const found = walk(corners, from, corner);
      if (!found) continue;
      if (onto.has(partOf[corner])) return false;
      onto.set(partOf[corner], found);
    }
    if (onto.size === 0) return false;
    const key = [...onto.keys()].sort((a, b) => a - b).join(",");
    groups.set(key, [...(groups.get(key) ?? []), { part, onto }]);
  }

  const boxOf = (corners: Corners, part: number[]) => new THREE.Box3().setFromPoints(part.map((corner) => corners[corner].point));
  const middleOf = (box: THREE.Box3) => box.getCenter(new THREE.Vector3()).toArray();
  const middleAndSizeOf = (box: THREE.Box3) => [...middleOf(box), ...box.getSize(new THREE.Vector3()).toArray()];
  for (const members of groups.values()) {
    const options = [...members[0].onto.keys()];
    if (options.length !== members.length) return false;
    const oldBoxes = members.map(({ part }) => boxOf(old, oldParts[part]));
    const newBoxes = options.map((part) => boxOf(now, newParts[part]));
    // How deep a part lies in the others goes first, and only parts as deep are told by their order: with a floor of its own, the middle of a hollow can be above or below
    // that of its box, and a change from one to the other must not swap the two.
    const ranked = (read: (box: THREE.Box3) => number[]) => ([[oldBoxes, before], [newBoxes, after]] as const).map(([boxes, paths]) => {
      const reach = reachOf(paths, 1e-4, 1e-5);
      const depths = boxes.map((box) => boxes.filter((other) => other !== box && holds(other, box, reach)).length);
      const names: string[] = [];
      new Set(depths).forEach((depth) => {
        const level = boxes.flatMap((_, index) => (depths[index] === depth ? [index] : []));
        ranksOf(level.map((index) => read(boxes[index])), reach).forEach((rank, at) => { names[level[at]] = `${depth} ${rank}`; });
      });
      return names;
    });
    const told = (ranks: string[][]) => ranks.every((list) => new Set(list).size === members.length);
    let ranks = ranked(middleOf);
    // The hollow of a closed box has the same middle as the box: the two are told by their size.
    if (!told(ranks)) ranks = ranked(middleAndSizeOf);
    if (!told(ranks)) return false;
    const [oldRanks, newRanks] = ranks;
    for (let index = 0; index < members.length; index += 1) {
      const option = newRanks.indexOf(oldRanks[index]);
      if (option < 0) return false;
      members[index].onto.get(options[option])!.forEach((partner, path) => { partners[path] = partner; });
    }
  }
  return true;
}

/** How often a rim turns from bulging out to bending in: a lobed grip is no fluted one, whatever its size. */
function turnsOf(rim: readonly THREE.Vector3[]) {
  const sides = rim.slice(1).map((point, index) => point.clone().sub(rim[index]).normalize()).filter((side) => side.lengthSq() > 0.5);
  const bends = sides.map((side, index) => side.clone().cross(sides[(index + 1) % sides.length]));
  const normal = new THREE.Vector3();
  rim.forEach((point, index) => normal.add(point.clone().sub(rim[0]).cross(rim[(index + 1) % rim.length].clone().sub(rim[0]))));
  normal.normalize();
  const signs = bends.map((bend) => bend.dot(normal)).filter((bend) => Math.abs(bend) > 1e-3).map(Math.sign);
  return signs.filter((sign, index) => sign !== signs[(index + 1) % signs.length]).length;
}

/** The edges without ends, such as rims: told by the order of their middles and of their sizes along each axis. */
function pairClosedEdges(before: TapeEdgePaths, after: TapeEdgePaths, closedBefore: boolean[], closedAfter: boolean[], partners: Partner[]): boolean {
  const ranked = (paths: TapeEdgePaths, closed: boolean[]) => {
    const rims = paths.flatMap((path, index) => {
      if (!closed[index]) return [];
      const box = new THREE.Box3().setFromPoints(path as THREE.Vector3[]);
      return [{ index, values: [...box.getCenter(new THREE.Vector3()).toArray(), ...box.getSize(new THREE.Vector3()).toArray()] }];
    });
    const ranks = ranksOf(rims.map((rim) => rim.values), reachOf(paths, 1e-4, 1e-5));
    return new Map(rims.map((rim, index) => [`${ranks[index]} ${turnsOf(paths[rim.index])}`, rim.index]));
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
  const circles = new Map<readonly THREE.Vector3[], ReturnType<typeof circleOfEdgePoints>>();
  const circleOf = (path: readonly THREE.Vector3[]) => {
    if (!circles.has(path)) circles.set(path, circleOfEdgePoints(path));
    return circles.get(path)!;
  };
  const onTrueCircle = (index: number, place: THREE.Vector3) => {
    const circle = closed[index] ? circleOf(before[index]) : null;
    return Boolean(circle && pointOnCircle(circle, place).distanceTo(place) <= reach);
  };
  const moveOn = (index: number, place: THREE.Vector3, along: number, total: number) => {
    const to = became[index];
    if (!closed[index]) return pointAlong(to, total > 0 ? (along / total) * nearestOnPath(to, to[0]).total : 0);
    // On a circle the tape measure puts its points on the true one, a little outside the drawn sides, and there they stay.
    // A point on a side, such as the flat of a D, goes with that side below.
    const [round, rounded] = [circleOf(before[index]), circleOf(to)];
    if (round && rounded && onTrueCircle(index, place)) return rounded.center.clone().addScaledVector(place.clone().sub(round.center), rounded.radius / round.radius);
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
      return found && (found.hit.off <= reach || onTrueCircle(found.index, place)) ? moveOn(found.index, place, found.hit.along, found.hit.total) : null;
    },
    edge(points) {
      if (points.length < 2) return null;
      const index = before.findIndex((path) => points.every((point) => nearestOnPath(path, point).off <= reach)
        && path.every((point) => nearestOnPath(points, point).off <= reach));
      if (index < 0) return null;
      const to = became[index].map((point) => point.clone());
      if (!closed[index] && points[0].distanceTo(before[index][0]) > points[0].distanceTo(before[index][before[index].length - 1])) to.reverse();
      return to;
    },
  };
}
