import { FALLBACK_PART_COLORS } from "@/lib/coloredImport";
import { EdgeTable } from "@/lib/edgeTable";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { closeSeams } from "@/lib/meshSeams";
import { bodiesRound, slanted, turnThrough } from "@/lib/openscadCutFaces";

/**
 * A closed body in several colours, as a painted one is written to a 3MF or an OBJ, came in as one open shell per colour. Here
 * the triangles of such a body are put under one key, that of its largest colour, and the other colours become its paint
 * (withSlicerPaint in importedPaint.ts). Colours that are closed bodies of their own stay bodies.
 */

/** What of the triangles read from a 3MF is looked at and changed, one entry of `items`, `keys` and `paints` per triangle (threemfImport.ts). */
type ReadTriangles = {
  positions: ArrayLike<number>;
  items: readonly number[];
  keys: string[];
  paints: string[] | null;
  colors: Map<string, { color?: string; label?: string }>;
  refined: ReadonlySet<number>;
  partOf: Map<string, string | null>;
  /** By object in the build, the key of its own colour. */
  ownKeys: ReadonlyMap<number, string>;
};

/** Faces at one edge that are paired by the angle between them; more hang together all. */
const MAX_PAIRED = 32;
/**
 * Triangles of an object at most: a body shown with paint takes far more memory than two without (2.5 GB instead of 1 GB
 * for two million triangles), so an object of more comes in as one body per colour, as before.
 */
export const PAINTED_OBJECT_MAX_TRIANGLES = 1_000_000;

/**
 * The faces of `own` (nine numbers each) that belong to a body of several colours, 1 for each, or null when there is none.
 * `colours` numbers the colour of each face. A body is a closed shell: every edge used as often one way as the other. It
 * is of several colours where one of them does not close by itself, or where a hollow in it has another colour.
 */
export function facesOfPaintedBodies(own: ArrayLike<number>, colours: ArrayLike<number>): Uint8Array | null {
  const faceCount = colours.length;
  const { ids } = weldFlatOnGrid(own, 1e-6);
  const next = (side: number) => (side % 3 === 2 ? side - 2 : side + 1);
  // The sides at each edge, as a list linked through the sides.
  const table = new EdgeTable(faceCount * 3);
  const last = new Int32Array(table.capacity).fill(-1);
  const before = new Int32Array(faceCount * 3);
  /** A face with two corners in one place: its sides cancel each other out. */
  const flat = new Uint8Array(faceCount);
  let hasFlat = false;
  /** Whether a side is the last one at its edge. */
  const lastSide = new Uint8Array(faceCount * 3);
  for (let face = 0; face < faceCount; face += 1) {
    const a = ids[face * 3], b = ids[face * 3 + 1], c = ids[face * 3 + 2];
    if (a === b || b === c || c === a) {
      flat[face] = 1;
      hasFlat = true;
      continue;
    }
    for (let side = face * 3; side < face * 3 + 3; side += 1) {
      const slot = table.slot(ids[side], ids[next(side)]);
      before[side] = last[slot];
      if (before[side] >= 0) lastSide[before[side]] = 0;
      lastSide[side] = 1;
      last[slot] = side;
    }
  }

  // The faces that hang together, each shell known by one of its faces.
  const parent = new Int32Array(faceCount);
  for (let face = 0; face < faceCount; face += 1) parent[face] = face;
  const rootIn = (parents: Int32Array, face: number) => {
    let root = face;
    while (parents[root] !== root) root = parents[root] = parents[parents[root]];
    return root;
  };
  const shellOf = (face: number) => rootIn(parent, face);
  const faceOf = (side: number) => (side / 3) | 0;
  // Nearly every edge has two faces, turned alike: of one colour they hang together, of two they are kept for below.
  const borders: number[] = [];
  /** The last side at each edge with one face or more than two. */
  const crowded: number[] = [];
  for (let one = 0; one < faceCount * 3; one += 1) {
    // Each edge once, by its last side: in the order of the faces, whose shells lie close together.
    if (flat[faceOf(one)] || !lastSide[one]) continue;
    const two = before[one];
    if (two >= 0 && before[two] < 0 && ids[one] !== ids[two]) {
      if (colours[faceOf(one)] === colours[faceOf(two)]) parent[shellOf(faceOf(one))] = shellOf(faceOf(two));
      else borders.push(one);
      continue;
    }
    crowded.push(one);
  }

  /**
   * Joins the sides at an edge in pairs, one each way: where bodies touch, a face goes on to the one across the material.
   * Those left over are open. `doubtful` is asked about each pair, and one it takes is not joined.
   */
  const joinSides = (parents: Int32Array, sides: readonly number[], openAt: number[], doubtful?: (one: number, other: number) => boolean) => {
    if (sides.length === 1) {
      openAt.push(faceOf(sides[0]));
      return;
    }
    const join = (one: number, other: number) => {
      if (!doubtful?.(one, other)) parents[rootIn(parents, faceOf(one))] = rootIn(parents, faceOf(other));
    };
    const start = ids[sides[0]];
    const there = sides.filter((side) => ids[side] === start), back = sides.filter((side) => ids[side] !== start);
    if (sides.length > MAX_PAIRED) {
      for (const side of sides) join(side, sides[0]);
      if (there.length !== back.length) openAt.push(faceOf(sides[0]));
      return;
    }
    if (there.length === 1 && back.length === 1) return join(there[0], back[0]);
    // The smallest turn first, of two alike the one within a colour.
    const turns = there.flatMap((one) => back.map((other) => ({ one, other, angle: Math.round(turnThrough(own, one, other) * 1e5), mixed: Number(colours[faceOf(one)] !== colours[faceOf(other)]) })));
    turns.sort((a, b) => a.angle - b.angle || a.mixed - b.mixed);
    const left = new Set(sides);
    for (const { one, other } of turns) {
      if (!left.has(one) || !left.has(other)) continue;
      left.delete(one);
      left.delete(other);
      join(one, other);
    }
    for (const side of left) openAt.push(faceOf(side));
  };
  // A colour that closes by itself all over is a body of its own, whatever touches it or lies in it. Only where more than
  // two faces meet can such a one hang together with others.
  const openAt: number[] = [];
  const sides: number[] = [];
  if (crowded.length) {
    const parents = parent.slice();
    const torn = new Uint8Array(faceCount);
    const tornAt: number[] = [];
    // Two bodies that lie on each other with sides in one colour: these two close at the edge too, though each has a side of
    // another colour nearer, that of its own body. Such a pair is of one body only where that hangs together elsewhere.
    const inDoubt: number[] = [];
    const nearer = (one: number, other: number) => {
      const angle = turnThrough(own, one, other) - 1e-5;
      return sides.some((side) => ids[side] !== ids[one] && colours[faceOf(side)] !== colours[faceOf(one)] && turnThrough(own, one, side) < angle);
    };
    // Among very many faces nobody looks for the nearer one: every pair there has to hang together elsewhere.
    const doubtful = (one: number, other: number) => {
      if (rootIn(parents, faceOf(one)) === rootIn(parents, faceOf(other)) || !(sides.length > MAX_PAIRED || nearer(one, other) || nearer(other, one))) return false;
      inDoubt.push(faceOf(one), faceOf(other));
      return true;
    };
    for (const last of crowded) {
      if (before[last] < 0) {
        torn[faceOf(last)] = 1;
        continue;
      }
      // The sides of one colour after the other.
      sides.length = 0;
      for (let side = last; side >= 0; side = before[side]) sides.push(side);
      sides.sort((a, b) => colours[faceOf(a)] - colours[faceOf(b)]);
      for (let from = 0, to = 1; to <= sides.length; to += 1) {
        if (to < sides.length && colours[faceOf(sides[to])] === colours[faceOf(sides[from])]) continue;
        joinSides(parents, sides.slice(from, to), tornAt, to - from < sides.length && to - from <= MAX_PAIRED ? doubtful : undefined);
        from = to;
      }
    }
    for (let at = 0; at < inDoubt.length; at += 2) {
      if (rootIn(parents, inDoubt[at]) !== rootIn(parents, inDoubt[at + 1])) tornAt.push(inDoubt[at], inDoubt[at + 1]);
    }
    for (const face of tornAt) torn[face] = 1;
    for (const one of borders) torn[faceOf(one)] = torn[faceOf(before[one])] = 1;
    for (let face = 0; face < faceCount; face += 1) if (torn[face]) torn[rootIn(parents, face)] = 1;
    const alone = (face: number) => !torn[rootIn(parents, face)];
    for (const last of crowded) {
      sides.length = 0;
      for (let side = last; side >= 0; side = before[side]) if (!alone(faceOf(side))) sides.push(side);
      if (sides.length) joinSides(parent, sides, openAt);
    }
    // What closes by itself stays as it was joined.
    for (let face = 0; face < faceCount; face += 1) if (alone(face)) parent[face] = rootIn(parents, face);
  }
  for (const one of borders) parent[shellOf(faceOf(one))] = shellOf(faceOf(before[one]));

  // By shell: whether it is closed, its colour (-2 for several) and its volume, from a corner of its own.
  const open = new Uint8Array(faceCount);
  for (const face of openAt) open[shellOf(face)] = 1;
  const colourOf = new Int32Array(faceCount).fill(-1);
  const volume = new Float64Array(faceCount);
  let several = false, inwards = false;
  for (let face = 0; face < faceCount; face += 1) {
    if (flat[face]) continue;
    const shell = shellOf(face);
    if (colourOf[shell] === -1) colourOf[shell] = colours[face];
    else if (colourOf[shell] !== colours[face]) colourOf[shell] = -2;
    const at = face * 9, from = shell * 9;
    const ax = own[at] - own[from], ay = own[at + 1] - own[from + 1], az = own[at + 2] - own[from + 2];
    const bx = own[at + 3] - own[from], by = own[at + 4] - own[from + 1], bz = own[at + 5] - own[from + 2];
    const cx = own[at + 6] - own[from], cy = own[at + 7] - own[from + 1], cz = own[at + 8] - own[from + 2];
    volume[shell] += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  const painted = new Uint8Array(faceCount);
  for (let shell = 0; shell < faceCount; shell += 1) {
    if (parent[shell] !== shell || open[shell] || flat[shell]) continue;
    if (colourOf[shell] === -2) several = Boolean((painted[shell] = 1));
    if (volume[shell] < 0) inwards = true;
  }
  if (inwards && joinHollows()) several = true;
  if (!several) return null;
  const result = new Uint8Array(faceCount);
  for (let face = 0; face < faceCount; face += 1) result[face] = flat[face] ? 1 : painted[shellOf(face)];
  if (hasFlat) assignDegenerateFaces(ids, colours, flat, result);
  return result;

  /** A closed shell turned inwards is a hollow, and belongs to the body round it. Whether that made a body one of several colours. */
  function joinHollows() {
    const facesIn = new Map<number, number[]>();
    for (let face = 0; face < faceCount; face += 1) {
      const shell = shellOf(face);
      if (flat[face] || open[shell]) continue;
      const list = facesIn.get(shell);
      if (list) list.push(face); else facesIn.set(shell, [face]);
    }
    const shells = [...facesIn.keys()];
    const bodies = shells.filter((shell) => volume[shell] > 0);
    const hollows = shells.filter((shell) => volume[shell] < 0);
    // Looked for from just behind the largest face of the hollow, in the material: what fills the hollow is not round it.
    const points = hollows.map((shell) => {
      let largest = -1, most = -1;
      for (const face of facesIn.get(shell)!) {
        const area = doubleArea(own, face * 9);
        if (area > most) [largest, most] = [face, area];
      }
      const [a, b, c] = [0, 3, 6].map((corner) => [0, 1, 2].map((axis) => own[largest * 9 + corner + axis]));
      const [u, v] = [b, c].map((corner) => corner.map((value, axis) => value - a[axis]));
      const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const behind = most > 0 ? Math.min(1e-3, Math.sqrt(most) / 100) / most : 0;
      const point = [0, 1, 2].map((axis) => (a[axis] + b[axis] + c[axis]) / 3 - normal[axis] * behind);
      const [x, y, z] = slanted(point[0], point[1], point[2]);
      return { x, y, z };
    });
    // What is round each hollow: bodies, by how close they are, and other hollows.
    const bodiesAt = hollows.map((): { body: number; distance: number }[] => []);
    const hollowsAt = hollows.map((): number[] => []);
    const all = bodiesRound(own, [...bodies, ...hollows].map((shell) => facesIn.get(shell)!), points, (index, hollow, distance) => {
      if (index < bodies.length) bodiesAt[hollow].push({ body: bodies[index], distance });
      else if (index - bodies.length !== hollow) hollowsAt[hollow].push(index - bodies.length);
    });
    if (!all) {
      // Too many to look through: a hollow stays with its colour, or goes to the painted body where that has no other.
      const plain = new Set(bodies.filter((shell) => !painted[shell]).map((shell) => colourOf[shell]));
      if (several) for (const hollow of hollows) if (!plain.has(colourOf[hollow])) painted[hollow] = 1;
      return false;
    }
    const coloursIn = new Map<number, Set<number>>();
    const has = (body: number, colour: number) => {
      if (colourOf[body] !== -2) return colourOf[body] === colour;
      let own = coloursIn.get(body);
      if (!own) {
        coloursIn.set(body, (own = new Set()));
        for (const face of facesIn.get(body)!) own.add(colours[face]);
      }
      return own.has(colour);
    };
    // From the largest to the smallest. A hollow is in the material of a body: not where another hollow of that body is
    // round it, as in a body one inside the other. Of several (one set into another) it is in the one that has its
    // colour, else in the closest.
    const round = hollows.map(() => ({ body: -1 }));
    const order = hollows.map((_, index) => index).sort((a, b) => volume[hollows[a]] - volume[hollows[b]]);
    for (const hollow of order) {
      const taken = new Set(hollowsAt[hollow].map((other) => round[other].body));
      const near = bodiesAt[hollow].filter(({ body }) => !taken.has(body)).sort((a, b) => a.distance - b.distance);
      round[hollow].body = (near.find(({ body }) => has(body, colourOf[hollows[hollow]])) ?? near[0])?.body ?? -1;
    }
    let found = false;
    round.forEach(({ body }, index) => {
      if (body >= 0 && !painted[body] && (colourOf[hollows[index]] === -2 || colourOf[hollows[index]] !== colourOf[body])) found = Boolean((painted[body] = 1));
    });
    round.forEach(({ body }, index) => {
      if (body >= 0) painted[hollows[index]] = painted[body];
    });
    return found;
  }
}

/**
 * Assigns each face flagged in `degenerate` to the painted or plain body it shares corners with (preferring faces of
 * the same colour), so a degenerate triangle on a plain single-colour body is never pulled into a sibling painted body.
 */
function assignDegenerateFaces(ids: ArrayLike<number>, colours: ArrayLike<number>, degenerate: ArrayLike<number>, result: Uint8Array) {
  const faceCount = colours.length;
  const flatCorners = new Set<number>();
  for (let face = 0; face < faceCount; face += 1) {
    if (!degenerate[face]) continue;
    flatCorners.add(ids[face * 3]);
    flatCorners.add(ids[face * 3 + 1]);
    flatCorners.add(ids[face * 3 + 2]);
  }
  const byColor = new Map<string, number>();
  const byCorner = new Map<number, number>();
  for (let face = 0; face < faceCount; face += 1) {
    if (degenerate[face]) continue;
    const bit = result[face] ? 2 : 1;
    const color = colours[face];
    for (let side = 0; side < 3; side += 1) {
      const corner = ids[face * 3 + side];
      if (!flatCorners.has(corner)) continue;
      byCorner.set(corner, (byCorner.get(corner) ?? 0) | bit);
      const key = `${corner}:${color}`;
      byColor.set(key, (byColor.get(key) ?? 0) | bit);
    }
  }
  for (let face = 0; face < faceCount; face += 1) {
    if (!degenerate[face]) continue;
    const corners = new Set([ids[face * 3], ids[face * 3 + 1], ids[face * 3 + 2]]);
    const color = colours[face];
    const pick = (maskOf: (corner: number) => number) => {
      let plainCount = 0;
      let paintedCount = 0;
      for (const corner of corners) {
        const mask = maskOf(corner);
        if (mask & 1) plainCount += 1;
        if (mask & 2) paintedCount += 1;
      }
      if (plainCount === 0 && paintedCount === 0) return -1;
      return paintedCount >= plainCount ? 1 : 0;
    };
    const own = pick((corner) => byColor.get(`${corner}:${color}`) ?? 0);
    const assigned = own >= 0 ? own : pick((corner) => byCorner.get(corner) ?? 0);
    result[face] = assigned >= 0 ? assigned : 1;
  }
}

/** Twice the area of a triangle, its nine numbers from `at` on. */
function doubleArea(positions: ArrayLike<number>, at: number) {
  const ux = positions[at + 3] - positions[at], uy = positions[at + 4] - positions[at + 1], uz = positions[at + 5] - positions[at + 2];
  const vx = positions[at + 6] - positions[at], vy = positions[at + 7] - positions[at + 1], vz = positions[at + 8] - positions[at + 2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

/**
 * Puts the triangles of every closed body of several colours under one key, in place, with the colours as `paints`. The
 * bodies of an object that are painted so become one. `maxColours`: an object of more is left alone. `oneBodyEach`: each
 * object was one body where it was written (layerling's own files), so with a part of it painted all of it is one.
 * `color`: that of faces the file gives none. Whether there was such a body.
 */
export function paintColouredBodies(triangles: ReadTriangles, { maxColours, oneBodyEach, color }: { maxColours: number; oneBodyEach: boolean; color?: string }) {
  const { positions, items, keys, colors } = triangles;
  // Mostly each object has one colour, and there is nothing to look at.
  const coloursOf = new Map<number, Map<string, number>>();
  const sizes = new Map<number, number>();
  for (let index = 0, from = 0; index < keys.length; index += 1) {
    if (index + 1 < keys.length && items[index] === items[index + 1] && keys[index] === keys[index + 1]) continue;
    let own = coloursOf.get(items[index]);
    if (!own) coloursOf.set(items[index], (own = new Map()));
    if (!own.has(keys[index])) own.set(keys[index], own.size);
    sizes.set(items[index], (sizes.get(items[index]) ?? 0) + index + 1 - from);
    from = index + 1;
  }
  // The triangles of each object to look at. Lists of numbers of their full length: a large file makes little garbage so.
  const wanted = new Map<number, Int32Array>();
  coloursOf.forEach((own, item) => {
    const size = sizes.get(item)!;
    if (own.size > 1 && own.size - (own.has("") ? 1 : 0) <= maxColours && size <= PAINTED_OBJECT_MAX_TRIANGLES) wanted.set(item, new Int32Array(size));
  });
  if (!wanted.size) return false;
  const filled = new Map<number, number>();
  for (let index = 0; index < items.length;) {
    const item = items[index];
    const list = wanted.get(item);
    let at = filled.get(item) ?? 0;
    for (; index < items.length && items[index] === item; index += 1) if (list) list[at++] = index;
    if (list) filled.set(item, at);
  }

  let any = false;
  wanted.forEach((faces, item) => {
    const numbers = coloursOf.get(item)!;
    const colourOf = new Int32Array(faces.length);
    for (let face = 0; face < faces.length; face += 1) {
      colourOf[face] = face && keys[faces[face]] === keys[faces[face - 1]] ? colourOf[face - 1] : numbers.get(keys[faces[face]])!;
    }
    let own: ArrayLike<number> = positions;
    if (faces.length < keys.length) {
      const copy = new Float64Array(faces.length * 9);
      for (let face = 0; face < faces.length; face += 1) {
        for (let at = 0; at < 9; at += 1) copy[face * 9 + at] = positions[faces[face] * 9 + at];
      }
      own = copy;
    }
    let painted: Uint8Array | null;
    if (triangles.refined.has(item)) {
      // Triangles the slicer split meet others in the middle of their sides: looked at as the body will be closed there.
      const sealed = closeSeams(own, Uint32Array.from({ length: faces.length * 3 }, (_, corner) => corner), 1e-6);
      const corners = new Float64Array(sealed.faces.length * 3);
      sealed.faces.forEach((corner, at) => {
        for (let axis = 0; axis < 3; axis += 1) corners[at * 3 + axis] = sealed.positions[corner * 3 + axis];
      });
      const found = facesOfPaintedBodies(corners, Int32Array.from(sealed.source, (face) => colourOf[face]));
      if (found) {
        painted = new Uint8Array(faces.length);
        const dropped = new Uint8Array(faces.length).fill(1);
        sealed.source.forEach((face, at) => { painted![face] = found[at]; dropped[face] = 0; });
        if (dropped.includes(1)) assignDegenerateFaces(weldFlatOnGrid(own, 1e-6).ids, colourOf, dropped, painted);
      } else {
        painted = null;
      }
    } else {
      painted = facesOfPaintedBodies(own, colourOf);
    }
    if (!painted) return;
    any = true;
    if (oneBodyEach) painted.fill(1);

    // A colour for every key, those the file names none for one that no other has.
    const used = new Set([...numbers.keys()].map((key) => colors.get(key)?.color?.toLowerCase()).filter((value) => value !== undefined));
    const hexOf = new Map([...numbers.keys()].map((key): [string, string] => {
      const known = colors.get(key)?.color?.toLowerCase();
      if (known) return [key, known];
      const filament = Number(/^filament:(\d+)$/.exec(key)?.[1] ?? 0);
      const wishes = [filament ? FALLBACK_PART_COLORS[(filament - 1) % FALLBACK_PART_COLORS.length] : color?.toLowerCase() ?? FALLBACK_PART_COLORS[0], ...FALLBACK_PART_COLORS];
      const free = wishes.find((wish) => !used.has(wish)) ?? wishes[0];
      used.add(free);
      return [key, free];
    }));
    // The body takes the colour that covers most of it; of two as large, the object's own, else the one that comes first.
    const covered = new Float64Array(numbers.size), first = new Int32Array(numbers.size).fill(-1);
    for (let face = 0; face < faces.length; face += 1) {
      if (!painted[face]) continue;
      if (first[colourOf[face]] < 0) first[colourOf[face]] = face;
      covered[colourOf[face]] += doubleArea(own, face * 9);
    }
    const areas = new Map([...numbers].filter(([, colour]) => first[colour] >= 0).sort(([, a], [, b]) => first[a] - first[b]).map(([key, colour]): [string, number] => [key, covered[colour]]));
    const most = Math.max(...areas.values());
    const large = [...areas.keys()].filter((key) => areas.get(key)! >= most * (1 - 1e-6));
    const base = large.find((key) => key === triangles.ownKeys.get(item)) ?? large[0];
    const bodyKey = `painted:${hexOf.get(base)!}`;
    const paintKeys = new Map([...hexOf].map(([key, hex]): [string, string] => [key, hex === hexOf.get(base) ? "" : `rgb:${hex}`]));
    colors.set(bodyKey, { color: hexOf.get(base)!, label: colors.get(base)?.label });
    paintKeys.forEach((key, from) => {
      if (key && !colors.has(key)) colors.set(key, { color: hexOf.get(from)! });
    });
    const parts = new Set([...areas.keys()].map((key) => triangles.partOf.get(`${item}|${key}`)));
    triangles.partOf.set(`${item}|${bodyKey}`, parts.size === 1 ? [...parts][0] ?? null : null);

    const paints = (triangles.paints ??= new Array<string>(keys.length).fill(""));
    for (let face = 0; face < faces.length; face += 1) {
      if (!painted[face]) continue;
      const triangle = faces[face];
      const slicer = paints[triangle];
      paints[triangle] = !slicer ? paintKeys.get(keys[triangle])! : colors.get(slicer)?.color?.toLowerCase() === hexOf.get(base) ? "" : slicer;
      keys[triangle] = bodyKey;
    }
  });
  return any;
}
