import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { createShapedCylinderGeometry, shapedHeightForEdge, type ShapedCylinderFields } from "@/lib/shapedCylinder";
import { shapedCylinderSolid } from "@/lib/shapedCylinderSolid";

/** Thirty-fifth whole-project check, package 56: exact OCCT solid height & size match the coarsened mesh within 0.02 mm. */

let cad: OcctKernel;
beforeAll(async () => { cad = await OcctKernel.init(); }, 120_000);

describe("Audit gp35-56: coarsened shaped cylinder exact solid matches mesh and plan", () => {
  it.each([
    ["300x200 s-50 ring", 300, 200, 90, { shapedTop: 90, shapedBottomMode: "mirror", shapedWall: 45, shapedSide: -50, shapedTopRim: 30, shapedBottomRim: 30 }],
    ["500x500 s100 ring", 500, 500, 150, { shapedTop: 150, shapedBottomMode: "mirror", shapedWall: 75, shapedSide: 100, shapedTopRim: 50, shapedBottomRim: 50 }],
  ] as const)("keeps solid, mesh, and plan height within 0.02 mm: %s", (_, width, depth, edge, fields: ShapedCylinderFields) => {
    const height = shapedHeightForEdge({ width, depth }, fields, edge);
    const mesh = createShapedCylinderGeometry(width, height, depth, fields);
    expect(mesh.getAttribute("position").count / 3).toBeLessThan(20_000);
    mesh.computeBoundingBox();
    const bb = mesh.boundingBox!;
    const solid = shapedCylinderSolid(cad, { ...fields, width, depth, height });
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.subShapeCount(solid, "solid")).toBe(1);
    const { positions } = cad.tessellate(solid, { linearDeflection: 0.01, angularDeflection: 0.1 });
    cad.release(solid);
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 1; i < positions.length; i += 3) {
      if (positions[i] < minY) minY = positions[i];
      if (positions[i] > maxY) maxY = positions[i];
    }
    const solidH = maxY - minY;
    const meshH = bb.max.y - bb.min.y;
    expect(Math.abs(solidH - height)).toBeLessThan(0.02);
    expect(Math.abs(meshH - height)).toBeLessThan(0.02);
    expect(Math.abs(solidH - meshH)).toBeLessThan(0.02);
  }, 120_000);
});
