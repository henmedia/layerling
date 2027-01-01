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

  it("finds every part in front of a bar that is short in the view, not only the one at its end", () => {
    // Two small blocks far out make the view a metre wide; the bar is 40 mm long, 0..3 and 16..24 of it are covered.
    const far = [box(-500, -499, 0, 1, 0, 1), box(500, 501, 0, 1, 0, 1)];
    for (const precise of [false, true]) {
      const view = projectDrawingMeshes([...far, box(0, 40, 0, 10, 0, 10), box(-1, 3, -1, 12, 20, 25), box(16, 24, -1, 12, 20, 25)], [0, 0, 0], precise);
      const solid = (x: number) => linesAt(view, x, 10).some((line) => !line.hidden);
      expect([1, 2.9, 3.1, 10, 15.9, 16.1, 20, 23.9, 24.1, 39].map(solid), `precise ${precise}`).toEqual([false, false, true, true, true, false, false, false, true, true]);
    }
  });

  it("finds a narrow part in front of an edge and cuts the edge where the part begins and ends", () => {
    for (const precise of [false, true]) {
      const view = projectDrawingMeshes([box(0, 100, 0, 20, 0, 10), box(61.3, 61.8, 0, 30, 10, 20)], [0, 0, 0], precise);
      const solid = (x: number) => linesAt(view, x, 20).some((line) => !line.hidden);
      expect([61.28, 61.32, 61.78, 61.82].map(solid), `precise ${precise}`).toEqual([true, false, false, true]);
    }
  });

  it("keeps what a very thin leaning wall covers hidden, however large the scene is", () => {
    const wall = meshOf(new THREE.BoxGeometry(100, 100, 0.0005).toNonIndexed().applyMatrix4(new THREE.Matrix4().makeRotationX((88 * Math.PI) / 180)));
    const corners = [box(-5000, -4999, -5000, -4999, 0, 1), box(4999, 5000, 4999, 5000, 0, 1)];
    expect(projectDrawingMeshes([...corners, wall], [0, 0, 0]).lines.filter((line) => line.hidden).length).toBeGreaterThan(0);
  });

  it("gives a wall seen along itself to the topmost body, whichever way the bodies are turned", () => {
    for (const precise of [false, true]) for (let step = 0; step < 40; step += 1) {
      // Seen from above: two boxes with the same walls, one 20 mm over the other.
      const turn = new THREE.Matrix4().makeRotationY(0.1 + step * 0.157).setPosition(step * 3.7 - 60, 0, 50 - step * 2.9);
      const body = (y: number) => {
        const { vertices, faces } = box(-10, 10, y, y + 10, -6, 6);
        return { vertices: vertices.map((corner) => new THREE.Vector3(...corner).applyMatrix4(turn).toArray()), faces };
      };
      const view = projectDrawingMeshes([body(30), body(0)], [90, 0, 0], precise);
      const solid = (source: number) => view.lines.filter((line) => !line.hidden && line.source === source).reduce((sum, { a, b }) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
      expect(solid(0), `turn ${step}, precise ${precise}`).toBeCloseTo(64, 3);
      expect(solid(1), `turn ${step}, precise ${precise}`).toBe(0);
    }
  });

  it("cuts an edge where it runs into a body it passes through", () => {
    for (const precise of [false, true]) {
      // The bar leans towards the viewer and goes into the block at x = 50; no edge of either crosses there.
      const lean = new THREE.Matrix4().makeRotationY(Math.PI / 4);
      const bar = { ...box(-40, 40, -2, 2, -2, 2) };
      const leaning = { faces: bar.faces, vertices: bar.vertices.map((corner) => new THREE.Vector3(...corner).applyMatrix4(lean).toArray()) };
      const view = projectDrawingMeshes([leaning, box(-60, 60, -30, 30, -20, 0)], [0, 0, 0], precise);
      // Its front upper edge runs through (x, 2, z) with z = 2 * sqrt(2) - x: out of the block's front face at x = 2.828.
      const out = 2 * Math.SQRT2;
      const solid = (x: number) => linesAt(view, x, 2).some((line) => !line.hidden);
      expect([out - 0.1, out + 0.1].map(solid), `precise ${precise}`).toEqual([true, false]);
    }
  });

  it("keeps the edge of a ramp solid where it rises above a level edge beside it", () => {
    const ramp = (x0: number, x1: number, y0: number, y1: number, left: number, right: number): DrawingMesh => {
      const mesh = box(x0, x1, y0, y1, 0, 1);
      return { ...mesh, vertices: mesh.vertices.map(([x, y, z]): DrawingPoint3 => [x, y, z < 0.5 ? -5 : left + ((right - left) * (x - x0)) / (x1 - x0)]) };
    };
    for (const precise of [false, true]) for (const [from, to] of [[0, 100], [10, 90]]) {
      // The ramp climbs from 0 to 30 mm, the block beside it is 20 mm high: they are level at two thirds of the way.
      for (const beside of [ramp(from, to, 0, 10, 20, 20), ramp(from, to, 0, 10, 20.0001, 19.9999)]) {
        const view = projectDrawingMeshes([ramp(0, 100, -10, 0, 0, 30), beside], [0, 0, 0], precise);
        const solid = (x: number, source: number) => linesAt(view, x, 0).some((line) => line.source === source && !line.hidden);
        for (const x of [70, 80, 88]) expect([solid(x, 0), solid(x, 1)], `${from}-${to} at ${x}`).toEqual([true, false]);
        for (const x of [15, 40, 63]) expect([solid(x, 0), solid(x, 1)], `${from}-${to} at ${x}`).toEqual([false, true]);
      }
    }
  });
});
