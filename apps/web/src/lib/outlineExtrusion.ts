import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";

export type OutlinePoint = { x: number; y: number };

/**
 * A closed, watertight body from an outline seen from above, raised from 0 to `height`: the first loop
 * is the outline (x along the width, y along the depth), any further loops are holes through it.
 */
export function extrudeOutlineGeometry(loops: OutlinePoint[][], height: number): THREE.BufferGeometry {
  const safeHeight = Number.isFinite(height) ? Math.max(0.01, height) : 0.01;
  // THREE.ShapeUtils.triangulateShape strips a closing duplicate point in place; mirror that here so `all` and side
  // walls stay indexed in lockstep with the triangulation when a loop repeats its start point at the end.
  const openLoops = loops.map((loop) =>
    loop.length > 2 && loop[loop.length - 1].x === loop[0].x && loop[loop.length - 1].y === loop[0].y
      ? loop.slice(0, -1)
      : loop,
  );
  const all = openLoops.flat();
  const count = all.length;
  const positions: number[] = [];
  all.forEach((p) => positions.push(p.x, 0, p.y));
  all.forEach((p) => positions.push(p.x, safeHeight, p.y));
  const indices: number[] = [];

  const contour = openLoops[0].map((p) => new THREE.Vector2(p.x, p.y));
  const holes = openLoops.slice(1).map((loop) => loop.map((p) => new THREE.Vector2(p.x, p.y)));
  const triangles = THREE.ShapeUtils.triangulateShape(contour, holes);
  const crossOf = ([a, b, c]: number[]) => (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[b].y - all[a].y) * (all[c].x - all[a].x);
  // The triangulation winds all its triangles the same way. Decide that once from the total (twice the area) and not
  // per triangle: a sliver along a straight edge has a cross of about zero, and a rounding error flipped it, which left
  // open and doubled edges in the cap.
  const counterClockwise = triangles.reduce((sum, triangle) => sum + crossOf(triangle), 0) > 0;
  triangles.forEach(([a, b, c]) => {
    if (counterClockwise) {
      indices.push(a, b, c);
      indices.push(count + a, count + c, count + b);
    } else {
      indices.push(a, c, b);
      indices.push(count + a, count + b, count + c);
    }
  });

  let offset = 0;
  openLoops.forEach((loop, loopIndex) => {
    const n = loop.length;
    const clockwise = THREE.ShapeUtils.isClockWise(loop.map((p) => new THREE.Vector2(p.x, p.y)));
    // A hole's wall faces into the hole: the other way round from an outline turning the same way.
    const asOutline = loopIndex === 0 ? clockwise : !clockwise;
    for (let i = 0; i < n; i += 1) {
      const b0 = offset + i;
      const b1 = offset + ((i + 1) % n);
      const t0 = count + b0;
      const t1 = count + b1;
      if (asOutline) {
        indices.push(b0, b1, t1, b0, t1, t0);
      } else {
        indices.push(b0, t1, b1, b0, t0, t1);
      }
    }
    offset += n;
  });

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
