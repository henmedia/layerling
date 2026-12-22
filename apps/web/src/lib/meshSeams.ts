/**
 * A mesh put together on shared corners and closed where its faces meet (closeSeams), and the check that it is
 * (meshIsClosed). Painting (paintMesh.ts) closes the mesh this way after every cut; the 3MF import (threemfImport.ts)
 * closes a body whose painted triangles the slicer split into smaller ones. Here on their own, so the import does not
 * load the whole of painting with them.
 */
import { DirectedEdgeTable } from "@/lib/edgeTable";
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

/**
 * The faces put together on shared corners: corners within `tolerance` are welded, faces that shrank to
 * a line dropped, and an edge that only one side has a corner on is split at it (see the top of
 * paintMesh.ts). `source` says for every face left which face it came from.
 */
export function closeSeams(positions: ArrayLike<number>, faces: ArrayLike<number>, tolerance = PAINT_WELD) {
  // Corners and faces in flat lists, the edges in a flat table and the loose corners looked up by x: a list per corner
  // and per face, a Set of edges and every loose corner held against every other took 0.4 s for 200,000 triangles.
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
  /** The corners of the open edges in the order they come, each once, and the same ones sorted by x. */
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
    // A corner without a place (not a number) is near nothing and stays out of the search.
    const byX = loose.filter((corner) => cx[corner] === cx[corner]).sort((left, right) => cx[left] - cx[right]);
    const xs = new Float64Array(byX.length);
    for (let index = 0; index < byX.length; index += 1) xs[index] = cx[byX[index]];
    return { loose, byX, xs };
  };
  /** The first place in `xs` that is not below `value`. */
  const firstNotBelow = (xs: Float64Array, value: number) => {
    let low = 0;
    let high = xs.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (xs[middle] < value) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  // Two corners the grid put either side of a line of it are welded by hand: they lie on open edges.
  let open = openEdges();
  if (open.length) {
    const { loose, byX, xs } = looseCorners(open);
    const merged = new Int32Array(cornerCount).fill(-1);
    let any = false;
    const reach = tolerance * 2;
    for (let i = 0; i < loose.length; i += 1) {
      const corner = loose[i];
      if (merged[corner] !== -1) continue;
      const px = cx[corner], py = cy[corner], pz = cz[corner];
      if (px !== px) continue;
      // A little wider than the reach, so the rounding of the bounds leaves no corner out; the test itself is as before.
      const slack = reach * 1e-6 + Math.abs(px) * 1e-12;
      for (let at = firstNotBelow(xs, px - reach - slack); at < byX.length && xs[at] <= px + reach + slack; at += 1) {
        const other = byX[at];
        if (rank[other] <= i || merged[other] !== -1) continue;
        if (Math.abs(px - cx[other]) <= reach && Math.abs(py - cy[other]) <= reach && Math.abs(pz - cz[other]) <= reach) {
          merged[other] = corner;
          any = true;
        }
      }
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
    const { loose, byX, xs } = looseCorners(open);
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
      if (lengthSq < 1e-24) continue;
      // Only the loose corners in the edge's box, a tolerance wider, can lie on it; taken in the order they came.
      const slack = tolerance * 1e-6 + (Math.abs(fx) + Math.abs(ax)) * 1e-12;
      const lowX = Math.min(fx, fx + ax) - tolerance - slack;
      const highX = Math.max(fx, fx + ax) + tolerance + slack;
      // Up and across the same: sorted by x alone, an edge along a long seam of split faces took in every loose corner
      // of the seam in its stretch of x, and a slicer's painted 3MF of 225,000 triangles took nine seconds here.
      const slackY = tolerance * 1e-6 + (Math.abs(fy) + Math.abs(ay)) * 1e-12;
      const lowY = Math.min(fy, fy + ay) - tolerance - slackY;
      const highY = Math.max(fy, fy + ay) + tolerance + slackY;
      const slackZ = tolerance * 1e-6 + (Math.abs(fz) + Math.abs(az)) * 1e-12;
      const lowZ = Math.min(fz, fz + az) - tolerance - slackZ;
      const highZ = Math.max(fz, fz + az) + tolerance + slackZ;
      near.length = 0;
      for (let index = firstNotBelow(xs, lowX); index < byX.length && xs[index] <= highX; index += 1) {
        const corner = byX[index];
        if (cy[corner] < lowY || cy[corner] > highY || cz[corner] < lowZ || cz[corner] > highZ) continue;
        near.push(rank[corner]);
      }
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
