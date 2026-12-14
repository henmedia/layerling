import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { circleOfEdgePoints } from "@/lib/tapeCircle";

const onCircle = (degrees: number[], radius = 10) =>
  degrees.map((angle) => new THREE.Vector3(Math.cos((angle * Math.PI) / 180) * radius, 0, Math.sin((angle * Math.PI) / 180) * radius));

describe("circleOfEdgePoints after the gp2-07 review", () => {
  it("keeps a finely divided arc that a cut split at an extra point", () => {
    const angles = [0, 10, 20, 21, 30, 40, 50, 60, 70, 80, 90];
    expect(circleOfEdgePoints(onCircle(angles))).not.toBeNull();
  });

  it("still refuses an isosceles trapezoid of two short bevels and a long side", () => {
    expect(circleOfEdgePoints(onCircle([0, 8, 44, 52]))).toBeNull();
  });
});
