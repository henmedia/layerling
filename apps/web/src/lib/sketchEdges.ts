import { EdgeTable } from "@/lib/edgeTable";
import { GridWelder } from "@/lib/gridWeld";
import type { SliceVertex } from "@/lib/sketchSlice";

/** A path with more pieces than this is thinned: a see-through view of a huge mesh must stay drawable. */
export const MAX_SEE_THROUGH_SEGMENTS = 30000;

/**
 * The edges of a body seen through, projected onto the sketch plane (#354): every edge where the surface
 * turns by more than `angleDegrees`, every edge on the outline of the body as seen from the plane's normal,
 * and every open edge. The vertices carry the plane's own coordinates (`x`, `z` along it, `h` above it); the
 * result is an SVG path of single lines in the same coordinates, the way the sketch is drawn.
 */
export function projectedEdgesPath(
  vertices: readonly SliceVertex[],
  faces: ReadonlyArray<readonly [number, number, number]>,
  angleDegrees = 30,
): string {
  // Weld by position first: the vertices of an imported mesh are often repeated for every triangle. The corners are
  // numbered on a grid of a thousandth as they come, and the edges kept in flat lists in the order they are first
  // met - as a text per corner and a text per edge in two Maps did, which took most of the time on a large body.
  const welder = new GridWelder(faces.length * 3);
  const place = (index: number) => {
    const vertex = vertices[index];
    return welder.id(Math.round(vertex.x * 1000), Math.round(vertex.h * 1000), Math.round(vertex.z * 1000));
  };
  const points: SliceVertex[] = [];
  const normals = new Float64Array(faces.length * 3);
  const hasNormal = new Uint8Array(faces.length);
  const table = new EdgeTable(faces.length * 3);
  /** The number of the edge at each place of the table, counted from one. */
  const edgeAt = new Int32Array(table.capacity);
  const edgeLow: number[] = [];
  const edgeHigh: number[] = [];
  const edgeFirst: number[] = [];
  const edgeSecond: number[] = [];
  const edgeMore: boolean[] = [];
  for (let face = 0; face < faces.length; face += 1) {
    const [ia, ib, ic] = faces[face];
    const a = vertices[ia];
    const b = vertices[ib];
    const c = vertices[ic];
    if (!a || !b || !c) continue;
    const idA = place(ia);
    const idB = place(ib);
    const idC = place(ic);
    if (points[idA] === undefined) points[idA] = a;
    if (points[idB] === undefined) points[idB] = b;
    if (points[idC] === undefined) points[idC] = c;
    const ux = b.x - a.x;
    const uh = b.h - a.h;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vh = c.h - a.h;
    const vz = c.z - a.z;
    let nx = uh * vz - uz * vh;
    let nh = uz * vx - ux * vz;
    let nz = ux * vh - uh * vx;
    const length = Math.hypot(nx, nh, nz);
    if (length < 1e-12 || idA === idB || idB === idC || idA === idC) continue;
    nx /= length;
    nh /= length;
    nz /= length;
    normals[face * 3] = nx;
    normals[face * 3 + 1] = nh;
    normals[face * 3 + 2] = nz;
    hasNormal[face] = 1;
    for (let corner = 0; corner < 3; corner += 1) {
      const from = corner === 0 ? idA : corner === 1 ? idB : idC;
      const to = corner === 0 ? idB : corner === 1 ? idC : idA;
      const slot = table.slot(from, to);
      const edge = edgeAt[slot] - 1;
      if (edge < 0) {
        edgeAt[slot] = edgeLow.length + 1;
        edgeLow.push(Math.min(from, to));
        edgeHigh.push(Math.max(from, to));
        edgeFirst.push(face);
        edgeSecond.push(-1);
        edgeMore.push(false);
      } else if (edgeSecond[edge] < 0) edgeSecond[edge] = face;
      else edgeMore[edge] = true;
    }
  }

  const collect = (limit: number) => {
    const cosLimit = Math.cos((limit * Math.PI) / 180);
    const pieces: Array<[number, number]> = [];
    for (let edge = 0; edge < edgeLow.length; edge += 1) {
      const first = edgeFirst[edge];
      const second = edgeSecond[edge];
      let keep = second < 0 || edgeMore[edge];
      if (!keep && hasNormal[first] && hasNormal[second]) {
        const dot = normals[first * 3] * normals[second * 3] + normals[first * 3 + 1] * normals[second * 3 + 1] + normals[first * 3 + 2] * normals[second * 3 + 2];
        // A turn sharper than the limit, or the outline of the body as seen from the plane: one side faces it, the other away.
        keep = dot < cosLimit || normals[first * 3 + 1] * normals[second * 3 + 1] < -1e-9;
      }
      if (keep) pieces.push([edgeLow[edge], edgeHigh[edge]]);
    }
    return pieces;
  };
  let pieces = collect(angleDegrees);
  if (pieces.length > MAX_SEE_THROUGH_SEGMENTS) pieces = collect(60);
  if (pieces.length > MAX_SEE_THROUGH_SEGMENTS) pieces = pieces.slice(0, MAX_SEE_THROUGH_SEGMENTS);
  const fixed = (value: number) => Number(value.toFixed(3));
  return pieces
    .map(([from, to]) => `M${fixed(points[from].x)} ${fixed(points[from].z)}L${fixed(points[to].x)} ${fixed(points[to].z)}`)
    .join("");
}
