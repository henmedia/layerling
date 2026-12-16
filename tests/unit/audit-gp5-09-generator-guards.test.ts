import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import { createBentTubeGeometry } from "@/lib/bentTubeGeometry";
import { createCurvedConeGeometry } from "@/lib/curvedCone";
import { createFlatSpringGeometry } from "@/lib/flatSpringGeometry";
import { createHeadGeometry } from "@/lib/headShape";
import { createLoftGeometry } from "@/lib/loftGeometry";

function expectFiniteGeometry(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  expect(position.count).toBeGreaterThan(0);
  for (let i = 0; i < position.count; i += 1) {
    expect(Number.isFinite(position.getX(i))).toBe(true);
    expect(Number.isFinite(position.getY(i))).toBe(true);
    expect(Number.isFinite(position.getZ(i))).toBe(true);
  }
  geometry.dispose();
}

describe("Audit gp5-09: non-finite dimension guards in A-L generators", () => {
  it("guards non-finite width, height and depth in headShape", () => {
    for (const [w, h, d] of [[NaN, 230, 190], [150, NaN, 190], [150, 230, NaN], [Infinity, 230, 190], [150, Infinity, Infinity]]) {
      expectFiniteGeometry(createHeadGeometry(w, h, d, NaN, Infinity, -1, 5, NaN));
    }
  });

  it("guards non-finite width, height and depth in curvedCone", () => {
    for (const [w, h, d] of [[NaN, 20, 20], [20, NaN, 20], [20, 20, NaN], [Infinity, 20, 20]]) {
      expectFiniteGeometry(createCurvedConeGeometry(w, h, d, NaN, Infinity, NaN));
    }
  });

  it("guards non-finite width, depth and height in flatSpringGeometry", () => {
    for (const pattern of ["round", "zigzag", "square", "spiral"] as const) {
      expectFiniteGeometry(createFlatSpringGeometry({ width: NaN, depth: Infinity, height: NaN, springPattern: pattern }));
    }
  });

  it("guards non-finite box dimensions in bentTubeGeometry", () => {
    expectFiniteGeometry(createBentTubeGeometry({ width: NaN, depth: Infinity, height: NaN }));
  });

  it("guards non-finite height in loftGeometry (two-end and multi-section)", () => {
    expectFiniteGeometry(createLoftGeometry({ width: 40, depth: 40, size: 40, height: NaN }));
    expectFiniteGeometry(createLoftGeometry({
      width: 40,
      depth: 40,
      size: 40,
      height: Infinity,
      loftSections: [{ at: 0.5, outline: "round", width: 30, depth: 30 }],
    }));
  });
});
