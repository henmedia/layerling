import { weldFlatOnGrid } from "@/lib/gridWeld";

/**
 * Which triangles meet at each corner of a soup of triangles (nine numbers each), in flat lists: `cornerId[corner]` is
 * the number of the place a corner lies at, and the triangles at place `id` are `around[start[id]]` up to
 * `around[start[id + 1]]`, in the order of the triangles - a triangle with two corners at one place is listed twice,
 * as it was in the list a Map kept per place. Corners closer than `weld` are one place, exactly as a text of
 * `Math.round(value / weld)` for the three coordinates told them apart; only triangles `usable` says yes to are listed.
 *
 * The Map with a text per corner was rebuilt on every move of the pointer over a face and took a quarter of a second
 * for 200,000 triangles.
 */
export type CornerTriangles = { cornerId: Int32Array; start: Uint32Array; around: Uint32Array };

export function cornerTriangles(positions: ArrayLike<number>, triangleCount: number, weld: number, usable: (triangle: number) => boolean): CornerTriangles {
  const { ids, count } = weldFlatOnGrid(positions, weld);
  const start = new Uint32Array(count + 1);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    if (!usable(triangle)) continue;
    for (let corner = 0; corner < 3; corner += 1) start[ids[triangle * 3 + corner] + 1] += 1;
  }
  for (let id = 0; id < count; id += 1) start[id + 1] += start[id];
  const fill = start.slice(0, count);
  const around = new Uint32Array(start[count]);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    if (!usable(triangle)) continue;
    for (let corner = 0; corner < 3; corner += 1) around[fill[ids[triangle * 3 + corner]]++] = triangle;
  }
  return { cornerId: ids, start, around };
}
