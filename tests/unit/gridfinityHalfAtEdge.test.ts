import { describe, expect, it } from "vitest";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { GRIDFINITY_LIP_HEIGHT, gridfinityLipStoppers, gridfinityPlan, gridfinityTriangles, type GridfinityShapeFields } from "@/lib/gridfinityGeometry";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";

const bin = (x: number, z: number, extra: Partial<GridfinityShapeFields> = {}): GridfinityShapeFields => ({
  width: 21 * x - 0.5, depth: 21 * z - 0.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin", gridfinityLip: true, gridfinityHalfGrid: true, gridfinityHalfAtEdge: true, ...extra,
});
const feet = (shape: GridfinityShapeFields) => gridfinityPlan(shape).cells.map(({ x, z, hx, hz }) => [x, z, 2 * hx, 2 * hz]);
const volume = (triangles: number[][][]) => triangles.reduce((sum, [a, b, c]) => sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);

/** Every edge of a closed mesh is walked once each way. */
function openEdges(triangles: number[][][]) {
  const key = (p: number[]) => p.map((n) => Math.round(n * 1e6)).join(",");
  const edges = new Map<string, number>();
  triangles.forEach((t) => t.forEach((p, k) => {
    const [a, b] = [key(p), key(t[(k + 1) % 3])];
    if (a < b) edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
    else edges.set(`${b}|${a}`, (edges.get(`${b}|${a}`) ?? 0) - 1);
  }));
  return [...edges.values()].filter((n) => n !== 0).length;
}

describe("half feet only at a bin's edge (Discussion #3249)", () => {
  it("stands on whole feet, with one 21 mm wide foot on the side chosen", () => {
    // 3 cells are 63 mm of grid, from -31.5 to 31.5.
    expect(feet(bin(3, 2))).toEqual([[-10.5, 0, 42, 42], [21, 0, 21, 42]]);
    expect(feet(bin(3, 2, { gridfinityHalfAtEdgeX: "left" }))).toEqual([[-21, 0, 21, 42], [10.5, 0, 42, 42]]);
    expect(feet(bin(2, 3))).toEqual([[0, -10.5, 42, 42], [0, 21, 42, 21]]);
    expect(feet(bin(2, 3, { gridfinityHalfAtEdgeZ: "back" }))).toEqual([[0, -21, 42, 21], [0, 10.5, 42, 42]]);
    expect(feet(bin(3, 3))).toEqual([[-10.5, -10.5, 42, 42], [-10.5, 21, 42, 21], [21, -10.5, 21, 42], [21, 21, 21, 21]]);
    expect(feet(bin(1, 1))).toEqual([[0, 0, 21, 21]]);
  });

  it("is a bin of whole units where the count of cells is even", () => {
    const whole = { ...bin(4, 2), gridfinityHalfGrid: false };
    expect(gridfinityTriangles(bin(4, 2, { gridfinityMagnets: true }))).toEqual(gridfinityTriangles({ ...whole, gridfinityMagnets: true }));
  });

  it("changes nothing without the half-size grid, or on a baseplate or tray", () => {
    const off = (shape: GridfinityShapeFields) => ({ ...shape, gridfinityHalfAtEdge: undefined });
    const whole = bin(4, 2, { gridfinityHalfGrid: false });
    const plate: GridfinityShapeFields = { width: 84, depth: 42, height: 5, gridfinityType: "baseplate", gridfinityHalfGrid: true, gridfinityHalfAtEdge: true };
    const tray = bin(3, 2, { gridfinityType: "tray", height: 20 });
    for (const shape of [whole, plate, tray]) expect(gridfinityTriangles(shape)).toEqual(gridfinityTriangles(off(shape)));
  });

  it("has its magnets where the baseplate's are, 13 mm from the middle of each socket", () => {
    const holes = (shape: GridfinityShapeFields) => gridfinityPlan({ ...shape, gridfinityMagnets: true }).magnetHoles.map(({ x, z }) => [x, z]);
    // The half foot on the right stands in the left half of the socket round 31.5, on the left in the right half of the one round -31.5.
    expect(holes(bin(3, 2))).toEqual([[-23.5, -13], [-23.5, 13], [2.5, -13], [2.5, 13], [18.5, -13], [18.5, 13]]);
    expect(holes(bin(3, 2, { gridfinityHalfAtEdgeX: "left" }))).toEqual([[-18.5, -13], [-18.5, 13], [-2.5, -13], [-2.5, 13], [23.5, -13], [23.5, 13]]);
    expect(holes(bin(1, 1))).toEqual([[-2.5, -2.5]]);
    expect(holes(bin(1, 1, { gridfinityHalfAtEdgeX: "left", gridfinityHalfAtEdgeZ: "front" }))).toEqual([[2.5, -2.5]]);
  });

  it("draws a closed body of the same outside size", () => {
    for (const [x, z] of [[1, 1], [1, 2], [3, 2], [2, 3], [3, 3], [5, 3], [12, 11]]) {
      for (const gridfinityHalfAtEdgeX of ["left", "right"] as const) {
        for (const gridfinityHalfAtEdgeZ of ["back", "front"] as const) {
          for (const more of [{}, { gridfinityMagnets: true }, { gridfinityBinCornerRadius: 1 }, { gridfinityOpenRight: true }, { gridfinityOverhangLeft: 7 }]) {
            const shape = bin(x, z, { gridfinityHalfAtEdgeX, gridfinityHalfAtEdgeZ, ...more });
            if ("gridfinityOverhangLeft" in more) shape.width += 7;
            const triangles = gridfinityTriangles(shape);
            expect(openEdges(triangles), JSON.stringify([x, z, shape])).toBe(0);
            expect(volume(triangles)).toBeGreaterThan(volume(gridfinityTriangles({ ...shape, gridfinityHalfAtEdge: false })) - 1e-6);
          }
        }
      }
    }
  });

  it("puts a lip stopper only where two feet meet", () => {
    const at = (shape: GridfinityShapeFields) => gridfinityLipStoppers({ ...shape, gridfinityLipStoppers: true })?.stoppers.filter(({ wall }) => wall === "back").map((stopper) => stopper.at);
    expect(at(bin(5, 2))).toEqual([-10.5, 31.5]);
    expect(at(bin(5, 2, { gridfinityHalfAtEdgeX: "left" }))).toEqual([-31.5, 10.5]);
    expect(at(bin(5, 2, { gridfinityHalfAtEdge: false }))).toEqual([-31.5, -10.5, 10.5, 31.5]);
  });

  const settings = { gridfinityHalfGrid: true, gridfinityHalfAtEdge: true, gridfinityHalfAtEdgeX: "left", gridfinityHalfAtEdgeZ: "back" } as const;
  const made = (extra: object = {}) => canonicalizeShape(makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "gridfinity")!, { x: 0, z: 0 }, { ...settings, width: 62.5, depth: 62.5, ...extra }));

  it("keeps its settings in a shape, its defaults and the exact body's part", () => {
    const shape = made();
    expect(shape).toMatchObject({ ...settings, width: 62.5, depth: 62.5 });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(settings);
    expect(normalizeShapeCustomizations({ gridfinity: settings }, {})).toMatchObject({ gridfinity: settings });
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(settings);
    for (const other of [{ gridfinityHalfAtEdge: false }, { gridfinityHalfAtEdgeX: "right" }, { gridfinityHalfAtEdgeZ: "front" }] as const) expect(workplaneShapesEqual(shape, { ...shape, ...other })).toBe(false);
  });

  it("tells an AI when a setting does nothing", () => {
    const note = (shape: ReturnType<typeof made>, params: Record<string, unknown>) => idleSettingNote("update_object", params, { object: { id: shape.id, kind: shape.kind } }, [shape]);
    expect(note(made(), settings)).toBeNull();
    expect(note(made({ gridfinityHalfGrid: false, width: 83.5 }), { gridfinityHalfAtEdge: true })).toContain("gridfinityHalfGrid: true");
    expect(note(made({ gridfinityHalfAtEdge: false }), { gridfinityHalfAtEdgeX: "left" })).toContain("gridfinityHalfAtEdge: true");
    expect(note(made({ width: 83.5 }), { gridfinityHalfAtEdgeX: "left" })).toContain("whole feet only");
  });
});
