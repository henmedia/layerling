// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { analyzeTriangleSoup, importedShapeFromSvgWithReport, invalidSvgMeshReason, validateClosedSolidTriangleSoup } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${body}</svg>`;
const rect = (x: number, y: number, w: number, h: number) => `<rect fill="#000" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const measure = (shape: WorkplaneShape) => analyzeTriangleSoup(shape.importedMesh!.positions as number[]);

describe("the check before an export follows the rule of the import", () => {
  it("lets a traced picture out whose body holds triangles of no area", () => {
    const { shape, skippedShapes } = importedShapeFromSvgWithReport("picture.svg", readFileSync("tests/fixtures/traced-picture-584.svg", "utf8"));
    expect(skippedShapes).toBe(0);
    // Closed and watertight, with triangles whose three corners lie on one line: they stay, the body would open without them.
    expect(measure(shape)).toMatchObject({ boundaryEdges: 0, nonManifoldEdges: 0 });
    expect(measure(shape).degenerateTriangles).toBeGreaterThan(0);
    expect(invalidSvgMeshReason(shape)).toBeNull();
    // The check of a plain build is as strict as it was.
    expect(() => validateClosedSolidTriangleSoup(shape.importedMesh!.positions as number[])).toThrow(/zero-area triangles/);
  });

  it("still refuses an open body and a flat one, and looks at SVG bodies only", () => {
    const { shape } = importedShapeFromSvgWithReport("square.svg", wrap(rect(0, 0, 10, 10)));
    const positions = shape.importedMesh!.positions as number[];
    expect(invalidSvgMeshReason(shape)).toBeNull();
    const open = { ...shape, importedMesh: { ...shape.importedMesh!, positions: positions.slice(0, -9) } };
    expect(invalidSvgMeshReason(open)).toMatch(/^SVG mesh "square" is not a watertight manifold \(\d+ open edges, 0 non-manifold edges\)$/);
    const flat = { ...shape, importedMesh: { ...shape.importedMesh!, positions: positions.map((value, index) => (index % 3 === 1 ? 0 : value)) } };
    expect(invalidSvgMeshReason(flat)).toMatch(/^SVG mesh "square" /);
    expect(invalidSvgMeshReason({ ...open, importedMesh: { ...open.importedMesh, sourceFormat: "stl" } } as WorkplaneShape)).toBeNull();
  });
});

describe("a drawing of nothing but hairlines", () => {
  it("joins two crossing bars thinner than the closing into one solid", () => {
    const { shape, skippedShapes } = importedShapeFromSvgWithReport("cross.svg", wrap(rect(0, 4.96, 10, 0.08) + rect(4.96, 0, 0.08, 10)));
    expect(skippedShapes).toBe(0);
    const measured = measure(shape);
    expect(measured).toMatchObject({ boundaryEdges: 0, nonManifoldEdges: 0 });
    // Two bars of 10 x 0.08, 4 thick, less the square they share once; it was 6.4, the bars running through each other.
    expect(measured.volume).toBeCloseTo((2 * 10 * 0.08 - 0.08 * 0.08) * 4, 4);
    expect(shape.width).toBeCloseTo(10, 5);
    expect(shape.depth).toBeCloseTo(10, 5);
  });

  it("keeps a single hairline, and leaves a drawing with thicker parts as it was", () => {
    const thin = importedShapeFromSvgWithReport("thin.svg", wrap(rect(0, 0, 0.08, 10))).shape;
    expect(thin.importedMesh!.triangleCount).toBe(12);
    expect(thin.width).toBeCloseTo(0.08, 6);
    // Outlines that touch in one corner are still parted by the closing (#584): two bodies, no edge of four triangles.
    const corner = importedShapeFromSvgWithReport("corner.svg", wrap(rect(0, 0, 10, 10) + rect(10, 10, 10, 10))).shape;
    expect(measure(corner)).toMatchObject({ triangleCount: 88, boundaryEdges: 0, nonManifoldEdges: 0 });
  });
});
