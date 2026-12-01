import { describe, expect, it } from "vitest";
import { projectDrawingMeshes, type DrawingMesh } from "@/lib/drawingProjection";
import { drawingDigest, drawingFixtures, fixtureBox } from "./drawingProjectionEdges.fixtures";

/*
 * The corners and edges of a drawing are gathered in flat tables, not in a Map with a text per corner and per edge.
 * What they have to keep is what the Map kept: an edge runs the way its first triangle ran (a precise view reads left
 * and right from that), it belongs to the first mesh that brought it, an edge with three faces is drawn, and the edges
 * come in the order they were met. The numbers below are what the Map gave.
 */
describe("the edges of a drawing, gathered in flat tables", () => {
  it("draws a precise view with the same lines and the same mesh on either hand", () => {
    const fixture = drawingFixtures.preciseSides;
    expect(drawingDigest(projectDrawingMeshes(fixture.meshes, fixture.rotation, fixture.precise, fixture.triangles))).toEqual({
      lines: 68,
      kinds: [
        ["hidden of 0", 8], ["hidden of 1", 3], ["hidden of 2", 5],
        ["visible of 0 between 0 and 0", 7], ["visible of 0 between 0 and 2", 2], ["visible of 0 between 0 and null", 4], ["visible of 0 between null and 0", 3], ["visible of 0 between null and null", 1],
        ["visible of 1 between 0 and 1", 5], ["visible of 1 between 1 and 0", 4], ["visible of 1 between 1 and 1", 3], ["visible of 1 between 1 and null", 4], ["visible of 1 between null and 1", 3],
        ["visible of 2 between 2 and 0", 2], ["visible of 2 between 2 and 2", 6], ["visible of 2 between 2 and null", 3], ["visible of 2 between null and 2", 5],
      ],
      sum: -2360.067,
      width: 46.177,
    });
  });

  it("draws an edge three faces share, with corners that differ by the sign of zero or less than the weld", () => {
    const precise = drawingFixtures.preciseFin;
    expect(drawingDigest(projectDrawingMeshes(precise.meshes, precise.rotation, precise.precise, precise.triangles))).toEqual({
      lines: 73,
      kinds: [
        ["hidden of 0", 7], ["hidden of 1", 14],
        ["visible of 0 between 0 and 0", 13], ["visible of 0 between 0 and 1", 5], ["visible of 0 between 0 and null", 8], ["visible of 0 between 1 and 1", 1], ["visible of 0 between null and 0", 6], ["visible of 0 between null and null", 3],
        ["visible of 1 between 1 and 1", 8], ["visible of 1 between 1 and null", 4], ["visible of 1 between null and 0", 1], ["visible of 1 between null and 1", 3],
      ],
      sum: -421.899,
      width: 14.402,
    });
    const edges = drawingFixtures.finEdges;
    expect(drawingDigest(projectDrawingMeshes(edges.meshes, edges.rotation, edges.precise, edges.triangles))).toEqual({
      lines: 25,
      kinds: [["hidden of 0", 2], ["hidden of 1", 8], ["visible of 0", 7], ["visible of 1", 8]],
      sum: -327.536,
      width: 14.402,
    });
  });

  it("draws the triangle mesh as a picture with the same lines", () => {
    const fixture = drawingFixtures.finTriangles;
    expect(drawingDigest(projectDrawingMeshes(fixture.meshes, fixture.rotation, fixture.precise, fixture.triangles))).toEqual({
      lines: 28,
      kinds: [["hidden of 0", 2], ["hidden of 1", 6], ["visible of 0", 7], ["visible of 1", 13]],
      sum: 627.99,
      width: 9.428,
    });
  });

  it("refuses bad corners and triangles in the order they come, mesh by mesh", () => {
    const triangle: DrawingMesh["vertices"] = [[0, 0, 0], [1, 0, 0], [0, 1, 0]];
    const badCorner: DrawingMesh = { vertices: [[0, 0, Number.NaN]], faces: [] };
    // The first mesh's triangle is looked at before the second mesh's corners.
    expect(() => projectDrawingMeshes([{ vertices: triangle, faces: [[0, 1, 5]] }, badCorner], [0, 0, 0])).toThrow("Drawing source contains an invalid triangle");
    expect(() => projectDrawingMeshes([{ vertices: triangle, faces: [[0, 1, 2]] }, badCorner], [0, 0, 0])).toThrow("Drawing source contains invalid coordinates");
    expect(() => projectDrawingMeshes([{ vertices: triangle, faces: [[0, 1, -1]] }], [0, 0, 0])).toThrow("Drawing source contains an invalid triangle");
    expect(() => projectDrawingMeshes([{ vertices: [[0, 0, 0], [1, 0, 0], [0, 1] as unknown as [number, number, number]], faces: [[0, 1, 2]] }], [0, 0, 0])).toThrow("Drawing source contains invalid coordinates");
    expect(() => projectDrawingMeshes([{ vertices: triangle, faces: [[0, 1, 1]] }], [0, 0, 0])).toThrow("Drawing source contains no usable triangles");
  });

  it("takes two meshes that share an edge as one edge of the first mesh", () => {
    // Two boxes side by side: the four edges of the wall they share are met by the first box first.
    const lines = projectDrawingMeshes([fixtureBox(0, 0, 0, 10, 10, 10), fixtureBox(10, 0, 0, 10, 10, 10)], [0, 0, 0]).lines;
    const onSharedWall = lines.filter((line) => Math.abs(line.a[0]) < 1e-9 && Math.abs(line.b[0]) < 1e-9);
    expect(onSharedWall.length).toBeGreaterThan(0);
    expect(onSharedWall.every((line) => line.source === 0)).toBe(true);
  });
});
