import { describe, expect, it } from "vitest";
import { pattiesMotifOutlines } from "@/lib/pattiesMotifShapes";
import { createPrismGeometry } from "@/lib/prismGeometry";
import { createPyramidGeometry } from "@/lib/pyramidGeometry";
import { regularPolygonFootprintScale } from "@/lib/regularPolygonFootprint";
import {
  createBooleanHalfSphereGeometry,
  createBooleanHollowCylinderGeometry,
  createBooleanRoundRoofGeometry,
} from "@/lib/roundBodyGeometry";
import { polygonCorners } from "@/lib/roundedPolygonGeometry";
import { sphereTessellation } from "@/lib/sphereTessellation";
import { loadTextFonts } from "@/lib/textFonts";
import { createTextGeometry } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

function expectFinitePositions(positions: ArrayLike<number>, label: string) {
  expect(positions.length, `${label}: non-empty`).toBeGreaterThan(0);
  for (let i = 0; i < positions.length; i += 1) {
    expect(Number.isFinite(positions[i]), `${label}: finite pos[${i}]`).toBe(true);
  }
}

describe("Audit gp2-10: M-W generator NaN, non-positive, winding, and normal guards", () => {
  it("does not corrupt boundingBox with NaN on empty or whitespace straight text", async () => {
    await loadTextFonts();
    const shape: WorkplaneShape = {
      id: "empty-text",
      kind: "text",
      name: "Text",
      color: "#3b82f6",
      width: 40,
      depth: 10,
      height: 5,
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      text: "   ",
      font: "Sans",
    };
    const geom = createTextGeometry(shape);
    geom.computeBoundingBox();
    const box = geom.boundingBox!;
    expect(Number.isNaN(box.min.x)).toBe(false);
    expect(Number.isNaN(box.min.y)).toBe(false);
    expect(Number.isNaN(box.min.z)).toBe(false);
    geom.dispose();
  });

  it("guards non-positive and NaN inputs in roundBodyGeometry, prism, pyramid, polygon and sphere", () => {
    const roof = createBooleanRoundRoofGeometry(-10, 0, Number.NaN, Number.NaN);
    expectFinitePositions(roof.getAttribute("position").array, "roundRoof");
    roof.dispose();

    const half = createBooleanHalfSphereGeometry(0, -5, Number.NaN, Number.NaN);
    expectFinitePositions(half.getAttribute("position").array, "halfSphere");
    half.dispose();

    const hollow = createBooleanHollowCylinderGeometry(10, -2, 10, Number.NaN, Number.NaN);
    expectFinitePositions(hollow.getAttribute("position").array, "hollowCylinder");
    expect(hollow.getAttribute("normal")).toBeDefined();
    hollow.dispose();

    const prism = createPrismGeometry(Number.NaN, -5, 0, Number.NaN, Number.NaN);
    expectFinitePositions(prism.getAttribute("position").array, "prism");
    prism.dispose();

    const pyramid = createPyramidGeometry(Number.NaN, Number.NaN, Number.NaN, Number.NaN);
    expectFinitePositions(pyramid.getAttribute("position").array, "pyramid");
    pyramid.dispose();

    const scale = regularPolygonFootprintScale(20, 20, Number.NaN);
    expect(Number.isFinite(scale.x)).toBe(true);
    expect(Number.isFinite(scale.z)).toBe(true);

    const corners = polygonCorners(20, 20, Number.NaN);
    expect(corners.length).toBe(6);

    const sphere = sphereTessellation(Number.NaN);
    expect(sphere.widthSegments).toBeGreaterThanOrEqual(8);
    expect(sphere.heightSegments).toBeGreaterThanOrEqual(6);
  });

  it("recomputes vertex normals on prism drill-point cone", () => {
    const geom = createPrismGeometry(10, 20, 10, 32, 1, 5);
    const pos = geom.getAttribute("position");
    const norm = geom.getAttribute("normal");
    let tiltedTipNormals = 0;
    for (let i = 0; i < pos.count; i += 1) {
      if (pos.getY(i) < 1e-3 && Math.hypot(norm.getX(i), norm.getZ(i)) > 0.1) {
        tiltedTipNormals += 1;
      }
    }
    expect(tiltedTipNormals).toBeGreaterThan(0);
    geom.dispose();
  });

  it("normalizes clockwise custom patties motifs to CCW", () => {
    // Clockwise square: (0,0) -> (0,1) -> (1,1) -> (1,0) has negative signed area (-1)
    const cw = [[0, 0, 0, 1, 1, 1, 1, 0]];
    const [loop] = pattiesMotifOutlines("custom", cw);
    let area = 0;
    for (let i = 0; i < loop.length; i += 1) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      area += a.x * b.y - b.x * a.y;
    }
    expect(area).toBeGreaterThan(0);
  });
});
