/** An edge shorter than this is close to what the kernel's repair takes for nothing. */
const LEAST_EDGE = 1e-4;
/** A triangle of less height than this is close to what the sewing (at a hundred thousandth of a millimetre) closes up. */
const LEAST_HEIGHT = 2e-5;

/**
 * Whether a mesh gives the kernel's repair nothing to do: one piece, closed, every edge between exactly two triangles
 * that run along it in opposite directions, every corner's triangles one ring, no triangle next to no height. Sewn, it is
 * a solid whose faces already face outward and whose edges all have a length.
 */
export function isSoundMesh(positions: ArrayLike<number>, indices: ArrayLike<number>): boolean {
  const count = Math.floor(indices.length / 3);
  if (count < 4 || indices.length % 3 !== 0) return false;
  const ids = new Map<string, number>();
  const points: number[] = [];
  const corners = new Uint32Array(count * 3);
  for (let k = 0; k < corners.length; k += 1) {
    const at = indices[k] * 3;
    // As the kernel gets them: single precision, and no minus zero of its own.
    const x = Math.fround(positions[at]) + 0, y = Math.fround(positions[at + 1]) + 0, z = Math.fround(positions[at + 2]) + 0;
    if (!Number.isFinite(x + y + z)) return false;
    const key = `${x},${y},${z}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
      points.push(x, y, z);
    }
    corners[k] = id;
  }
  const vertices = ids.size;
  const directed = new Map<number, number>();
  for (let k = 0; k < corners.length; k += 1) {
    const from = corners[k], to = corners[k % 3 === 2 ? k - 2 : k + 1];
    const key = from * vertices + to;
    if (from === to || directed.has(key)) return false;
    directed.set(key, Math.floor(k / 3));
  }
  for (let t = 0; t < count; t += 1) {
    const [a, b, c] = [corners[t * 3] * 3, corners[t * 3 + 1] * 3, corners[t * 3 + 2] * 3];
    const ux = points[b] - points[a], uy = points[b + 1] - points[a + 1], uz = points[b + 2] - points[a + 2];
    const vx = points[c] - points[a], vy = points[c + 1] - points[a + 1], vz = points[c + 2] - points[a + 2];
    const area2 = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    const sides = [Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)];
    if (Math.min(...sides) < LEAST_EDGE || !(area2 > LEAST_HEIGHT * Math.max(...sides))) return false;
  }
  // From triangle to triangle over the edges: all of them one piece.
  const seen = new Uint8Array(count);
  const open = [0];
  seen[0] = 1;
  let reached = 1;
  while (open.length > 0) {
    const t = open.pop() as number;
    for (let k = 0; k < 3; k += 1) {
      const other = directed.get(corners[t * 3 + ((k + 1) % 3)] * vertices + corners[t * 3 + k]);
      if (other === undefined) return false;
      if (seen[other] === 1) continue;
      seen[other] = 1;
      reached += 1;
      open.push(other);
    }
  }
  if (reached !== count) return false;
  // Around each corner the triangles make one ring: two cones tip to tip share a point and nothing else.
  const about = new Uint32Array(vertices);
  const first = new Int32Array(vertices).fill(-1);
  for (let k = 0; k < corners.length; k += 1) {
    about[corners[k]] += 1;
    if (first[corners[k]] < 0) first[corners[k]] = k;
  }
  for (let v = 0; v < vertices; v += 1) {
    let k = first[v];
    let ring = 0;
    do {
      ring += 1;
      const t = k - (k % 3);
      // Over the edge that comes in to this corner, to the triangle on its other side.
      const before = corners[t + ((k + 2) % 3)];
      const next = directed.get(v * vertices + before) as number;
      k = next * 3;
      while (corners[k] !== v) k += 1;
    } while (k !== first[v] && ring <= about[v]);
    if (ring !== about[v]) return false;
  }
  return true;
}
