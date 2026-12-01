import type { DrawingMesh, DrawingProjection, DrawingRotation } from "@/lib/drawingProjection";

type V3 = [number, number, number];
type F3 = [number, number, number];

export function fixtureBox(x: number, y: number, z: number, w: number, d: number, h: number): DrawingMesh {
  const vertices: V3[] = [[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z], [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]];
  const faces: F3[] = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return { vertices, faces };
}

/** Three faces at the edge 0-1, a face without area, and corners that differ by the sign of zero or less than the weld. */
const fin: DrawingMesh = {
  vertices: [[0, 0, 0], [10, 0, 0], [5, 8, 0], [5, -8, 0], [5, 0, 9], [-0, 0, 0], [10.000001, 0, 0], [3, 0, 0]],
  faces: [[0, 1, 2], [1, 0, 3], [5, 6, 4], [0, 7, 1], [4, 6, 2]],
};

export const drawingFixtures: Record<string, { meshes: DrawingMesh[]; rotation: DrawingRotation; precise: boolean; triangles: boolean }> = {
  // A small box on a plate and a third beside it: a precise view says which mesh lies on either hand of a line.
  preciseSides: { meshes: [fixtureBox(0, 0, 0, 30, 30, 5), fixtureBox(10, 10, 5, 8, 8, 12), fixtureBox(30, 0, 0, 6, 30, 9)], rotation: [-60, 0, 30], precise: true, triangles: false },
  preciseFin: { meshes: [fin, fixtureBox(2, 2, -6, 3, 3, 3)], rotation: [17, 43, 71], precise: true, triangles: false },
  finEdges: { meshes: [fin, fixtureBox(2, 2, -6, 3, 3, 3)], rotation: [17, 43, 71], precise: false, triangles: false },
  finTriangles: { meshes: [fin, fixtureBox(2, 2, -6, 3, 3, 3)], rotation: [-60, 0, 30], precise: false, triangles: true },
};

/** What a projection drew, short enough to keep in a test: the lines counted by what they are, and where they lie. */
export function drawingDigest(projection: DrawingProjection) {
  const kinds = new Map<string, number>();
  let sum = 0;
  for (const line of projection.lines) {
    const kind = `${line.hidden ? "hidden" : "visible"} of ${line.source}${line.sides ? ` between ${line.sides[0]} and ${line.sides[1]}` : ""}`;
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    // Direction counts: a line drawn the other way round has its sides the other way round too.
    sum += line.a[0] * 1 + line.a[1] * 3 + line.b[0] * 7 + line.b[1] * 13;
  }
  return { lines: projection.lines.length, kinds: [...kinds].sort(([a], [b]) => (a < b ? -1 : 1)), sum: Math.round(sum * 1000) / 1000, width: Math.round(projection.width * 1000) / 1000 };
}
