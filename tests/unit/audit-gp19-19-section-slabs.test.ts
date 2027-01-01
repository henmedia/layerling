import { describe, expect, it } from "vitest";
import { projectSectionPoint, sliceMeshContours, tidyLoop, loopArea, type SectionLoop, type SectionMesh } from "@/lib/sectionSvg";
import { weldOnGrid } from "@/lib/gridWeld";
import type { SectionPlaneAxis } from "@/lib/sectionView";

function makeSphere(lat: number, lon: number, radius = 30): SectionMesh {
  const vertices: [number, number, number][] = [];
  for (let i = 0; i <= lat; i++) {
    const theta = (i * Math.PI) / lat;
    for (let j = 0; j <= lon; j++) {
      const phi = (j * 2 * Math.PI) / lon;
      vertices.push([
        radius * Math.sin(theta) * Math.cos(phi),
        radius * Math.cos(theta) + radius,
        radius * Math.sin(theta) * Math.sin(phi),
      ]);
    }
  }
  const faces: [number, number, number][] = [];
  const stride = lon + 1;
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = a + 1;
      const d = b + 1;
      faces.push([a, b, c], [b, d, c]);
    }
  }
  return { vertices, faces };
}

/** Reference linear-scan slicer (pre-slab algorithm) for exact bit-for-bit comparison. */
function referenceSliceMeshContours(mesh: SectionMesh, axis: SectionPlaneAxis, offset: number): SectionLoop[] {
  const component = axis === "x" ? 0 : axis === "y" ? 1 : 2;
  const welded = weldOnGrid(mesh.vertices, 1e-5);
  const positions = welded.first.map((idx) => mesh.vertices[idx]);
  const remap = welded.ids;
  const indices: number[] = [];
  for (const face of mesh.faces) {
    const a = remap[face[0]], b = remap[face[1]], c = remap[face[2]];
    if (a === undefined || b === undefined || c === undefined || a === b || b === c || c === a) continue;
    indices.push(a, b, c);
  }
  const above = new Uint8Array(positions.length);
  // A corner on the plane to rounding counts as on it (gp55-11).
  for (let i = 0; i < positions.length; i++) above[i] = positions[i][component] >= offset - 5e-5 ? 1 : 0;
  const crossing = new Map<string, readonly [number, number, number]>();
  const edgeKey = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const crossingPoint = (a: number, b: number) => {
    const key = edgeKey(a, b);
    let point = crossing.get(key);
    if (!point) {
      const [from, to] = a < b ? [a, b] : [b, a];
      const p = positions[from];
      const q = positions[to];
      const d = p[component] - offset;
      const t = Math.min(1, Math.max(0, d / (d - (q[component] - offset))));
      point = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      crossing.set(key, point);
    }
    return key;
  };
  const nextByStart = new Map<string, string[]>();
  const pieces: Array<{ from: string; to: string }> = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const aboveA = above[a], aboveB = above[b], aboveC = above[c];
    if (aboveA === aboveB && aboveB === aboveC) continue;
    const lone = aboveB === aboveC ? a : aboveC === aboveA ? b : c;
    const prev = lone === a ? c : lone === b ? a : b;
    const next = lone === a ? b : lone === b ? c : a;
    const entering = above[lone] !== 0;
    const up = crossingPoint(lone, entering ? prev : next);
    const down = crossingPoint(lone, entering ? next : prev);
    pieces.push({ from: up, to: down });
    const list = nextByStart.get(up);
    if (list) list.push(down);
    else nextByStart.set(up, [down]);
  }
  const loops: SectionLoop[] = [];
  const used = new Set<string>();
  const pieceKey = (from: string, to: string) => `${from}>${to}`;
  const takeNext = (from: string) => {
    const options = nextByStart.get(from);
    const to = options?.find((candidate) => !used.has(pieceKey(from, candidate)));
    if (to === undefined) return null;
    used.add(pieceKey(from, to));
    return to;
  };
  for (const piece of pieces) {
    if (used.has(pieceKey(piece.from, piece.to))) continue;
    used.add(pieceKey(piece.from, piece.to));
    const keys = [piece.from, piece.to];
    let closed = false;
    for (;;) {
      const tail = keys[keys.length - 1];
      if (tail === keys[0]) {
        keys.pop();
        closed = true;
        break;
      }
      const to = takeNext(tail);
      if (to === null) break;
      keys.push(to);
    }
    const points = keys.map((key) => projectSectionPoint(crossing.get(key)!, axis));
    const tidy = tidyLoop(points, closed);
    if (closed ? tidy.length >= 3 && Math.abs(loopArea(tidy)) > 1e-6 : tidy.length >= 2) {
      loops.push({ points: tidy, closed });
    }
  }
  return loops;
}

describe("Audit gp19-19: sectionSvg slab index matches linear scan bit-for-bit", () => {
  it("produces identical contours across all axes, boundaries, and exact vertex planes on a large mesh", () => {
    // 64 x 64 x 2 = 8,192 triangles (above SLAB_MIN_TRIANGLES = 4096)
    const mesh = makeSphere(64, 64, 30);
    const axes: SectionPlaneAxis[] = ["x", "y", "z"];
    for (const axis of axes) {
      const comp = axis === "x" ? 0 : axis === "y" ? 1 : 2;
      let min = Infinity;
      let max = -Infinity;
      for (const v of mesh.vertices) {
        if (v[comp] < min) min = v[comp];
        if (v[comp] > max) max = v[comp];
      }
      // Include outside, exact boundaries, exact vertex heights, and interior slices
      const offsets = [
        min - 5,
        min,
        min + 1e-6,
        mesh.vertices[100][comp],
        mesh.vertices[1000][comp],
        (min + max) / 2,
        max - 1e-6,
        max,
        max + 5,
      ];
      for (let k = 1; k <= 10; k++) {
        offsets.push(min + ((max - min) * k) / 11);
      }
      for (const offset of offsets) {
        expect(sliceMeshContours(mesh, axis, offset)).toEqual(referenceSliceMeshContours(mesh, axis, offset));
      }
    }
  });
});
