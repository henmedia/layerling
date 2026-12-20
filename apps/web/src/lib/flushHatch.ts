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

export type FlushHatchOptions = {
  /** Which body pairs to test: selected against all others (default) or all visible bodies against each other. */
  mode?: "selected" | "all";
  /** Override triangle cap per body (defaults to FLUSH_HATCH_MAX_TRIANGLES_PER_BODY). */
  maxTrianglesPerBody?: number;
  /** Override minimum distance tolerance in mm. */
  minDistanceTolerance?: number;
};

export type FlushHatchResult = {
  /** Flat world-space triangle positions [x0,y0,z0, ...]. */
  positions: Float32Array;
  /** Flat 2D plane-space UVs [u0,v0, ...] in millimetres (scaled by hatch spacing when rendering). */
  uvs: Float32Array;
  /** Number of output triangles. */
  triangleCount: number;
  /** Total overlapping flush area in mm^2. */
  overlapArea: number;
  /** Number of distinct coplanar face pairs that produced an overlap. */
  flushPlanePairCount: number;
  /** Number of body pairs whose AABBs overlapped and were tested. */
  testedBodyPairs: number;
  /** IDs of bodies skipped because they exceeded the triangle cap. */
  skippedBodyIds: string[];
};

type Triangle3D = {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  cx: number; cy: number; cz: number;
};

type PlanarFaceGroup = {
  nx: number; ny: number; nz: number;
  d: number;
  triangles: Triangle3D[];
};

type PreparedBody = {
  id: string;
  bounds: THREE.Box3;
  triangleCount: number;
  planes: PlanarFaceGroup[] | null;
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

function computeBodyWorldBounds(body: FlushHatchBodyInput): THREE.Box3 {
  if (body.bounds && !body.bounds.isEmpty()) return body.bounds.clone();
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  for (let i = 0; i < body.meshes.length; i += 1) {
    const { geometry, matrixWorld } = body.meshes[i];
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox || geometry.boundingBox.isEmpty()) continue;
    meshBox.copy(geometry.boundingBox).applyMatrix4(matrixWorld);
    box.union(meshBox);
  }
  return box;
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

function canonicalizePlane(nx: number, ny: number, nz: number, d: number): [number, number, number, number] {
  const eps = 1e-4;
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);
  let flip = false;
  if (ax > ay + eps && ax > az + eps) flip = nx < 0;
  else if (ay > ax + eps && ay > az + eps) flip = ny < 0;
  else if (az > ax + eps && az > ay + eps) flip = nz < 0;
  else if (ax > eps) flip = nx < 0;
  else if (ay > eps) flip = ny < 0;
  else flip = nz < 0;
  return flip ? [-nx, -ny, -nz, -d] : [nx, ny, nz, d];
}

function extractBodyPlanes(body: FlushHatchBodyInput, distTol: number): PlanarFaceGroup[] {
  const groups: PlanarFaceGroup[] = [];
  const buckets = new Map<string, PlanarFaceGroup[]>();
  const normalBucketScale = 20;
  const distBucketSize = Math.max(distTol * 4, 0.05);

  const findInNeighborhood = (
    nx: number, ny: number, nz: number, d: number,
    snx: number, sny: number, snz: number, sd: number,
  ): PlanarFaceGroup | undefined => {
    const vx = snx * normalBucketScale;
    const vy = sny * normalBucketScale;
    const vz = snz * normalBucketScale;
    const vd = sd / distBucketSize;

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
            const bucket = buckets.get(`${kx},${ky},${kz},${kd}`);
            if (!bucket) continue;
            for (let b = 0; b < bucket.length; b += 1) {
              const g = bucket[b];
              const dot = g.nx * nx + g.ny * ny + g.nz * nz;
              if (dot >= FLUSH_HATCH_NORMAL_COS_TOLERANCE && Math.abs(g.d - d) <= distTol) {
                return g;
              }
              if (dot <= -FLUSH_HATCH_NORMAL_COS_TOLERANCE && Math.abs(g.d + d) <= distTol) {
                return g;
              }
            }
          }
        }
      }
    }
    return undefined;
  };

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();

  for (let m = 0; m < body.meshes.length; m += 1) {
    const { geometry, matrixWorld } = body.meshes[m];
    const pos = geometry.getAttribute("position");
    if (!pos || pos.count < 3) continue;
    const index = geometry.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);

    for (let t = 0; t < triCount; t += 1) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      v0.fromBufferAttribute(pos, i0).applyMatrix4(matrixWorld);
      v1.fromBufferAttribute(pos, i1).applyMatrix4(matrixWorld);
      v2.fromBufferAttribute(pos, i2).applyMatrix4(matrixWorld);

      const e1x = v1.x - v0.x;
      const e1y = v1.y - v0.y;
      const e1z = v1.z - v0.z;
      const e2x = v2.x - v0.x;
      const e2y = v2.y - v0.y;
      const e2z = v2.z - v0.z;

      const cx = e1y * e2z - e1z * e2y;
      const cy = e1z * e2x - e1x * e2z;
      const cz = e1x * e2y - e1y * e2x;
      const lenSq = cx * cx + cy * cy + cz * cz;
      if (lenSq < 1e-12) continue;

      const invLen = 1 / Math.sqrt(lenSq);
      const rawNx = cx * invLen;
      const rawNy = cy * invLen;
      const rawNz = cz * invLen;
      const rawD = rawNx * v0.x + rawNy * v0.y + rawNz * v0.z;

      const [nx, ny, nz, d] = canonicalizePlane(rawNx, rawNy, rawNz, rawD);

      let target = findInNeighborhood(nx, ny, nz, d, nx, ny, nz, d);
      if (!target) {
        const ax = Math.abs(nx);
        const ay = Math.abs(ny);
        const az = Math.abs(nz);
        let max1 = ax;
        let max2 = ay;
        if (max2 > max1) {
          max1 = ay;
          max2 = ax;
        }
        if (az > max1) {
          max2 = max1;
          max1 = az;
        } else if (az > max2) {
          max2 = az;
        }
        // Near a dominant-axis tie (45-deg seam), coplanar triangles may canonicalize to opposite signs.
        if (max1 - max2 <= 0.04) {
          target = findInNeighborhood(nx, ny, nz, d, -nx, -ny, -nz, -d);
        }
      }

      const tri: Triangle3D = {
        ax: v0.x, ay: v0.y, az: v0.z,
        bx: v1.x, by: v1.y, bz: v1.z,
        cx: v2.x, cy: v2.y, cz: v2.z,
      };

      if (target) {
        if (target.triangles.length < FLUSH_HATCH_MAX_TRIANGLES_PER_PLANE) {
          target.triangles.push(tri);
        }
      } else {
        const qx = Math.round(nx * normalBucketScale);
        const qy = Math.round(ny * normalBucketScale);
        const qz = Math.round(nz * normalBucketScale);
        const qd = Math.round(d / distBucketSize);
        const key = `${qx},${qy},${qz},${qd}`;
        const created: PlanarFaceGroup = { nx, ny, nz, d, triangles: [tri] };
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

function projectTrianglesTo2D(
  triangles: readonly Triangle3D[],
  ux: number, uy: number, uz: number,
  vx: number, vy: number, vz: number,
): { list: ProjectedTriangle2D[]; minX: number; maxX: number; minY: number; maxY: number } {
  const list: ProjectedTriangle2D[] = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  for (let i = 0; i < triangles.length; i += 1) {
    const t = triangles[i];
    const ax = t.ax * ux + t.ay * uy + t.az * uz;
    const ay = t.ax * vx + t.ay * vy + t.az * vz;
    let bx = t.bx * ux + t.by * uy + t.bz * uz;
    let by = t.bx * vx + t.by * vy + t.bz * vz;
    let cx = t.cx * ux + t.cy * uy + t.cz * uz;
    let cy = t.cx * vx + t.cy * vy + t.cz * vz;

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

    list.push({ ax, ay, bx, by, cx, cy, minX: tMinX, maxX: tMaxX, minY: tMinY, maxY: tMaxY });
  }

  return { list, minX, maxX, minY, maxY };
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
  bufA.length = 6;
  bufA[0] = a.ax; bufA[1] = a.ay;
  bufA[2] = a.bx; bufA[3] = a.by;
  bufA[4] = a.cx; bufA[5] = a.cy;

  clipPolygonByHalfPlane(bufA, b.ax, b.ay, b.bx, b.by, bufB);
  if (bufB.length < 6) return [];
  clipPolygonByHalfPlane(bufB, b.bx, b.by, b.cx, b.cy, bufA);
  if (bufA.length < 6) return [];
  clipPolygonByHalfPlane(bufA, b.cx, b.cy, b.ax, b.ay, bufB);
  if (bufB.length < 6) return [];
  return bufB;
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
  const mode = options.mode ?? "selected";
  const maxTrianglesPerBody = options.maxTrianglesPerBody ?? FLUSH_HATCH_MAX_TRIANGLES_PER_BODY;
  const minDistTol = options.minDistanceTolerance ?? FLUSH_HATCH_MIN_DISTANCE_TOLERANCE;

  const empty: FlushHatchResult = {
    positions: new Float32Array(0),
    uvs: new Float32Array(0),
    triangleCount: 0,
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

  const outPositions: number[] = [];
  const outUvs: number[] = [];
  let totalArea = 0;
  let flushPlanePairCount = 0;
  const bufA: number[] = [];
  const bufB: number[] = [];

  for (let p = 0; p < pairs.length; p += 1) {
    const [entryA, entryB, distTol] = pairs[p];
    if (!entryA.prepared.planes) {
      const ownTolA = flushDistanceTolerance(entryA.prepared.bounds, entryA.prepared.bounds, minDistTol);
      entryA.prepared.planes = extractBodyPlanes(entryA.input, ownTolA);
    }
    if (!entryB.prepared.planes) {
      const ownTolB = flushDistanceTolerance(entryB.prepared.bounds, entryB.prepared.bounds, minDistTol);
      entryB.prepared.planes = extractBodyPlanes(entryB.input, ownTolB);
    }

    const planesA = entryA.prepared.planes;
    const planesB = entryB.prepared.planes;
    const edgeEps = Math.max(distTol * 0.1, 1e-4);

    for (let ia = 0; ia < planesA.length; ia += 1) {
      const pa = planesA[ia];
      for (let ib = 0; ib < planesB.length; ib += 1) {
        const pb = planesB[ib];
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
        if (!aligned) continue;

        // Average the two normals for numerical stability, then canonicalize for consistent UVs.
        let nx = pa.nx + sign * pb.nx;
        let ny = pa.ny + sign * pb.ny;
        let nz = pa.nz + sign * pb.nz;
        const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;
        let planeD = 0.5 * (pa.d + sign * pb.d);
        [nx, ny, nz, planeD] = canonicalizePlane(nx, ny, nz, planeD);

        const [ux, uy, uz, vx, vy, vz] = buildPlaneBasis(nx, ny, nz);
        const projA = projectTrianglesTo2D(pa.triangles, ux, uy, uz, vx, vy, vz);
        if (projA.list.length === 0) continue;
        const projB = projectTrianglesTo2D(pb.triangles, ux, uy, uz, vx, vy, vz);
        if (projB.list.length === 0) continue;

        // Reject non-overlapping or edge-only-touching plane AABBs immediately.
        if (
          projA.maxX <= projB.minX + edgeEps || projB.maxX <= projA.minX + edgeEps ||
          projA.maxY <= projB.minY + edgeEps || projB.maxY <= projA.minY + edgeEps
        ) {
          continue;
        }

        let planeOverlapArea = 0;
        for (let ta = 0; ta < projA.list.length; ta += 1) {
          const triA = projA.list[ta];
          for (let tb = 0; tb < projB.list.length; tb += 1) {
            const triB = projB.list[tb];
            if (
              triA.maxX <= triB.minX + edgeEps || triB.maxX <= triA.minX + edgeEps ||
              triA.maxY <= triB.minY + edgeEps || triB.maxY <= triA.minY + edgeEps
            ) {
              continue;
            }
            const poly = intersectTriangles2D(triA, triB, bufA, bufB);
            const vertCount = poly.length >> 1;
            if (vertCount < 3) continue;
            const area = polygonArea2D(poly);
            if (area < FLUSH_HATCH_MIN_OVERLAP_AREA) continue;

            planeOverlapArea += area;

            // Emit convex polygon as a triangle fan on the shared plane.
            const u0 = poly[0], v0 = poly[1];
            const p0x = nx * planeD + ux * u0 + vx * v0;
            const p0y = ny * planeD + uy * u0 + vy * v0;
            const p0z = nz * planeD + uz * u0 + vz * v0;

            for (let k = 1; k < vertCount - 1; k += 1) {
              const u1 = poly[k * 2], v1 = poly[k * 2 + 1];
              const u2 = poly[(k + 1) * 2], v2 = poly[(k + 1) * 2 + 1];

              outPositions.push(
                p0x, p0y, p0z,
                nx * planeD + ux * u1 + vx * v1,
                ny * planeD + uy * u1 + vy * v1,
                nz * planeD + uz * u1 + vz * v1,
                nx * planeD + ux * u2 + vx * v2,
                ny * planeD + uy * u2 + vy * v2,
                nz * planeD + uz * u2 + vz * v2,
              );
              outUvs.push(u0, v0, u1, v1, u2, v2);
            }
          }
        }

        if (planeOverlapArea >= FLUSH_HATCH_MIN_OVERLAP_AREA) {
          totalArea += planeOverlapArea;
          flushPlanePairCount += 1;
        }
      }
    }
  }

  return {
    positions: new Float32Array(outPositions),
    uvs: new Float32Array(outUvs),
    triangleCount: outPositions.length / 9,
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
 * Picks a comfortable hatch stripe spacing in mm from the overlay's world span.
 */
export function flushHatchSpacing(positions: Float32Array): number {
  if (positions.length < 3) return 4;
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const span = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ);
  return Math.max(2, Math.min(10, span / 10));
}

/**
 * Collects visible surface meshes from a shape's Three.js object group (including grouped/bundled children).
 */
export function collectShapeSurfaceMeshes(object: THREE.Object3D): FlushHatchMeshInput[] {
  object.updateMatrixWorld(true);
  const meshes: FlushHatchMeshInput[] = [];
  object.traverse((child) => {
    if (child instanceof THREE.Mesh && child.userData.shapeSurface && child.visible && child.geometry) {
      meshes.push({ geometry: child.geometry, matrixWorld: child.matrixWorld });
    }
  });
  return meshes;
}

/**
 * Builds a single Three.js overlay Mesh for a FlushHatchResult, ready to sit above faces
 * (-3 polygonOffset) and behind edge lines and helper lines (renderOrder -1, depthWrite false).
 */
export function buildFlushHatchMesh(
  result: FlushHatchResult,
  clippingPlanes: THREE.Plane[] | null = null,
): THREE.Mesh | null {
  if (result.triangleCount === 0) return null;
  const spacing = flushHatchSpacing(result.positions);
  const scaledUvs = new Float32Array(result.uvs.length);
  const invSpacing = 1 / spacing;
  for (let i = 0; i < result.uvs.length; i += 1) {
    scaledUvs[i] = result.uvs[i] * invSpacing;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(result.positions, 3));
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
  mesh.name = "FlushHatchOverlay";
  mesh.renderOrder = -1;
  mesh.raycast = () => undefined;
  return mesh;
}
