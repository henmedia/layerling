// @vitest-environment jsdom
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { importedShapeFromSvg, ringSamplePoint } from "@/lib/svgImport";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

let seed = 11;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

/** As the point was found before: the middle of the first triangle of the whole triangulation. */
function samplePointBefore(points: THREE.Vector2[]) {
  const [triangle] = THREE.ShapeUtils.triangulateShape(points, []);
  if (!triangle) return points[0].clone();
  return points[triangle[0]].clone().add(points[triangle[1]]).add(points[triangle[2]]).multiplyScalar(1 / 3);
}

describe("Audit gp33-22: an SVG outline of thousands of points that crosses itself", () => {
  it("is not cut into all its triangles to find one point in it", () => {
    // A loop of three by two waves that crosses itself seven times: seconds before, and a minute for 5,000 points.
    const outline = Array.from({ length: 1_200 }, (_, index) => {
      const turn = (index / 1_200) * 2 * Math.PI;
      return `${(50 + 40 * Math.sin(3 * turn + 0.4)).toFixed(3)} ${(50 + 40 * Math.sin(2 * turn)).toFixed(3)}`;
    }).join(" L");
    const cut = vi.spyOn(THREE.ShapeUtils, "triangulateShape");
    try {
      const shape = importedShapeFromSvg("scribble.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="M${outline} Z"/></svg>`);
      expect(shape.importedMesh!.triangleCount).toBeGreaterThan(1_000);
      expect(cut).not.toHaveBeenCalled();
    } finally {
      cut.mockRestore();
    }
  }, 30_000);

  it("the point is the same, number for number, for every kind of ring", () => {
    const at = (x: number, y: number) => new THREE.Vector2(x, y);
    const turn = (index: number, count: number) => (index / count) * 2 * Math.PI;
    const kinds: Record<string, (count: number) => THREE.Vector2[]> = {
      "criss-cross": (count) => Array.from({ length: count }, () => at(random() * 100, random() * 100)),
      "on few places": (count) => Array.from({ length: count }, () => at(Math.floor(random() * 6), Math.floor(random() * 6))),
      round: (count) => Array.from({ length: count }, (_, index) => at(50 + 40 * Math.cos(turn(index, count)), 50 + 40 * Math.sin(turn(index, count)))),
      jagged: (count) => Array.from({ length: count }, (_, index) => {
        const radius = 20 + random() * 30;
        return at(50 + radius * Math.cos(turn(index, count)), 50 + radius * Math.sin(turn(index, count)));
      }),
      star: (count) => {
        const step = 1 + Math.floor(random() * (count / 2));
        return Array.from({ length: count }, (_, index) => at(40 * Math.cos(turn(index * step, count)), 40 * Math.sin(turn(index * step, count))));
      },
      "bow tie": (count) => Array.from({ length: count }, (_, index) => at(40 * Math.sin(turn(index, count)), 20 * Math.sin(2 * turn(index, count)))),
    };
    const different: string[] = [];
    for (const [name, make] of Object.entries(kinds)) {
      for (let run = 0; run < 150; run += 1) {
        const ring = make(run % 10 === 0 ? 90 + Math.floor(random() * 60) : 3 + Math.floor(random() * 40));
        if (run % 3 === 0) ring.reverse();
        if (run % 7 === 0) ring.push(ring[0].clone());
        if (run % 21 === 0) ring.push(ring[0].clone());
        if (run % 4 === 1) ring.forEach((point) => point.multiplyScalar(1e4).addScalar(3e4));
        const [before, now] = [ring.map((point) => point.clone()), ring.map((point) => point.clone())];
        if (!samplePointBefore(before).equals(ringSamplePoint(now)) || before.length !== now.length) different.push(`${name} ${run}`);
      }
    }
    expect(different).toEqual([]);
  }, 30_000);
});
