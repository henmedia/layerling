import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";

export type Vec3 = [number, number, number];
export type SurfaceTextureResult = { vertices: Float32Array | Float64Array; indices: Uint32Array };

/** A closed box standing on the plate, inside frame (y up), faces wound outward. */
export function box(w: number, h: number, d: number): number[] {
  const [x0, x1, y0, y1, z0, z1] = [-w / 2, w / 2, 0, h, -d / 2, d / 2];
  const p: Vec3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  const faces = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [3, 2, 6], [3, 6, 7], [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2]];
  return faces.flatMap((face) => face.flatMap((i) => p[i]));
}

/**
 * A closed cylinder standing on the plate, inside frame: top and bottom a fan round a point in the middle, or (`strips`)
 * long strips across as CAD gives them.
 */
export function cylinder(radius: number, height: number, segments = 96, strips = false): number[] {
  const out: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3) => out.push(...a, ...b, ...c);
  const at = (k: number, y: number): Vec3 => {
    const a = (2 * Math.PI * k) / segments;
    return [radius * Math.cos(a), y, radius * Math.sin(a)];
  };
  for (let k = 0; k < segments; k += 1) {
    tri(at(k, 0), at(k, height), at(k + 1, height));
    tri(at(k, 0), at(k + 1, height), at(k + 1, 0));
    if (strips) continue;
    tri([0, height, 0], at(k + 1, height), at(k, height));
    tri([0, 0, 0], at(k, 0), at(k + 1, 0));
  }
  if (strips) {
    // Zigzag between the two halves of the rim: every strip reaches across.
    let lo = 0, hi = segments - 1;
    for (let turn = true; hi - lo > 1; turn = !turn) {
      const [a, b, c] = turn ? [lo, lo + 1, hi] : [lo, hi - 1, hi];
      tri(at(a, height), at(c, height), at(b, height));
      tri(at(a, 0), at(b, 0), at(c, 0));
      if (turn) lo += 1;
      else hi -= 1;
    }
  }
  return out;
}

/**
 * A body turned about the y axis from a profile of [radius, y] points, bottom middle to top middle, inside frame, faces
 * wound outward.
 */
export function revolve(profile: Array<[number, number]>, segments = 96): number[] {
  const out: number[] = [];
  const at = (k: number, [r, y]: [number, number]): Vec3 => {
    const a = (2 * Math.PI * k) / segments;
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  for (let j = 0; j + 1 < profile.length; j += 1) {
    const p = profile[j], q = profile[j + 1];
    for (let k = 0; k < segments; k += 1) {
      if (p[0] > 0) out.push(...at(k, p), ...at(k, q), ...at(k + 1, p));
      if (q[0] > 0) out.push(...at(k + 1, p), ...at(k, q), ...at(k + 1, q));
    }
  }
  return out;
}

/** A cylinder of radius 30 and 80 high with its top and bottom rims rounded by `fillet`, each round in eight steps. */
export function filletedCylinder(fillet: number) {
  const arc = (cx: number, cy: number, from: number) =>
    Array.from({ length: 9 }, (_, k): [number, number] => {
      const a = from + (k * Math.PI) / 16;
      return [cx + fillet * Math.cos(a), cy + fillet * Math.sin(a)];
    });
  return revolve([[0, 0], ...arc(30 - fillet, fillet, -Math.PI / 2), ...arc(30 - fillet, 80 - fillet, 0), [0, 80]]);
}

/** The points the triangles use (moving and merging leave others behind). */
export function usedPoints(result: SurfaceTextureResult) {
  const used = new Set<number>(result.indices);
  return [...used].map((i): Vec3 => [result.vertices[i * 3], result.vertices[i * 3 + 1], result.vertices[i * 3 + 2]]);
}

export function closed(result: SurfaceTextureResult) {
  return surfaceMeshReport(result.indices, result.vertices.length / 3);
}

/** How many points of a 40 mm box moved off each face (in or out), counted away from the edges. */
export function boxMoves(result: SurfaceTextureResult) {
  const moved = { top: 0, bottom: 0, front: 0, back: 0, left: 0, right: 0 };
  const off = (a: number, plane: number) => (Math.abs(a - plane) > 1e-6 ? 1 : 0);
  // Away from the edges, so a point is plainly on one face.
  const inner = (a: number) => Math.abs(a) < 17;
  const middle = (y: number) => y > 3 && y < 37;
  for (const [x, y, z] of usedPoints(result)) {
    if (inner(x) && inner(z) && y > 37) moved.top += off(y, 40);
    else if (inner(x) && inner(z) && y < 3) moved.bottom += off(y, 0);
    else if (inner(x) && middle(y) && z > 17) moved.front += off(z, 20);
    else if (inner(x) && middle(y) && z < -17) moved.back += off(z, -20);
    else if (inner(z) && middle(y) && x > 17) moved.right += off(x, 20);
    else if (inner(z) && middle(y) && x < -17) moved.left += off(x, -20);
  }
  return moved;
}
