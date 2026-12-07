import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { windowFrameLayout, type WindowFrameFields } from "@/lib/windowFrameLayout";

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * The frame as a closed body standing on y = 0, centred in x and z. It is built on the grid the openings' edges make,
 * so every cell is either solid or open and the faces meet at shared corners: a closed shell without gaps.
 */
export function createWindowFrameGeometry(options: WindowFrameFields & { width: number; depth: number; height: number }): THREE.BufferGeometry {
  const layout = windowFrameLayout(options.width, options.depth, options);
  const height = Math.max(0.001, finite(options.height) ? options.height : 0);
  const hw = layout.width / 2;
  const hd = layout.depth / 2;
  const xs = [-hw, hw];
  const zs = [-hd, hd];
  for (const opening of layout.openings) {
    xs.push(opening.x0, opening.x1);
    zs.push(opening.z0, opening.z1);
  }
  const lines = (values: number[]) => [...new Set(values.map((value) => Math.round(value * 1e6) / 1e6))].sort((a, b) => a - b);
  const gx = lines(xs);
  const gz = lines(zs);
  const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < gx.length - 1 && j < gz.length - 1;
  const open = new Set<string>();
  for (let i = 0; i < gx.length - 1; i += 1) {
    for (let j = 0; j < gz.length - 1; j += 1) {
      const cx = (gx[i] + gx[i + 1]) / 2;
      const cz = (gz[j] + gz[j + 1]) / 2;
      if (layout.openings.some((o) => cx > o.x0 && cx < o.x1 && cz > o.z0 && cz < o.z1)) open.add(`${i},${j}`);
    }
  }
  const solid = (i: number, j: number) => inside(i, j) && !open.has(`${i},${j}`);
  const positions: number[] = [];
  const triangle = (a: number[], b: number[], c: number[]) => positions.push(...a, ...b, ...c);
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    triangle(a, b, c);
    triangle(a, c, d);
  };
  for (let i = 0; i < gx.length - 1; i += 1) {
    for (let j = 0; j < gz.length - 1; j += 1) {
      if (!solid(i, j)) continue;
      const [x0, x1, z0, z1] = [gx[i], gx[i + 1], gz[j], gz[j + 1]];
      // Top facing +y and bottom facing -y.
      quad([x0, height, z0], [x0, height, z1], [x1, height, z1], [x1, height, z0]);
      quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]);
      // A wall wherever the neighbouring cell is open or outside, facing it.
      if (!solid(i - 1, j)) quad([x0, 0, z0], [x0, 0, z1], [x0, height, z1], [x0, height, z0]);
      if (!solid(i + 1, j)) quad([x1, 0, z0], [x1, height, z0], [x1, height, z1], [x1, 0, z1]);
      if (!solid(i, j - 1)) quad([x0, 0, z0], [x0, height, z0], [x1, height, z0], [x1, 0, z0]);
      if (!solid(i, j + 1)) quad([x0, 0, z1], [x1, 0, z1], [x1, height, z1], [x0, height, z1]);
    }
  }
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
