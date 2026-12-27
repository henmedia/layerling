/**
 * A twist turns every vertex by its height, but a body drawn with nothing between its bottom and
 * its top (a box, a prism) has no vertex halfway up: it only turned its lid, and its sides folded
 * along their diagonals (#184). Cutting the mesh into horizontal bands first gives the twist
 * something to turn at every step, so the sides wind round as the exact body does.
 */

type Vec3 = [number, number, number];
type Face = [number, number, number];

/**
 * Degrees of twist per band. Finer than the exact loft's sections (7.5 degrees): a band is two
 * flat triangles per side, and turned too far over its height they fold visibly against each
 * other; the loft's surface is smooth between its sections anyway.
 */
export const TWIST_BAND_STEP = 2.5;

/** How many bands a twist needs, 1 for none. */
export function twistBandCount(twistDegrees: number) {
  const twist = Math.abs(Number.isFinite(twistDegrees) ? twistDegrees : 0);
  return twist < 1e-6 ? 1 : Math.max(2, Math.ceil(twist / TWIST_BAND_STEP));
}

/** The cutting heights between `minY` and `maxY` for that many bands. */
export function bandLevels(minY: number, maxY: number, bands: number) {
  const levels: number[] = [];
  for (let index = 1; index < bands; index += 1) levels.push(minY + ((maxY - minY) * index) / bands);
  return levels;
}

/**
 * The mesh cut at the given heights. Every triangle that crosses a height is split there; a point
 * where an edge meets a height is computed the same way from both triangles that share the edge,
 * and shared, so a closed mesh stays closed. Winding is kept. `sources` names the triangle each one comes from.
 */
export function sliceMeshAtHeights(vertices: readonly Vec3[], faces: readonly Face[], levels: readonly number[]) {
  if (levels.length === 0) return { vertices: vertices.slice(), faces: faces.slice(), sources: faces.map((_, index) => index) };
  const sorted = [...levels].sort((a, b) => a - b);
  const out: Vec3[] = vertices.slice();
  const keyIndex = new Map<string, number>();
  const key = (point: Vec3) => `${Math.round(point[0] * 1e6)},${Math.round(point[1] * 1e6)},${Math.round(point[2] * 1e6)}`;
  vertices.forEach((vertex, index) => {
    const k = key(vertex);
    if (!keyIndex.has(k)) keyIndex.set(k, index);
  });
  const edgeCut = new Map<string, number>();
  // The point on edge a-b at height y, shared by both faces of the edge.
  const cut = (a: number, b: number, level: number) => {
    // Ordered by place, not by index: two faces of one edge then compute the very same point.
    const [ka, kb] = [key(out[a]), key(out[b])];
    const [lo, hi] = ka < kb ? [a, b] : [b, a];
    const id = `${ka < kb ? ka : kb}|${ka < kb ? kb : ka}|${level}`;
    const known = edgeCut.get(id);
    if (known !== undefined) return known;
    const p = out[lo];
    const q = out[hi];
    const t = (level - p[1]) / (q[1] - p[1]);
    const point: Vec3 = [p[0] + (q[0] - p[0]) * t, level, p[2] + (q[2] - p[2]) * t];
    const k = key(point);
    let index = keyIndex.get(k);
    if (index === undefined) {
      index = out.length;
      out.push(point);
      keyIndex.set(k, index);
    }
    edgeCut.set(id, index);
    return index;
  };
  const result: Face[] = [];
  const sources: number[] = [];
  const samePoint = (a: number, b: number) => {
    if (a === b) return true;
    const p = out[a], q = out[b];
    return Math.round(p[0] * 1e6) === Math.round(q[0] * 1e6)
      && Math.round(p[1] * 1e6) === Math.round(q[1] * 1e6)
      && Math.round(p[2] * 1e6) === Math.round(q[2] * 1e6);
  };
  const emit = (polygon: number[], source: number) => {
    for (let index = 1; index + 1 < polygon.length; index += 1) {
      const face: Face = [polygon[0], polygon[index], polygon[index + 1]];
      if (samePoint(face[0], face[1]) || samePoint(face[1], face[2]) || samePoint(face[0], face[2])) continue;
      result.push(face);
      sources.push(source);
    }
  };
  for (const [source, face] of faces.entries()) {
    const ys = face.map((index) => out[index][1]);
    const low = Math.min(...ys);
    const high = Math.max(...ys);
    let polygon: number[] = [...face];
    for (const level of sorted) {
      if (level <= low + 1e-12 || level >= high - 1e-12) continue;
      // Split the polygon at the level into the part below and the part above, keeping the order.
      const below: number[] = [];
      const above: number[] = [];
      polygon.forEach((current, index) => {
        const next = polygon[(index + 1) % polygon.length];
        const cy = out[current][1];
        const ny = out[next][1];
        if (cy <= level + 1e-12) below.push(current);
        if (cy >= level - 1e-12) above.push(current);
        if ((cy < level - 1e-12 && ny > level + 1e-12) || (cy > level + 1e-12 && ny < level - 1e-12)) {
          const point = cut(current, next, level);
          below.push(point);
          above.push(point);
        }
      });
      if (below.length >= 3) emit(below, source);
      polygon = above;
      if (polygon.length < 3) break;
    }
    if (polygon.length >= 3) emit(polygon, source);
  }
  return { vertices: out, faces: result, sources };
}

/** The same for a flat list of triangle corners (x, y, z, x, y, z, ...), as a non-indexed geometry holds them. */
export function slicePositionsAtHeights(positions: ArrayLike<number>, levels: readonly number[]) {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  for (let index = 0; index + 8 < positions.length; index += 9) {
    const base = vertices.length;
    vertices.push([positions[index], positions[index + 1], positions[index + 2]]);
    vertices.push([positions[index + 3], positions[index + 4], positions[index + 5]]);
    vertices.push([positions[index + 6], positions[index + 7], positions[index + 8]]);
    faces.push([base, base + 1, base + 2]);
  }
  const sliced = sliceMeshAtHeights(vertices, faces, levels);
  const flat = new Float32Array(sliced.faces.length * 9);
  sliced.faces.forEach((face, faceIndex) => {
    face.forEach((vertex, corner) => {
      const point = sliced.vertices[vertex];
      flat.set(point, faceIndex * 9 + corner * 3);
    });
  });
  return flat;
}

/**
 * The longest a side's edge may run across (in millimetres) so that the triangles of a twisted
 * side fold no more than about 4 degrees against each other. A flat side of a twisted body is in
 * truth curved across its width, and how much depends on the twist per height, not on the bands.
 */
export function twistEdgeLength(twistDegrees: number, height: number) {
  const twist = Math.abs((twistDegrees * Math.PI) / 180);
  if (twist < 1e-9) return Number.POSITIVE_INFINITY;
  return Math.max(0.3, height / 200, (0.07 * height) / twist);
}

/**
 * Splits every edge that runs further across than `maxLength` (measured in x and z, after
 * `scale`) at its middle, again and again, until none does or `maxFaces` would be passed. A
 * split edge is split for both faces that share it, so a closed mesh stays closed; winding is
 * kept. `sources` names the face each one comes from.
 */
export const TWIST_MAX_SUBDIVIDE_FACES = 150_000;

export function subdivideLongEdges(
  vertices: readonly Vec3[],
  faces: readonly Face[],
  maxLength: number,
  scale: Vec3 = [1, 1, 1],
  maxFaces = TWIST_MAX_SUBDIVIDE_FACES,
) {
  // Weld corners that sit on the same spot, so neighbouring faces share their edges.
  const key = (point: Vec3) => `${Math.round(point[0] * 1e6)},${Math.round(point[1] * 1e6)},${Math.round(point[2] * 1e6)}`;
  const out: Vec3[] = [];
  const byKey = new Map<string, number>();
  const weld = vertices.map((vertex) => {
    const k = key(vertex);
    let index = byKey.get(k);
    if (index === undefined) {
      index = out.length;
      out.push(vertex);
      byKey.set(k, index);
    }
    return index;
  });
  let current: Face[] = [];
  let sources: number[] = [];
  faces.forEach(([p, q, r], source) => {
    const [a, b, c] = [weld[p], weld[q], weld[r]];
    if (a === b || b === c || a === c) return;
    current.push([a, b, c]);
    sources.push(source);
  });
  const across = (a: number, b: number) => Math.hypot((out[a][0] - out[b][0]) * scale[0], (out[a][2] - out[b][2]) * scale[2]);
  for (let pass = 0; pass < 12; pass += 1) {
    if (current.length * 4 > maxFaces) break;
    const middles = new Map<string, number>();
    const edgeId = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    for (const [a, b, c] of current) {
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        if (across(p, q) > maxLength && !middles.has(edgeId(p, q))) middles.set(edgeId(p, q), -1);
      }
    }
    if (middles.size === 0) break;
    middles.forEach((_value, id) => {
      const [a, b] = id.split("|").map(Number);
      middles.set(id, out.length);
      out.push([(out[a][0] + out[b][0]) / 2, (out[a][1] + out[b][1]) / 2, (out[a][2] + out[b][2]) / 2]);
    });
    const next: Face[] = [];
    const nextSources: number[] = [];
    for (const [index, [a, b, c]] of current.entries()) {
      const ab = middles.get(edgeId(a, b));
      const bc = middles.get(edgeId(b, c));
      const ca = middles.get(edgeId(c, a));
      if (ab !== undefined && bc !== undefined && ca !== undefined) next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else if (ab !== undefined && bc !== undefined) next.push([ab, b, bc], [a, ab, bc], [a, bc, c]);
      else if (bc !== undefined && ca !== undefined) next.push([bc, c, ca], [a, b, bc], [a, bc, ca]);
      else if (ca !== undefined && ab !== undefined) next.push([a, ab, ca], [ab, b, c], [ab, c, ca]);
      else if (ab !== undefined) next.push([a, ab, c], [ab, b, c]);
      else if (bc !== undefined) next.push([a, b, bc], [a, bc, c]);
      else if (ca !== undefined) next.push([a, b, ca], [ca, b, c]);
      else next.push([a, b, c]);
      while (nextSources.length < next.length) nextSources.push(sources[index]);
    }
    current = next;
    sources = nextSources;
  }
  return { vertices: out, faces: current, sources };
}

/** Bands and short edges together: a mesh ready to be twisted by `twistDegrees` over its height. */
export function meshForTwist(vertices: readonly Vec3[], faces: readonly Face[], minY: number, maxY: number, twistDegrees: number, scale: Vec3 = [1, 1, 1]) {
  const sliced = sliceMeshAtHeights(vertices, faces, bandLevels(minY, maxY, twistBandCount(twistDegrees)));
  const height = (maxY - minY) * scale[1];
  const divided = subdivideLongEdges(sliced.vertices, sliced.faces, twistEdgeLength(twistDegrees, height), scale);
  return { ...divided, sources: divided.sources.map((face) => sliced.sources[face]) };
}

/** The same for a flat list of triangle corners; returns a flat list again, and the triangle each of its own comes from. */
export function trianglesForTwist(positions: ArrayLike<number>, minY: number, maxY: number, twistDegrees: number, scale: Vec3 = [1, 1, 1]) {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  for (let index = 0; index + 8 < positions.length; index += 9) {
    const base = vertices.length;
    vertices.push([positions[index], positions[index + 1], positions[index + 2]]);
    vertices.push([positions[index + 3], positions[index + 4], positions[index + 5]]);
    vertices.push([positions[index + 6], positions[index + 7], positions[index + 8]]);
    faces.push([base, base + 1, base + 2]);
  }
  const mesh = meshForTwist(vertices, faces, minY, maxY, twistDegrees, scale);
  const flat = new Float32Array(mesh.faces.length * 9);
  mesh.faces.forEach((face, faceIndex) => face.forEach((vertex, corner) => flat.set(mesh.vertices[vertex], faceIndex * 9 + corner * 3)));
  return { positions: flat, sources: mesh.sources };
}

/** trianglesForTwist, the positions alone. */
export function positionsForTwist(...input: Parameters<typeof trianglesForTwist>) {
  return trianglesForTwist(...input).positions;
}

/**
 * Counts the non-degenerate triangles produced by slicing a flat triangle list at twist band heights without building
 * intermediate mesh arrays or welding maps. When the returned count exceeds `TWIST_MAX_SUBDIVIDE_FACES / 4`,
 * `subdivideLongEdges` performs zero subdivisions, so this equals `meshForTwist(...).sources.length`.
 */
export function countSlicedFacesForTwist(
  positions: ArrayLike<number>,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
  minY: number,
  maxY: number,
  twistDegrees: number,
): number {
  const levels = bandLevels(minY, maxY, twistBandCount(twistDegrees));
  const sameGrid = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) =>
    Math.round(ax * 1e6) === Math.round(bx * 1e6)
    && Math.round(ay * 1e6) === Math.round(by * 1e6)
    && Math.round(az * 1e6) === Math.round(bz * 1e6);
  const gridKey = (p: Vec3) => `${Math.round(p[0] * 1e6)},${Math.round(p[1] * 1e6)},${Math.round(p[2] * 1e6)}`;
  const cut = (p: Vec3, q: Vec3, level: number): Vec3 => {
    const [lo, hi] = gridKey(p) < gridKey(q) ? [p, q] : [q, p];
    const t = (level - lo[1]) / (hi[1] - lo[1]);
    return [lo[0] + (hi[0] - lo[0]) * t, level, lo[2] + (hi[2] - lo[2]) * t];
  };
  let count = 0;
  const emitCount = (polygon: readonly Vec3[]) => {
    const p0 = polygon[0];
    for (let index = 1; index + 1 < polygon.length; index += 1) {
      const p1 = polygon[index];
      const p2 = polygon[index + 1];
      if (!sameGrid(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2])
        && !sameGrid(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2])
        && !sameGrid(p2[0], p2[1], p2[2], p0[0], p0[1], p0[2])) {
        count += 1;
      }
    }
  };
  const nLevels = levels.length;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const x0 = positions[i] * scaleX, y0 = positions[i + 1] * scaleY, z0 = positions[i + 2] * scaleZ;
    const x1 = positions[i + 3] * scaleX, y1 = positions[i + 4] * scaleY, z1 = positions[i + 5] * scaleZ;
    const x2 = positions[i + 6] * scaleX, y2 = positions[i + 7] * scaleY, z2 = positions[i + 8] * scaleZ;
    const low = y0 < y1 ? (y0 < y2 ? y0 : y2) : (y1 < y2 ? y1 : y2);
    const high = y0 > y1 ? (y0 > y2 ? y0 : y2) : (y1 > y2 ? y1 : y2);
    let firstLevel = -1;
    for (let li = 0; li < nLevels; li += 1) {
      const level = levels[li];
      if (level > low + 1e-12 && level < high - 1e-12) {
        firstLevel = li;
        break;
      }
    }
    if (firstLevel < 0) {
      if (!sameGrid(x0, y0, z0, x1, y1, z1) && !sameGrid(x1, y1, z1, x2, y2, z2) && !sameGrid(x2, y2, z2, x0, y0, z0)) {
        count += 1;
      }
      continue;
    }
    let polygon: Vec3[] = [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
    for (let li = firstLevel; li < nLevels; li += 1) {
      const level = levels[li];
      if (level >= high - 1e-12) break;
      const below: Vec3[] = [];
      const above: Vec3[] = [];
      const pLen = polygon.length;
      for (let idx = 0; idx < pLen; idx += 1) {
        const cur = polygon[idx];
        const nxt = polygon[(idx + 1) % pLen];
        const cy = cur[1];
        const ny = nxt[1];
        if (cy <= level + 1e-12) below.push(cur);
        if (cy >= level - 1e-12) above.push(cur);
        if ((cy < level - 1e-12 && ny > level + 1e-12) || (cy > level + 1e-12 && ny < level - 1e-12)) {
          const mid = cut(cur, nxt, level);
          below.push(mid);
          above.push(mid);
        }
      }
      if (below.length >= 3) emitCount(below);
      polygon = above;
      if (polygon.length < 3) break;
    }
    if (polygon.length >= 3) emitCount(polygon);
  }
  return count;
}
