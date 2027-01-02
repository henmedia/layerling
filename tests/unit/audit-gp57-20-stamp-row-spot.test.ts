import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { STAMP_LAYOUT_GAP, stampRowOffsets } from "@/lib/cookieCutter";
import { fitTestSpot } from "@/lib/fitTest";

// Runs the editor's own lines that lay out cutter, stamp and handle, with plain boxes as bodies.
const source = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const from = source.indexOf("let created: WorkplaneShape[] = [cutter];");
const to = source.indexOf("const baseStatus =", from);

type Box = { id: string; x: number; z: number; width: number; depth: number; elevation: number; hidden?: boolean; note?: boolean };
const box = (id: string, x: number, z: number, width: number, depth: number, more: Partial<Box> = {}): Box => ({ id, x, z, width, depth, elevation: 0, ...more });
const bounds = (shape: Box) => ({ minX: shape.x - shape.width / 2, maxX: shape.x + shape.width / 2, minZ: shape.z - shape.depth / 2, maxZ: shape.z + shape.depth / 2, minY: shape.elevation, maxY: shape.elevation + 5 });

function layOut(others: Box[], stamp = true): Box[] {
  expect(from).toBeGreaterThan(0);
  expect(to).toBeGreaterThan(from);
  const drawing = box("drawing", 10, 5, 40, 40);
  const scope = {
    cutter: box("cutter", 10, 5, 50, 50), stampObject: stamp ? box("stamp", 0, 0, 39, 39) : null, handleObject: stamp ? box("handle", 0, 0, 26, 26) : null,
    options: { stamp }, stampYaw: 0, stampFloor: 0, activeRotationPivot: null, targets: [drawing], shapesRef: { current: [drawing, ...others] },
    canonicalizeShape: (shape: Box) => shape, withSelectionPivot: (shape: Box) => shape, isNonSolidShape: (shape: Box) => Boolean(shape.note),
    boundsForShapesOfVertices: ([shape]: Box[]) => bounds(shape), meshAabb: bounds, stampRowOffsets, fitTestSpot, STAMP_LAYOUT_GAP,
  };
  const js = ts.transpileModule(`${source.slice(from, to)}\nreturn created;`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  return new Function(...Object.keys(scope), js)(...Object.values(scope)) as Box[];
}

const meets = (a: Box, b: Box) => {
  const p = bounds(a);
  const q = bounds(b);
  return p.maxX > q.minX && p.minX < q.maxX && p.maxZ > q.minZ && p.minZ < q.maxZ;
};
/** The row's middle; 50 + 39 + 26 mm and two gaps wide. */
const middle = (row: Box[]) => [(bounds(row[0]).minX + bounds(row[2]).maxX) / 2, row[0].z];

describe("Audit gp57-20: where cutter, stamp and handle are put", () => {
  it("lays the row where the drawing was when the place is free, whatever the drawing itself covered", () => {
    expect(middle(layOut([]))).toEqual([10, 5]);
    expect(middle(layOut([box("far", 200, 5, 20, 20), box("hidden", 60, 5, 20, 20, { hidden: true }), box("note", 60, 5, 20, 20, { note: true })]))).toEqual([10, 5]);
  });

  it("puts the row in front of what stands beside the drawing instead of over it", () => {
    const others = [box("left", -45, 0, 20, 20), box("right", 60, 10, 20, 20)];
    const row = layOut(others);
    expect(row.map((shape) => shape.id)).toEqual(["cutter", "stamp", "handle"]);
    for (const shape of row) for (const other of others) expect(meets(shape, other), `${shape.id} over ${other.id}`).toBe(false);
    // 10 mm clear of the frontmost of them, its parts still in one line.
    expect(middle(row)).toEqual([10, 20 + 10 + 25]);
    expect(new Set(row.map((shape) => shape.z)).size).toBe(1);
  });

  it("leaves a cutter without a stamp where the drawing was", () => {
    expect(layOut([box("right", 30, 5, 20, 20)], false)).toEqual([box("cutter", 10, 5, 50, 50)]);
  });
});
