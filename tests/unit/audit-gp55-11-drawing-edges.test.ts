import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { projectDrawingMeshes, type DrawingMesh, type DrawingPoint3, type DrawingProjection } from "@/lib/drawingProjection";

/*
 * Which lines of a drawing are solid and which dashed, against the answer worked out by hand.
 */

function meshOf(geometry: THREE.BufferGeometry): DrawingMesh {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const vertices: DrawingPoint3[] = [];
  const faces: DrawingPoint3[] = [];
  for (let index = 0; index < position.count; index += 1) vertices.push([position.getX(index), position.getY(index), position.getZ(index)]);
  for (let index = 0; index < position.count; index += 3) faces.push([index, index + 1, index + 2]);
  return { vertices, faces };
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  meshOf(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));

/** The lines through (x, y) of the front view, given in the body's own millimetres. */
function linesAt(projection: DrawingProjection, x: number, y: number) {
  const px = x - projection.center[0];
  const py = projection.center[1] - y;
  return projection.lines.filter(({ a, b }) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py) < 0.01;
  });
}

describe("visible and hidden edges of a drawing", () => {
  it("dashes the covered end of a long edge, where a narrow block stands in front of it", () => {
    for (const precise of [false, true]) for (const [from, to] of [[0, 15], [85, 100], [2, 12], [41, 49]]) {
      // A rail 100 mm long and 20 mm high, and a block in front of it that is higher than the rail.
      const view = projectDrawingMeshes([box(0, 100, 0, 20, 0, 10), box(from, to, 0, 30, 10, 20)], [0, 0, 0], precise);
      const inside = [from + 0.5, (from + to) / 2, to - 0.5];
      for (const x of inside) expect(new Set(linesAt(view, x, 20).map((line) => line.hidden)), `behind the block at ${x}`).toEqual(new Set([true]));
      for (const x of [from - 0.5, to + 0.5].filter((at) => at > 0 && at < 100)) expect(linesAt(view, x, 20).some((line) => !line.hidden), `beside the block at ${x}`).toBe(true);
    }
  });

  it("keeps the outline of a box solid when its sides are seen almost edge-on", () => {
    for (const precise of [false, true]) for (const size of [20, 100, 200]) for (let step = 1; step <= 20; step += 1) {
      const tilt = (step * 0.05 * Math.PI) / 180;
      const geometry = new THREE.BoxGeometry(size, size, size).toNonIndexed()
        .applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt * 0.7, tilt, 0.3)))
        .translate(37.3, 18.65, 0);
      const view = projectDrawingMeshes([meshOf(geometry)], [0, 0, 0], precise);
      const points = view.lines.flatMap(({ a, b }) => [a, b]);
      // The outline of a box is the hull of its corners: a hidden edge must have corners on both hands.
      for (const { a, b } of view.lines.filter((line) => line.hidden)) {
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const beside = points.map(([x, y]) => ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / length);
        expect(Math.min(...beside), `size ${size}, tilt ${step * 0.05}`).toBeLessThan(-1e-5);
        expect(Math.max(...beside), `size ${size}, tilt ${step * 0.05}`).toBeGreaterThan(1e-5);
      }
    }
  });
});
