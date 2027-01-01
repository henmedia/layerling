import type { MeshData } from "@/lib/editorMeshCore";

type Point = readonly [number, number, number];

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The volume the triangles enclose as they are drawn. Measured from a corner of the mesh, so a body far out keeps its digits. */
export function drawnMeshVolume({ vertices, faces }: Pick<MeshData, "vertices" | "faces">) {
  const origin = vertices[0];
  if (!origin) return 0;
  let sum = 0;
  for (const [i, j, k] of faces) {
    const ax = vertices[i][0] - origin[0], ay = vertices[i][1] - origin[1], az = vertices[i][2] - origin[2];
    const bx = vertices[j][0] - origin[0], by = vertices[j][1] - origin[1], bz = vertices[j][2] - origin[2];
    const cx = vertices[k][0] - origin[0], cy = vertices[k][1] - origin[1], cz = vertices[k][2] - origin[2];
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return sum / 6;
}

/** How much of its volume (part of the whole) a body may lose on its way through the kernel: rounding stays far below it. */
const VOLUME_LOSS = 1e-4;

/** Whether two volumes are the same but for that. */
export const sameVolume = (one: number, other: number) => Math.abs(one - other) <= Math.max(0.001, Math.abs(other) * VOLUME_LOSS);

/** How far off (mm) a corner of a drawn face may lie; the angle of a face at an edge is as sure as this is small beside its height. */
const POINT_NOISE = 1e-4;
/**
 * From this doubt (radians, about half a degree) on, beside a needle-thin triangle as a cut leaves them, an angle says
 * little. Two faces of different bodies this close to each other lie on each other: no material is between them.
 */
const UNSURE = 1e-2;
/** Faces of one body may enclose a wedge narrower than that, down to this (radians). */
const NARROWEST_WEDGE = 1e-4;

/** One face along an edge: `corner` is where the edge starts in it, `forward` whether it runs from the lower point number. */
type EdgeUse = { corner: number; forward: boolean; angle: number };

function unionFind(count: number) {
  const parent = Array.from({ length: count }, (_, index) => index);
  const root = (index: number) => {
    let at = index;
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]];
      at = parent[at];
    }
    return at;
  };
  return { root, join: (a: number, b: number) => { parent[root(a)] = root(b); } };
}

/**
 * The mesh with its points told apart where two bodies touch, or null when it is not closed. Two boxes standing side by
 * side share edges, and at such an edge four faces meet. Joined by the place of their points alone, the kernel pairs
 * those faces as they come, across the two bodies, and then folds away what looks like a flap: up to a tenth of the
 * volume was gone (GP34-80). Here the faces at an edge are paired as the material lies between them, and a point is
 * one only for the faces that hang together through such pairs. Where the angle is not sure, faces already known to be of
 * one body go together first; with `shellsFirst` they do so at every edge.
 *
 * Where a body touches itself along an edge both pairs keep the same two points, and the kernel, which knows an edge by
 * its points, may still pair the faces there crosswise: a group of turned parts lost up to a fifth (GP55-43). With
 * `edgesApart` all such pairs but one get a point of their own in the middle, and the faces beside it are divided.
 */
export function meshWithShellsApart(mesh: MeshData, shellsFirst = false, edgesApart = false): MeshData | null {
  const ids = new Map<string, number>();
  const points: Point[] = [];
  // As the kernel stores them: points one 32-bit number apart are two, points that round to the same are one.
  const idOf = mesh.vertices.map(([x, y, z]) => {
    const point: Point = [Math.fround(x), Math.fround(y), Math.fround(z)];
    const key = point.join(",");
    const known = ids.get(key);
    if (known !== undefined) return known;
    ids.set(key, points.length);
    points.push(point);
    return points.length - 1;
  });
  const faces = mesh.faces.map((face) => face.map((index) => idOf[index])).filter(([a, b, c]) => a !== b && b !== c && c !== a);

  const edges = new Map<number, EdgeUse[]>();
  faces.forEach((face, index) => {
    for (let side = 0; side < 3; side += 1) {
      const from = face[side];
      const to = face[(side + 1) % 3];
      const key = Math.min(from, to) * points.length + Math.max(from, to);
      const uses = edges.get(key) ?? [];
      uses.push({ corner: index * 3 + side, forward: from < to, angle: 0 });
      edges.set(key, uses);
    }
  });

  const corners = unionFind(faces.length * 3);
  // Which faces already hang together, so that a body's own faces find each other where the angle is not sure.
  const shells = unionFind(faces.length);
  const faceOf = (corner: number) => Math.floor(corner / 3);
  const next = (corner: number) => (corner % 3 === 2 ? corner - 2 : corner + 1);
  const join = (a: number, b: number) => {
    // The two faces run along the edge in opposite directions: one's start is the other's end.
    corners.join(a, next(b));
    corners.join(next(a), b);
    shells.join(faceOf(a), faceOf(b));
  };

  const shared: { starts: EdgeUse[]; ends: EdgeUse[]; sureness: number }[] = [];
  for (const [key, uses] of edges) {
    const starts = uses.filter((use) => !use.forward);
    const ends = uses.filter((use) => use.forward);
    if (starts.length !== ends.length) return null;
    if (starts.length === 1) {
      join(starts[0].corner, ends[0].corner);
      continue;
    }
    const low = points[Math.floor(key / points.length)];
    const along = minus(points[key % points.length], low);
    const length = Math.sqrt(dot(along, along));
    // Two directions square to the edge to measure the faces' angles in; `up` is a quarter turn on from `side`.
    const axis = Math.abs(along[0]) < length * 0.6 ? [1, 0, 0] as const : [0, 1, 0] as const;
    const side = cross(along, axis);
    const up = cross(along, side);
    let sureness = Infinity;
    for (const use of uses) {
      const third = minus(points[faces[faceOf(use.corner)][(use.corner + 2) % 3]], low);
      const x = dot(third, side) * length;
      const y = dot(third, up);
      use.angle = Math.atan2(y, x);
      // How far the face reaches from the edge: beside a needle the angle is only as sure as the last digit of a point.
      sureness = Math.min(sureness, Math.hypot(x, y));
    }
    shared.push({ starts, ends, sureness: sureness / (dot(side, side) ** 0.5 * length || 1) });
  }

  const paired: [number, number][] = [];
  shared.sort((a, b) => b.sureness - a.sureness);
  for (const { starts, ends, sureness } of shared) {
    const doubt = POINT_NOISE / sureness;
    const unsure = shellsFirst || doubt > UNSURE;
    // Seen along the edge the material lies on from a backward face up to the next forward one.
    const pairs = starts.flatMap((start) => ends.map((end) => {
      const turn = 2 * Math.PI;
      const open = (((end.angle - start.angle) % turn) + turn) % turn;
      const own = shells.root(faceOf(start.corner)) === shells.root(faceOf(end.corner));
      return { start, end, own, open: open < (own && !unsure ? Math.max(doubt, NARROWEST_WEDGE) : UNSURE) ? open + turn : open };
    })).sort((a, b) => (unsure ? Number(b.own) - Number(a.own) : 0) || a.open - b.open);
    const taken = new Set<EdgeUse>();
    for (const { start, end } of pairs) {
      if (taken.has(start) || taken.has(end)) continue;
      taken.add(start).add(end);
      join(start.corner, end.corner);
      paired.push([start.corner, end.corner]);
    }
  }

  const vertices: MeshData["vertices"] = [];
  const numbered = new Map<number, number>();
  const apart = faces.map((face, index) => face.map((point, side) => {
    const group = corners.root(index * 3 + side);
    let number = numbered.get(group);
    if (number === undefined) {
      number = vertices.length;
      numbered.set(group, number);
      vertices.push([...points[point]]);
    }
    return number;
  }) as MeshData["faces"][number]);
  if (!edgesApart) return { name: mesh.name, vertices, faces: apart };

  const known = new Set<number>();
  /** The point in the middle of a side, by the corner the side starts in. */
  const middles = new Map<number, number>();
  const cornerPoint = (corner: number) => apart[faceOf(corner)][corner % 3];
  for (const [start, end] of paired) {
    const from = cornerPoint(start);
    const to = cornerPoint(next(start));
    const key = Math.min(from, to) * vertices.length + Math.max(from, to);
    if (!known.has(key)) {
      known.add(key);
      continue;
    }
    const middle = middles.size / 2;
    middles.set(start, middle).set(end, middle);
  }
  if (!middles.size) return { name: mesh.name, vertices, faces: apart };
  const count = vertices.length;
  middles.forEach((middle, corner) => {
    const [a, b] = [vertices[cornerPoint(corner)], vertices[cornerPoint(next(corner))]];
    vertices[count + middle] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  });
  const divided = apart.flatMap((face, index): MeshData["faces"] => {
    const ring: number[] = [];
    let middleAt = -1;
    for (let side = 0; side < 3; side += 1) {
      ring.push(face[side]);
      const middle = middles.get(index * 3 + side);
      if (middle === undefined) continue;
      middleAt = ring.length;
      ring.push(count + middle);
    }
    if (middleAt < 0) return [face];
    // Fanned from a middle: no three points of the ring then lie on one line.
    const around = [...ring.slice(middleAt), ...ring.slice(0, middleAt)];
    return around.slice(1, -1).map((point, at) => [around[0], point, around[at + 2]]);
  });
  return { name: mesh.name, vertices, faces: divided };
}

/** How far (mm) the points are moved to tell the two sides of a fold apart, try by try: the kernel takes 0.0001 mm for one place. */
export const SHAKES = [1e-5, 2e-5, 4e-5] as const;

/**
 * More of them, for a mesh none of those was enough for: how the sides come to lie is chance, and each is one more throw.
 * None moves a point by much more than what the kernel takes for one place.
 */
export const MORE_SHAKES = [8e-5, 16e-5, 7e-5, 15e-5, 9e-5, 14e-5, 6e-5, 13e-5] as const;

/**
 * The mesh with its points moved by a hair, no two places alike, and laid round its middle (given back beside it), where a
 * 32-bit number is fine enough to hold that. Points of one place move together, and the same mesh is always moved the same.
 */
export function shakenMesh(mesh: MeshData, shake: number): { mesh: MeshData; middle: [number, number, number] } {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const point of mesh.vertices) {
    for (let axis = 0; axis < 3; axis += 1) {
      low[axis] = Math.min(low[axis], point[axis]);
      high[axis] = Math.max(high[axis], point[axis]);
    }
  }
  const middle = low.map((from, axis) => (from + high[axis]) / 2) as [number, number, number];
  const bits = new Uint32Array(new Float32Array(3).buffer);
  const numbers = new Float32Array(bits.buffer);
  const vertices = mesh.vertices.map((point): [number, number, number] => {
    numbers.set(point);
    let seed = bits.reduce((hash, word) => Math.imul(hash ^ word, 0x9e3779b1) ^ (hash >>> 15), 0x2545f491 ^ Math.round(shake * 1e9));
    return point.map((value, axis) => {
      seed = Math.imul(seed ^ (seed >>> 13), 0x5bd1e995);
      return value - middle[axis] + ((seed >>> 0) / 0xffffffff - 0.5) * 2 * shake;
    }) as [number, number, number];
  });
  return { mesh: { ...mesh, vertices }, middle };
}
