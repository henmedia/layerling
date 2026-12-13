import { EdgeTable } from "@/lib/edgeTable";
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
 * The loose pieces of a mesh as lists of its faces: faces that share a corner - two corners count as one when they
 * round to the same point on a `tolerance` grid - belong to one piece. The pieces come in the order of their first
 * face, and each lists its faces in the order a walk from that face finds them, as the editor's text keys per corner
 * found them; numbered corners (weldOnGrid) instead of a text per corner, which took hundreds of megabytes for a large
 * import at its first click (Antigravity round 40). `weld` is the corners' numbering when the caller has it already.
 */
export function meshFaceComponents(mesh: MeshData, tolerance: number, weld?: { ids: Int32Array | ArrayLike<number>; count: number }): number[][] {
  const { faces } = mesh;
  const faceCount = faces.length;
  if (faceCount === 0) return [];
  const { ids, count } = weld ?? weldOnGrid(mesh.vertices, tolerance);
  // The faces at each corner, in the order of the faces and of their corners (a face meeting one corner twice is listed twice).
  const cornerOfFace = new Int32Array(faceCount * 3);
  const start = new Int32Array(count + 1);
  for (let face = 0; face < faceCount; face += 1) {
    for (let corner = 0; corner < 3; corner += 1) {
      const id = ids[faces[face][corner]];
      cornerOfFace[face * 3 + corner] = id;
      start[id + 1] += 1;
    }
  }
  for (let id = 0; id < count; id += 1) start[id + 1] += start[id];
  const next = start.slice(0, count);
  const facesAt = new Int32Array(faceCount * 3);
  for (let face = 0; face < faceCount; face += 1) {
    for (let corner = 0; corner < 3; corner += 1) facesAt[next[cornerOfFace[face * 3 + corner]]++] = face;
  }
  // A corner once walked is not walked again, as its text key left the map.
  const cornerDone = new Uint8Array(count);
  const visited = new Uint8Array(faceCount);
  const components: number[][] = [];
  for (let faceIndex = 0; faceIndex < faceCount; faceIndex += 1) {
    if (visited[faceIndex]) continue;
    const component: number[] = [];
    const queue = [faceIndex];
    visited[faceIndex] = 1;
    while (queue.length > 0) {
      const current = queue.pop() as number;
      component.push(current);
      for (let corner = 0; corner < 3; corner += 1) {
        const id = cornerOfFace[current * 3 + corner];
        if (cornerDone[id]) continue;
        cornerDone[id] = 1;
        for (let at = start[id]; at < start[id + 1]; at += 1) {
          const neighbor = facesAt[at];
          if (visited[neighbor]) continue;
          visited[neighbor] = 1;
          queue.push(neighbor);
        }
      }
    }
    components.push(component);
  }
  return components;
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
export function withCavitiesJoined(mesh: MeshData, components: number[][], tolerance: number, weld?: { ids: Int32Array | ArrayLike<number>; count: number }): number[][] {
  if (components.length < 2) return components;
  const { faces, vertices } = mesh;
  let hasCavity = false;
  const facts = components.map((component) => {
    let volume = 0;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const index of component) {
      const face = faces[index];
      const a = vertices[face[0]], b = vertices[face[1]], c = vertices[face[2]];
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      for (const point of [a, b, c]) {
        for (let axis = 0; axis < 3; axis += 1) {
          if (point[axis] < min[axis]) min[axis] = point[axis];
          if (point[axis] > max[axis]) max[axis] = point[axis];
        }
      }
    }
    if (volume < 0) hasCavity = true;
    return { volume, min, max };
  });
  if (!hasCavity) return components;
  const { ids } = weld ?? weldOnGrid(vertices, tolerance);
  const closedCache = new Int8Array(components.length).fill(-1);
  const isClosed = (piece: number) => {
    if (closedCache[piece] !== -1) return closedCache[piece] === 1;
    const component = components[piece];
    const edges = new EdgeTable(component.length * 3);
    const uses = new Uint32Array(edges.capacity);
    const usedSlots: number[] = [];
    for (const index of component) {
      const face = faces[index];
      const p0 = ids[face[0]], p1 = ids[face[1]], p2 = ids[face[2]];
      // A triangle collapsed onto a line or point after welding has no edges of its own.
      if (p0 === p1 || p1 === p2 || p2 === p0) continue;
      for (let corner = 0; corner < 3; corner += 1) {
        const p = corner === 0 ? p0 : corner === 1 ? p1 : p2;
        const q = corner === 0 ? p1 : corner === 1 ? p2 : p0;
        const slot = edges.slot(p, q);
        if (edges.added) usedSlots.push(slot);
        uses[slot] += 1;
      }
    }
    let closed = usedSlots.length > 0;
    for (const slot of usedSlots) {
      if (uses[slot] !== 2) {
        closed = false;
        break;
      }
    }
    closedCache[piece] = closed ? 1 : 0;
    return closed;
  };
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
    if (!(fact.volume < 0) || !isClosed(piece)) return;
    const face = faces[components[piece][0]];
    const point = [0, 1, 2].map((axis) => (vertices[face[0]][axis] + vertices[face[1]][axis] + vertices[face[2]][axis]) / 3);
    let best = -1;
    facts.forEach((other, index) => {
      if (index === piece || !(other.volume > -fact.volume)) return;
      for (let axis = 0; axis < 3; axis += 1) if (fact.min[axis] < other.min[axis] || fact.max[axis] > other.max[axis]) return;
      if (best !== -1 && other.volume >= facts[best].volume) return;
      if (isClosed(index) && inside(point, index)) best = index;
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
