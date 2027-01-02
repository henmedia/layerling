// Adapted from WC3D/Cadverix-3D (SketchForge-3D), drawingProjection.ts,
// commit 8728f4d7a36fd965d362eb4d6d76b32d96e04391 (AGPL-3.0).
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { downwardRays } from "@/lib/downwardRays";
import { EdgeTable } from "@/lib/edgeTable";
import { GridWelder } from "@/lib/gridWeld";

export type DrawingPoint = [number, number];
export type DrawingPoint3 = [number, number, number];
export type DrawingMesh = { vertices: readonly DrawingPoint3[]; faces: readonly [number, number, number][] };
/**
 * `source` is the index of the mesh the edge belongs to - the first one, where two meshes share it. In a
 * precise view a visible line also has `sides`: the mesh seen just beside it on either hand, null for free space.
 */
export type DrawingLine = { a: DrawingPoint; b: DrawingPoint; hidden: boolean; source?: number; sides?: [number | null, number | null] };
export type DrawingProjection = { lines: DrawingLine[]; center: DrawingPoint3; width: number; height: number };
// A smooth, curved body is cut into very many triangles at export quality, so this is generous: the projection
// takes about 0.6 s per 250,000 of them (#414). The edges, not the triangles, are what makes a view slow.
export const MAX_DRAWING_TRIANGLES = 400_000;
export const MAX_DRAWING_EDGES = 12_000;
/**
 * A picture of the triangle mesh (Discussion #2103) draws every triangle edge, with three samples each and no
 * search for where an edge turns: cheaper per edge than a precise drawing, so it takes more of them.
 */
export const MAX_MESH_DRAWING_EDGES = 60_000;

/** A view with more triangles or edges than a projection takes; the SVG export falls back on the silhouette then. */
export class DrawingTooComplexError extends Error {}

/**
 * How the design is turned before it is drawn: angles in degrees about x, y and z, or the quaternion of a camera
 * (x, y, z, w) to draw what that camera looks at - its right to the right, its up up (Discussion #2103).
 */
export type DrawingRotation = DrawingPoint3 | { camera: [number, number, number, number] };

export function drawingRotation(rotation: DrawingRotation) {
  if (!Array.isArray(rotation)) return new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(...rotation.camera).normalize().invert());
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation.map((angle) => angle * Math.PI / 180) as DrawingPoint3, "XYZ"));
}

/**
 * Whether every directed edge of `faces` (in welded vertex ids) cancels with an opposite edge: true for a closed,
 * consistently oriented mesh, false for an open surface (whose signed volume has no reliable sign).
 */
export function isClosedOrientedMesh(faces: readonly (readonly [number, number, number])[], ids: Int32Array): boolean {
  let s1 = 0;
  let s2 = 0;
  let nonDegenerate = false;
  const edge = (u: number, v: number) => {
    const lo = u < v ? u : v;
    const hi = u < v ? v : u;
    const h1 = Math.imul(lo ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(hi ^ 0xc2b2ae35, 0x27d4eb2f);
    const h2 = Math.imul(lo ^ 0x165667b1, 0x27d4eb2f) ^ Math.imul(hi ^ 0x85ebca6b, 0x165667b1);
    if (u < v) {
      s1 = (s1 + h1) | 0;
      s2 = (s2 + h2) | 0;
    } else {
      s1 = (s1 - h1) | 0;
      s2 = (s2 - h2) | 0;
    }
  };
  for (let f = 0; f < faces.length; f += 1) {
    const face = faces[f]!;
    const a = ids[face[0]]!;
    const b = ids[face[1]]!;
    const c = ids[face[2]]!;
    if (a === b || b === c || c === a) continue;
    nonDegenerate = true;
    edge(a, b);
    edge(b, c);
    edge(c, a);
  }
  return nonDegenerate && s1 === 0 && s2 === 0;
}

/**
 * Where the drawn edges cross in the view: for the edge at a place in `candidates`, the shares of its length, in order,
 * at which another one crosses or ends on it, and the stretches (`under`) that lie right under another one. Without
 * `all` only edges no further from the viewer count, the ones that can hide it.
 */
function edgeCrossings(candidates: readonly number[], points: readonly THREE.Vector3[], starts: ArrayLike<number>, ends: ArrayLike<number>, bounds: THREE.Box3, tolerance: number, all: boolean) {
  const count = candidates.length;
  const side = Math.max(1, Math.min(160, Math.ceil(Math.sqrt(count))));
  const cellX = (bounds.max.x - bounds.min.x) / side || 1, cellY = (bounds.max.y - bounds.min.y) / side || 1;
  const reach = Math.max(1e-6, (bounds.max.x - bounds.min.x + bounds.max.y - bounds.min.y) * 1e-7);
  // Lines this close are one: what 32-bit corners a hundred millimetres out come to.
  const same = Math.max(reach, 2e-5);
  const cell = (value: number) => Math.max(0, Math.min(side - 1, Math.floor(value)));
  const cells = new Array<number[] | undefined>(side * side);
  // The cells an edge passes, row by row.
  const passed = (at: number, visit: (key: number) => void) => {
    const p = points[starts[candidates[at]!]!]!, q = points[ends[candidates[at]!]!]!;
    const [low, high] = p.y <= q.y ? [p, q] : [q, p];
    const first = cell((low.y - reach - bounds.min.y) / cellY), last = cell((high.y + reach - bounds.min.y) / cellY);
    const slope = high.y - low.y > reach ? (high.x - low.x) / (high.y - low.y) : null;
    for (let row = first; row <= last; row += 1) {
      let from = Math.min(low.x, high.x), to = Math.max(low.x, high.x);
      if (slope !== null) {
        const bottom = bounds.min.y + row * cellY - reach, upper = bottom + cellY + reach * 2;
        const x0 = low.x + (Math.max(low.y, Math.min(high.y, bottom)) - low.y) * slope;
        const x1 = low.x + (Math.max(low.y, Math.min(high.y, upper)) - low.y) * slope;
        from = Math.min(x0, x1);
        to = Math.max(x0, x1);
      }
      const right = cell((to + reach - bounds.min.x) / cellX);
      for (let column = cell((from - reach - bounds.min.x) / cellX); column <= right; column += 1) visit(row * side + column);
    }
  };
  for (let at = 0; at < count; at += 1) passed(at, (key) => {
    (cells[key] ??= []).push(at);
  });
  const seen = new Int32Array(count).fill(-1);
  return (at: number) => {
    const a = points[starts[candidates[at]!]!]!, b = points[ends[candidates[at]!]!]!;
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    const found: number[] = [];
    const under: Array<[number, number]> = [];
    seen[at] = at;
    passed(at, (key) => {
      for (const other of cells[key] ?? []) {
        if (seen[other] === at) continue;
        seen[other] = at;
        const p = points[starts[candidates[other]!]!]!, q = points[ends[candidates[other]!]!]!;
        // How far the other edge's ends lie beside this one, to the left and to the right.
        const left = (dx * (p.y - a.y) - dy * (p.x - a.x)) / length, right = (dx * (q.y - a.y) - dy * (q.x - a.x)) / length;
        if ((left > same && right > same) || (left < -same && right < -same)) continue;
        if (Math.abs(left) <= same && Math.abs(right) <= same) {
          const t0 = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (length * length), t1 = ((q.x - a.x) * dx + (q.y - a.y) * dy) / (length * length);
          let from = Math.max(0, Math.min(t0, t1)), to = Math.min(1, Math.max(t0, t1));
          if ((to - from) * length <= same * 2) continue;
          // One of the two may rise through the other, as a ramp beside a level edge: only the stretch below it is under it.
          const above = (t: number) => p.z + (q.z - p.z) * ((t - t0) / (t1 - t0)) - a.z - (b.z - a.z) * t - tolerance;
          const first = above(from), last = above(to);
          if (first < 0 && last < 0) continue;
          if (first < 0 || last < 0) {
            const level = from + (to - from) * (first / (first - last));
            if (first < 0) from = level;
            else to = level;
          }
          under.push([from, to]);
          if (from * length > reach) found.push(from);
          if ((1 - to) * length > reach) found.push(to);
          continue;
        }
        if (Math.abs(left - right) <= reach * 2) continue;
        const share = Math.max(0, Math.min(1, left / (left - right)));
        const t = ((p.x + (q.x - p.x) * share - a.x) * dx + (p.y + (q.y - p.y) * share - a.y) * dy) / (length * length);
        if (t * length <= reach || (1 - t) * length <= reach) continue;
        if (!all && p.z + (q.z - p.z) * share < a.z + (b.z - a.z) * t - tolerance) continue;
        found.push(t);
      }
    });
    return { found, under };
  };
}

/**
 * Sharp and silhouette edges from the actual mesh, with BVH-tested hidden lines. An edge that is partly hidden
 * is halved where its samples disagree, to find where it goes out of sight; a long one is looked at all along first.
 * For a short edge of a drawing three samples and a 16th of it are plenty; `precise` (an SVG a laser or plotter follows) also looks just inside both ends,
 * where the three samples miss a change, and then pins a single change down by bisection. `triangles` takes every
 * triangle edge that faces the viewer on at least one side instead of only the sharp and silhouette ones: the
 * triangle mesh as a picture (Discussion #2103); edges with only back faces on both sides are behind anyway.
 */
export function projectDrawingMeshes(meshes: readonly DrawingMesh[], rotation: DrawingRotation, precise = false, triangles = false): DrawingProjection {
  const triangleCount = meshes.reduce((sum, mesh) => sum + mesh.faces.length, 0);
  if (!triangleCount) throw new Error("This view has no solid geometry");
  if (triangleCount > MAX_DRAWING_TRIANGLES) throw new DrawingTooComplexError(`Drawing views support up to ${MAX_DRAWING_TRIANGLES.toLocaleString("en-US")} triangles; these views have ${triangleCount.toLocaleString("en-US")}. Choose fewer or simpler objects.`);
  const vertexCount = meshes.reduce((sum, mesh) => sum + mesh.vertices.length, 0);
  if (vertexCount > MAX_DRAWING_TRIANGLES * 3) throw new DrawingTooComplexError("Drawing source has too many vertices");
  const matrix = drawingRotation(rotation);
  const points: THREE.Vector3[] = [];
  const indices: number[] = [];
  // Which mesh a triangle is from, by its corners: the BVH reorders the triangles, but keeps each one whole. Only a
  // precise view asks for it, and with one mesh every triangle is from that. With more the three corners are
  // numbered in a flat table, not written out as a text and a Map entry each (that was most of the setup of a
  // precise view of 200,000 triangles); a later triangle on the same corners takes the place, as in the Map.
  const triangleNumbers = precise && meshes.length > 1 ? new GridWelder(triangleCount) : null;
  const triangleSource = triangleNumbers ? new Int32Array(triangleCount) : null;
  // Corners and edges in flat tables, not a text and a Map entry each: that setup was five sixths of the time of a
  // view of 200,000 triangles. Corners at the same place (to 1/100000 mm) are one, numbered as they first come.
  const welder = new GridWelder(vertexCount);
  // An edge is its two corners whichever way round, but it keeps the direction and the mesh of the first triangle
  // that brought it (a precise view reads left and right from that), and the edges stay in the order they came.
  const edgeTable = new EdgeTable(triangleCount * 3);
  const slotToEdge = new Int32Array(edgeTable.capacity);
  const edgeStart = new Int32Array(triangleCount * 3);
  const edgeEnd = new Int32Array(triangleCount * 3);
  const edgeSource = new Int32Array(triangleCount * 3);
  // The first two triangles at an edge, how many there are (3 for more) and whether any of them faces the viewer.
  const edgeFace0 = new Int32Array(triangleCount * 3);
  const edgeFace1 = new Int32Array(triangleCount * 3);
  const edgeUses = new Uint8Array(triangleCount * 3);
  const edgeFront = new Uint8Array(triangleCount * 3);
  let edgeCount = 0;
  const faceNx = new Float64Array(triangleCount);
  const faceNy = new Float64Array(triangleCount);
  const faceNz = new Float64Array(triangleCount);
  let faceCount = 0;
  for (const [source, mesh] of meshes.entries()) {
    const vertices = mesh.vertices;
    const ids = new Int32Array(vertices.length).fill(-1);
    for (let index = 0; index < vertices.length; index += 1) {
      // A gap in the list is no corner; a triangle that names it is refused below.
      if (!(index in vertices)) continue;
      const point = vertices[index]!;
      if (point.length !== 3 || !point.every(Number.isFinite)) throw new Error("Drawing source contains invalid coordinates");
      ids[index] = welder.id(Math.round(point[0] * 100000), Math.round(point[1] * 100000), Math.round(point[2] * 100000));
      if (welder.added) points.push(new THREE.Vector3(point[0], point[1], point[2]).applyMatrix4(matrix));
    }
    // A closed mesh wound inside out as a whole has negative signed volume: orient its face normals outward so
    // front-facing mesh lines and silhouette rims match the sound winding.
    let signedVolume6 = 0;
    let hasOrigin = false;
    let ox = 0, oy = 0, oz = 0;
    for (const face of mesh.faces) {
      const a = ids[face[0]], b = ids[face[1]], c = ids[face[2]];
      if (a === undefined || b === undefined || c === undefined || a < 0 || b < 0 || c < 0) throw new Error("Drawing source contains an invalid triangle");
      const pa = points[a]!, pb = points[b]!, pc = points[c]!;
      if (!hasOrigin) { ox = pa.x; oy = pa.y; oz = pa.z; hasOrigin = true; }
      const ux = pb.x - pa.x, uy = pb.y - pa.y, uz = pb.z - pa.z;
      const wx = pc.x - pa.x, wy = pc.y - pa.y, wz = pc.z - pa.z;
      signedVolume6 += (pa.x - ox) * (uy * wz - uz * wy) + (pa.y - oy) * (uz * wx - ux * wz) + (pa.z - oz) * (ux * wy - uy * wx);
    }
    const flipped = signedVolume6 < -1e-9 && isClosedOrientedMesh(mesh.faces, ids);
    for (const face of mesh.faces) {
      const a = ids[face[0]]!;
      const b = flipped ? ids[face[2]]! : ids[face[1]]!;
      const c = flipped ? ids[face[1]]! : ids[face[2]]!;
      // The normal as THREE.Vector3 works it out (cross, then times one over the length), number for number.
      const pa = points[a]!, pb = points[b]!, pc = points[c]!;
      const ux = pb.x - pa.x, uy = pb.y - pa.y, uz = pb.z - pa.z;
      const wx = pc.x - pa.x, wy = pc.y - pa.y, wz = pc.z - pa.z;
      const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
      const lengthSq = cx * cx + cy * cy + cz * cz;
      if (lengthSq < 1e-18) continue;
      const scale = 1 / (Math.sqrt(lengthSq) || 1);
      const nz = cz * scale;
      const faceIndex = faceCount;
      faceNx[faceIndex] = cx * scale;
      faceNy[faceIndex] = cy * scale;
      faceNz[faceIndex] = nz;
      faceCount += 1;
      indices.push(a, b, c);
      if (triangleNumbers) triangleSource![triangleNumbers.id(a, b, c)] = source;
      for (let side = 0; side < 3; side += 1) {
        const start = side === 0 ? a : side === 1 ? b : c;
        const end = side === 0 ? b : side === 1 ? c : a;
        const slot = edgeTable.slot(start, end);
        let edge: number;
        if (edgeTable.added) {
          edge = edgeCount;
          edgeCount += 1;
          slotToEdge[slot] = edge;
          edgeStart[edge] = start;
          edgeEnd[edge] = end;
          edgeSource[edge] = source;
          edgeFace0[edge] = faceIndex;
          edgeUses[edge] = 1;
        } else {
          edge = slotToEdge[slot];
          if (edgeUses[edge] === 1) edgeFace1[edge] = faceIndex;
          if (edgeUses[edge] < 3) edgeUses[edge] += 1;
        }
        if (nz > -1e-7) edgeFront[edge] = 1;
      }
    }
  }
  if (!indices.length) throw new Error("Drawing source contains no usable triangles");
  const bounds = new THREE.Box3().setFromPoints(points);
  const center = bounds.getCenter(new THREE.Vector3()).toArray() as DrawingPoint3;
  const size = bounds.getSize(new THREE.Vector3());
  const project = (p: THREE.Vector3): DrawingPoint => [p.x - center[0], center[1] - p.y];
  // A silhouette is where the surface turns from facing the viewer to facing away - or to running along the
  // view, as a rounded edge meets the wall below it: the outline of a filleted top seen from above.
  const sharpTurn = Math.cos(25 * Math.PI / 180);
  const candidates: number[] = [];
  for (let edge = 0; edge < edgeCount; edge += 1) {
    let drawn: boolean;
    if (triangles) drawn = edgeFront[edge] === 1;
    else if (edgeUses[edge] !== 2) drawn = true;
    else {
      const first = edgeFace0[edge], second = edgeFace1[edge];
      const firstZ = faceNz[first], secondZ = faceNz[second];
      drawn = faceNx[first] * faceNx[second] + faceNy[first] * faceNy[second] + firstZ * secondZ < sharpTurn
        || ((firstZ > 1e-7 || secondZ > 1e-7) && (firstZ < 1e-7 || secondZ < 1e-7));
    }
    if (drawn) candidates.push(edge);
  }
  if (candidates.length > (triangles ? MAX_MESH_DRAWING_EDGES : MAX_DRAWING_EDGES)) throw new DrawingTooComplexError("This view has too many drawing edges. Choose fewer or simpler objects.");
  const geometry = new THREE.BufferGeometry();
  // Keep Float32 BVH coordinates near the origin for far-away parts.
  const positions = new Float32Array(points.length * 3);
  for (let index = 0; index < points.length; index += 1) {
    const p = points[index]!;
    positions[index * 3] = p.x - center[0];
    positions[index * 3 + 1] = p.y - center[1];
    positions[index * 3 + 2] = p.z - center[2];
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const lines = new Map<string, DrawingLine>();
  try {
    const bvh = new MeshBVH(geometry, { targetLeafSize: 8 });
    const tolerance = Math.max(0.0001, size.length() * 1e-6);
    const top = bounds.max.z - center[2] + size.length() + 1;
    const lookDown = downwardRays(bvh, geometry);
    // A surface seen nearly edge-on is hit well above its own edge, its corners being rounded to 32 bits in the BVH: a
    // point lying on that very surface is not behind it, and what else stands above it is looked for further down the
    // ray. Only where the surface leans far enough to show: seen exactly along it, its lower edge lies under its upper one.
    const planeU = new THREE.Vector3(), planeV = new THREE.Vector3();
    const onFace = Math.max(1e-5, size.length() * 3e-8);
    const liesOn = (p: THREE.Vector3, face: { a: number; b: number; c: number }) => {
      const corner = points[face.a]!;
      const normal = planeU.subVectors(points[face.b]!, corner).cross(planeV.subVectors(points[face.c]!, corner)).normalize();
      return Math.abs(normal.z) > 1e-6 && Math.abs(planeV.subVectors(p, corner).dot(normal)) < onFace;
    };
    const hidden = (p: THREE.Vector3) => {
      const x = p.x - center[0], y = p.y - center[1];
      const depth = top - (p.z - center[2]);
      let hit = lookDown(x, y, top);
      for (let passed = 0; hit && hit.distance < depth - tolerance; passed += 1) {
        if (passed === 16 || !liesOn(p, hit)) return true;
        hit = lookDown(x, y, top, hit.distance + tolerance * 0.01);
      }
      return false;
    };
    // The mesh one sees first looking down at (x, y), or null where the view passes the design.
    const seenAt = (x: number, y: number) => {
      const face = lookDown(x - center[0], y - center[1], top);
      if (!face || !precise) return null;
      return triangleNumbers ? triangleSource![triangleNumbers.id(face.a, face.b, face.c)] : 0;
    };
    const sideOffset = Math.max(tolerance * 20, 0.005);
    const emit = (a: THREE.Vector3, b: THREE.Vector3, source: number, isHidden: boolean, sides?: [number | null, number | null]) => {
      const p = project(a), q = project(b);
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) return;
      const one = `${Math.round(p[0] * 100000)},${Math.round(p[1] * 100000)}`, other = `${Math.round(q[0] * 100000)},${Math.round(q[1] * 100000)}`;
      const key = one < other ? `${one}:${other}` : `${other}:${one}`;
      if (lines.has(key) && isHidden) return;
      lines.set(key, { a: p, b: q, hidden: isHidden, source, ...(sides ? { sides } : {}) });
    };
    // What a point of an edge shows: hidden, or visible with the meshes seen just beside it on either hand.
    type Look = { hidden: boolean; sides?: [number | null, number | null]; key: string };
    const lookAt = (a: THREE.Vector3, b: THREE.Vector3, t: number): Look => {
      const point = a.clone().lerp(b, t);
      const isHidden = hidden(point);
      if (!precise || isHidden) return { hidden: isHidden, key: isHidden ? "h" : "v" };
      const dx = b.x - a.x, dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      const nx = -dy / length * sideOffset, ny = dx / length * sideOffset;
      const sides: [number | null, number | null] = [seenAt(point.x + nx, point.y + ny), seenAt(point.x - nx, point.y - ny)];
      return { hidden: false, sides, key: `v${sides[0]}|${sides[1]}` };
    };
    const samples = precise ? [0.001, 0.2, 0.5, 0.8, 0.999] : [0.2, 0.5, 0.8];
    const middleSample = Math.floor(samples.length / 2);
    const add = (a: THREE.Vector3, b: THREE.Vector3, source: number, depth = 0) => {
      const p = project(a), q = project(b);
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) return;
      const looks = samples.map((t) => lookAt(a, b, t));
      const changes = looks.filter((look, index) => index > 0 && look.key !== looks[index - 1]!.key).length;
      if (depth < 4 && changes > 0) {
        const middle = a.clone().lerp(b, 0.5);
        add(a, middle, source, depth + 1); add(middle, b, source, depth + 1); return;
      }
      // One clean change - in sight or in what lies beside: find where by bisection. Several (rays grazing a
      // wall) stay with the middle sample.
      if (precise && changes === 1) {
        const at = looks.findIndex((look, index) => index > 0 && look.key !== looks[index - 1]!.key);
        let low = samples[at - 1]!;
        let high = samples[at]!;
        for (let step = 0; step < 30; step += 1) {
          const middle = (low + high) / 2;
          if (lookAt(a, b, middle).key === looks[0]!.key) low = middle;
          else high = middle;
        }
        const turn = a.clone().lerp(b, (low + high) / 2);
        const first = looks[0]!;
        const last = looks[looks.length - 1]!;
        emit(a, turn, source, first.hidden, first.sides);
        emit(turn, b, source, last.hidden, last.sides);
        return;
      }
      const middle = looks[middleSample]!;
      emit(a, b, source, middle.hidden, middle.sides);
    };
    // Those few samples step over parts standing in front of an edge. What an edge shows changes where another drawn edge
    // crosses it in the view, or where it runs into a body it passes through: it is looked at once between each two such
    // places, and cut at the one where the look changes. With very many, or where rays graze a wall, it is left to `add`.
    const crossings = triangles ? null : edgeCrossings(candidates, points, edgeStart, edgeEnd, bounds, tolerance, precise);
    let looksLeft = 40_000;
    const along = new THREE.Ray();
    // The shares of an edge's length at which it runs through a face.
    const piercings = (a: THREE.Vector3, b: THREE.Vector3) => {
      along.origin.set(a.x - center[0], a.y - center[1], a.z - center[2]);
      const length = along.direction.subVectors(b, a).length();
      along.direction.divideScalar(length);
      return bvh.raycast(along, THREE.DoubleSide, 0, length).map((hit) => hit.distance / length);
    };
    const addCrossed = (edge: number, at: number) => {
      const a = points[edgeStart[edge]]!, b = points[edgeEnd[edge]]!, source = edgeSource[edge]!;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < 1e-6) return;
      // All looks spent, on a lattice of thousands of crossing bars: not even searched any more.
      if (looksLeft <= 0) { add(a, b, source); return; }
      const crossed = crossings!(at);
      // Right under another edge, as a wall's lower edge seen along the wall, it is covered by that one's line.
      const covered = (t: number) => crossed.under.some(([from, to]) => t > from && t < to);
      const wholly = crossed.under.some(([from, to]) => from * length <= tolerance && (1 - to) * length <= tolerance);
      if (wholly) { emit(a, b, source, true); return; }
      const found = [...crossed.found, ...piercings(a, b)].sort((p, q) => p - q);
      if (found.length > looksLeft) { looksLeft = 0; add(a, b, source); return; }
      // Crossings closer together than a look could tell apart count as one.
      const cuts: number[] = [];
      for (const t of found) if ((t - (cuts.length ? cuts[cuts.length - 1]! : 0)) * length > tolerance * 4 && (1 - t) * length > tolerance * 4) cuts.push(t);
      if (!cuts.length) {
        // Nothing to change the look: in a plain drawing one is enough. A precise one also tells what lies beside the edge.
        if (precise) add(a, b, source);
        else emit(a, b, source, hidden(a.clone().lerp(b, 0.5)));
        return;
      }
      // The look in the middle does for a stretch up to half the edge; a longer one keeps the samples `add` takes.
      const shares: number[] = precise ? [samples[0]!, samples[samples.length - 1]!] : [];
      for (let index = 0; index <= cuts.length; index += 1) {
        const from = cuts[index - 1] ?? 0, to = cuts[index] ?? 1;
        shares.push((from + to) / 2);
        if (to - from > 0.5) shares.push(...samples.filter((t) => t > from && t < to && !shares.includes(t)));
      }
      shares.sort((p, q) => p - q);
      looksLeft -= shares.length;
      const looks = shares.map((t): Look => covered(t) ? { hidden: true, key: "h" } : lookAt(a, b, t));
      const turns: number[] = [];
      let unexplained = 0;
      for (let index = 1, cut = 0; index < looks.length; index += 1) {
        while (cut < cuts.length && cuts[cut]! <= shares[index - 1]!) cut += 1;
        if (looks[index]!.key === looks[index - 1]!.key) continue;
        const atCut = cut < cuts.length && cuts[cut]! < shares[index]!;
        if (!atCut) unexplained += 1;
        turns.push(atCut ? cuts[cut]! : -index);
      }
      if (unexplained > 2) { add(a, b, source); return; }
      let from = a;
      let index = 0;
      for (const turn of turns) {
        let low: number, high: number;
        if (turn > 0) {
          low = high = turn;
          while (shares[index + 1]! < turn || looks[index + 1]!.key === looks[index]!.key) index += 1;
        } else {
          index = -turn - 1;
          low = shares[index]!;
          high = shares[index + 1]!;
          // Two bodies passing through each other: no edge where the one comes out of the other.
          for (let round = 0; round < (precise ? 30 : 12); round += 1) {
            const middle = (low + high) / 2;
            if (lookAt(a, b, middle).key === looks[index]!.key) low = middle;
            else high = middle;
          }
        }
        const point = a.clone().lerp(b, (low + high) / 2);
        emit(from, point, source, looks[index]!.hidden, looks[index]!.sides);
        from = point;
        index += 1;
      }
      const last = looks[looks.length - 1]!;
      emit(from, b, source, last.hidden, last.sides);
    };
    candidates.forEach((edge, at) => {
      if (triangles) add(points[edgeStart[edge]]!, points[edgeEnd[edge]]!, edgeSource[edge]);
      else addCrossed(edge, at);
    });
  } finally { geometry.dispose(); }
  return { lines: [...lines.values()], center, width: size.x, height: size.y };
}
