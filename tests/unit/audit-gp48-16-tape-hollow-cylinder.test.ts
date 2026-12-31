import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { resizedRoundEdge } from "@/lib/tapeCircle";

function ring(center: THREE.Vector3, radius: number, sides = 64): THREE.Vector3[] {
  return Array.from({ length: sides + 1 }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return new THREE.Vector3(center.x + Math.cos(a) * radius, center.y, center.z + Math.sin(a) * radius);
  });
}

describe("tape measure on a cylinder: hollow removal vs resize, hollow, bevel and bevel removal", () => {
  const top = new THREE.Vector3(0, 15, 0);
  const bottom = new THREE.Vector3(0, -15, 0);
  const innerFloor = new THREE.Vector3(0, -13, 0);
  const bevelStep = new THREE.Vector3(0, 13, 0);

  const plainCylinder = [ring(top, 20), ring(bottom, 20)];
  const resizedCylinder = [ring(top, 30), ring(bottom, 30)];
  const hollowedCylinder = [ring(top, 20), ring(top, 18), ring(bottom, 20), ring(innerFloor, 18)];
  const bevelledCylinder = [ring(top, 18), ring(bevelStep, 20), ring(bottom, 20)];

  it("drops a diameter measured on the inner rim when the hollow is removed instead of snapping to the outer rim", () => {
    expect(resizedRoundEdge(ring(top, 18), plainCylinder, hollowedCylinder)).toBeNull();
  });

  it("follows a groove's inner wall that takes the size its outer wall had", () => {
    const groove = (inner: number, outer: number) => [ring(top, inner), ring(top, outer)];
    expect(resizedRoundEdge(ring(top, 10), groove(12, 16), groove(10, 12))?.circle.radius).toBeCloseTo(12, 4);
  });

  it("keeps a diameter measured on the outer rim when the hollow is removed", () => {
    expect(resizedRoundEdge(ring(top, 20), plainCylinder, hollowedCylinder)?.circle.radius).toBeCloseTo(20, 4);
  });

  it("follows when a plain cylinder is resized", () => {
    expect(resizedRoundEdge(ring(top, 20), resizedCylinder, plainCylinder)?.circle.radius).toBeCloseTo(30, 4);
  });

  it("follows when a plain cylinder is hollowed", () => {
    expect(resizedRoundEdge(ring(top, 20), hollowedCylinder, plainCylinder)?.circle.radius).toBeCloseTo(20, 4);
  });

  it("follows when a plain cylinder is bevelled", () => {
    expect(resizedRoundEdge(ring(top, 20), bevelledCylinder, plainCylinder)?.circle.radius).toBeCloseTo(18, 4);
  });

  it("follows when a bevelled cylinder's bevel is removed", () => {
    expect(resizedRoundEdge(ring(top, 18), plainCylinder, bevelledCylinder)?.circle.radius).toBeCloseTo(20, 4);
  });
});
