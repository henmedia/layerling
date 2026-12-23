import * as THREE from "three";

/**
 * Flush-face hatch detection and overlay builder (Discussion #2902).
 *
 * Finds planar, overlapping coplanar faces between selected bodies and all other visible bodies
 * (including holes, transparent solids, rotated bodies, curved caps and groups), and emits a
 * single merged overlay geometry with seamless world-aligned diagonal hatch UVs.
 *
 * Both face orientations count:
 * - same-facing coplanar faces (e.g. two tops at the exact same height), and
 * - opposite-facing coplanar faces (e.g. a box resting face-to-face on another box).
 */

/** Skip any body above this triangle count in O(1) so dense imported meshes never freeze the editor. */
export const FLUSH_HATCH_MAX_TRIANGLES_PER_BODY = 20_000;

/** Safety cap on triangles per planar face group during 2D clipping. */
export const FLUSH_HATCH_MAX_TRIANGLES_PER_PLANE = 4_000;

/** Minimum planar distance tolerance in mm (also scales gently with scene size for Float32 safety). */
export const FLUSH_HATCH_MIN_DISTANCE_TOLERANCE = 0.01;

/** Relative distance tolerance factor against pair coordinate scale. */
export const FLUSH_HATCH_RELATIVE_DISTANCE_TOLERANCE = 1e-4;

/** Minimum |dot(nA, nB)| (~1.15 degrees) for two faces to be treated as parallel. */
export const FLUSH_HATCH_NORMAL_COS_TOLERANCE = 0.9998;

/** Minimum 2D overlap area in mm^2; rejects edge-only and vertex-only touches. */
export const FLUSH_HATCH_MIN_OVERLAP_AREA = 1e-3;

export type FlushHatchMeshInput = {
  geometry: THREE.BufferGeometry;
  matrixWorld: THREE.Matrix4;
};

export type FlushHatchBodyInput = {
  id: string;
  meshes: readonly FlushHatchMeshInput[];
  bounds?: THREE.Box3;
};

export type FlushHatchPreparedPlanes = readonly PlanarFaceGroup[];

export type FlushHatchPlaneCache = {
  get: (bodyId: string, distTol: number) => FlushHatchPreparedPlanes | null | undefined;
  set: (bodyId: string, distTol: number, planes: FlushHatchPreparedPlanes, triangleCount: number) => void;
};

export type FlushHatchOptions = {
  /** Which body pairs to test: selected against all others (default) or all visible bodies against each other. */
  mode?: "selected" | "all";
  /** Override triangle cap per body (defaults to FLUSH_HATCH_MAX_TRIANGLES_PER_BODY). */
  maxTrianglesPerBody?: number;
  /** Override minimum distance tolerance in mm. */
  minDistanceTolerance?: number;
  /** Optional caller-managed plane cache keyed by body ID and distance tolerance. */
  planeCache?: FlushHatchPlaneCache;
};

/** Near-side renderOrder for same-facing coplanar flush faces (after holes/transparent bodies at 0, before selected edges at 2). */
export const FLUSH_HATCH_SAME_FACING_RENDER_ORDER = 1;

/** Near-side renderOrder for opposite-facing contact faces (before holes/transparent bodies at 0 so a hole in front blends over the contact hatch instead of occluding it). */
export const FLUSH_HATCH_CONTACT_RENDER_ORDER = -1;

export type FlushHatchResult = {
  /** Flat world-space triangle positions [x0,y0,z0, ...] (same-facing triangles first, then opposite-facing contact triangles). */
  positions: Float32Array;
  /** Flat 2D plane-space UVs [u0,v0, ...] in millimetres (scaled by hatch spacing when rendering). */
  uvs: Float32Array;
  /** Stripe spacing in mm of each output triangle: every flush spot has its own (see `flushPairSpacings`). */
  spacings: Float32Array;
  /** Total number of output triangles (`sameFacingTriangleCount + oppositeFacingTriangleCount`). */
  triangleCount: number;
  /** Number of leading triangles from same-facing coplanar pairs (e.g. two tops at the same height). */
  sameFacingTriangleCount: number;
  /** Number of trailing triangles from opposite-facing contact pairs (e.g. a body resting face-to-face on another). */
  oppositeFacingTriangleCount: number;
  /** Total overlapping flush area in mm^2. */
  overlapArea: number;
  /** Number of distinct coplanar face pairs that produced an overlap. */
  flushPlanePairCount: number;
  /** Number of body pairs whose AABBs overlapped and were tested. */
  testedBodyPairs: number;
  /** IDs of bodies skipped because they exceeded the triangle cap. */
  skippedBodyIds: string[];
};

type PlanarFaceGroup = {
  nx: number; ny: number; nz: number;
  d: number;
  /** Flat world-space triangle coordinates [ax,ay,az, bx,by,bz, cx,cy,cz, ...]. */
  coords: number[];
};

type PreparedBody = {
  id: string;
  bounds: THREE.Box3;
  triangleCount: number;
  planes: FlushHatchPreparedPlanes | null;
};

type ProjectedTriangle2D = {
  ax: number; ay: number;
  bx: number; by: number;
  cx: number; cy: number;
  minX: number; maxX: number;
  minY: number; maxY: number;
};

export function bufferGeometryTriangleCount(geometry: THREE.BufferGeometry): number {
  const index = geometry.getIndex();
  if (index) return Math.floor(index.count / 3);
  const position = geometry.getAttribute("position");
  return position ? Math.floor(position.count / 3) : 0;
}

export function bodyTriangleCount(body: FlushHatchBodyInput): number {
  let total = 0;
  for (let i = 0; i < body.meshes.length; i += 1) {
    total += bufferGeometryTriangleCount(body.meshes[i].geometry);
  }
  return total;
}

export function computeFlushHatchBodyBounds(meshes: readonly FlushHatchMeshInput[]): THREE.Box3 {
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  for (let i = 0; i < meshes.length; i += 1) {
    const { geometry, matrixWorld } = meshes[i];
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox || geometry.boundingBox.isEmpty()) continue;
    meshBox.copy(geometry.boundingBox).applyMatrix4(matrixWorld);
    box.union(meshBox);
  }
  return box;
}

function computeBodyWorldBounds(body: FlushHatchBodyInput): THREE.Box3 {
  if (body.bounds && !body.bounds.isEmpty()) return body.bounds;
  return computeFlushHatchBodyBounds(body.meshes);
}

/**
 * Computes the planar distance tolerance for a body pair.
 * Stays at least `minTol` (default 0.01 mm) for normal parts and scales gently with coordinate
 * magnitude so Float32 precision noise on large scenes never breaks coplanar detection.
 */
export function flushDistanceTolerance(
  boundsA: THREE.Box3,
  boundsB: THREE.Box3,
  minTol = FLUSH_HATCH_MIN_DISTANCE_TOLERANCE,
): number {
  const maxCoord = Math.max(
    Math.abs(boundsA.min.x), Math.abs(boundsA.min.y), Math.abs(boundsA.min.z),
    Math.abs(boundsA.max.x), Math.abs(boundsA.max.y), Math.abs(boundsA.max.z),
    Math.abs(boundsB.min.x), Math.abs(boundsB.min.y), Math.abs(boundsB.min.z),
    Math.abs(boundsB.max.x), Math.abs(boundsB.max.y), Math.abs(boundsB.max.z),
    1,
  );
  return Math.max(minTol, maxCoord * FLUSH_HATCH_RELATIVE_DISTANCE_TOLERANCE);
}

function boxesOverlapWithMargin(a: THREE.Box3, b: THREE.Box3, margin: number): boolean {
  if (a.isEmpty() || b.isEmpty()) return false;
  return (
    a.min.x <= b.max.x + margin && a.max.x + margin >= b.min.x &&
    a.min.y <= b.max.y + margin && a.max.y + margin >= b.min.y &&
    a.min.z <= b.max.z + margin && a.max.z + margin >= b.min.z
  );
}

function canonicalizeShouldFlip(nx: number, ny: number, nz: number): boolean {
  const eps = 1e-4;
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);
  if (ax > ay + eps && ax > az + eps) return nx < 0;
  if (ay > ax + eps && ay > az + eps) return ny < 0;
  if (az > ax + eps && az > ay + eps) return nz < 0;
  if (ax > eps) return nx < 0;
  if (ay > eps) return ny < 0;
  return nz < 0;
}

function canonicalizePlane(nx: number, ny: number, nz: number, d: number): [number, number, number, number] {
  return canonicalizeShouldFlip(nx, ny, nz) ? [-nx, -ny, -nz, -d] : [nx, ny, nz, d];
}

const EXTRACT_BUCKET_NORMAL_RANGE = 20;
const EXTRACT_BUCKET_NORMAL_BASE = 41;
const EXTRACT_BUCKET_NORMAL_STRIDE = 41 * 41 * 41; // 68921
const EXTRACT_BUCKET_MAX_SAFE_QD = 1e10;

function planeBucketKey(qx: number, qy: number, qz: number, qd: number): number | string {
  if (
    qd >= -EXTRACT_BUCKET_MAX_SAFE_QD && qd <= EXTRACT_BUCKET_MAX_SAFE_QD &&
    qx >= -EXTRACT_BUCKET_NORMAL_RANGE && qx <= EXTRACT_BUCKET_NORMAL_RANGE &&
    qy >= -EXTRACT_BUCKET_NORMAL_RANGE && qy <= EXTRACT_BUCKET_NORMAL_RANGE &&
    qz >= -EXTRACT_BUCKET_NORMAL_RANGE && qz <= EXTRACT_BUCKET_NORMAL_RANGE
  ) {
    return (
      qd * EXTRACT_BUCKET_NORMAL_STRIDE +
      ((qx + EXTRACT_BUCKET_NORMAL_RANGE) * EXTRACT_BUCKET_NORMAL_BASE + (qy + EXTRACT_BUCKET_NORMAL_RANGE)) * EXTRACT_BUCKET_NORMAL_BASE +
      (qz + EXTRACT_BUCKET_NORMAL_RANGE)
    );
  }
  return `${qx},${qy},${qz},${qd}`;
}

function extractBodyPlanes(body: FlushHatchBodyInput, distTol: number): PlanarFaceGroup[] {
  const groups: PlanarFaceGroup[] = [];
  const buckets = new Map<number | string, PlanarFaceGroup[]>();
  const normalBucketScale = EXTRACT_BUCKET_NORMAL_RANGE;
  const distBucketSize = Math.max(distTol * 4, 0.05);
  const maxGroupCoords = FLUSH_HATCH_MAX_TRIANGLES_PER_PLANE * 9;

  const findInNeighborhood = (
    nx: number, ny: number, nz: number, d: number,
  ): PlanarFaceGroup | undefined => {
    const vx = nx * normalBucketScale;
    const vy = ny * normalBucketScale;
    const vz = nz * normalBucketScale;
    const vd = d / distBucketSize;

    const qx0 = Math.round(vx);
    const qy0 = Math.round(vy);
    const qz0 = Math.round(vz);
    const qd0 = Math.round(vd);

    // Max normal component shift within FLUSH_HATCH_NORMAL_COS_TOLERANCE (0.9998) is sqrt(2*(1-0.9998))*20 = 0.40;
    // max d shift within distTol is distTol / distBucketSize <= 0.25. Query the neighbor bucket whenever within reach.
    const qx1 = vx - qx0 > 0.09 ? qx0 + 1 : vx - qx0 < -0.09 ? qx0 - 1 : qx0;
    const qy1 = vy - qy0 > 0.09 ? qy0 + 1 : vy - qy0 < -0.09 ? qy0 - 1 : qy0;
    const qz1 = vz - qz0 > 0.09 ? qz0 + 1 : vz - qz0 < -0.09 ? qz0 - 1 : qz0;
    const qd1 = vd - qd0 > 0.24 ? qd0 + 1 : vd - qd0 < -0.24 ? qd0 - 1 : qd0;

    for (let ix = 0; ix < (qx1 === qx0 ? 1 : 2); ix += 1) {
      const kx = ix === 0 ? qx0 : qx1;
      for (let iy = 0; iy < (qy1 === qy0 ? 1 : 2); iy += 1) {
        const ky = iy === 0 ? qy0 : qy1;
        for (let iz = 0; iz < (qz1 === qz0 ? 1 : 2); iz += 1) {
          const kz = iz === 0 ? qz0 : qz1;
          for (let id = 0; id < (qd1 === qd0 ? 1 : 2); id += 1) {
            const kd = id === 0 ? qd0 : qd1;
            const bucket = buckets.get(planeBucketKey(kx, ky, kz, kd));
            if (!bucket) continue;
            for (let b = 0; b < bucket.length; b += 1) {
              const g = bucket[b];
              const dot = g.nx * nx + g.ny * ny + g.nz * nz;
              if (dot >= FLUSH_HATCH_NORMAL_COS_TOLERANCE && Math.abs(g.d - d) <= distTol) {
                return g;
              }
            }
          }
        }
      }
    }
    return undefined;
  };

  let v0: THREE.Vector3 | null = null;
  let v1: THREE.Vector3 | null = null;
  let v2: THREE.Vector3 | null = null;

  for (let m = 0; m < body.meshes.length; m += 1) {
    const { geometry, matrixWorld } = body.meshes[m];
    const pos = geometry.getAttribute("position");
    if (!pos || pos.count < 3) continue;
    const index = geometry.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    if (triCount === 0) continue;

    // A negatively scaled (mirrored) transform reverses triangle winding; flip the cross product back so outward
    // normals stay outward and same-facing vs opposite-facing contact classification remains exact.
    const windingSign = matrixWorld.determinant() < 0 ? -1 : 1;

    const e = matrixWorld.elements;
    const isAffine = e[3] === 0 && e[7] === 0 && e[11] === 0 && e[15] === 1;
    const e0 = e[0], e1 = e[1], e2 = e[2];
    const e4 = e[4], e5 = e[5], e6 = e[6];
    const e8 = e[8], e9 = e[9], e10 = e[10];
    const e12 = e[12], e13 = e[13], e14 = e[14];

    const directPos =
      !pos.normalized &&
      !(pos as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute &&
      pos.itemSize === 3
        ? (pos.array as ArrayLike<number>)
        : null;
    const directIdx =
      index && !(index as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute
        ? (index.array as ArrayLike<number>)
        : null;

    // Pre-transform shared vertices once on indexed affine meshes instead of ~6x per vertex.
    let transformedVerts: Float64Array | null = null;
    if (isAffine && directPos && index && pos.count < triCount * 2) {
      const vertCount = pos.count;
      transformedVerts = new Float64Array(vertCount * 3);
      for (let v = 0; v < vertCount; v += 1) {
        const vi = v * 3;
        const px = directPos[vi];
        const py = directPos[vi + 1];
        const pz = directPos[vi + 2];
        transformedVerts[vi] = e0 * px + e4 * py + e8 * pz + e12;
        transformedVerts[vi + 1] = e1 * px + e5 * py + e9 * pz + e13;
        transformedVerts[vi + 2] = e2 * px + e6 * py + e10 * pz + e14;
      }
    } else if (!isAffine || !directPos) {
      if (!v0) {
        v0 = new THREE.Vector3();
        v1 = new THREE.Vector3();
        v2 = new THREE.Vector3();
      }
    }

    for (let t = 0; t < triCount; t += 1) {
      const base = t * 3;
      const i0 = directIdx ? directIdx[base] : index ? index.getX(base) : base;
      const i1 = directIdx ? directIdx[base + 1] : index ? index.getX(base + 1) : base + 1;
      const i2 = directIdx ? directIdx[base + 2] : index ? index.getX(base + 2) : base + 2;

      let v0x: number, v0y: number, v0z: number;
      let v1x: number, v1y: number, v1z: number;
      let v2x: number, v2y: number, v2z: number;

      if (transformedVerts) {
        const o0 = i0 * 3, o1 = i1 * 3, o2 = i2 * 3;
        v0x = transformedVerts[o0]; v0y = transformedVerts[o0 + 1]; v0z = transformedVerts[o0 + 2];
        v1x = transformedVerts[o1]; v1y = transformedVerts[o1 + 1]; v1z = transformedVerts[o1 + 2];
        v2x = transformedVerts[o2]; v2y = transformedVerts[o2 + 1]; v2z = transformedVerts[o2 + 2];
      } else if (isAffine && directPos) {
        const o0 = i0 * 3, o1 = i1 * 3, o2 = i2 * 3;
        let px = directPos[o0], py = directPos[o0 + 1], pz = directPos[o0 + 2];
        v0x = e0 * px + e4 * py + e8 * pz + e12;
        v0y = e1 * px + e5 * py + e9 * pz + e13;
        v0z = e2 * px + e6 * py + e10 * pz + e14;
        px = directPos[o1]; py = directPos[o1 + 1]; pz = directPos[o1 + 2];
        v1x = e0 * px + e4 * py + e8 * pz + e12;
        v1y = e1 * px + e5 * py + e9 * pz + e13;
        v1z = e2 * px + e6 * py + e10 * pz + e14;
        px = directPos[o2]; py = directPos[o2 + 1]; pz = directPos[o2 + 2];
        v2x = e0 * px + e4 * py + e8 * pz + e12;
        v2y = e1 * px + e5 * py + e9 * pz + e13;
        v2z = e2 * px + e6 * py + e10 * pz + e14;
      } else {
        v0!.fromBufferAttribute(pos, i0).applyMatrix4(matrixWorld);
        v1!.fromBufferAttribute(pos, i1).applyMatrix4(matrixWorld);
        v2!.fromBufferAttribute(pos, i2).applyMatrix4(matrixWorld);
        v0x = v0!.x; v0y = v0!.y; v0z = v0!.z;
        v1x = v1!.x; v1y = v1!.y; v1z = v1!.z;
        v2x = v2!.x; v2y = v2!.y; v2z = v2!.z;
      }

      const e1x = v1x - v0x;
      const e1y = v1y - v0y;
      const e1z = v1z - v0z;
      const e2x = v2x - v0x;
      const e2y = v2y - v0y;
      const e2z = v2z - v0z;

      const cx = e1y * e2z - e1z * e2y;
      const cy = e1z * e2x - e1x * e2z;
      const cz = e1x * e2y - e1y * e2x;
      const lenSq = cx * cx + cy * cy + cz * cz;
      if (lenSq < 1e-12) continue;

      const invLen = windingSign / Math.sqrt(lenSq);
      const nx = cx * invLen;
      const ny = cy * invLen;
      const nz = cz * invLen;
      const d = nx * v0x + ny * v0y + nz * v0z;

      const target = findInNeighborhood(nx, ny, nz, d);

      if (target) {
        if (target.coords.length < maxGroupCoords) {
          target.coords.push(v0x, v0y, v0z, v1x, v1y, v1z, v2x, v2y, v2z);
        }
      } else {
        const qx = Math.round(nx * normalBucketScale);
        const qy = Math.round(ny * normalBucketScale);
        const qz = Math.round(nz * normalBucketScale);
        const qd = Math.round(d / distBucketSize);
        const key = planeBucketKey(qx, qy, qz, qd);
        const created: PlanarFaceGroup = {
          nx, ny, nz, d,
          coords: [v0x, v0y, v0z, v1x, v1y, v1z, v2x, v2y, v2z],
        };
        groups.push(created);
        const bucket = buckets.get(key);
        if (bucket) bucket.push(created);
        else buckets.set(key, [created]);
      }
    }
  }

  return groups;
}

function buildPlaneBasis(nx: number, ny: number, nz: number): [number, number, number, number, number, number] {
  // Choose a reference axis that is well away from N.
  let rx = 0, ry = 1, rz = 0;
  if (Math.abs(ny) > 0.9) {
    rx = 1; ry = 0; rz = 0;
  }
  // U = normalize(R x N)
  let ux = ry * nz - rz * ny;
  let uy = rz * nx - rx * nz;
  let uz = rx * ny - ry * nx;
  const uLen = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
  ux /= uLen; uy /= uLen; uz /= uLen;
  // V = N x U
  const vx = ny * uz - nz * uy;
  const vy = nz * ux - nx * uz;
  const vz = nx * uy - ny * ux;
  return [ux, uy, uz, vx, vy, vz];
}

type ProjectedTriangles2D = {
  /** Flat [ax, ay, bx, by, cx, cy, minX, maxX, minY, maxY, ...] (10 numbers per triangle). */
  data: Float64Array;
  count: number;
  minX: number; maxX: number;
  minY: number; maxY: number;
};

const PROJ_TRI_STRIDE = 10;
const PLANE_INDEX_MIN_COUNT = 16;
const PLANE_INDEX_NORMAL_SCALE = 4;
const PLANE_INDEX_NORMAL_MARGIN = 0.1;
const PLANE_INDEX_MAX_QD = 1e12;
const CLIP_GRID_MIN_COUNT = 16;
const CLIP_GRID_MAX_B_CELLS = 16;
const CLIP_GRID_MAX_DIM = 128;

function projectTrianglesTo2D(
  coords: readonly number[],
  ux: number, uy: number, uz: number,
  vx: number, vy: number, vz: number,
  scratch?: Float64Array,
): ProjectedTriangles2D {
  const triCount = coords.length / 9;
  const needed = triCount * PROJ_TRI_STRIDE;
  const data = scratch && scratch.length >= needed ? scratch : new Float64Array(needed);
  let count = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  for (let i = 0; i < coords.length; i += 9) {
    const tAx = coords[i], tAy = coords[i + 1], tAz = coords[i + 2];
    const tBx = coords[i + 3], tBy = coords[i + 4], tBz = coords[i + 5];
    const tCx = coords[i + 6], tCy = coords[i + 7], tCz = coords[i + 8];
    const ax = tAx * ux + tAy * uy + tAz * uz;
    const ay = tAx * vx + tAy * vy + tAz * vz;
    let bx = tBx * ux + tBy * uy + tBz * uz;
    let by = tBx * vx + tBy * vy + tBz * vz;
    let cx = tCx * ux + tCy * uy + tCz * uz;
    let cy = tCx * vx + tCy * vy + tCz * vz;

    // Ensure CCW orientation in 2D for Sutherland-Hodgman half-plane clipping.
    const cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(cross) < 1e-9) continue;
    if (cross < 0) {
      const tx = bx; const ty = by;
      bx = cx; by = cy;
      cx = tx; cy = ty;
    }

    const tMinX = Math.min(ax, bx, cx);
    const tMaxX = Math.max(ax, bx, cx);
    const tMinY = Math.min(ay, by, cy);
    const tMaxY = Math.max(ay, by, cy);

    if (tMinX < minX) minX = tMinX;
    if (tMaxX > maxX) maxX = tMaxX;
    if (tMinY < minY) minY = tMinY;
    if (tMaxY > maxY) maxY = tMaxY;

    const off = count * PROJ_TRI_STRIDE;
    data[off] = ax;
    data[off + 1] = ay;
    data[off + 2] = bx;
    data[off + 3] = by;
    data[off + 4] = cx;
    data[off + 5] = cy;
    data[off + 6] = tMinX;
    data[off + 7] = tMaxX;
    data[off + 8] = tMinY;
    data[off + 9] = tMaxY;
    count += 1;
  }

  return { data, count, minX, maxX, minY, maxY };
}

/**
 * Clips a 2D convex polygon (flat [x0, y0, ...]) against the directed half-plane
 * to the left of edge (ex0, ey0) -> (ex1, ey1).
 */
function clipPolygonByHalfPlane(
  poly: readonly number[],
  ex0: number, ey0: number,
  ex1: number, ey1: number,
  out: number[],
): void {
  out.length = 0;
  const count = poly.length >> 1;
  if (count < 3) return;

  const edx = ex1 - ex0;
  const edy = ey1 - ey0;

  let prevX = poly[(count - 1) * 2];
  let prevY = poly[(count - 1) * 2 + 1];
  let prevSide = edx * (prevY - ey0) - edy * (prevX - ex0);

  for (let i = 0; i < count; i += 1) {
    const curX = poly[i * 2];
    const curY = poly[i * 2 + 1];
    const curSide = edx * (curY - ey0) - edy * (curX - ex0);

    const prevIn = prevSide >= -1e-9;
    const curIn = curSide >= -1e-9;

    if (curIn) {
      if (!prevIn) {
        const denom = prevSide - curSide;
        if (Math.abs(denom) > 1e-12) {
          const t = prevSide / denom;
          if (t > 0 && t < 1) {
            out.push(prevX + t * (curX - prevX), prevY + t * (curY - prevY));
          }
        }
      }
      out.push(curX, curY);
    } else if (prevIn) {
      const denom = prevSide - curSide;
      if (Math.abs(denom) > 1e-12) {
        const t = prevSide / denom;
        if (t > 0 && t < 1) {
          out.push(prevX + t * (curX - prevX), prevY + t * (curY - prevY));
        }
      }
    }

    prevX = curX;
    prevY = curY;
    prevSide = curSide;
  }
}

function polygonArea2D(poly: readonly number[]): number {
  const count = poly.length >> 1;
  if (count < 3) return 0;
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    sum += poly[i * 2] * poly[j * 2 + 1] - poly[j * 2] * poly[i * 2 + 1];
  }
  return Math.abs(sum) * 0.5;
}

function intersectTriangles2DCoords(
  aax: number, aay: number, abx: number, aby: number, acx: number, acy: number,
  bax: number, bay: number, bbx: number, bby: number, bcx: number, bcy: number,
  bufA: number[],
  bufB: number[],
): readonly number[] {
  bufA.length = 6;
  bufA[0] = aax; bufA[1] = aay;
  bufA[2] = abx; bufA[3] = aby;
  bufA[4] = acx; bufA[5] = acy;

  clipPolygonByHalfPlane(bufA, bax, bay, bbx, bby, bufB);
  if (bufB.length < 6) return [];
  clipPolygonByHalfPlane(bufB, bbx, bby, bcx, bcy, bufA);
  if (bufA.length < 6) return [];
  clipPolygonByHalfPlane(bufA, bcx, bcy, bax, bay, bufB);
  if (bufB.length < 6) return [];
  return bufB;
}

/**
 * Intersects two CCW 2D triangles via Sutherland-Hodgman clipping.
 * Returns the flat [x0, y0, ...] vertex array of the resulting convex polygon (0 or >= 3 vertices).
 */
export function intersectTriangles2D(
  a: ProjectedTriangle2D,
  b: ProjectedTriangle2D,
  bufA: number[],
  bufB: number[],
): readonly number[] {
  return intersectTriangles2DCoords(
    a.ax, a.ay, a.bx, a.by, a.cx, a.cy,
    b.ax, b.ay, b.bx, b.by, b.cx, b.cy,
    bufA, bufB,
  );
}

function clampNormalBin(bin: number): number {
  return bin < -4 ? -4 : bin > 4 ? 4 : bin;
}

function sortIntSlice(arr: Int32Array, count: number): void {
  if (count <= 32) {
    for (let i = 1; i < count; i += 1) {
      const value = arr[i];
      let j = i - 1;
      while (j >= 0 && arr[j] > value) {
        arr[j + 1] = arr[j];
        j -= 1;
      }
      arr[j + 1] = value;
    }
  } else {
    arr.subarray(0, count).sort();
  }
}

type PlaneSpatialIndex = {
  buckets: Map<number, number[]>;
  invDistBin: number;
  dMargin: number;
  seen: Int32Array;
  candidates: Int32Array;
  stamp: number;
};

function buildPlaneSpatialIndex(planes: readonly PlanarFaceGroup[], distTol: number): PlaneSpatialIndex | null {
  const distBin = Math.max(distTol * 4, 0.1);
  const invDistBin = 1 / distBin;
  const buckets = new Map<number, number[]>();
  for (let i = 0; i < planes.length; i += 1) {
    const p = planes[i];
    const bd = Math.floor(p.d * invDistBin);
    if (!Number.isFinite(bd) || bd < -PLANE_INDEX_MAX_QD || bd > PLANE_INDEX_MAX_QD) {
      return null;
    }
    const bx = clampNormalBin(Math.floor(p.nx * PLANE_INDEX_NORMAL_SCALE));
    const by = clampNormalBin(Math.floor(p.ny * PLANE_INDEX_NORMAL_SCALE));
    const bz = clampNormalBin(Math.floor(p.nz * PLANE_INDEX_NORMAL_SCALE));
    const key = bd * 1000 + (bx + 5) * 100 + (by + 5) * 10 + (bz + 5);
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  }
  return {
    buckets,
    invDistBin,
    dMargin: distTol * 1.0001 + 1e-9,
    seen: new Int32Array(planes.length),
    candidates: new Int32Array(planes.length),
    stamp: 0,
  };
}

function queryPlaneSpatialIndex(
  index: PlaneSpatialIndex,
  nx: number, ny: number, nz: number, d: number,
): number {
  index.stamp += 1;
  if (index.stamp === 0x7fffffff) {
    index.seen.fill(0);
    index.stamp = 1;
  }
  const stamp = index.stamp;
  const { buckets, invDistBin, dMargin, seen, candidates } = index;
  let count = 0;

  for (let pass = 0; pass < 2; pass += 1) {
    const snx = pass === 0 ? nx : -nx;
    const sny = pass === 0 ? ny : -ny;
    const snz = pass === 0 ? nz : -nz;
    const sd = pass === 0 ? d : -d;

    const x0 = clampNormalBin(Math.floor(snx * PLANE_INDEX_NORMAL_SCALE - PLANE_INDEX_NORMAL_MARGIN));
    const x1 = clampNormalBin(Math.floor(snx * PLANE_INDEX_NORMAL_SCALE + PLANE_INDEX_NORMAL_MARGIN));
    const y0 = clampNormalBin(Math.floor(sny * PLANE_INDEX_NORMAL_SCALE - PLANE_INDEX_NORMAL_MARGIN));
    const y1 = clampNormalBin(Math.floor(sny * PLANE_INDEX_NORMAL_SCALE + PLANE_INDEX_NORMAL_MARGIN));
    const z0 = clampNormalBin(Math.floor(snz * PLANE_INDEX_NORMAL_SCALE - PLANE_INDEX_NORMAL_MARGIN));
    const z1 = clampNormalBin(Math.floor(snz * PLANE_INDEX_NORMAL_SCALE + PLANE_INDEX_NORMAL_MARGIN));
    const d0 = Math.floor((sd - dMargin) * invDistBin);
    const d1 = Math.floor((sd + dMargin) * invDistBin);

    for (let kd = d0; kd <= d1; kd += 1) {
      const dBase = kd * 1000;
      for (let kx = x0; kx <= x1; kx += 1) {
        const xBase = dBase + (kx + 5) * 100;
        for (let ky = y0; ky <= y1; ky += 1) {
          const yBase = xBase + (ky + 5) * 10;
          for (let kz = z0; kz <= z1; kz += 1) {
            const list = buckets.get(yBase + (kz + 5));
            if (!list) continue;
            for (let i = 0; i < list.length; i += 1) {
              const ib = list[i];
              if (seen[ib] !== stamp) {
                seen[ib] = stamp;
                candidates[count] = ib;
                count += 1;
              }
            }
          }
        }
      }
    }
  }

  if (count > 1) sortIntSlice(candidates, count);
  return count;
}

type HatchOutputBuffer = {
  positions: Float32Array;
  posLen: number;
  uvs: Float32Array;
  uvLen: number;
};

function ensureHatchOutputCapacity(out: HatchOutputBuffer, extraTris: number): void {
  const needPos = out.posLen + extraTris * 9;
  if (needPos > out.positions.length) {
    let cap = out.positions.length || 576;
    while (cap < needPos) cap *= 2;
    const next = new Float32Array(cap);
    if (out.posLen > 0) next.set(out.positions.subarray(0, out.posLen));
    out.positions = next;
  }
  const needUv = out.uvLen + extraTris * 6;
  if (needUv > out.uvs.length) {
    let cap = out.uvs.length || 384;
    while (cap < needUv) cap *= 2;
    const next = new Float32Array(cap);
    if (out.uvLen > 0) next.set(out.uvs.subarray(0, out.uvLen));
    out.uvs = next;
  }
}

function clipAndEmitPair(
  dataA: Float64Array, offA: number,
  dataB: Float64Array, offB: number,
  edgeEps: number,
  ox: number, oy: number, oz: number,
  ux: number, uy: number, uz: number,
  vx: number, vy: number, vz: number,
  bufA: number[],
  bufB: number[],
  out: HatchOutputBuffer,
): number {
  if (
    dataA[offA + 7] <= dataB[offB + 6] + edgeEps || dataB[offB + 7] <= dataA[offA + 6] + edgeEps ||
    dataA[offA + 9] <= dataB[offB + 8] + edgeEps || dataB[offB + 9] <= dataA[offA + 8] + edgeEps
  ) {
    return 0;
  }
  const poly = intersectTriangles2DCoords(
    dataA[offA], dataA[offA + 1], dataA[offA + 2], dataA[offA + 3], dataA[offA + 4], dataA[offA + 5],
    dataB[offB], dataB[offB + 1], dataB[offB + 2], dataB[offB + 3], dataB[offB + 4], dataB[offB + 5],
    bufA, bufB,
  );
  const vertCount = poly.length >> 1;
  if (vertCount < 3) return 0;
  const area = polygonArea2D(poly);
  if (area < FLUSH_HATCH_MIN_OVERLAP_AREA) return 0;

  const fanTris = vertCount - 2;
  ensureHatchOutputCapacity(out, fanTris);
  const positions = out.positions;
  const uvs = out.uvs;
  let pi = out.posLen;
  let ui = out.uvLen;

  // Emit convex polygon as a triangle fan on the shared plane.
  const u0 = poly[0], v0 = poly[1];
  const p0x = ox + ux * u0 + vx * v0;
  const p0y = oy + uy * u0 + vy * v0;
  const p0z = oz + uz * u0 + vz * v0;

  for (let k = 1; k < vertCount - 1; k += 1) {
    const u1 = poly[k * 2], v1 = poly[k * 2 + 1];
    const u2 = poly[(k + 1) * 2], v2 = poly[(k + 1) * 2 + 1];

    positions[pi] = p0x;
    positions[pi + 1] = p0y;
    positions[pi + 2] = p0z;
    positions[pi + 3] = ox + ux * u1 + vx * v1;
    positions[pi + 4] = oy + uy * u1 + vy * v1;
    positions[pi + 5] = oz + uz * u1 + vz * v1;
    positions[pi + 6] = ox + ux * u2 + vx * v2;
    positions[pi + 7] = oy + uy * u2 + vy * v2;
    positions[pi + 8] = oz + uz * u2 + vz * v2;
    pi += 9;

    uvs[ui] = u0;
    uvs[ui + 1] = v0;
    uvs[ui + 2] = u1;
    uvs[ui + 3] = v1;
    uvs[ui + 4] = u2;
    uvs[ui + 5] = v2;
    ui += 6;
  }

  out.posLen = pi;
  out.uvLen = ui;
  return area;
}

function clipSharedPlaneTriangles(
  projA: ProjectedTriangles2D,
  projB: ProjectedTriangles2D,
  edgeEps: number,
  nx: number, ny: number, nz: number, planeD: number,
  ux: number, uy: number, uz: number,
  vx: number, vy: number, vz: number,
  bufA: number[],
  bufB: number[],
  out: HatchOutputBuffer,
): number {
  const dataA = projA.data;
  const dataB = projB.data;
  const countA = projA.count;
  const countB = projB.count;
  const bMinXAll = projB.minX;
  const bMaxXAll = projB.maxX;
  const bMinYAll = projB.minY;
  const bMaxYAll = projB.maxY;
  const ox = nx * planeD;
  const oy = ny * planeD;
  const oz = nz * planeD;

  let planeOverlapArea = 0;

  // Direct path for small plane pairs: avoids any spatial-grid setup cost.
  const ovMinX = projA.minX > bMinXAll ? projA.minX : bMinXAll;
  const ovMaxX = projA.maxX < bMaxXAll ? projA.maxX : bMaxXAll;
  const ovMinY = projA.minY > bMinYAll ? projA.minY : bMinYAll;
  const ovMaxY = projA.maxY < bMaxYAll ? projA.maxY : bMaxYAll;
  const spanX = ovMaxX - ovMinX;
  const spanY = ovMaxY - ovMinY;

  if (
    countA < CLIP_GRID_MIN_COUNT || countB < CLIP_GRID_MIN_COUNT ||
    !(spanX > 0 && spanY > 0 && Number.isFinite(spanX) && Number.isFinite(spanY))
  ) {
    for (let ta = 0; ta < countA; ta += 1) {
      const offA = ta * PROJ_TRI_STRIDE;
      if (
        dataA[offA + 7] <= bMinXAll + edgeEps || bMaxXAll <= dataA[offA + 6] + edgeEps ||
        dataA[offA + 9] <= bMinYAll + edgeEps || bMaxYAll <= dataA[offA + 8] + edgeEps
      ) {
        continue;
      }
      for (let tb = 0; tb < countB; tb += 1) {
        planeOverlapArea += clipAndEmitPair(dataA, offA, dataB, tb * PROJ_TRI_STRIDE, edgeEps, ox, oy, oz, ux, uy, uz, vx, vy, vz, bufA, bufB, out);
      }
    }
    return planeOverlapArea;
  }

  // Filter projB to triangles whose AABBs actually overlap projA's plane AABB.
  const aMinXAll = projA.minX;
  const aMaxXAll = projA.maxX;
  const aMinYAll = projA.minY;
  const aMaxYAll = projA.maxY;
  const activeB: number[] = [];
  for (let tb = 0; tb < countB; tb += 1) {
    const offB = tb * PROJ_TRI_STRIDE;
    if (
      dataB[offB + 7] <= aMinXAll + edgeEps || aMaxXAll <= dataB[offB + 6] + edgeEps ||
      dataB[offB + 9] <= aMinYAll + edgeEps || aMaxYAll <= dataB[offB + 8] + edgeEps
    ) {
      continue;
    }
    activeB.push(tb);
  }
  const activeBCount = activeB.length;
  if (activeBCount === 0) return 0;

  if (activeBCount < CLIP_GRID_MIN_COUNT) {
    for (let ta = 0; ta < countA; ta += 1) {
      const offA = ta * PROJ_TRI_STRIDE;
      if (
        dataA[offA + 7] <= bMinXAll + edgeEps || bMaxXAll <= dataA[offA + 6] + edgeEps ||
        dataA[offA + 9] <= bMinYAll + edgeEps || bMaxYAll <= dataA[offA + 8] + edgeEps
      ) {
        continue;
      }
      for (let i = 0; i < activeBCount; i += 1) {
        planeOverlapArea += clipAndEmitPair(dataA, offA, dataB, activeB[i] * PROJ_TRI_STRIDE, edgeEps, ox, oy, oz, ux, uy, uz, vx, vy, vz, bufA, bufB, out);
      }
    }
    return planeOverlapArea;
  }

  // Build an adaptive 2D CSR uniform grid over the overlap box; monotonicity of floor((x - ovMin) * invCell)
  // guarantees every overlapping (triA, triB) pair shares at least one cell, and ascending activeB insertion
  // plus candidate sorting preserves exact (ta, tb) output and summation order.
  const targetCells = Math.min(4096, Math.max(16, activeBCount));
  const aspect = spanX / spanY;
  let gridNx = Math.round(Math.sqrt(targetCells * aspect));
  if (gridNx < 1) gridNx = 1;
  else if (gridNx > CLIP_GRID_MAX_DIM) gridNx = CLIP_GRID_MAX_DIM;
  let gridNy = Math.round(targetCells / gridNx);
  if (gridNy < 1) gridNy = 1;
  else if (gridNy > CLIP_GRID_MAX_DIM) gridNy = CLIP_GRID_MAX_DIM;

  const invCellW = gridNx / spanX;
  const invCellH = gridNy / spanY;
  if (!(invCellW > 0 && Number.isFinite(invCellW) && invCellH > 0 && Number.isFinite(invCellH))) {
    for (let ta = 0; ta < countA; ta += 1) {
      const offA = ta * PROJ_TRI_STRIDE;
      if (
        dataA[offA + 7] <= bMinXAll + edgeEps || bMaxXAll <= dataA[offA + 6] + edgeEps ||
        dataA[offA + 9] <= bMinYAll + edgeEps || bMaxYAll <= dataA[offA + 8] + edgeEps
      ) {
        continue;
      }
      for (let i = 0; i < activeBCount; i += 1) {
        planeOverlapArea += clipAndEmitPair(dataA, offA, dataB, activeB[i] * PROJ_TRI_STRIDE, edgeEps, ox, oy, oz, ux, uy, uz, vx, vy, vz, bufA, bufB, out);
      }
    }
    return planeOverlapArea;
  }

  const totalCells = gridNx * gridNy;
  const cellCounts = new Int32Array(totalCells);
  const bBounds = new Int16Array(activeBCount * 4);
  const largeB: number[] = [];
  let totalEntries = 0;

  for (let i = 0; i < activeBCount; i += 1) {
    const offB = activeB[i] * PROJ_TRI_STRIDE;
    let cx0 = Math.floor((dataB[offB + 6] - ovMinX) * invCellW);
    let cx1 = Math.floor((dataB[offB + 7] - ovMinX) * invCellW);
    let cy0 = Math.floor((dataB[offB + 8] - ovMinY) * invCellH);
    let cy1 = Math.floor((dataB[offB + 9] - ovMinY) * invCellH);
    if (cx0 < 0) cx0 = 0; else if (cx0 >= gridNx) cx0 = gridNx - 1;
    if (cx1 < 0) cx1 = 0; else if (cx1 >= gridNx) cx1 = gridNx - 1;
    if (cy0 < 0) cy0 = 0; else if (cy0 >= gridNy) cy0 = gridNy - 1;
    if (cy1 < 0) cy1 = 0; else if (cy1 >= gridNy) cy1 = gridNy - 1;

    const span = (cx1 - cx0 + 1) * (cy1 - cy0 + 1);
    const bi = i * 4;
    if (span > CLIP_GRID_MAX_B_CELLS) {
      bBounds[bi] = -1;
      largeB.push(activeB[i]);
    } else {
      bBounds[bi] = cx0;
      bBounds[bi + 1] = cx1;
      bBounds[bi + 2] = cy0;
      bBounds[bi + 3] = cy1;
      totalEntries += span;
      for (let cy = cy0; cy <= cy1; cy += 1) {
        const row = cy * gridNx;
        for (let cx = cx0; cx <= cx1; cx += 1) {
          cellCounts[row + cx] += 1;
        }
      }
    }
  }

  const cellOffsets = new Int32Array(totalCells + 1);
  for (let c = 0; c < totalCells; c += 1) {
    cellOffsets[c + 1] = cellOffsets[c] + cellCounts[c];
  }
  const cellCursor = cellOffsets.slice(0, totalCells);
  const cellEntries = new Int32Array(totalEntries);

  for (let i = 0; i < activeBCount; i += 1) {
    const bi = i * 4;
    const cx0 = bBounds[bi];
    if (cx0 < 0) continue;
    const cx1 = bBounds[bi + 1];
    const cy0 = bBounds[bi + 2];
    const cy1 = bBounds[bi + 3];
    const tb = activeB[i];
    for (let cy = cy0; cy <= cy1; cy += 1) {
      const row = cy * gridNx;
      for (let cx = cx0; cx <= cx1; cx += 1) {
        const cell = row + cx;
        cellEntries[cellCursor[cell]] = tb;
        cellCursor[cell] += 1;
      }
    }
  }

  const seen = new Int32Array(countB);
  const candidates = new Int32Array(activeBCount);
  let stamp = 0;
  const largeBCount = largeB.length;

  for (let ta = 0; ta < countA; ta += 1) {
    const offA = ta * PROJ_TRI_STRIDE;
    const aMinX = dataA[offA + 6];
    const aMaxX = dataA[offA + 7];
    const aMinY = dataA[offA + 8];
    const aMaxY = dataA[offA + 9];
    if (
      aMaxX <= bMinXAll + edgeEps || bMaxXAll <= aMinX + edgeEps ||
      aMaxY <= bMinYAll + edgeEps || bMaxYAll <= aMinY + edgeEps
    ) {
      continue;
    }

    let cx0 = Math.floor((aMinX - ovMinX) * invCellW);
    let cx1 = Math.floor((aMaxX - ovMinX) * invCellW);
    let cy0 = Math.floor((aMinY - ovMinY) * invCellH);
    let cy1 = Math.floor((aMaxY - ovMinY) * invCellH);
    if (cx0 < 0) cx0 = 0; else if (cx0 >= gridNx) cx0 = gridNx - 1;
    if (cx1 < 0) cx1 = 0; else if (cx1 >= gridNx) cx1 = gridNx - 1;
    if (cy0 < 0) cy0 = 0; else if (cy0 >= gridNy) cy0 = gridNy - 1;
    if (cy1 < 0) cy1 = 0; else if (cy1 >= gridNy) cy1 = gridNy - 1;

    const span = (cx1 - cx0 + 1) * (cy1 - cy0 + 1);
    if (span === 1 && largeBCount === 0) {
      const cell = cy0 * gridNx + cx0;
      const start = cellOffsets[cell];
      const end = cellOffsets[cell + 1];
      for (let e = start; e < end; e += 1) {
        planeOverlapArea += clipAndEmitPair(dataA, offA, dataB, cellEntries[e] * PROJ_TRI_STRIDE, edgeEps, ox, oy, oz, ux, uy, uz, vx, vy, vz, bufA, bufB, out);
      }
      continue;
    }

    if (span > 64 && span * 2 > activeBCount) {
      for (let i = 0; i < activeBCount; i += 1) {
        planeOverlapArea += clipAndEmitPair(dataA, offA, dataB, activeB[i] * PROJ_TRI_STRIDE, edgeEps, ox, oy, oz, ux, uy, uz, vx, vy, vz, bufA, bufB, out);
      }
      continue;
    }

    stamp += 1;
    if (stamp === 0x7fffffff) {
      seen.fill(0);
      stamp = 1;
    }
    let candCount = 0;
    for (let cy = cy0; cy <= cy1; cy += 1) {
      const row = cy * gridNx;
      for (let cx = cx0; cx <= cx1; cx += 1) {
        const cell = row + cx;
        const start = cellOffsets[cell];
        const end = cellOffsets[cell + 1];
        for (let e = start; e < end; e += 1) {
          const tb = cellEntries[e];
          if (seen[tb] !== stamp) {
            seen[tb] = stamp;
            candidates[candCount] = tb;
            candCount += 1;
          }
        }
      }
    }
    for (let i = 0; i < largeBCount; i += 1) {
      const tb = largeB[i];
      if (seen[tb] !== stamp) {
        seen[tb] = stamp;
        candidates[candCount] = tb;
        candCount += 1;
      }
    }

    if (candCount === 0) continue;
    if (candCount > 1) sortIntSlice(candidates, candCount);
    for (let k = 0; k < candCount; k += 1) {
      planeOverlapArea += clipAndEmitPair(dataA, offA, dataB, candidates[k] * PROJ_TRI_STRIDE, edgeEps, ox, oy, oz, ux, uy, uz, vx, vy, vz, bufA, bufB, out);
    }
  }

  return planeOverlapArea;
}

/**
 * Numbers per flush spot, where one plane of a body pair lies flush: its box (min x, y, z, max x, y, z), its plane
 * (normal, distance), and its triangles: 0 for the same-facing buffer or 1 for the other one, from, to.
 */
const FLUSH_SPOT_STRIDE = 13;

/** The triangles one body pair put into the two output buffers. */
type FlushPairRange = { sameFrom: number; sameTo: number; oppositeFrom: number; oppositeTo: number; spotFrom: number; spotTo: number; tol: number };

const FLUSH_SPOT_CHECKS_PER_STEP = 200_000;
const FLUSH_SPACING_PAUSE_PAIRS = 24;

function addFlushSpot(spots: number[], positions: Float32Array, facing: 0 | 1, from: number, to: number, nx: number, ny: number, nz: number, d: number): void {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = from; i < to; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  spots.push(minX, minY, minZ, maxX, maxY, maxZ, nx, ny, nz, d, facing, from, to);
}

/** Whether the boxes at these places in two lists touch or cover each other. */
function flatBoxesMeet(a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number, tol: number): boolean {
  return a[i] <= b[j + 3] + tol && b[j] <= a[i + 3] + tol &&
    a[i + 1] <= b[j + 4] + tol && b[j + 1] <= a[i + 4] + tol &&
    a[i + 2] <= b[j + 5] + tol && b[j + 2] <= a[i + 5] + tol;
}

/** Numbers per triangle laid flat: three corners, then its box (min u, max u, min v, max v). */
const FLAT_TRIANGLE_STRIDE = 10;

/** The first place in an ascending list that holds at least this value. */
function firstAtLeast(ascending: ArrayLike<number>, value: number): number {
  let low = 0, high = ascending.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (ascending[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** The triangles of a spot that reach into the box of another one, laid flat. */
function flushSpotTrianglesIn(spots: readonly number[], spot: number, other: number, positions: Float32Array, u: number, v: number): number[] {
  const minU = spots[other + u], maxU = spots[other + u + 3], minV = spots[other + v], maxV = spots[other + v + 3];
  const flat: number[] = [];
  for (let i = spots[spot + 11]; i < spots[spot + 12]; i += 9) {
    const au = positions[i + u], av = positions[i + v];
    const bu = positions[i + 3 + u], bv = positions[i + 3 + v];
    const cu = positions[i + 6 + u], cv = positions[i + 6 + v];
    const fromU = Math.min(au, bu, cu), toU = Math.max(au, bu, cu), fromV = Math.min(av, bv, cv), toV = Math.max(av, bv, cv);
    if (toU <= minU || fromU >= maxU || toV <= minV || fromV >= maxV) continue;
    flat.push(au, av, bu, bv, cu, cv, fromU, toU, fromV, toV);
  }
  return flat;
}

/**
 * Whether an edge of the first triangle has the second one on its far side, or no deeper in than `tol`. A triangle thinner
 * than that counts too, so the depth asked for is never more than a quarter of either one.
 */
function flatTriangleApart(a: readonly number[], i: number, b: readonly number[], j: number, tol: number): boolean {
  for (let k = 0; k < 6; k += 2) {
    const pu = a[i + k], pv = a[i + k + 1];
    let du = a[i + (k + 3) % 6] - pv, dv = pu - a[i + (k + 2) % 6];
    const length = Math.sqrt(du * du + dv * dv);
    if (length === 0) continue;
    du /= length; dv /= length;
    // Away from the third corner.
    let depth = du * (a[i + (k + 4) % 6] - pu) + dv * (a[i + (k + 5) % 6] - pv);
    if (depth > 0) { du = -du; dv = -dv; } else depth = -depth;
    if (depth === 0) continue;
    const first = du * (b[j] - pu) + dv * (b[j + 1] - pv);
    const second = du * (b[j + 2] - pu) + dv * (b[j + 3] - pv);
    const third = du * (b[j + 4] - pu) + dv * (b[j + 5] - pv);
    const nearest = Math.min(first, second, third);
    if (nearest >= 0 || nearest >= -Math.min(tol, depth / 4, (Math.max(first, second, third) - nearest) / 4)) return true;
  }
  return false;
}

/** Whether two spots lie on one plane with their boxes touching: only then their triangles need a look. */
function flushSpotsShareAPlane(spots: readonly number[], a: number, b: number, buffers: readonly [Float32Array, Float32Array], tol: number): boolean {
  if (!flatBoxesMeet(spots, a, spots, b, tol)) return false;
  const nx = spots[a + 6], ny = spots[a + 7], nz = spots[a + 8];
  if (Math.abs(nx * spots[b + 6] + ny * spots[b + 7] + nz * spots[b + 8]) < FLUSH_HATCH_NORMAL_COS_TOLERANCE) return false;
  // A corner of the other spot: the middle of its box need not lie on its plane.
  const positions = buffers[spots[b + 10]];
  const corner = spots[b + 11];
  return Math.abs(nx * positions[corner] + ny * positions[corner + 1] + nz * positions[corner + 2] - spots[a + 9]) <= tol * 2;
}

/**
 * Whether two spots on one plane cover each other, so that stripes of two widths would cross there. Their boxes alone do
 * not say so: a peg in the opening of a frame lies in the box of the frame. Edge to edge nothing crosses.
 */
function* flushSpotsCover(spots: readonly number[], a: number, b: number, buffers: readonly [Float32Array, Float32Array], tol: number, work: { checks: number }): Generator<void, boolean, void> {
  // Seen along the axis the plane faces most.
  const ax = Math.abs(spots[a + 6]), ay = Math.abs(spots[a + 7]), az = Math.abs(spots[a + 8]);
  const u = ax >= ay && ax >= az ? 1 : 0;
  const v = az > ax && az > ay ? 1 : 2;
  const flatA = flushSpotTrianglesIn(spots, a, b, buffers[spots[a + 10]], u, v);
  const flatB = flushSpotTrianglesIn(spots, b, a, buffers[spots[b + 10]], u, v);
  work.checks += (spots[a + 12] - spots[a + 11] + spots[b + 12] - spots[b + 11]) / 9;
  const order: number[] = [];
  let longest = 0;
  for (let j = 0; j < flatB.length; j += FLAT_TRIANGLE_STRIDE) {
    order.push(j);
    longest = Math.max(longest, flatB[j + 7] - flatB[j + 6]);
  }
  order.sort((one, two) => flatB[one + 6] - flatB[two + 6]);
  const begins = order.map((j) => flatB[j + 6]);
  for (let i = 0; i < flatA.length; i += FLAT_TRIANGLE_STRIDE) {
    const toU = flatA[i + 7];
    for (let k = firstAtLeast(begins, flatA[i + 6] - longest); k < order.length && begins[k] < toU; k += 1) {
      const j = order[k];
      work.checks += 1;
      if (flatB[j + 7] <= flatA[i + 6] || flatB[j + 8] >= flatA[i + 9] || flatB[j + 9] <= flatA[i + 8]) continue;
      work.checks += 4;
      if (!flatTriangleApart(flatA, i, flatB, j, tol) && !flatTriangleApart(flatB, j, flatA, i, tol)) return true;
    }
    if (work.checks >= FLUSH_SPOT_CHECKS_PER_STEP) {
      work.checks = 0;
      yield;
    }
  }
  return false;
}

/**
 * The axis along which the fewest of these boxes lie beside each other, by how many begin in each of 64 slices and how many
 * reach into it: across long bars, not along them, and not square to the planes when everything lies on one or two.
 */
function flushSweepAxis(boxes: Float64Array, used: readonly number[], total: readonly number[]): number {
  let best = 0;
  let fewest = Infinity;
  for (let axis = 0; axis < 3; axis += 1) {
    const beginning = new Float64Array(64);
    const change = new Float64Array(65);
    const scale = 64 / (total[axis + 3] - total[axis]);
    const sliceOf = (value: number) => Number.isFinite(scale) ? Math.min(63, Math.floor((value - total[axis]) * scale)) : 0;
    for (const index of used) {
      const from = sliceOf(boxes[index * 6 + axis]);
      beginning[from] += 1;
      change[from] += 1;
      change[sliceOf(boxes[index * 6 + axis + 3]) + 1] -= 1;
    }
    let inside = 0, beside = 0;
    for (let slice = 0; slice < 64; slice += 1) {
      inside += change[slice];
      beside += beginning[slice] * inside;
    }
    if (beside < fewest) {
      fewest = beside;
      best = axis;
    }
  }
  return best;
}

/**
 * The stripe spacing of each body pair, from the size of the place where the two lie flush (Discussion #2406). One
 * spacing for all of them made the stripes everywhere as wide as two places lay apart, so a face looked different
 * with everything selected. Pairs whose spots cover each other on one plane share a spacing: stripes of two widths would
 * cross there.
 */
function* flushPairSpacings(spots: readonly number[], buffers: readonly [Float32Array, Float32Array], pairs: readonly FlushPairRange[]): Generator<void, Float32Array, void> {
  // One box around all spots of a pair: most pairs lie apart, and their spots need no look at all.
  const boxes = new Float64Array(pairs.length * 6);
  const flush: number[] = [];
  const total = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  let largestTol = 0;
  pairs.forEach((pair, index) => {
    if (pair.spotTo === pair.spotFrom) return;
    flush.push(index);
    if (pair.tol > largestTol) largestTol = pair.tol;
    for (let axis = 0; axis < 3; axis += 1) {
      let min = Infinity, max = -Infinity;
      for (let spot = pair.spotFrom; spot < pair.spotTo; spot += FLUSH_SPOT_STRIDE) {
        if (spots[spot + axis] < min) min = spots[spot + axis];
        if (spots[spot + axis + 3] > max) max = spots[spot + axis + 3];
      }
      boxes[index * 6 + axis] = min;
      boxes[index * 6 + axis + 3] = max;
      if (min < total[axis]) total[axis] = min;
      if (max > total[axis + 3]) total[axis + 3] = max;
    }
  });

  const groupOf = Int32Array.from(pairs, (_, index) => index);
  const find = (index: number) => {
    let at = index;
    while (groupOf[at] !== at) {
      groupOf[at] = groupOf[groupOf[at]];
      at = groupOf[at];
    }
    return at;
  };

  // Along this axis each pair is held only against those that begin before it ends.
  const axis = flushSweepAxis(boxes, flush, total);
  flush.sort((a, b) => boxes[a * 6 + axis] - boxes[b * 6 + axis]);
  const row = new Float64Array(flush.length * 6);
  flush.forEach((pair, place) => row.set(boxes.subarray(pair * 6, pair * 6 + 6), place * 6));

  /** The spots of a pair in the order of the axis, where each begins, and the length of the longest one. */
  type SpotRow = { order: number[]; begins: Float64Array; longest: number };
  const spotRows = new Map<number, SpotRow>();
  const spotRowOf = (pair: number): SpotRow => {
    let spotRow = spotRows.get(pair);
    if (!spotRow) {
      const order: number[] = [];
      let longest = 0;
      for (let spot = pairs[pair].spotFrom; spot < pairs[pair].spotTo; spot += FLUSH_SPOT_STRIDE) {
        order.push(spot);
        longest = Math.max(longest, spots[spot + axis + 3] - spots[spot + axis]);
      }
      order.sort((a, b) => spots[a + axis] - spots[b + axis]);
      spotRow = { order, begins: Float64Array.from(order, (spot) => spots[spot + axis]), longest };
      spotRows.set(pair, spotRow);
    }
    return spotRow;
  };

  const work = { checks: 0 };
  for (let i = 0; i < flush.length; i += 1) {
    const end = row[i * 6 + axis + 3] + largestTol;
    for (let j = i + 1; j < flush.length && row[j * 6 + axis] <= end; j += 1) {
      work.checks += 1;
      if (work.checks >= FLUSH_SPOT_CHECKS_PER_STEP) {
        work.checks = 0;
        yield;
      }
      if (!flatBoxesMeet(row, i * 6, row, j * 6, largestTol)) continue;
      const a = flush[i], b = flush[j];
      if (find(a) === find(b)) continue;
      const tol = Math.max(pairs[a].tol, pairs[b].tol);
      const { order, begins, longest } = spotRowOf(b);
      let cover = false;
      for (let spotA = pairs[a].spotFrom; spotA < pairs[a].spotTo && !cover; spotA += FLUSH_SPOT_STRIDE) {
        work.checks += 1;
        if (flatBoxesMeet(spots, spotA, row, j * 6, tol)) {
          const from = firstAtLeast(begins, spots[spotA + axis] - longest - tol);
          const last = spots[spotA + axis + 3] + tol;
          for (let k = from; k < order.length && begins[k] <= last && !cover; k += 1) {
            work.checks += 1;
            if (flushSpotsShareAPlane(spots, spotA, order[k], buffers, tol)) cover = yield* flushSpotsCover(spots, spotA, order[k], buffers, tol, work);
          }
        }
        if (work.checks >= FLUSH_SPOT_CHECKS_PER_STEP) {
          work.checks = 0;
          yield;
        }
      }
      if (cover) groupOf[find(b)] = find(a);
    }
  }

  // The box of a group gathers in the box of the pair that stands for it.
  for (const index of flush) {
    const root = find(index);
    for (let side = 0; side < 3; side += 1) {
      boxes[root * 6 + side] = Math.min(boxes[root * 6 + side], boxes[index * 6 + side]);
      boxes[root * 6 + side + 3] = Math.max(boxes[root * 6 + side + 3], boxes[index * 6 + side + 3]);
    }
  }
  return Float32Array.from(pairs, (_, index) => {
    const at = find(index) * 6;
    return flushHatchSpacing(Math.hypot(boxes[at + 3] - boxes[at], boxes[at + 4] - boxes[at + 1], boxes[at + 5] - boxes[at + 2]));
  });
}

/**
 * Finds all coplanar overlapping face regions between the selected bodies and all other visible bodies
 * (or between all pairs when `options.mode === "all"`).
 */
export function computeFlushHatch(
  bodies: readonly FlushHatchBodyInput[],
  selectedIds: readonly string[],
  options: FlushHatchOptions = {},
): FlushHatchResult {
  const run = flushHatchSteps(bodies, selectedIds, options);
  let step = run.next();
  while (!step.done) step = run.next();
  return step.value;
}

/**
 * The same, one pair of bodies at a time, so that a long hatching can be worked out bit by bit (gp33-23). The bodies must
 * stay as they are until it is through.
 */
export function* flushHatchSteps(
  bodies: readonly FlushHatchBodyInput[],
  selectedIds: readonly string[],
  options: FlushHatchOptions = {},
): Generator<void, FlushHatchResult, void> {
  const mode = options.mode ?? "selected";
  const maxTrianglesPerBody = options.maxTrianglesPerBody ?? FLUSH_HATCH_MAX_TRIANGLES_PER_BODY;
  const minDistTol = options.minDistanceTolerance ?? FLUSH_HATCH_MIN_DISTANCE_TOLERANCE;

  const empty: FlushHatchResult = {
    positions: new Float32Array(0),
    uvs: new Float32Array(0),
    spacings: new Float32Array(0),
    triangleCount: 0,
    sameFacingTriangleCount: 0,
    oppositeFacingTriangleCount: 0,
    overlapArea: 0,
    flushPlanePairCount: 0,
    testedBodyPairs: 0,
    skippedBodyIds: [],
  };

  if (bodies.length < 2) return empty;
  const selectedSet = new Set(selectedIds);
  if (mode === "selected" && selectedSet.size === 0) return empty;

  const skippedBodyIds: string[] = [];
  const preparedById = new Map<string, { input: FlushHatchBodyInput; prepared: PreparedBody }>();
  const preparedList: Array<{ input: FlushHatchBodyInput; prepared: PreparedBody }> = [];

  for (let i = 0; i < bodies.length; i += 1) {
    const body = bodies[i];
    const triCount = bodyTriangleCount(body);
    if (triCount === 0) continue;
    if (triCount > maxTrianglesPerBody) {
      skippedBodyIds.push(body.id);
      continue;
    }
    const bounds = computeBodyWorldBounds(body);
    if (bounds.isEmpty()) continue;
    const entry = {
      input: body,
      prepared: { id: body.id, bounds, triangleCount: triCount, planes: null },
    };
    preparedById.set(body.id, entry);
    preparedList.push(entry);
  }

  if (preparedList.length < 2) {
    return { ...empty, skippedBodyIds };
  }

  // Build candidate body pairs via AABB broadphase.
  const pairs: Array<[typeof preparedList[number], typeof preparedList[number], number]> = [];
  if (mode === "selected") {
    for (let i = 0; i < preparedList.length; i += 1) {
      const a = preparedList[i];
      if (!selectedSet.has(a.prepared.id)) continue;
      for (let j = 0; j < preparedList.length; j += 1) {
        const b = preparedList[j];
        if (a === b) continue;
        // If both bodies are selected, test the pair only once (i < j).
        if (selectedSet.has(b.prepared.id) && j < i) continue;
        const tol = flushDistanceTolerance(a.prepared.bounds, b.prepared.bounds, minDistTol);
        if (boxesOverlapWithMargin(a.prepared.bounds, b.prepared.bounds, tol * 2)) {
          pairs.push([a, b, tol]);
        }
      }
    }
  } else {
    for (let i = 0; i < preparedList.length; i += 1) {
      const a = preparedList[i];
      for (let j = i + 1; j < preparedList.length; j += 1) {
        const b = preparedList[j];
        const tol = flushDistanceTolerance(a.prepared.bounds, b.prepared.bounds, minDistTol);
        if (boxesOverlapWithMargin(a.prepared.bounds, b.prepared.bounds, tol * 2)) {
          pairs.push([a, b, tol]);
        }
      }
    }
  }

  if (pairs.length === 0) {
    return { ...empty, skippedBodyIds };
  }

  const sameOut: HatchOutputBuffer = {
    positions: new Float32Array(0),
    posLen: 0,
    uvs: new Float32Array(0),
    uvLen: 0,
  };
  const oppositeOut: HatchOutputBuffer = {
    positions: new Float32Array(0),
    posLen: 0,
    uvs: new Float32Array(0),
    uvLen: 0,
  };
  let totalArea = 0;
  let flushPlanePairCount = 0;
  const bufA: number[] = [];
  const bufB: number[] = [];
  let scratchProjA: Float64Array | undefined;
  let scratchProjB: Float64Array | undefined;

  const spots: number[] = [];
  const pairRanges: FlushPairRange[] = [];
  const planeCache = options.planeCache;
  for (let p = 0; p < pairs.length; p += 1) {
    if (p > 0) yield;
    const [entryA, entryB, distTol] = pairs[p];
    const range: FlushPairRange = { sameFrom: sameOut.posLen / 9, sameTo: 0, oppositeFrom: oppositeOut.posLen / 9, oppositeTo: 0, spotFrom: spots.length, spotTo: 0, tol: distTol };
    if (!entryA.prepared.planes) {
      // Each body's planes use its own tolerance (gp24-01), so the cache key is that tolerance, not the pair's.
      const ownTolA = flushDistanceTolerance(entryA.prepared.bounds, entryA.prepared.bounds, minDistTol);
      const cachedA = planeCache?.get(entryA.prepared.id, ownTolA);
      if (cachedA) {
        entryA.prepared.planes = cachedA;
      } else {
        const extractedA = extractBodyPlanes(entryA.input, ownTolA);
        entryA.prepared.planes = extractedA;
        planeCache?.set(entryA.prepared.id, ownTolA, extractedA, entryA.prepared.triangleCount);
      }
    }
    if (!entryB.prepared.planes) {
      const ownTolB = flushDistanceTolerance(entryB.prepared.bounds, entryB.prepared.bounds, minDistTol);
      const cachedB = planeCache?.get(entryB.prepared.id, ownTolB);
      if (cachedB) {
        entryB.prepared.planes = cachedB;
      } else {
        const extractedB = extractBodyPlanes(entryB.input, ownTolB);
        entryB.prepared.planes = extractedB;
        planeCache?.set(entryB.prepared.id, ownTolB, extractedB, entryB.prepared.triangleCount);
      }
    }

    const planesA = entryA.prepared.planes;
    const planesB = entryB.prepared.planes;
    const edgeEps = Math.max(distTol * 0.1, 1e-4);

    const planeIndexB = planesA.length >= PLANE_INDEX_MIN_COUNT && planesB.length >= PLANE_INDEX_MIN_COUNT
      ? buildPlaneSpatialIndex(planesB, distTol)
      : null;

    const testPlanePair = (pa: PlanarFaceGroup, pb: PlanarFaceGroup): void => {
      const dot = pa.nx * pb.nx + pa.ny * pb.ny + pa.nz * pb.nz;
      let aligned = false;
      let sign = 1;
      if (dot >= FLUSH_HATCH_NORMAL_COS_TOLERANCE && Math.abs(pa.d - pb.d) <= distTol) {
        aligned = true;
        sign = 1;
      } else if (dot <= -FLUSH_HATCH_NORMAL_COS_TOLERANCE && Math.abs(pa.d + pb.d) <= distTol) {
        aligned = true;
        sign = -1;
      }
      if (!aligned) return;

      // Average the two normals for numerical stability, then canonicalize for consistent UVs.
      let nx = pa.nx + sign * pb.nx;
      let ny = pa.ny + sign * pb.ny;
      let nz = pa.nz + sign * pb.nz;
      const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;
      let planeD = 0.5 * (pa.d + sign * pb.d);
      [nx, ny, nz, planeD] = canonicalizePlane(nx, ny, nz, planeD);

      const [ux, uy, uz, vx, vy, vz] = buildPlaneBasis(nx, ny, nz);
      const projA = projectTrianglesTo2D(pa.coords, ux, uy, uz, vx, vy, vz, scratchProjA);
      scratchProjA = projA.data;
      if (projA.count === 0) return;
      const projB = projectTrianglesTo2D(pb.coords, ux, uy, uz, vx, vy, vz, scratchProjB);
      scratchProjB = projB.data;
      if (projB.count === 0) return;

      // Reject non-overlapping or edge-only-touching plane AABBs immediately.
      if (
        projA.maxX <= projB.minX + edgeEps || projB.maxX <= projA.minX + edgeEps ||
        projA.maxY <= projB.minY + edgeEps || projB.maxY <= projA.minY + edgeEps
      ) {
        return;
      }

      const targetOut = sign > 0 ? sameOut : oppositeOut;
      const from = targetOut.posLen;
      const planeOverlapArea = clipSharedPlaneTriangles(
        projA, projB, edgeEps,
        nx, ny, nz, planeD,
        ux, uy, uz, vx, vy, vz,
        bufA, bufB, targetOut,
      );
      if (targetOut.posLen > from) addFlushSpot(spots, targetOut.positions, sign > 0 ? 0 : 1, from, targetOut.posLen, nx, ny, nz, planeD);

      if (planeOverlapArea >= FLUSH_HATCH_MIN_OVERLAP_AREA) {
        totalArea += planeOverlapArea;
        flushPlanePairCount += 1;
      }
    };

    if (planeIndexB) {
      const candidates = planeIndexB.candidates;
      for (let ia = 0; ia < planesA.length; ia += 1) {
        const pa = planesA[ia];
        const candCount = queryPlaneSpatialIndex(planeIndexB, pa.nx, pa.ny, pa.nz, pa.d);
        for (let c = 0; c < candCount; c += 1) {
          testPlanePair(pa, planesB[candidates[c]]);
        }
      }
    } else {
      for (let ia = 0; ia < planesA.length; ia += 1) {
        const pa = planesA[ia];
        for (let ib = 0; ib < planesB.length; ib += 1) {
          testPlanePair(pa, planesB[ib]);
        }
      }
    }
    range.sameTo = sameOut.posLen / 9;
    range.oppositeTo = oppositeOut.posLen / 9;
    range.spotTo = spots.length;
    pairRanges.push(range);
  }

  const sameFacingTriangleCount = sameOut.posLen / 9;
  const oppositeFacingTriangleCount = oppositeOut.posLen / 9;
  // With few pairs it is quick, and a pause here would put off a hatching that is as good as through.
  if (pairs.length >= FLUSH_SPACING_PAUSE_PAIRS) yield;
  const pairSpacings = yield* flushPairSpacings(spots, [sameOut.positions, oppositeOut.positions], pairRanges);
  const spacings = new Float32Array(sameFacingTriangleCount + oppositeFacingTriangleCount);
  pairRanges.forEach((range, index) => {
    spacings.fill(pairSpacings[index], range.sameFrom, range.sameTo);
    spacings.fill(pairSpacings[index], sameFacingTriangleCount + range.oppositeFrom, sameFacingTriangleCount + range.oppositeTo);
  });
  const totalPosLen = sameOut.posLen + oppositeOut.posLen;
  const totalUvLen = sameOut.uvLen + oppositeOut.uvLen;

  let positions: Float32Array;
  let uvs: Float32Array;
  if (totalPosLen === 0) {
    positions = new Float32Array(0);
    uvs = new Float32Array(0);
  } else if (oppositeOut.posLen === 0) {
    positions = sameOut.positions.slice(0, sameOut.posLen);
    uvs = sameOut.uvs.slice(0, sameOut.uvLen);
  } else if (sameOut.posLen === 0) {
    positions = oppositeOut.positions.slice(0, oppositeOut.posLen);
    uvs = oppositeOut.uvs.slice(0, oppositeOut.uvLen);
  } else {
    positions = new Float32Array(totalPosLen);
    positions.set(sameOut.positions.subarray(0, sameOut.posLen), 0);
    positions.set(oppositeOut.positions.subarray(0, oppositeOut.posLen), sameOut.posLen);
    uvs = new Float32Array(totalUvLen);
    uvs.set(sameOut.uvs.subarray(0, sameOut.uvLen), 0);
    uvs.set(oppositeOut.uvs.subarray(0, oppositeOut.uvLen), sameOut.uvLen);
  }

  return {
    positions,
    uvs,
    spacings,
    triangleCount: sameFacingTriangleCount + oppositeFacingTriangleCount,
    sameFacingTriangleCount,
    oppositeFacingTriangleCount,
    overlapArea: totalArea,
    flushPlanePairCount,
    testedBodyPairs: pairs.length,
    skippedBodyIds,
  };
}

/**
 * Generates a seamless tileable RGBA diagonal hatch texture with a dark-plus-light stripe pair
 * over transparent background so the hatch reads clearly on light, dark, saturated, and transparent bodies alike.
 */
export function flushHatchTexels(size = 32): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  const darkCenter = 0.0;
  const lightCenter = 0.14;
  const halfWidth = 0.065;
  const soft = 1 / size;

  const bandAlpha = (along: number, center: number) => {
    let diff = Math.abs(along - center);
    if (diff > 0.5) diff = 1 - diff;
    return Math.min(1, Math.max(0, (halfWidth - diff) / soft + 0.5));
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const along = ((x + y) / size) % 1;
      const dark = bandAlpha(along, darkCenter);
      const light = bandAlpha(along, lightCenter);
      const index = (y * size + x) * 4;
      if (dark >= light && dark > 0) {
        data[index] = 15;
        data[index + 1] = 23;
        data[index + 2] = 42;
        data[index + 3] = Math.round(dark * 195);
      } else if (light > 0) {
        data[index] = 255;
        data[index + 1] = 255;
        data[index + 2] = 255;
        data[index + 3] = Math.round(light * 190);
      }
    }
  }
  return data;
}

const flushHatchTextures = new Map<number, THREE.DataTexture>();

export function flushHatchTexture(size = 32): THREE.DataTexture {
  const kept = flushHatchTextures.get(size);
  if (kept) return kept;
  const texture = new THREE.DataTexture(flushHatchTexels(size), size, size, THREE.RGBAFormat);
  texture.userData.cached = true;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  flushHatchTextures.set(size, texture);
  return texture;
}

/**
 * Picks a comfortable hatch stripe spacing in mm for a flush spot of this size, corner to corner.
 */
export function flushHatchSpacing(span: number): number {
  return Math.max(2, Math.min(10, span / 10));
}

/**
 * Collects visible surface meshes from a shape's Three.js object group (including grouped/bundled children).
 */
export function collectShapeSurfaceMeshes(object: THREE.Object3D): FlushHatchMeshInput[] {
  object.updateMatrixWorld(true);
  const meshes: FlushHatchMeshInput[] = [];
  object.traverseVisible((child) => {
    if (child instanceof THREE.Mesh && child.userData.shapeSurface && child.geometry) {
      meshes.push({ geometry: child.geometry, matrixWorld: child.matrixWorld });
    }
  });
  return meshes;
}

const FLUSH_HATCH_SAME_FACING_NAME = "FlushHatchSameFacing";
const FLUSH_HATCH_CONTACT_NAME = "FlushHatchContact";

function scaleFlushHatchUvs(uvs: Float32Array, spacings: Float32Array): Float32Array {
  const scaledUvs = new Float32Array(uvs.length);
  for (let triangle = 0; triangle < spacings.length; triangle += 1) {
    const invSpacing = 1 / spacings[triangle];
    for (let i = triangle * 6; i < triangle * 6 + 6; i += 1) scaledUvs[i] = uvs[i] * invSpacing;
  }
  return scaledUvs;
}

function sameFloat32Contents(a: ArrayLike<number> | undefined, b: Float32Array): boolean {
  if (!a || a.length !== b.length) return false;
  for (let i = 0; i < b.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function syncMaterialClippingPlanes(material: THREE.Material, clippingPlanes: THREE.Plane[] | null): boolean {
  const prev = material.clippingPlanes;
  const hadPlanes = Boolean(prev?.length);
  const hasPlanes = Boolean(clippingPlanes?.length);
  const sameRef =
    (!hadPlanes && !hasPlanes) ||
    (hadPlanes && hasPlanes && prev!.length === clippingPlanes!.length && prev!.every((p, i) => p === clippingPlanes![i]));
  if (sameRef) return false;
  material.clippingPlanes = clippingPlanes;
  if (hadPlanes !== hasPlanes) material.needsUpdate = true;
  return true;
}

function createFlushHatchSubMesh(
  name: string,
  orientation: "same" | "opposite",
  renderOrder: number,
  positions: Float32Array,
  scaledUvs: Float32Array,
  clippingPlanes: THREE.Plane[] | null,
): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(scaledUvs, 2));

  const material = new THREE.MeshBasicMaterial({
    map: flushHatchTexture(),
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1.5,
    polygonOffsetUnits: -3,
    clippingPlanes,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = renderOrder;
  mesh.userData.flushHatchOrientation = orientation;
  mesh.raycast = () => undefined;
  return mesh;
}

function syncFlushHatchSubMesh(
  overlay: THREE.Group,
  name: string,
  orientation: "same" | "opposite",
  renderOrder: number,
  posSlice: Float32Array,
  uvSlice: Float32Array,
  spacings: Float32Array,
  clippingPlanes: THREE.Plane[] | null,
): boolean {
  const existing = overlay.children.find((child) => child instanceof THREE.Mesh && child.name === name) as THREE.Mesh | undefined;
  if (posSlice.length === 0) {
    if (!existing) return false;
    let changed = false;
    if (existing.visible) {
      existing.visible = false;
      changed = true;
    }
    const prevGeo = existing.geometry;
    const prevPos = prevGeo.getAttribute("position");
    if (prevPos && prevPos.count > 0) {
      existing.geometry = new THREE.BufferGeometry();
      prevGeo.dispose();
      changed = true;
    }
    if (!Array.isArray(existing.material) && syncMaterialClippingPlanes(existing.material, clippingPlanes)) {
      changed = true;
    }
    return changed;
  }

  const scaledUvs = scaleFlushHatchUvs(uvSlice, spacings);
  if (!existing) {
    const ownedPos = posSlice.byteOffset === 0 && posSlice.length === posSlice.buffer.byteLength / 4
      ? posSlice
      : posSlice.slice();
    const mesh = createFlushHatchSubMesh(name, orientation, renderOrder, ownedPos, scaledUvs, clippingPlanes);
    mesh.layers.mask = overlay.layers.mask;
    overlay.add(mesh);
    return true;
  }

  let changed = false;
  if (!existing.visible) {
    existing.visible = true;
    changed = true;
  }
  const prevGeo = existing.geometry;
  const prevPos = prevGeo.getAttribute("position")?.array as Float32Array | undefined;
  const prevUv = prevGeo.getAttribute("uv")?.array as Float32Array | undefined;
  if (!sameFloat32Contents(prevPos, posSlice) || !sameFloat32Contents(prevUv, scaledUvs)) {
    const ownedPos = posSlice.byteOffset === 0 && posSlice.length === posSlice.buffer.byteLength / 4
      ? posSlice
      : posSlice.slice();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(ownedPos, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(scaledUvs, 2));
    existing.geometry = geometry;
    prevGeo.dispose();
    changed = true;
  }
  if (!Array.isArray(existing.material) && syncMaterialClippingPlanes(existing.material, clippingPlanes)) {
    changed = true;
  }
  return changed;
}

/**
 * Updates an existing FlushHatchOverlay group in place so its per-orientation materials (and any
 * per-material plate-split clones in renderFrame.ts) stay alive across drag and selection updates.
 * Returns true if any geometry, visibility, or clipping plane changed and a redraw is needed.
 */
export function updateFlushHatchMesh(
  overlay: THREE.Group,
  result: FlushHatchResult,
  clippingPlanes: THREE.Plane[] | null = null,
): boolean {
  const samePosEnd = result.sameFacingTriangleCount * 9;
  const sameUvEnd = result.sameFacingTriangleCount * 6;
  const samePos = result.positions.subarray(0, samePosEnd);
  const sameUv = result.uvs.subarray(0, sameUvEnd);
  const oppPos = result.positions.subarray(samePosEnd);
  const oppUv = result.uvs.subarray(sameUvEnd);

  const sameChanged = syncFlushHatchSubMesh(
    overlay,
    FLUSH_HATCH_SAME_FACING_NAME,
    "same",
    FLUSH_HATCH_SAME_FACING_RENDER_ORDER,
    samePos,
    sameUv,
    result.spacings.subarray(0, result.sameFacingTriangleCount),
    clippingPlanes,
  );
  const oppChanged = syncFlushHatchSubMesh(
    overlay,
    FLUSH_HATCH_CONTACT_NAME,
    "opposite",
    FLUSH_HATCH_CONTACT_RENDER_ORDER,
    oppPos,
    oppUv,
    result.spacings.subarray(result.sameFacingTriangleCount),
    clippingPlanes,
  );
  return sameChanged || oppChanged;
}

/**
 * Builds a Three.js overlay Group for a FlushHatchResult split by face orientation:
 * - Same-facing coplanar faces draw at renderOrder 1 (after holes/transparent solids at 0, before selected edges at 2).
 * - Opposite-facing contact faces draw at renderOrder -1 (before holes/transparent solids at 0 so a hole in front
 *   blends over the contact hatch instead of occluding it with depthWrite).
 * Each orientation gets its own MeshBasicMaterial so per-mesh plate clipping in renderFrame.ts stays independent.
 */
export function buildFlushHatchMesh(
  result: FlushHatchResult,
  clippingPlanes: THREE.Plane[] | null = null,
): THREE.Group | null {
  if (result.triangleCount === 0) return null;
  const overlay = new THREE.Group();
  overlay.name = "FlushHatchOverlay";
  overlay.raycast = () => undefined;
  updateFlushHatchMesh(overlay, result, clippingPlanes);
  return overlay;
}
