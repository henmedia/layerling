import { lithophaneIsLamp, lithophaneSettingsKey, lithophaneSlant, type LithophaneLayout, type LithophaneSettings } from "@/lib/lithophane/settings";
import { lithophaneThickness, type LithophaneThickness } from "@/lib/lithophane/thickness";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";

/**
 * The body of a lithophane: a closed mesh, one side smooth and the other following the thicknesses. A photo's surface is
 * hundreds of thousands of small slopes, so it is a mesh and no exact CAD body.
 *
 * Every form is the same grid bent another way: columns from left to right as one looks at it (round a lamp from its back
 * past the left side to the front and on), rows from the bottom up. A column has a place on the outer surface and a
 * direction inwards from there; the thickness is measured along it. The smooth side is flat (or bent) from bottom to top
 * in one piece, so it needs no rows, except along the two ends, which share their points with the relief.
 *
 * Frame: centred on x and z, standing on y = 0, the side one looks at towards +z.
 */

/** Where the columns stand on the outer surface at the bottom, and which way is inwards there, as (x, z). */
type Columns = { x: Float64Array; z: Float64Array; inX: Float64Array; inZ: Float64Array };

/** A lantern's outline (a square with round corners) at a share of its way round, clockwise seen from above, from the middle of the back. */
function lanternPoint(half: number, corner: number, share: number) {
  const flat = 2 * (half - corner), arc = (Math.PI / 2) * corner, side = flat + arc;
  // From the middle of the back to the left, the front and the right: each side is half a flat, a corner, half a flat.
  let along = (share - Math.floor(share)) * 4 * side;
  const quarter = Math.min(3, Math.floor(along / side));
  along -= quarter * side;
  // The back side, walked towards -x: its outward direction is -z.
  let x: number, z: number, outX: number, outZ: number;
  if (along <= flat / 2) [x, z, outX, outZ] = [-along, -half, 0, -1];
  else if (along <= flat / 2 + arc) {
    const turn = corner > 0 ? (along - flat / 2) / corner : 0;
    [outX, outZ] = [-Math.sin(turn), -Math.cos(turn)];
    [x, z] = [-(half - corner) + corner * outX, -(half - corner) + corner * outZ];
  } else [x, z, outX, outZ] = [-half, -(half - corner) + (along - flat / 2 - arc), -1, 0];
  // Each further side is the same a quarter turn on: from -z over -x to +z.
  for (let k = 0; k < quarter; k += 1) {
    [x, z] = [z, -x];
    [outX, outZ] = [outZ, -outX];
  }
  return { x, z, inX: -outX, inZ: -outZ };
}

/** The columns' places. Round a lamp there is one less than its columns' edges: the last is the first again. */
function columnsOf(layout: LithophaneLayout, total: number): Columns {
  const { settings, width, depth, radius, corner, length } = layout;
  const closed = lithophaneIsLamp(settings.form);
  const count = closed ? total : total + 1;
  const out: Columns = { x: new Float64Array(count), z: new Float64Array(count), inX: new Float64Array(count), inZ: new Float64Array(count) };
  for (let i = 0; i < count; i += 1) {
    // Round a lamp a photo's middle is always in front, whatever their number: on a lantern with four each has its side.
    const share = i / total + (closed ? 0.5 - 0.5 / layout.panels : 0);
    let x: number, z: number, inX: number, inZ: number;
    if (settings.form === "flat") [x, z, inX, inZ] = [(share - 0.5) * width, depth / 2, 0, -1];
    else if (settings.form === "lantern") ({ x, z, inX, inZ } = lanternPoint(radius, corner, share));
    else {
      // From the front to the right is a growing angle: a bent plate starts on the left, a lamp at its back.
      const angle = closed ? share * 2 * Math.PI - Math.PI : ((share - 0.5) * length) / radius;
      const middle = closed ? 0 : depth / 2 - radius;
      [inX, inZ] = [-Math.sin(angle), -Math.cos(angle)];
      [x, z] = [-radius * inX, middle - radius * inZ];
    }
    out.x[i] = x;
    out.z[i] = z;
    out.inX[i] = inX;
    out.inZ[i] = inZ;
  }
  return out;
}

export type LithophaneMesh = {
  positions: Float32Array;
  indices: Uint32Array;
  /**
   * The points of the relief come first, a row at a time from the bottom: `across` in each of `up` rows. Then those of
   * the smooth side, a column at a time from the left, each from the bottom up (`smoothRows` says which rows it has).
   */
  across: number;
  up: number;
  smoothStart: Uint32Array;
  smoothRows: (column: number) => readonly number[];
  /** Up to here the indices are the relief's and the smooth side's, from there on those of bottom, top and the two ends. */
  smoothEnd: number;
};

/**
 * The body for these thicknesses. `smoothStep` gives the smooth side rows as well, one for so many of the relief's: only
 * for drawing the lit picture on it. Without it that side is one piece from bottom to top.
 */
export function lithophaneBody(thickness: LithophaneThickness, smoothStep = 0): LithophaneMesh {
  const { layout, values, across: panelAcross } = thickness;
  const { settings, rows, columns, panels, height, thickness: full, radius, taper } = layout;
  const closed = lithophaneIsLamp(settings.form);
  const total = columns * panels;
  const across = closed ? total : total + 1, up = rows + 1;
  const place = columnsOf(layout, total);
  // The smooth side's rows: all of them along the two ends, which it shares with the walls there, few in between.
  const all = Array.from({ length: up }, (_, j) => j);
  const few = smoothStep === 1 ? all : smoothStep > 1 ? all.filter((j) => j % smoothStep === 0 || j === rows) : [0, rows];
  const smoothRows = (i: number) => (!closed && (i === 0 || i === total) ? all : few);
  const smoothStart = new Uint32Array(across);
  let count = across * up;
  for (let i = 0; i < across; i += 1) {
    smoothStart[i] = count;
    count += smoothRows(i).length;
  }
  const positions = new Float32Array(count * 3);
  // A lamp that is wider at one end has slanting walls: measured level, they are thicker by this than straight through.
  const slant = lithophaneSlant(radius, taper, height, full);
  const front = settings.relief === "front";
  const put = (at: number, i: number, j: number, inwards: number) => {
    const y = j === rows ? height : (j * height) / rows;
    const wide = closed ? 1 + ((taper - 1) * y) / height : 1;
    positions[at * 3] = place.x[i] * wide + place.inX[i] * inwards * slant;
    positions[at * 3 + 1] = y;
    positions[at * 3 + 2] = place.z[i] * wide + place.inZ[i] * inwards * slant;
  };
  // Which column of the one picture a column of the whole plate is; round a lamp each picture ends where the next begins.
  const columnOf = Uint32Array.from({ length: total + 1 }, (_, i) => (i === total ? columns : i % columns));
  for (let j = 0; j < up; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const own = values[j * panelAcross + columnOf[i]];
      put(j * across + i, i, j, front ? full - own : own);
    }
  }
  const level = front ? full : 0;
  for (let i = 0; i < across; i += 1) smoothRows(i).forEach((j, k) => put(smoothStart[i] + k, i, j, level));

  const between = few.length - 1;
  const smoothTriangles = 2 * total * between + (closed ? 0 : 2 * (rows - between));
  const triangles = 2 * total * rows + smoothTriangles + 4 * total + (closed ? 0 : 4 * rows);
  const indices = new Uint32Array(triangles * 3);
  let to = 0;
  // Wound so they face out with the relief in front; the other way round when it is behind.
  const face = (a: number, b: number, c: number) => {
    indices[to] = a;
    indices[to + 1] = front ? b : c;
    indices[to + 2] = front ? c : b;
    to += 3;
  };
  const following = (i: number) => (closed && i === total - 1 ? 0 : i + 1);
  for (let j = 0; j < rows; j += 1) {
    const low = j * panelAcross, high = low + panelAcross;
    for (let i = 0; i < total; i += 1) {
      const next = following(i);
      const a = j * across + i, b = j * across + next, c = b + across, d = a + across;
      // Cut along the diagonal the surface bends least over.
      const from = columnOf[i], over = columnOf[next];
      if (Math.abs(values[low + from] - values[high + over]) <= Math.abs(values[low + over] - values[high + from])) {
        face(a, b, c);
        face(a, c, d);
      } else {
        face(a, b, d);
        face(b, c, d);
      }
    }
  }
  for (let i = 0; i < total; i += 1) {
    const next = following(i);
    // Up both edges at once, always on with the one that lags behind: where only one has all the rows, it fans out.
    const left = smoothRows(i), right = smoothRows(next);
    let p = 0, q = 0;
    while (p < left.length - 1 || q < right.length - 1) {
      const leftOn = p < left.length - 1 && (q === right.length - 1 || left[p + 1] <= right[q + 1]);
      if (leftOn) {
        face(smoothStart[i] + p, smoothStart[i] + p + 1, smoothStart[next] + q);
        p += 1;
      } else {
        face(smoothStart[i] + p, smoothStart[next] + q + 1, smoothStart[next] + q);
        q += 1;
      }
    }
  }
  const smoothEnd = to;
  const last = (i: number) => smoothStart[i] + smoothRows(i).length - 1;
  for (let i = 0; i < total; i += 1) {
    const next = following(i), top = rows * across;
    face(smoothStart[i], smoothStart[next], next);
    face(smoothStart[i], next, i);
    face(last(i), top + i, top + next);
    face(last(i), top + next, last(next));
  }
  if (!closed) {
    for (let j = 0; j < rows; j += 1) {
      const a = j * across, d = a + across, b = a + total, c = d + total;
      face(smoothStart[0] + j, a, d);
      face(smoothStart[0] + j, d, smoothStart[0] + j + 1);
      face(smoothStart[total] + j, c, b);
      face(smoothStart[total] + j, smoothStart[total] + j + 1, c);
    }
  }
  return { positions, indices, across, up, smoothStart, smoothRows, smoothEnd };
}

/** How many triangles the body has, without building it: for the panel. */
export function lithophaneTriangles({ settings, columns, panels, rows }: LithophaneLayout): number {
  const total = columns * panels;
  return 2 * total * rows + 6 * total + (lithophaneIsLamp(settings.form) ? 0 : 6 * rows - 2);
}

const CACHE_SIZE = 4;
const CACHE_BYTES = 96 * 1024 * 1024;
const kept = new Map<string, LithophaneMesh>();
registerSessionCacheCleanup(() => kept.clear());

/** The mesh of a lithophane in its box. The last few are kept: the export, the print check and a cut ask for the same body. */
export function lithophaneMesh(shape: { width?: number; height?: number; size?: number; lithophane?: LithophaneSettings | null }): LithophaneMesh {
  const thickness = lithophaneThickness(shape);
  const { width, height } = thickness.layout;
  const key = `${width}|${height}|${lithophaneSettingsKey(thickness.layout.settings)}`;
  const known = kept.get(key);
  if (known) {
    kept.delete(key);
    kept.set(key, known);
    return known;
  }
  const mesh = lithophaneBody(thickness);
  kept.set(key, mesh);
  trimByteLru(kept, CACHE_SIZE, CACHE_BYTES, (entry) => entry.positions.byteLength + entry.indices.byteLength);
  return mesh;
}
