import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

const HASH_UPPER_BOUND = 2_147_483_647;
// Two edges that meet at no more than this angle run on smoothly: the kernel takes the one with the other (#1591).
const SMOOTH_CONTINUATION_DEGREES = 2;

export const TREATMENT_LOST_FACES_MESSAGE = "The kernel lost part of the body at this size";

function bucketByHash(cad: OcctKernel, handles: ShapeHandle[]) {
  const buckets = new Map<number, ShapeHandle[]>();
  for (const handle of handles) {
    const hash = cad.hashCode(handle, HASH_UPPER_BOUND);
    const bucket = buckets.get(hash);
    if (bucket) bucket.push(handle);
    else buckets.set(hash, [handle]);
  }
  return buckets;
}

function release(cad: OcctKernel, handles: ShapeHandle[]) {
  for (const handle of handles) {
    try {
      cad.release(handle);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  }
}

function unit(vector: Vec3) {
  const length = Math.hypot(vector.x, vector.y, vector.z);
  return length > 1e-12 ? { x: vector.x / length, y: vector.y / length, z: vector.z / length } : null;
}

function distanceSquared(a: Vec3, b: Vec3) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
}

/** The edge's direction at the end that lies at `at`, or null where the kernel cannot say (a degenerate edge). */
function tangentAtEnd(cad: OcctKernel, edge: ShapeHandle, at: Vec3) {
  try {
    const range = cad.curveParameters(edge);
    const first = cad.curvePointAtParam(edge, range.first);
    const last = cad.curvePointAtParam(edge, range.last);
    return unit(cad.curveTangent(edge, distanceSquared(first, at) <= distanceSquared(last, at) ? range.first : range.last));
  } catch (error) {
    // A kernel out of memory is no degenerate edge: it has to reach the caller, which starts the kernel afresh.
    if (isKernelMemoryFault(error)) throw error;
    return null;
  }
}

/** Whether the edge's curve starts at `at` rather than ending there; null for a closed edge, which does both. */
function startsAt(cad: OcctKernel, edge: ShapeHandle, at: Vec3) {
  const range = cad.curveParameters(edge);
  const [first, last] = [cad.curvePointAtParam(edge, range.first), cad.curvePointAtParam(edge, range.last)];
  return distanceSquared(first, last) < 1e-12 ? null : distanceSquared(first, at) <= distanceSquared(last, at);
}

/** `target.push(...items)` without spreading: a spread of more than about 125,000 handles overflows the call stack. */
function pushEach<T>(target: T[], items: readonly T[]) {
  for (const item of items) target.push(item);
}

/**
 * Where each edge sits among the solid's edges (`getSubShapes` order), or null when one of them is not the solid's own.
 */
function edgeIndicesIn(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[]) {
  const indices: number[] = [];
  for (const edge of edges) {
    const index = cad.subShapesIndexed(solid, edge, "edge")[0] ?? -1;
    if (index < 0) return null;
    indices.push(index);
  }
  return indices;
}

/**
 * `smoothlyContinuedEdges` by position in the solid (Antigravity round 34): one kernel call says which edges meet at each
 * vertex, where the hashes asked the kernel for every edge's vertices of the whole body, one call each. The edges come
 * out in the same order, the picked ones as they were handed in. Null when a picked edge is not one of the solid's.
 * With `onward`, an edge that turns back beside the one before it at their common end is no continuation: a rounded inner
 * corner ends on the wall behind it in an arc that touches the wall's edge and comes back, and the kernel leaves it alone.
 */
export function smoothlyContinuedEdgesIndexed(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], bodyEdges: ShapeHandle[], owned: ShapeHandle[], onward = false) {
  const picked = edgeIndicesIn(cad, solid, edges);
  if (!picked) return null;
  const vertexEdges = cad.ancestorsIndexed(solid, "vertex", "edge");
  const handleOf = new Map<number, ShapeHandle>();
  picked.forEach((index, at) => {
    if (!handleOf.has(index)) handleOf.set(index, edges[at]);
  });
  const edgeAt = (index: number) => handleOf.get(index) ?? bodyEdges[index];
  const reached: number[] = [];
  const isReached = new Set<number>();
  const reach = (index: number) => {
    if (isReached.has(index)) return;
    isReached.add(index);
    reached.push(index);
  };
  picked.forEach(reach);
  const limit = Math.cos((SMOOTH_CONTINUATION_DEGREES * Math.PI) / 180);
  const touchedVertices = new Set<number>();
  for (let at = 0; at < reached.length; at += 1) {
    const edge = edgeAt(reached[at]);
    const vertices = cad.getSubShapes(edge, "vertex");
    pushEach(owned, vertices);
    const vertexIndices = cad.subShapesIndexed(solid, edge, "vertex");
    for (const vertexIndex of vertexIndices) {
      if (vertexIndex >= 0) touchedVertices.add(vertexIndex);
    }
    vertices.forEach((vertex, which) => {
      const vertexIndex = vertexIndices[which] ?? -1;
      if (vertexIndex < 0 || vertexIndex + 1 >= vertexEdges.offsets.length) return;
      const position = cad.vertexPosition(vertex);
      const own = tangentAtEnd(cad, edge, position);
      if (!own) return;
      const ownStarts = onward ? startsAt(cad, edge, position) : null;
      for (let entry = vertexEdges.offsets[vertexIndex]; entry < vertexEdges.offsets[vertexIndex + 1]; entry += 1) {
        const other = vertexEdges.values[entry];
        if (isReached.has(other)) continue;
        const tangent = tangentAtEnd(cad, bodyEdges[other], position);
        if (!tangent) continue;
        const along = own.x * tangent.x + own.y * tangent.y + own.z * tangent.z;
        if (Math.abs(along) < limit) continue;
        // Both starting here, or both ending here, their directions are opposite where one runs on into the other.
        const otherStarts = ownStarts === null ? null : startsAt(cad, bodyEdges[other], position);
        if (otherStarts !== null && along > 0 === (ownStarts === otherStarts)) continue;
        reach(other);
      }
    });
  }
  return { indices: reached, edges: reached.map(edgeAt), touchedVertices };
}

/**
 * The picked edges and every edge of the body that runs on from them smoothly. OpenCascade chamfers and fillets such a
 * chain as a whole, whichever of its edges was picked (#161), so the faces along all of it are reshaped. Worked out on the
 * kernel's own curves, not on the page's polylines: those bend at every point and would take faceted circles along too.
 * By hash: only where a picked edge is not found in the solid by position.
 */
function smoothlyContinuedEdges(cad: OcctKernel, edges: ShapeHandle[], bodyEdges: ShapeHandle[], owned: ShapeHandle[]) {
  const atVertex = new Map<number, Array<{ vertex: ShapeHandle; edge: ShapeHandle }>>();
  for (const edge of bodyEdges) {
    const vertices = cad.getSubShapes(edge, "vertex");
    pushEach(owned, vertices);
    for (const vertex of vertices) {
      const hash = cad.hashCode(vertex, HASH_UPPER_BOUND);
      const bucket = atVertex.get(hash);
      if (bucket) bucket.push({ vertex, edge });
      else atVertex.set(hash, [{ vertex, edge }]);
    }
  }
  const reached: ShapeHandle[] = [];
  const reachedByHash = new Map<number, ShapeHandle[]>();
  const isReached = (edge: ShapeHandle) => (reachedByHash.get(cad.hashCode(edge, HASH_UPPER_BOUND)) ?? []).some((other) => cad.isSame(edge, other));
  const reach = (edge: ShapeHandle) => {
    if (isReached(edge)) return;
    reached.push(edge);
    const hash = cad.hashCode(edge, HASH_UPPER_BOUND);
    const bucket = reachedByHash.get(hash);
    if (bucket) bucket.push(edge);
    else reachedByHash.set(hash, [edge]);
  };
  edges.forEach(reach);
  const limit = Math.cos((SMOOTH_CONTINUATION_DEGREES * Math.PI) / 180);
  for (let index = 0; index < reached.length; index += 1) {
    const edge = reached[index];
    const vertices = cad.getSubShapes(edge, "vertex");
    pushEach(owned, vertices);
    for (const vertex of vertices) {
      const at = cad.vertexPosition(vertex);
      const own = tangentAtEnd(cad, edge, at);
      if (!own) continue;
      for (const entry of atVertex.get(cad.hashCode(vertex, HASH_UPPER_BOUND)) ?? []) {
        if (!cad.isSame(entry.vertex, vertex) || isReached(entry.edge)) continue;
        const other = tangentAtEnd(cad, entry.edge, at);
        if (other && Math.abs(own.x * other.x + own.y * other.y + own.z * other.z) >= limit) reach(entry.edge);
      }
    }
  }
  return reached;
}

// A little beyond the widest setback, for the faces the kernel trims where the edges end. Kept small: past it lies the
// other side of a plate whose hole a rounded rim filled in (#1503), and that has to stay a lost face.
const REACH_MARGIN = 1.25;

/**
 * How far from its edges a chamfer or fillet may reshape the body: a quarter more than its widest setback. A chamfer at
 * an angle sets back `amount` on one face and `amount · tan(angle)` on the other, a fillet its larger radius; at the ends
 * of the edges the kernel trims the faces it runs into as well (#1929).
 */
export function cadTreatmentReach(amount: number, endAmount?: number, chamferAngle?: number) {
  const radius = Math.max(amount, endAmount ?? amount);
  const angle = chamferAngle === undefined ? 45 : Math.min(Math.max(chamferAngle, 1), 89);
  return REACH_MARGIN * radius * Math.max(1, Math.tan((angle * Math.PI) / 180));
}

/** Whether a face lies within `reach` of the edges: the kernel's own distance, so a long face is measured where it comes closest. */
function withinReach(cad: OcctKernel, face: ShapeHandle, edges: ShapeHandle, reach: number) {
  try {
    return cad.distanceBetween(face, edges) <= reach;
  } catch (error) {
    // A kernel out of memory has to reach the caller, which starts the kernel afresh; any other failure leaves the face lost.
    if (isKernelMemoryFault(error)) throw error;
    return false;
  }
}

/**
 * How many faces of the body a chamfer or fillet lost that it had no business with (Issue #1503). A face that shares no
 * vertex with the treated edges comes through the kernel untouched, as the very same face. On the faceted holes a mesh
 * boolean leaves (a circle as 96 flat strips), the kernel sometimes returns a "valid" solid with a whole hole filled in:
 * the strips and the hole's floor are gone, and the floor never touched a treated edge. The edges' own faces and the ones
 * at their ends are left out, since the treatment reshapes or replaces them; so are the faces along the edges the kernel
 * takes with them because they run on smoothly (#1591: one straight rim edge of a tray with rounded corners was refused),
 * and the faces within the treatment's `reach` of them (#1929: the arc of a groove ending 0.13 mm below a 5 mm rounding
 * was refused at every size, since its chamfer trims that rounding across the short edge between them). Only the faces
 * that would count as lost are measured, each once against all the edges together, so a body of many faces or edges
 * costs no more than before.
 *
 * Which faces share a vertex with the treated edges and which came through as the same face is asked by position, a
 * few calls for the whole body (Antigravity round 34: on a mesh body of 20,000 faces the hashes asked the kernel for
 * every face's vertices, one call each). By hash only where a picked edge is not found in the solid; there a face the
 * result kept is passed over before its vertices are asked for.
 */
export function cadTreatmentLostFaces(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], result: ShapeHandle, reach: number) {
  const owned: ShapeHandle[] = [];
  let edgeCompound: ShapeHandle | null = null;
  try {
    const bodyEdges = cad.getSubShapes(solid, "edge");
    pushEach(owned, bodyEdges);
    const bodyFaces = cad.getSubShapes(solid, "face");
    pushEach(owned, bodyFaces);
    const indexed = smoothlyContinuedEdgesIndexed(cad, solid, edges, bodyEdges, owned);
    if (indexed) {
      const vertexFaces = cad.ancestorsIndexed(solid, "vertex", "face");
      const touched = new Uint8Array(bodyFaces.length);
      for (const vertex of indexed.touchedVertices) {
        if (vertex < 0 || vertex + 1 >= vertexFaces.offsets.length) continue;
        for (let entry = vertexFaces.offsets[vertex]; entry < vertexFaces.offsets[vertex + 1]; entry += 1) touched[vertexFaces.values[entry]] = 1;
      }
      const kept = cad.subShapesIndexed(result, solid, "face");
      let lost = 0;
      for (let index = 0; index < bodyFaces.length; index += 1) {
        if (touched[index] || (kept[index] ?? -1) >= 0) continue;
        edgeCompound ??= cad.makeCompound(indexed.edges);
        if (!withinReach(cad, bodyFaces[index], edgeCompound, reach)) lost += 1;
      }
      return lost;
    }
    const treatedEdges = smoothlyContinuedEdges(cad, edges, bodyEdges, owned);
    const treatedVertices: ShapeHandle[] = [];
    for (const edge of treatedEdges) pushEach(treatedVertices, cad.getSubShapes(edge, "vertex"));
    pushEach(owned, treatedVertices);
    const resultFaces = cad.getSubShapes(result, "face");
    pushEach(owned, resultFaces);
    const treated = bucketByHash(cad, treatedVertices);
    const kept = bucketByHash(cad, resultFaces);
    let lost = 0;
    for (const face of bodyFaces) {
      if ((kept.get(cad.hashCode(face, HASH_UPPER_BOUND)) ?? []).some((other) => cad.isSame(face, other))) continue;
      const vertices = cad.getSubShapes(face, "vertex");
      pushEach(owned, vertices);
      const touched = vertices.some((vertex) => (treated.get(cad.hashCode(vertex, HASH_UPPER_BOUND)) ?? []).some((other) => cad.isSame(vertex, other)));
      if (touched) continue;
      edgeCompound ??= cad.makeCompound(treatedEdges);
      if (!withinReach(cad, face, edgeCompound, reach)) lost += 1;
    }
    return lost;
  } finally {
    release(cad, owned);
    if (edgeCompound) release(cad, [edgeCompound]);
  }
}
