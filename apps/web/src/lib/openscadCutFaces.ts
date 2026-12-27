import { weldFlatOnGrid } from "@/lib/gridWeld";

/**
 * OpenSCAD's development versions write the colours of its window into a 3MF, and there it shows the
 * faces a difference() has cut in a colour of their own, whatever colour the model has. Nobody chose that colour: read
 * as one, a plain box with a hole came in as two open shells, the box without the wall of its hole and that wall turned
 * inside out. So the cut faces take the colour of the faces they adjoin.
 */

/** The colour of cut faces by the colour of uncoloured ones, as OpenSCAD's colour schemes pair them (color-schemes/render, 2026.03.28). */
const CUT_COLOURS = new Map([
  ["#f9d72c", "#9dcb51"], // Cornfield, the one it starts with
  ["#ffec5e", "#9dcb51"], // ClearSky
  ["#cccccc", "#5563dd"], // BeforeDawn
  ["#02daf7", "#014da1"], // Daylight Gem, Nocturnal Gem
  ["#eeeeee", "#0babc8"], // DeepOcean
  ["#ddddff", "#dd22dd"], // Metallic
  ["#16a085", "#dbf4da"], // Nature
  ["#b58800", "#882233"], // Solarized
  ["#ffffe0", "#00ffff"], // Starnight
  ["#ffaaaa", "#882233"], // Sunset
  ["#3e999f", "#eab700"], // Tomorrow
  ["#8abeb7", "#f0c674"], // Tomorrow Night
]);

/** The colour OpenSCAD gives the cut faces of an object whose own colour, that of its uncoloured faces, is `own`. */
export function openscadCutColour(own: string | undefined) {
  return own ? CUT_COLOURS.get(own.toLowerCase()) : undefined;
}

/** Hollows compared with faces in all for one object, a second or two; past that its hollows take its first colour. */
const MAX_COMPARED = 50_000_000;

/** Everything is looked at along one slanted line, any that no face or edge of a drawn model is likely to run along: x and y are where it meets the ground. */
export const slanted = (x: number, y: number, z: number) => [x - 0.3581 * z, y - 0.4783 * z, z];

/** Whether an edge passes on the far side of a point, seen along x: the same answer for both faces at the edge, whichever way each runs along it. */
function passes(ax: number, ay: number, bx: number, by: number, x: number, y: number) {
  if (ay > y === by > y) return false;
  return ay < by ? (bx - ax) * (y - ay) > (x - ax) * (by - ay) : (ax - bx) * (y - by) > (x - bx) * (ay - by);
}

const next = (side: number) => (side % 3 === 2 ? side - 2 : side + 1);

/** How far the face of side `other` is turned from that of `side` about the edge they share, through the material behind `side`. `own`: the corners, three per face. */
export function turnThrough(own: ArrayLike<number>, side: number, other: number) {
  // Without lists: asked for millions of times where many bodies touch.
  const to = next(side) * 3, third = next(next(side)) * 3, far = next(next(other)) * 3;
  const ox = own[side * 3], oy = own[side * 3 + 1], oz = own[side * 3 + 2];
  const ex = own[to] - ox, ey = own[to + 1] - oy, ez = own[to + 2] - oz;
  const ax = own[third] - ox, ay = own[third + 1] - oy, az = own[third + 2] - oz;
  const bx = own[far] - ox, by = own[far + 1] - oy, bz = own[far + 2] - oz;
  const nx = ey * az - ez * ay, ny = ez * ax - ex * az, nz = ex * ay - ey * ax;
  const mx = ey * bz - ez * by, my = ez * bx - ex * bz, mz = ex * by - ey * bx;
  const angle = Math.atan2(-(nx * bx + ny * by + nz * bz) * Math.hypot(ex, ey, ez), nx * mx + ny * my + nz * mz);
  // A face lying on this one is that of the body on the other side: all the way round.
  return angle > 1e-6 ? angle : angle + 2 * Math.PI;
}

/**
 * By side of a triangle (three per face, `own` holds the corners) the face it joins, or -1. Where bodies touch, more than
 * two faces meet at an edge: there it is the one across the material, the first met on the way round through the inside.
 */
function facesAcross(own: Float64Array) {
  const { ids, count } = weldFlatOnGrid(own, 1e-6);
  // The sides at each edge, as a list linked through the sides: `last` names the one met last, `before` the one before it.
  const last = new Map<number, number>();
  const before = new Int32Array(ids.length).fill(-1);
  const edges = Float64Array.from(ids, (from, side) => {
    const to = ids[next(side)];
    // A collapsed zero-length edge has no direction and must not bridge unrelated triangles sharing a single corner.
    return from === to ? -1 : Math.min(from, to) * count + Math.max(from, to);
  });
  edges.forEach((edge, side) => {
    if (edge < 0) return;
    before[side] = last.get(edge) ?? -1;
    last.set(edge, side);
  });
  const hasArea = (side: number) => {
    const [a, b, c] = [side, next(side), next(next(side))].map((corner) => own.subarray(corner * 3, corner * 3 + 3));
    const [ux, uy, uz, vx, vy, vz] = [b, c].flatMap((corner) => [corner[0] - a[0], corner[1] - a[1], corner[2] - a[2]]);
    return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 1e-9 * Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz);
  };
  return Int32Array.from(edges, (edge, side) => {
    if (edge < 0) return -1;
    let best = -1;
    let bestTurn = Infinity;
    let found = 0;
    for (let other = last.get(edge)!; other >= 0; other = before[other]) {
      if (other === side || ids[other] !== ids[next(side)]) continue;
      const turn = turnThrough(own, side, other);
      if (best < 0 || turn < bestTurn) { best = other; bestTurn = turn; }
      found += 1;
    }
    // A face without an area has no inside to go round through: among several it joins none.
    return best < 0 || (found > 1 && !hasArea(side)) ? -1 : Math.floor(best / 3);
  });
}

/**
 * Which closed bodies are round which points (`slanted`): `found` is told each pair with how far up from the point the body
 * is left first, and the face there. `own` holds the corners of the faces, nine numbers each; a body is the list of its
 * faces. False when there was too much to compare, and what was found is not all.
 */
export function bodiesRound(own: ArrayLike<number>, bodies: readonly ArrayLike<number>[], points: ReadonlyArray<{ x: number; y: number; z: number }>, found: (body: number, point: number, distance: number, face: number) => void) {
  const sorted = points.map((_, index) => index).sort((a, b) => points[a].x - points[b].x);
  /** The first of `list`, points in the order of x, that is not left of x. */
  const from = (list: readonly number[], x: number) => {
    let low = 0;
    for (let high = list.length; low < high;) {
      const middle = (low + high) >> 1;
      if (points[list[middle]].x < x) low = middle + 1; else high = middle;
    }
    return low;
  };
  let compared = 0;
  for (let body = 0; body < bodies.length; body += 1) {
    // Round a point is what the line up from it leaves once more than it enters.
    const met = new Map<number, { times: number; distance: number; face: number }>();
    const shell = bodies[body];
    // Only points within the body's own bounds are compared with its faces.
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let index = 0; index < shell.length; index += 1) {
      for (let at = shell[index] * 9, corner = 0; corner < 3; corner += 1, at += 3) {
        const [x, y, z] = slanted(own[at], own[at + 1], own[at + 2]);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); maxZ = Math.max(maxZ, z);
      }
    }
    const order: number[] = [];
    for (let at = from(sorted, minX); at < sorted.length && points[sorted[at]].x <= maxX; at += 1) {
      const { y, z } = points[sorted[at]];
      if (y >= minY && y <= maxY && z <= maxZ) order.push(sorted[at]);
    }
    if (!order.length) continue;
    for (let index = 0; index < shell.length; index += 1) {
      const face = shell[index], at = face * 9;
      const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = [slanted(own[at], own[at + 1], own[at + 2]), slanted(own[at + 3], own[at + 4], own[at + 5]), slanted(own[at + 6], own[at + 7], own[at + 8])];
      const [left, right] = [Math.min(ax, bx, cx), Math.max(ax, bx, cx)];
      for (let low = from(order, left); low < order.length && points[order[low]].x <= right; low += 1) {
        if ((compared += 1) > MAX_COMPARED) return false;
        const { x, y, z } = points[order[low]];
        if (passes(ax, ay, bx, by, x, y) !== (passes(bx, by, cx, cy, x, y) === passes(cx, cy, ax, ay, x, y))) continue;
        const a = (bx - x) * (cy - y) - (by - y) * (cx - x), b = (cx - x) * (ay - y) - (cy - y) * (ax - x), c = (ax - x) * (by - y) - (ay - y) * (bx - x);
        if (a + b + c === 0) continue;
        const distance = (a * az + b * bz + c * cz) / (a + b + c) - z;
        if (distance <= 0) continue;
        const so = met.get(order[low]);
        met.set(order[low], { times: (so?.times ?? 0) + 1, ...(so && so.distance <= distance ? { distance: so.distance, face: so.face } : { distance, face }) });
      }
    }
    met.forEach(({ times, distance, face }, point) => {
      if (times % 2) found(body, point, distance, face);
    });
  }
  return true;
}

/**
 * The colour keys of one object's triangles (`triangles`, their numbers in `positions`) with those of the cut faces
 * replaced, in place: a cut face takes the key of the nearest faces it hangs together with, a hollow that touches no
 * other face that of the body closest round it. A body of its own in just that colour, closed and turned outwards, was
 * coloured so by its author and stays, with its hollows.
 */
export function recolourOpenscadCutFaces(positions: ArrayLike<number>, triangles: readonly number[], keys: string[], cutKey: string) {
  if (!triangles.some((triangle) => keys[triangle] === cutKey) || triangles.every((triangle) => keys[triangle] === cutKey)) return;
  const own = new Float64Array(triangles.length * 9);
  triangles.forEach((triangle, index) => {
    for (let at = 0; at < 9; at += 1) own[index * 9 + at] = positions[triangle * 9 + at];
  });
  const across = facesAcross(own);
  /** The faces of `queue` with all that hang together with them and are not `done`, one ring after the other. */
  const spread = (queue: number[], done: Uint8Array, reached?: (face: number, from: number) => void) => {
    for (const face of queue) done[face] = 1;
    for (let at = 0; at < queue.length; at += 1) {
      for (let side = queue[at] * 3; side < queue[at] * 3 + 3; side += 1) {
        const face = across[side];
        if (face < 0 || done[face]) continue;
        done[face] = 1;
        reached?.(face, queue[at]);
        queue.push(face);
      }
    }
    return queue;
  };
  const coloured = triangles.map((_, face) => face).filter((face) => keys[triangles[face]] !== cutKey);
  const first = keys[triangles[coloured[0]]];
  spread(coloured, new Uint8Array(triangles.length), (face, from) => { keys[triangles[face]] = keys[triangles[from]]; });

  // Cut faces left now touch no face of another colour: bodies of their own (turned outwards) or hollows (inwards).
  const bodies: number[][] = [];
  const hollows: { shell: number[]; x: number; y: number; z: number; distance: number; key: string }[] = [];
  const done = new Uint8Array(triangles.length);
  for (let start = 0; start < triangles.length; start += 1) {
    if (done[start]) continue;
    const shell = spread([start], done);
    let volume = 0;
    // From a corner of the shell itself: far from the origin a small one would be lost in the rounding.
    const [ox, oy, oz] = own.subarray(start * 9, start * 9 + 3);
    for (const face of shell) {
      const at = face * 9;
      const ax = own[at] - ox, ay = own[at + 1] - oy, az = own[at + 2] - oz;
      const bx = own[at + 3] - ox, by = own[at + 4] - oy, bz = own[at + 5] - oz;
      const cx = own[at + 6] - ox, cy = own[at + 7] - oy, cz = own[at + 8] - oz;
      volume += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    if (volume > 0) bodies.push(shell);
    else if (keys[triangles[start]] === cutKey) {
      // Sample just behind the largest non-degenerate face, into the enclosing material (as paintedColourBodies does),
      // so a degenerate first triangle or a second body sitting flush inside the hollow does not steal its colour.
      let largest = start;
      let most = -1;
      let bestNx = 0, bestNy = 0, bestNz = 0;
      for (const face of shell) {
        const at = face * 9;
        const ux = own[at + 3] - own[at], uy = own[at + 4] - own[at + 1], uz = own[at + 5] - own[at + 2];
        const vx = own[at + 6] - own[at], vy = own[at + 7] - own[at + 1], vz = own[at + 8] - own[at + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const area = Math.hypot(nx, ny, nz);
        if (area > most) { largest = face; most = area; bestNx = nx; bestNy = ny; bestNz = nz; }
      }
      const at = largest * 9;
      const behind = most > 0 ? Math.min(1e-4, Math.sqrt(most) / 100) / most : 0;
      const [x, y, z] = slanted(
        (own[at] + own[at + 3] + own[at + 6]) / 3 - bestNx * behind,
        (own[at + 1] + own[at + 4] + own[at + 7]) / 3 - bestNy * behind,
        (own[at + 2] + own[at + 5] + own[at + 8]) / 3 - bestNz * behind,
      );
      hollows.push({ shell, x, y, z, distance: Infinity, key: first });
    }
  }
  // Mostly there is one colour, and nothing to find out.
  if (hollows.length && bodies.some((shell) => shell.some((face) => keys[triangles[face]] !== first))) {
    // Closest round a hollow is what the line up from it leaves first.
    const all = bodiesRound(own, bodies, hollows, (_, index, distance, face) => {
      if (distance < hollows[index].distance) Object.assign(hollows[index], { distance, key: keys[triangles[face]] });
    });
    if (!all) for (const hollow of hollows) hollow.key = first;
  }
  for (const { shell, key } of hollows) for (const face of shell) keys[triangles[face]] = key;
}
