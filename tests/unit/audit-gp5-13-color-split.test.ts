import { describe, expect, it } from "vitest";
import { colorSplitSource } from "@/lib/colorSplitShapes";
import type { WorkplaneShape } from "@/types/layerling";

function importedPart(id: string, color: string, triangleCount: number, offsetX = 0): WorkplaneShape {
  const positions = new Array<number>(triangleCount * 9);
  for (let t = 0; t < triangleCount; t += 1) {
    const base = t * 9;
    const y = t * 0.001;
    positions[base] = offsetX;
    positions[base + 1] = y;
    positions[base + 2] = 0;
    positions[base + 3] = offsetX + 1;
    positions[base + 4] = y;
    positions[base + 5] = 0;
    positions[base + 6] = offsetX;
    positions[base + 7] = y;
    positions[base + 8] = 1;
  }
  return {
    id,
    name: id,
    kind: "mesh",
    color,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    importedMesh: {
      positions,
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount,
      sourceFormat: "3mf",
    },
  };
}

describe("Audit gp5-13: colorSplitSource large mesh", () => {
  it("collects >125k vertices without overflowing the call stack", () => {
    // 50,000 unshared triangles = 150,000 vertices; vertices.push(...mesh.vertices) threw RangeError in V8.
    const bigBlue = importedPart("big-blue", "#4dabf7", 50_000, 0);
    const smallRed = importedPart("small-red", "#e03131", 10, 5);
    const source = colorSplitSource([bigBlue, smallRed]);
    expect("refusal" in source).toBe(false);
    if ("refusal" in source) return;
    expect(source.mesh.vertices.length).toBe(150_030);
    expect(source.mesh.faces.length).toBe(50_010);
    expect(source.mesh.colors.length).toBe(50_010);
    expect(source.colors.map((entry) => entry.color)).toEqual(["#4dabf7", "#e03131"]);
    expect(source.colors[0].area).toBeCloseTo(25_000, 3);
    expect(source.colors[1].area).toBeCloseTo(5, 3);
  });
});
