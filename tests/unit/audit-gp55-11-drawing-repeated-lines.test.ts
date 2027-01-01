import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { type DrawingMesh, type DrawingPoint3 } from "@/lib/drawingProjection";
import { toSvgViewEdges } from "@/lib/svgExport";

/*
 * Seen along its walls a body shows one line per wall, not the wall's upper edge and its lower one on top of each
 * other: a plotter would draw there twice.
 */

function turnedBox(size: DrawingPoint3, angle: number, at: DrawingPoint3, single: boolean): DrawingMesh {
  const position = new THREE.BoxGeometry(...size).toNonIndexed().getAttribute("position");
  const place = new THREE.Matrix4().makeRotationY(angle).setPosition(...at);
  const vertices: DrawingPoint3[] = [];
  const faces: DrawingPoint3[] = [];
  for (let index = 0; index < position.count; index += 1) {
    const corner = new THREE.Vector3(position.getX(index), position.getY(index), position.getZ(index)).applyMatrix4(place).toArray();
    vertices.push((single ? corner.map(Math.fround) : corner) as DrawingPoint3);
  }
  for (let index = 0; index < position.count; index += 3) faces.push([index, index + 1, index + 2]);
  return { vertices, faces };
}

const cases = Array.from({ length: 40 }, (_, step) => ({ angle: 0.1 + step * 0.157, at: [step * 7.3 - 120, step * 1.9, 90 - step * 5.1] as DrawingPoint3, single: step % 2 === 1 }));

describe("the SVG of the current view, seen along walls", () => {
  it("draws each wall of a turned box once in the view from above", () => {
    // The camera looking straight down, up on the picture being away from the viewer.
    const down = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)).toArray() as [number, number, number, number];
    for (const lines of ["edges", "hidden", "outline"] as const) for (const { angle, at, single } of cases) {
      const svg = toSvgViewEdges([{ name: "box", color: "#cc0000", mesh: turnedBox([20, 10, 12], angle, at, single) }], down, lines);
      const seen = svg.split("\n").filter((line) => line.includes("<path") && !line.includes("data-hidden"));
      let length = 0;
      for (const piece of seen.flatMap((line) => / d="([^"]+)"/.exec(line)![1]!.split("M").slice(1))) {
        const points = [...piece.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((match) => [Number(match[1]), Number(match[2])]);
        if (piece.includes("Z")) points.push(points[0]!);
        for (let index = 1; index < points.length; index += 1) length += Math.hypot(points[index]![0]! - points[index - 1]![0]!, points[index]![1]! - points[index - 1]![1]!);
      }
      expect(length, `${lines}, turned by ${angle}`).toBeCloseTo(64, 1);
    }
  });

  it("keeps a detail of a few thousandths of a millimetre", () => {
    for (const width of [0.004, 0.001]) {
      const svg = toSvgViewEdges([
        { name: "large", color: "#cc0000", mesh: turnedBox([10, 10, 5], 0, [0, 0, 0], false) },
        { name: "small", color: "#00cc00", mesh: turnedBox([width, width, 5], 0, [20, 0, 0], false) },
      ], [0, 0, 0, 1]);
      const small = / d="([^"]+)"/.exec(svg.split("\n").find((line) => line.includes('data-name="small"')) ?? "")?.[1] ?? "";
      expect(small.match(/[ML]/g), `${width} mm`).toHaveLength(4);
      expect(small.endsWith("Z"), `${width} mm`).toBe(true);
    }
  });
});
