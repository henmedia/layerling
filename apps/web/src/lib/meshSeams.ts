/**
 * A mesh put together on shared corners and closed where its faces meet (closeSeams), and the check that it is
 * (meshIsClosed). Painting (paintMesh.ts) closes the mesh this way after every cut; the 3MF import (threemfImport.ts)
 * closes a body whose painted triangles the slicer split into smaller ones. Here on their own, so the import does not
 * load the whole of painting with them.
 */
import { DirectedEdgeTable, sortedEdges } from "@/lib/edgeTable";
import { weldFlatOnGrid } from "@/lib/gridWeld";

/** Corners closer than this, in mm, are one corner when the two halves of a cut are put together. */
export const PAINT_WELD = 1e-4;

/** Whether every edge of the faces is used once each way: a closed mesh, turned consistently. */
export function meshIsClosed(faces: ReadonlyArray<ArrayLike<number>> | ArrayLike<number>, _vertexCount?: number) {
  const flat = flatFaces(faces);
  if (flat.length < 3) return false;
  // Each edge counted the way it runs, in a flat table: twice the same way is not closed, and so is one without its partner.
  const edges = new DirectedEdgeTable(flat.length);
  for (let index = 0; index + 2 < flat.length; index += 3) {
    const a = flat[index], b = flat[index + 1], c = flat[index + 2];
    if (a === b || b === c || c === a) return false;
    edges.slot(a, b);
    if (!edges.added) return false;
    edges.slot(b, c);
    if (!edges.added) return false;
    edges.slot(c, a);
    if (!edges.added) return false;
  }
  for (let index = 0; index + 2 < flat.length; index += 3) {
    for (let corner = 0; corner < 3; corner += 1) {
      const from = flat[index + corner];
      const to = flat[index + ((corner + 1) % 3)];
      if (edges.find(to, from) < 0) return false;
    }
  }
  return true;
}

function flatFaces(faces: ReadonlyArray<ArrayLike<number>> | ArrayLike<number>): ArrayLike<number> {
  const list = faces as ArrayLike<unknown>;
  if (list.length && typeof list[0] !== "number") return (faces as ReadonlyArray<ArrayLike<number>>).flatMap((face) => [face[0], face[1], face[2]]);
  return faces as ArrayLike<number>;
}

function hashCell(ix: number, iy: number, iz: number) {
  let hash = Math.imul((ix | 0) ^ ((ix / 4294967296) | 0), 0x9e3779b1);
  hash = Math.imul(hash ^ ((iy | 0) ^ ((iy / 4294967296) | 0)), 0x85ebca6b);
  hash = Math.imul(hash ^ ((iz | 0) ^ ((iz / 4294967296) | 0)), 0xc2b2ae35);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  return hash ^ (hash >>> 13);
}

/**
 * The faces put together on shared corners: corners within `tolerance` are welded, faces that shrank to
 * a line dropped, and an edge that only one side has a corner on is split at it (see the top of
 * paintMesh.ts). `source` says for every face left which face it came from.
 */
export function closeSeams(positions: ArrayLike<number>, faces: ArrayLike<number>, tolerance = PAINT_WELD) {
  // Corners and faces in flat lists, the edges in a flat table and the loose corners indexed in a 3D spatial grid
  // (with narrowest-axis sorted fallback for spanning edges): x-only sorting went quadratic when open edges lay in
  // one YZ plane (e.g. a flat vertical wall or raw triangle soup at x = 0).
  const welded = weldFlatOnGrid(positions, tolerance);
  const ids = welded.ids;
  const cornerCount = welded.count;
  const cx = new Float64Array(cornerCount);
  const cy = new Float64Array(cornerCount);
  const cz = new Float64Array(cornerCount);
  for (let corner = 0; corner < cornerCount; corner += 1) {
    const first = welded.first[corner] * 3;
    cx[corner] = positions[first];
    cy[corner] = positions[first + 1];
    cz[corner] = positions[first + 2];
  }
  // Three corners per face, one after the other.
  let triangles: number[] = [];
  let source: number[] = [];
  for (let face = 0; face * 3 < faces.length; face += 1) {
    const a = ids[faces[face * 3]];
    const b = ids[faces[face * 3 + 1]];
    const c = ids[faces[face * 3 + 2]];
    if (a === b || b === c || c === a) continue;
    triangles.push(a, b, c);
    source.push(face);
  }
  /** The edges without a partner running the other way, four numbers each: face, from, to, the face's third corner. */
  let openDuplicate = false;
  const openEdges = () => {
    openDuplicate = false;
    const sorted = sortedEdges(triangles, cornerCount);
    if (sorted) {
      const open: number[] = [];
      for (let at = 0; at < triangles.length; at += 1) {
        const from = triangles[at];
        const to = triangles[at % 3 === 2 ? at - 2 : at + 1];
        if (!openDuplicate && sorted.find(from, to) !== at) openDuplicate = true;
        if (sorted.find(to, from) < 0) open.push((at - (at % 3)) / 3, from, to, triangles[at % 3 === 0 ? at + 2 : at - 1]);
      }
      return open;
    }
    const edges = new DirectedEdgeTable(triangles.length);
    for (let at = 0; at < triangles.length; at += 3) {
      edges.slot(triangles[at], triangles[at + 1]);
      if (!edges.added) openDuplicate = true;
      edges.slot(triangles[at + 1], triangles[at + 2]);
      if (!edges.added) openDuplicate = true;
      edges.slot(triangles[at + 2], triangles[at]);
      if (!edges.added) openDuplicate = true;
    }
    const open: number[] = [];
    for (let at = 0; at < triangles.length; at += 3) {
      for (let corner = 0; corner < 3; corner += 1) {
        const from = triangles[at + corner];
        const to = triangles[at + ((corner + 1) % 3)];
        if (edges.find(to, from) < 0) open.push(at / 3, from, to, triangles[at + ((corner + 2) % 3)]);
      }
    }
    return open;
  };
  const rank = new Int32Array(cornerCount);
  /** The first place in `values` that is not below `value`. */
  const firstNotBelow = (values: Float64Array, value: number) => {
    let low = 0;
    let high = values.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (values[middle] < value) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  /** The first place in `values` strictly above `value`. */
  const firstAbove = (values: Float64Array, value: number) => {
    let low = 0;
    let high = values.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (values[middle] <= value) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  type SpatialGrid = {
    head: Int32Array;
    next: Int32Array;
    gx: Float64Array;
    gy: Float64Array;
    gz: Float64Array;
    mask: number;
    inv: number;
  };
  const buildGrid = (corners: number[], cell: number): SpatialGrid | null => {
    const n = corners.length;
    if (!n || !(cell > 0) || !Number.isFinite(cell)) return null;
    const inv = 1 / cell;
    if (!Number.isFinite(inv) || inv <= 0) return null;
    let cap = 16;
    while (cap < n * 2) cap <<= 1;
    const mask = cap - 1;
    const head = new Int32Array(cap).fill(-1);
    const next = new Int32Array(n);
    const gx = new Float64Array(n);
    const gy = new Float64Array(n);
    const gz = new Float64Array(n);
    for (let idx = 0; idx < n; idx += 1) {
      const corner = corners[idx];
      const ix = Math.floor(cx[corner] * inv) + 0;
      const iy = Math.floor(cy[corner] * inv) + 0;
      const iz = Math.floor(cz[corner] * inv) + 0;
      if (!Number.isFinite(ix) || !Number.isFinite(iy) || !Number.isFinite(iz)) return null;
      gx[idx] = ix;
      gy[idx] = iy;
      gz[idx] = iz;
      const slot = hashCell(ix, iy, iz) & mask;
      next[idx] = head[slot];
      head[slot] = idx;
    }
    return { head, next, gx, gy, gz, mask, inv };
  };
  type AxisSort = { order: Int32Array; values: Float64Array };
  const sortByCoord = (corners: number[], coords: Float64Array): AxisSort => {
    const sorted = corners.slice().sort((left, right) => coords[left] - coords[right]);
    const order = new Int32Array(sorted.length);
    const values = new Float64Array(sorted.length);
    for (let i = 0; i < sorted.length; i += 1) {
      order[i] = sorted[i];
      values[i] = coords[sorted[i]];
    }
    return { order, values };
  };
  /** The corners of the open edges in the order they come, each once, with finite corners and lazy 3-axis lookup. */
  const looseCorners = (open: number[]) => {
    rank.fill(-1);
    const loose: number[] = [];
    for (let at = 0; at < open.length; at += 4) {
      for (const corner of [open[at + 1], open[at + 2]]) {
        if (rank[corner] !== -1) continue;
        rank[corner] = loose.length;
        loose.push(corner);
      }
    }
    // Non-finite corners (NaN / Infinity) are near nothing and stay out of both grid and sorted searches.
    const finite: number[] = [];
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < loose.length; i += 1) {
      const corner = loose[i];
      const x = cx[corner], y = cy[corner], z = cz[corner];
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      finite.push(corner);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    let axes: { x: AxisSort; y: AxisSort; z: AxisSort } | null = null;
    const getAxes = () => (axes ??= {
      x: sortByCoord(finite, cx),
      y: sortByCoord(finite, cy),
      z: sortByCoord(finite, cz),
    });
    const scanBox = (lowX: number, highX: number, lowY: number, highY: number, lowZ: number, highZ: number, visit: (corner: number) => void) => {
      const { x, y, z } = getAxes();
      const x0 = firstNotBelow(x.values, lowX), x1 = firstAbove(x.values, highX);
      const y0 = firstNotBelow(y.values, lowY), y1 = firstAbove(y.values, highY);
      const z0 = firstNotBelow(z.values, lowZ), z1 = firstAbove(z.values, highZ);
      const nx = x1 - x0, ny = y1 - y0, nz = z1 - z0;
      if (nx <= ny && nx <= nz) {
        for (let i = x0; i < x1; i += 1) {
          const c = x.order[i];
          if (cy[c] >= lowY && cy[c] <= highY && cz[c] >= lowZ && cz[c] <= highZ) visit(c);
        }
      } else if (ny <= nz) {
        for (let i = y0; i < y1; i += 1) {
          const c = y.order[i];
          if (cx[c] >= lowX && cx[c] <= highX && cz[c] >= lowZ && cz[c] <= highZ) visit(c);
        }
      } else {
        for (let i = z0; i < z1; i += 1) {
          const c = z.order[i];
          if (cx[c] >= lowX && cx[c] <= highX && cy[c] >= lowY && cy[c] <= highY) visit(c);
        }
      }
    };
    return { loose, finite, minX, maxX, minY, maxY, minZ, maxZ, scanBox };
  };
  // Two corners the grid put either side of a line of it are welded by hand: they lie on open edges.
  let open = openEdges();
  if (open.length) {
    const { loose, finite, scanBox } = looseCorners(open);
    const merged = new Int32Array(cornerCount).fill(-1);
    let any = false;
    const reach = tolerance * 2;
    const grid = finite.length > 64 ? buildGrid(finite, Math.max(reach * 2, 1e-12)) : null;
    for (let i = 0; i < loose.length; i += 1) {
      const corner = loose[i];
      if (merged[corner] !== -1) continue;
      const px = cx[corner], py = cy[corner], pz = cz[corner];
      if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) continue;
      // A little wider than the reach, so the rounding of the bounds leaves no corner out; the test itself is as before.
      const slackX = reach * 1e-6 + Math.abs(px) * 1e-12;
      const slackY = reach * 1e-6 + Math.abs(py) * 1e-12;
      const slackZ = reach * 1e-6 + Math.abs(pz) * 1e-12;
      const lowX = px - reach - slackX, highX = px + reach + slackX;
      const lowY = py - reach - slackY, highY = py + reach + slackY;
      const lowZ = pz - reach - slackZ, highZ = pz + reach + slackZ;
      const tryMerge = (other: number) => {
        if (rank[other] <= i || merged[other] !== -1) return;
        if (Math.abs(px - cx[other]) <= reach && Math.abs(py - cy[other]) <= reach && Math.abs(pz - cz[other]) <= reach) {
          merged[other] = corner;
          any = true;
        }
      };
      let usedGrid = false;
      if (grid) {
        const loX = Math.floor(lowX * grid.inv), hiX = Math.floor(highX * grid.inv);
        const loY = Math.floor(lowY * grid.inv), hiY = Math.floor(highY * grid.inv);
        const loZ = Math.floor(lowZ * grid.inv), hiZ = Math.floor(highZ * grid.inv);
        if (hiX - loX <= 3 && hiY - loY <= 3 && hiZ - loZ <= 3 && loX <= hiX && loY <= hiY && loZ <= hiZ) {
          usedGrid = true;
          const { head, next, gx, gy, gz, mask } = grid;
          for (let ix = loX; ix <= hiX; ix += 1) {
            for (let iy = loY; iy <= hiY; iy += 1) {
              for (let iz = loZ; iz <= hiZ; iz += 1) {
                for (let idx = head[hashCell(ix, iy, iz) & mask]; idx !== -1; idx = next[idx]) {
                  if (gx[idx] === ix && gy[idx] === iy && gz[idx] === iz) tryMerge(finite[idx]);
                }
              }
            }
          }
        }
      }
      if (!usedGrid) scanBox(lowX, highX, lowY, highY, lowZ, highZ, tryMerge);
    }
    if (any) {
      const keptTriangles: number[] = [];
      const keptSource: number[] = [];
      for (let at = 0; at < triangles.length; at += 3) {
        const a = merged[triangles[at]] === -1 ? triangles[at] : merged[triangles[at]];
        const b = merged[triangles[at + 1]] === -1 ? triangles[at + 1] : merged[triangles[at + 1]];
        const c = merged[triangles[at + 2]] === -1 ? triangles[at + 2] : merged[triangles[at + 2]];
        if (a === b || b === c || c === a) continue;
        keptTriangles.push(a, b, c);
        keptSource.push(source[at / 3]);
      }
      triangles = keptTriangles;
      source = keptSource;
      open = openEdges();
    }
  }
  // A corner on one side's edge that the other side tidied away: the face along that edge is split at it.
  for (let pass = 0; pass < 8 && open.length; pass += 1) {
    const { loose, finite, minX, maxX, minY, maxY, minZ, maxZ, scanBox } = looseCorners(open);
    let grid: SpatialGrid | null = null;
    if (finite.length > 64) {
      const spans = [maxX - minX, maxY - minY, maxZ - minZ].filter((s) => Number.isFinite(s) && s > tolerance * 4);
      let cell = Math.max(tolerance * 4, 1e-6);
      if (spans.length === 3) cell = Math.max(cell, Math.cbrt((spans[0] * spans[1] * spans[2]) / finite.length));
      else if (spans.length === 2) cell = Math.max(cell, Math.sqrt((spans[0] * spans[1]) / finite.length));
      else if (spans.length === 1) cell = Math.max(cell, spans[0] / finite.length);
      grid = buildGrid(finite, cell);
    }
    const replaced = new Map<number, number[]>();
    const near: number[] = [];
    for (let at = 0; at < open.length; at += 4) {
      const face = open[at];
      if (replaced.has(face)) continue;
      const edgeFrom = open[at + 1];
      const edgeTo = open[at + 2];
      const fx = cx[edgeFrom], fy = cy[edgeFrom], fz = cz[edgeFrom];
      const ax = cx[edgeTo] - fx, ay = cy[edgeTo] - fy, az = cz[edgeTo] - fz;
      const lengthSq = ax ** 2 + ay ** 2 + az ** 2;
      if (!Number.isFinite(lengthSq) || lengthSq < 1e-24) continue;
      // Only the loose corners in the edge's box, a tolerance wider, can lie on it; taken in the order they came.
      const slack = tolerance * 1e-6 + (Math.abs(fx) + Math.abs(ax)) * 1e-12;
      const lowX = Math.min(fx, fx + ax) - tolerance - slack;
      const highX = Math.max(fx, fx + ax) + tolerance + slack;
      const slackY = tolerance * 1e-6 + (Math.abs(fy) + Math.abs(ay)) * 1e-12;
      const lowY = Math.min(fy, fy + ay) - tolerance - slackY;
      const highY = Math.max(fy, fy + ay) + tolerance + slackY;
      const slackZ = tolerance * 1e-6 + (Math.abs(fz) + Math.abs(az)) * 1e-12;
      const lowZ = Math.min(fz, fz + az) - tolerance - slackZ;
      const highZ = Math.max(fz, fz + az) + tolerance + slackZ;
      near.length = 0;
      let usedGrid = false;
      if (grid) {
        const loX = Math.floor(lowX * grid.inv), hiX = Math.floor(highX * grid.inv);
        const loY = Math.floor(lowY * grid.inv), hiY = Math.floor(highY * grid.inv);
        const loZ = Math.floor(lowZ * grid.inv), hiZ = Math.floor(highZ * grid.inv);
        const dx = hiX - loX + 1, dy = hiY - loY + 1, dz = hiZ - loZ + 1;
        if (dx >= 1 && dy >= 1 && dz >= 1 && dx <= 64 && dy <= 64 && dz <= 64 && dx * dy * dz <= 64) {
          usedGrid = true;
          const { head, next, gx, gy, gz, mask } = grid;
          for (let ix = loX; ix <= hiX; ix += 1) {
            for (let iy = loY; iy <= hiY; iy += 1) {
              for (let iz = loZ; iz <= hiZ; iz += 1) {
                for (let idx = head[hashCell(ix, iy, iz) & mask]; idx !== -1; idx = next[idx]) {
                  if (gx[idx] !== ix || gy[idx] !== iy || gz[idx] !== iz) continue;
                  const corner = finite[idx];
                  if (cx[corner] < lowX || cx[corner] > highX || cy[corner] < lowY || cy[corner] > highY || cz[corner] < lowZ || cz[corner] > highZ) continue;
                  near.push(rank[corner]);
                }
              }
            }
          }
        }
      }
      if (!usedGrid) scanBox(lowX, highX, lowY, highY, lowZ, highZ, (corner) => near.push(rank[corner]));
      near.sort((left, right) => left - right);
      const other = open[at + 3];
      const between: Array<[number, number]> = [];
      for (const place of near) {
        const corner = loose[place];
        if (corner === edgeFrom || corner === edgeTo || corner === other) continue;
        const t = ((cx[corner] - fx) * ax + (cy[corner] - fy) * ay + (cz[corner] - fz) * az) / lengthSq;
        if (t <= 1e-9 || t >= 1 - 1e-9) continue;
        const off = Math.hypot(fx + ax * t - cx[corner], fy + ay * t - cy[corner], fz + az * t - cz[corner]);
        if (off <= tolerance) between.push([t, corner]);
      }
      if (!between.length) continue;
      between.sort((left, right) => left[0] - right[0]);
      const pieces: number[] = [];
      let before = edgeFrom;
      for (const [, corner] of between) {
        pieces.push(before, corner, other);
        before = corner;
      }
      pieces.push(before, edgeTo, other);
      replaced.set(face, pieces);
    }
    if (!replaced.size) break;
    const nextTriangles: number[] = [];
    const nextSource: number[] = [];
    for (let at = 0; at < triangles.length; at += 3) {
      const pieces = replaced.get(at / 3);
      if (!pieces) {
        nextTriangles.push(triangles[at], triangles[at + 1], triangles[at + 2]);
        nextSource.push(source[at / 3]);
        continue;
      }
      for (let piece = 0; piece < pieces.length; piece += 3) {
        nextTriangles.push(pieces[piece], pieces[piece + 1], pieces[piece + 2]);
        nextSource.push(source[at / 3]);
      }
    }
    triangles = nextTriangles;
    source = nextSource;
    open = openEdges();
  }
  // Only the corners still used are kept.
  const used = new Int32Array(cornerCount).fill(-1);
  let usedCount = 0;
  const kept: number[] = [];
  const outFaces: number[] = [];
  for (const corner of triangles) {
    let index = used[corner];
    if (index === -1) {
      index = usedCount;
      usedCount += 1;
      used[corner] = index;
      kept.push(cx[corner], cy[corner], cz[corner]);
    }
    outFaces.push(index);
  }
  return { positions: kept, faces: outFaces, source, closed: triangles.length >= 3 && open.length === 0 && !openDuplicate };
}
