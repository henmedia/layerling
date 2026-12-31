import * as THREE from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { clearPaintedMeshCache, paintedBodyMesh, paintFillArea, paintStrokeAt } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * How long the paint tool's fill needs to light up its area under the pointer (paintFillArea): the first time on a body,
 * at a move within the area, into another one, at another angle, and after a click painted it. The body is a bumpy ball
 * as a downloaded figure is one: no flat side, at a small angle many areas, at a large one a single area.
 */
function bumpyBall(triangles: number): WorkplaneShape {
  const rings = Math.round(Math.sqrt(triangles / 4));
  const geometry = new THREE.SphereGeometry(40, rings * 2, rings).toNonIndexed();
  const positions = Array.from(geometry.getAttribute("position").array);
  const point = new THREE.Vector3();
  for (let at = 0; at < positions.length; at += 3) {
    point.fromArray(positions, at);
    // Eight ridges round the ball, sharp in their valleys.
    const turn = Math.atan2(point.z, point.x);
    point.multiplyScalar(1 + 0.12 * Math.abs(Math.sin(turn * 4)));
    point.y += 40;
    positions.splice(at, 3, point.x, point.y, point.z);
  }
  geometry.dispose();
  return {
    id: "ball", name: "Ball", kind: "mesh", color: "#1c7ed6", x: 0, z: 0, elevation: 0, rotation: 0,
    size: 90, width: 90, depth: 90, height: 80,
    importedMesh: { positions, normals: [], triangleCount: positions.length / 9, baseWidth: 90, baseDepth: 90, baseHeight: 80, sourceFormat: "stl", sourceName: "ball.stl" },
  } as unknown as WorkplaneShape;
}

/** Where a ray from outside at this turn round the body, 40 mm up, meets it, and which way it faces there. */
function at(shape: WorkplaneShape, degrees: number) {
  const turn = THREE.MathUtils.degToRad(degrees);
  const radius = 40 * (1 + 0.12 * Math.abs(Math.sin(turn * 4)));
  const normal = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
  return { point: normal.clone().multiplyScalar(radius).setY(40), normal };
}

const timed = <T,>(run: () => T) => {
  const start = performance.now();
  const value = run();
  return { value, ms: Number((performance.now() - start).toFixed(1)) };
};

beforeEach(() => clearPaintedMeshCache());

describe("the area a fill would cover, under the pointer", () => {
  it.each([50_000, 200_000, 500_000, 1_000_000])("prints the times for %i triangles", (triangles) => {
    const shape = bumpyBall(triangles);
    const look = (body: WorkplaneShape, degrees: number, angle = 30) => {
      const { point, normal } = at(body, degrees);
      return paintFillArea(body, point, normal, angle);
    };
    const first = timed(() => look(shape, 20));
    const moves = Array.from({ length: 20 }, (_, step) => timed(() => look(shape, 20 + step * 0.5)).ms).sort((a, b) => a - b);
    const crossings = Array.from({ length: 8 }, (_, ridge) => timed(() => look(shape, 20 + 45 * (ridge + 1))).ms).sort((a, b) => a - b);
    const angles = Array.from({ length: 8 }, (_, step) => timed(() => look(shape, 20, 30 + 5 * step)).ms).sort((a, b) => a - b);
    const { point, normal } = at(shape, 20);
    const painted = { ...shape, paint: [paintStrokeAt(shape, point, normal, DEFAULT_PAINT_TOOL)!] };
    const click = timed(() => paintedBodyMesh(painted));
    const after = timed(() => look(painted, 20));
    process.stdout.write(`${JSON.stringify({ triangles: shape.importedMesh!.triangleCount, area: first.value!.faces.length / 3, firstMs: first.ms, moveMs: moves[10], slowestMoveMs: moves[19], crossingMs: crossings[4], angleMs: angles[4], clickMs: click.ms, firstAfterClickMs: after.ms })}\n`);
    expect(moves[10]).toBeLessThan(first.ms);
  }, 60_000);
});
