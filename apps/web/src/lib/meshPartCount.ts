import type { MeshData } from "@/lib/editorMeshCore";
import { weldFlatOnGrid, weldOnGrid } from "@/lib/gridWeld";

/**
 * How many separate parts a mesh is made of: faces that share a corner - two corners count as
 * one when they round to the same point on a `tolerance` grid - belong to one part. The same
 * count as the parts "Separate parts" makes (meshFaceComponents in LayerlingEditor.tsx), worked
 * out without a text key per corner: the editor asks it whenever a large import is selected, and
 * the text keys took a quarter of a second for 200,000 triangles.
 */
export function meshPartCount(mesh: MeshData, tolerance: number): number {
  const { faces, vertices } = mesh;
  if (faces.length === 0) return 0;
  const { ids, count: cornerCount } = weldOnGrid(vertices, tolerance);
  return partsOfCorners(faces.length, cornerCount, (face, corner) => ids[faces[face][corner]]);
}

/**
 * meshPartCount for a triangle soup whose corners lie one after the other (x, y, z, ...), three corners a triangle:
 * an imported mesh read in place (importedMeshWorldPositions), without an array for every corner and triangle.
 */
export function meshPartCountOfPositions(positions: ArrayLike<number>, tolerance: number): number {
  const triangles = Math.floor(positions.length / 9);
  if (triangles === 0) return 0;
  const { ids, count: cornerCount } = weldFlatOnGrid(positions, tolerance);
  return partsOfCorners(triangles, cornerCount, (face, corner) => ids[face * 3 + corner]);
}

function partsOfCorners(faceCount: number, cornerCount: number, cornerOf: (face: number, corner: number) => number): number {
  // Faces sharing a corner are joined (union-find with path halving).
  const parent = new Int32Array(cornerCount);
  for (let corner = 0; corner < cornerCount; corner += 1) parent[corner] = corner;
  const find = (start: number) => {
    let current = start;
    while (parent[current] !== current) {
      parent[current] = parent[parent[current]];
      current = parent[current];
    }
    return current;
  };
  for (let index = 0; index < faceCount; index += 1) {
    const a = find(cornerOf(index, 0));
    const b = find(cornerOf(index, 1));
    if (a !== b) parent[b] = a;
    const c = find(cornerOf(index, 2));
    if (c !== a) parent[c] = a;
  }

  let count = 0;
  const counted = new Uint8Array(cornerCount);
  for (let index = 0; index < faceCount; index += 1) {
    const root = find(cornerOf(index, 0));
    if (!counted[root]) {
      counted[root] = 1;
      count += 1;
    }
  }
  return count;
}

/**
 * The parts "Separate parts" should make of a mesh's loose pieces (`components`, face lists as meshFaceComponents finds
 * them), with the walls of a closed cavity kept with the body around them: a body hollowed with no opening is an outer
 * shell and an inner one wound inward. Counted as two parts, separating tore the cavity off as a body of negative
 * volume and left the outer one solid. A closed piece that encloses a negative volume as stored, inside a closed piece
 * of positive volume (its winding number at the middle of the piece's first face), joins the smallest such piece. A
 * body merely lying inside another (wound the same way) stays a part of its own. Pieces in the order of their first
 * face, as `components` has them.
 */
export function withCavitiesJoined(mesh: MeshData, components: number[][], tolerance: number): number[][] {
  if (components.length < 2) return components;
  const { faces, vertices } = mesh;
  const { ids } = weldOnGrid(vertices, tolerance);
  const facts = components.map((component) => {
    let volume = 0;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    const edges = new Map<string, number>();
    for (const index of component) {
      const face = faces[index];
      const [a, b, c] = [vertices[face[0]], vertices[face[1]], vertices[face[2]]];
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      for (const point of [a, b, c]) {
        for (let axis = 0; axis < 3; axis += 1) {
          if (point[axis] < min[axis]) min[axis] = point[axis];
          if (point[axis] > max[axis]) max[axis] = point[axis];
        }
      }
      for (let corner = 0; corner < 3; corner += 1) {
        const p = ids[face[corner]];
        const q = ids[face[(corner + 1) % 3]];
        if (p === q) continue;
        const key = p < q ? `${p},${q}` : `${q},${p}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    let closed = edges.size > 0;
    for (const uses of edges.values()) {
      if (uses !== 2) {
        closed = false;
        break;
      }
    }
    return { volume, min, max, closed };
  });
  /** Whether `point` lies inside the closed piece `piece` as stored (solid angles summed, outward winding positive). */
  const inside = (point: readonly number[], piece: number) => {
    let sum = 0;
    for (const index of components[piece]) {
      const face = faces[index];
      const a = vertices[face[0]], b = vertices[face[1]], c = vertices[face[2]];
      const ax = a[0] - point[0], ay = a[1] - point[1], az = a[2] - point[2];
      const bx = b[0] - point[0], by = b[1] - point[1], bz = b[2] - point[2];
      const cx = c[0] - point[0], cy = c[1] - point[1], cz = c[2] - point[2];
      const la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz), lc = Math.hypot(cx, cy, cz);
      const triple = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
      const below = la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (ax * cx + ay * cy + az * cz) * lb + (bx * cx + by * cy + bz * cz) * la;
      sum += 2 * Math.atan2(triple, below);
    }
    return sum / (4 * Math.PI) > 0.5;
  };
  const host = new Int32Array(components.length).fill(-1);
  facts.forEach((fact, piece) => {
    if (!fact.closed || !(fact.volume < 0)) return;
    const face = faces[components[piece][0]];
    const point = [0, 1, 2].map((axis) => (vertices[face[0]][axis] + vertices[face[1]][axis] + vertices[face[2]][axis]) / 3);
    let best = -1;
    facts.forEach((other, index) => {
      if (index === piece || !other.closed || !(other.volume > -fact.volume)) return;
      for (let axis = 0; axis < 3; axis += 1) if (fact.min[axis] < other.min[axis] || fact.max[axis] > other.max[axis]) return;
      if (best !== -1 && other.volume >= facts[best].volume) return;
      if (inside(point, index)) best = index;
    });
    host[piece] = best;
  });
  if (host.every((index) => index === -1)) return components;
  const joined = components.map((component, piece) => (host[piece] === -1 ? [...component] : null));
  host.forEach((index, piece) => {
    if (index === -1) return;
    // A loop, not a spread: a cavity of some 125,000 triangles overflows the call stack.
    const into = joined[index]!;
    for (const face of components[piece]) into.push(face);
  });
  return joined.filter((component): component is number[] => component !== null);
}
