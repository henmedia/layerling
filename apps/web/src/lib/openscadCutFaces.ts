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

/** Faces looked at in all for the shells round the hollows of one object (about a second); past that a hollow takes the object's first colour. */
const MAX_LOOKED_AT = 50_000_000;

/** Any direction that no face or edge of a drawn model is likely to run along. */
const OUTWARDS = [0.8017837257372732, 0.3581, 0.4783] as const;

/** How far along `OUTWARDS` from `from` the triangle at `offset` is met, or Infinity. */
function hitDistance(positions: ArrayLike<number>, offset: number, from: readonly [number, number, number]) {
  const [dx, dy, dz] = OUTWARDS;
  const ax = positions[offset], ay = positions[offset + 1], az = positions[offset + 2];
  const e1x = positions[offset + 3] - ax, e1y = positions[offset + 4] - ay, e1z = positions[offset + 5] - az;
  const e2x = positions[offset + 6] - ax, e2y = positions[offset + 7] - ay, e2z = positions[offset + 8] - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (det === 0) return Infinity;
  const tx = from[0] - ax, ty = from[1] - ay, tz = from[2] - az;
  const u = (tx * px + ty * py + tz * pz) / det;
  if (u < 0 || u > 1) return Infinity;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) / det;
  if (v < 0 || u + v > 1) return Infinity;
  const distance = (e2x * qx + e2y * qy + e2z * qz) / det;
  return distance > 0 ? distance : Infinity;
}

/**
 * The colour keys of one object's triangles (`triangles`, their numbers in `positions`) with those of the cut faces
 * replaced, in place: a cut face takes the key of the nearest faces it hangs together with, a hollow inside that touches
 * no other face that of the shell around it. A body of its own in just that colour, closed and turned outwards, was
 * coloured so by its author and stays.
 */
export function recolourOpenscadCutFaces(positions: ArrayLike<number>, triangles: readonly number[], keys: string[], cutKey: string) {
  if (!triangles.some((triangle) => keys[triangle] === cutKey) || triangles.every((triangle) => keys[triangle] === cutKey)) return;
  const own = new Float64Array(triangles.length * 9);
  triangles.forEach((triangle, index) => {
    for (let at = 0; at < 9; at += 1) own[index * 9 + at] = positions[triangle * 9 + at];
  });
  const { ids, count } = weldFlatOnGrid(own, 1e-6);
  // The triangles at each edge, as a list linked through the sides: `last` names the side met last, `before` the one before it.
  const last = new Map<number, number>();
  const before = new Int32Array(triangles.length * 3).fill(-1);
  const edgeOf = (side: number) => {
    const from = ids[side];
    const to = ids[side % 3 === 2 ? side - 2 : side + 1];
    return Math.min(from, to) * count + Math.max(from, to);
  };
  for (let side = 0; side < before.length; side += 1) {
    const edge = edgeOf(side);
    before[side] = last.get(edge) ?? -1;
    last.set(edge, side);
  }
  const open = triangles.map((triangle) => keys[triangle] === cutKey);
  /** The cut faces that hang together with `queue`, one ring after the other; `reached` is told each with the face it was reached from. */
  const spread = (queue: number[], reached: (face: number, from: number) => void) => {
    for (let next = 0; next < queue.length; next += 1) {
      for (let corner = 0; corner < 3; corner += 1) {
        for (let side = last.get(edgeOf(queue[next] * 3 + corner)) ?? -1; side >= 0; side = before[side]) {
          const face = Math.floor(side / 3);
          if (!open[face]) continue;
          open[face] = false;
          reached(face, queue[next]);
          queue.push(face);
        }
      }
    }
    return queue;
  };
  const coloured = spread(triangles.map((_, index) => index).filter((index) => !open[index]), (face, from) => { keys[triangles[face]] = keys[triangles[from]]; });
  // What is left touches no face of another colour. Mostly the object has one other colour, and nothing is to be found out.
  const first = keys[triangles[coloured[0]]];
  const several = coloured.some((face) => keys[triangles[face]] !== first);
  let looked = 0;
  for (let start = 0; start < triangles.length; start += 1) {
    if (!open[start]) continue;
    open[start] = false;
    const shell = spread([start], () => {});
    let volume = 0;
    let far = -Infinity;
    let from: [number, number, number] = [0, 0, 0];
    for (const face of shell) {
      const at = face * 9;
      volume += own[at] * (own[at + 4] * own[at + 8] - own[at + 5] * own[at + 7])
        - own[at + 1] * (own[at + 3] * own[at + 8] - own[at + 5] * own[at + 6])
        + own[at + 2] * (own[at + 3] * own[at + 7] - own[at + 4] * own[at + 6]);
      for (let corner = at; corner < at + 9; corner += 3) {
        const along = own[corner] * OUTWARDS[0] + own[corner + 1] * OUTWARDS[1] + own[corner + 2] * OUTWARDS[2];
        if (along > far) {
          far = along;
          from = [own[corner], own[corner + 1], own[corner + 2]];
        }
      }
    }
    if (volume >= 0) continue;
    let nearest = Infinity;
    let key = first;
    looked += coloured.length;
    if (several && looked <= MAX_LOOKED_AT) for (const face of coloured) {
      const distance = hitDistance(own, face * 9, from);
      if (distance < nearest) {
        nearest = distance;
        key = keys[triangles[face]];
      }
    }
    for (const face of shell) keys[triangles[face]] = key;
  }
}
