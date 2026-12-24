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

/** Two directions round an edge this close (radians) are one: the faces of two bodies lying on each other. */
const SAME_DIRECTION = 1e-5;

/**
 * The mesh with its points told apart where two bodies touch, or null when it is not closed. Two boxes standing side by
 * side share edges, and at such an edge four faces meet. Joined by the place of their points alone, the kernel pairs
 * those faces as they come, across the two bodies, and then folds away what looks like a flap: up to a tenth of the
 * volume was gone (GP34-80). Here the faces at an edge are paired as the material lies between them, and a point is
 * one only for the faces that hang together through such pairs.
 */
export function meshWithShellsApart(mesh: MeshData): MeshData | null {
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

  // Each edge with the corners of the faces along it: `corner` is where the edge starts in its face.
  const edges = new Map<number, { corner: number; forward: boolean }[]>();
  faces.forEach((face, index) => {
    for (let side = 0; side < 3; side += 1) {
      const from = face[side];
      const to = face[(side + 1) % 3];
      const key = Math.min(from, to) * points.length + Math.max(from, to);
      const uses = edges.get(key) ?? [];
      uses.push({ corner: index * 3 + side, forward: from < to });
      edges.set(key, uses);
    }
  });

  const parent = Array.from({ length: faces.length * 3 }, (_, index) => index);
  const root = (index: number) => {
    let at = index;
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]];
      at = parent[at];
    }
    return at;
  };
  const next = (corner: number) => (corner % 3 === 2 ? corner - 2 : corner + 1);
  const join = (a: number, b: number) => {
    // The two faces run along the edge in opposite directions: one's start is the other's end.
    parent[root(a)] = root(next(b));
    parent[root(next(a))] = root(b);
  };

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
    const third = ({ corner }: { corner: number }) => minus(points[faces[Math.floor(corner / 3)][(corner + 2) % 3]], low);
    // Two directions square to the edge to measure the faces' angles in; `up` is a quarter turn on from `side`.
    const first = third(starts[0]);
    const share = dot(first, along) / dot(along, along);
    const side = minus(first, [along[0] * share, along[1] * share, along[2] * share]);
    const up = cross(along, side);
    const scale = Math.sqrt(dot(along, along));
    const angle = (use: { corner: number }) => Math.atan2(dot(third(use), up) / scale, dot(third(use), side));
    // Seen along the edge the material lies on from a backward face up to the next forward one.
    const pairs = starts.flatMap((start) => ends.map((end) => {
      const turn = angle(end) - angle(start);
      const open = ((turn % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      return { start, end, open: open < SAME_DIRECTION ? open + 2 * Math.PI : open };
    })).sort((a, b) => a.open - b.open);
    const taken = new Set<unknown>();
    for (const { start, end } of pairs) {
      if (taken.has(start) || taken.has(end)) continue;
      taken.add(start).add(end);
      join(start.corner, end.corner);
    }
  }

  const vertices: MeshData["vertices"] = [];
  const numbered = new Map<number, number>();
  const apart = faces.map((face, index) => face.map((point, side) => {
    const group = root(index * 3 + side);
    let number = numbered.get(group);
    if (number === undefined) {
      number = vertices.length;
      numbered.set(group, number);
      vertices.push([...points[point]]);
    }
    return number;
  }) as MeshData["faces"][number]);
  return { name: mesh.name, vertices, faces: apart };
}
