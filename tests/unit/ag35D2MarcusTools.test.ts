import { describe, expect, it } from "vitest";
import { cableGrid, findCableChannel, sampleDistance } from "@/lib/cableChannel";
import { meshForShape } from "@/lib/editorMeshCore";
import { bodyOverhang, overhangFigures } from "@/lib/overhangFigures";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Round 35 (Antigravity), tools by @marcus040473: the cable channel fills overlapping parts of an imported mesh as
 * solid, tries a lead once however thick the cable, and the overhang figures leave parts far from a body out early
 * with the same figures.
 */

function shape(kind: string, patch: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...patch });
}

function boxTriangles(x: number, y: number, z: number, width: number, height: number, depth: number, flipped = false): number[] {
  const mesh = meshForShape(shape("box", { x, z, elevation: y, width, depth, height, size: Math.max(width, depth) }));
  return mesh.faces.flatMap((face) => (flipped ? [face[0], face[2], face[1]] : face).flatMap((index) => mesh.vertices[index]));
}

describe("the cable channel's grid of an imported mesh", () => {
  it("keeps the overlap of two parts solid, as their winding says", () => {
    // Two boxes 40 x 30 x 20 that overlap by 20 mm in x, side by side in one triangle list like a mesh of loose parts.
    const grid = cableGrid([...boxTriangles(-10, 0, 0, 40, 30, 20), ...boxTriangles(10, 0, 0, 40, 30, 20)])!;
    // In the middle of the overlap, 10 mm from the front and back: inside, not air.
    expect(sampleDistance(grid, [0, 15, 0])).toBeGreaterThan(8);
    expect(sampleDistance(grid, [-20, 15, 0])).toBeGreaterThan(8);
    expect(sampleDistance(grid, [40, 15, 0])).toBe(0);
  });

  it("reads a mesh turned inside out as a whole, and one part turned the wrong way, as before", () => {
    const inverted = cableGrid(boxTriangles(0, 0, 0, 40, 30, 20, true))!;
    expect(sampleDistance(inverted, [0, 15, 0])).toBeGreaterThan(8);
    // One box right, one inside out, apart: each column falls back to every other crossing.
    const mixed = cableGrid([...boxTriangles(-30, 0, 0, 40, 30, 20), ...boxTriangles(30, 0, 0, 40, 30, 20, true)])!;
    expect(sampleDistance(mixed, [-30, 15, 0])).toBeGreaterThan(8);
    expect(sampleDistance(mixed, [30, 15, 0])).toBeGreaterThan(8);
    expect(sampleDistance(mixed, [0, 15, 0])).toBe(0);
  });

  it("still finds a channel for a cable thicker than every lead", () => {
    const box = boxTriangles(0, 0, 0, 160, 80, 80);
    const result = findCableChannel(box, { point: [-80, 40, 0], normal: [-1, 0, 0] }, { point: [80, 40, 0], normal: [1, 0, 0] }, { diameter: 16 });
    expect(result.ok).toBe(true);
    // Ends too thin for the cable: the same answer as before, found with one try per lead.
    const thin = findCableChannel(boxTriangles(0, 0, 0, 80, 40, 6), { point: [-40, 20, 0], normal: [-1, 0, 0] }, { point: [40, 20, 0], normal: [1, 0, 0] }, { diameter: 5 });
    expect(thin).toEqual({ ok: false, error: "endTooThin" });
  });
});

describe("the overhang figures with bodies standing apart", () => {
  it("gives a floating box among far bodies the area it has alone, and still leaves out a box resting on another", () => {
    const shelf = shape("box", { id: "shelf", name: "Shelf", width: 20, depth: 20, height: 10, elevation: 5 });
    const far = Array.from({ length: 12 }, (_, index) => shape("box", { id: `far${index}`, name: `Far ${index}`, x: 100 + index * 30, width: 10, depth: 10, height: 10 }));
    const figures = overhangFigures([shelf, ...far], 45);
    expect(figures.areaMm2).toBeCloseTo(bodyOverhang(shelf, 45).areaMm2, 6);
    expect(figures.areaMm2).toBeCloseTo(400, 3);
    const plate = shape("box", { id: "plate", name: "Plate", x: -100, width: 30, depth: 30, height: 3, elevation: 10 });
    const on = shape("box", { id: "on", name: "On", x: -100, width: 10, depth: 10, height: 4, elevation: 13 });
    // The plate floats (its 9 cm² underside counts); the box on it rests there and adds nothing.
    expect(overhangFigures([plate, on, ...far], 45).areaMm2).toBeCloseTo(900, 3);
  });
});
