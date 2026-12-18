import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, splitShapeIfCrossed } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2764: a body narrowing at both ends goes through what every body goes through, on every kind that
 * narrows and together with the card's other settings - the mesh export and the cuts, a hole, a split, the compare.
 */

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function s(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 40, width: 30, depth: 40, height: 20, rotation: 0, locked: false, hidden: false, ...extra } as unknown as WorkplaneShape;
}

function volume(shape: WorkplaneShape | null | undefined) {
  if (!shape) return Number.NaN;
  const mesh = meshForShape(shape);
  let total = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[ia], mesh.vertices[ib], mesh.vertices[ic]];
    total += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(total);
}

const both = (id: string, extra: Partial<WorkplaneShape> = {}) => s(id, { narrowEnd: 10, narrowSide: "back", narrowBoth: true, ...extra });

describe("narrowing at both ends in the editor's operations (Discussion #2764)", () => {
  it("builds a box narrowing straight from the middle as a hexagon prism", () => {
    // Seen from above: 30 wide in the middle, 10 at both ends, 40 long.
    expect(volume(both("box"))).toBeCloseTo(40 * ((30 + 10) / 2) * 20, 0);
    expect(volume(both("box-start", { narrowStart: 0.5 }))).toBeCloseTo((20 * 30 + 20 * ((30 + 10) / 2)) * 20, 0);
  });

  it("narrows every kind that narrows: smaller than the plain body, and above what two one-ended narrowings would leave", () => {
    for (const kind of ["box", "roundedBox", "cylinder", "ellipse", "polygon", "wedge", "roundRoof"] as const) {
      const extra = { kind, ...(kind === "cylinder" || kind === "polygon" ? { width: 30, depth: 30 } : {}) } as Partial<WorkplaneShape>;
      const plain = volume(s(`${kind}-plain`, extra));
      const one = volume(s(`${kind}-one`, { ...extra, narrowEnd: 10, narrowSide: "back" }));
      const two = volume(both(`${kind}-both`, extra));
      expect(Number.isFinite(two), kind).toBe(true);
      expect(two, kind).toBeLessThan(plain - 1);
      expect(two, kind).toBeGreaterThan(plain - 2 * (plain - one) - 1);
    }
  });

  it("goes with the card's other settings: the start, the curve, a point, the other axis, a slope and a side drop", () => {
    const base = volume(both("base"));
    const cases: Array<[string, Partial<WorkplaneShape>]> = [
      ["starts later", { narrowStart: 0.6 }],
      ["bulging", { narrowCurve: 1 }],
      ["drawn in", { narrowCurve: -1 }],
      ["to points", { narrowEnd: 0 }],
      ["left and right", { narrowSide: "left" }],
      ["sloping too", { slopeEnd: 8, slopeSide: "back" }],
      ["sloping from the middle too", { slopeEnd: 8, slopeFrom: "middle" }],
      ["with a side drop", { sideDrop: 5 }],
      ["turned", { rotation: 30 }],
    ];
    for (const [name, extra] of cases) {
      const value = volume(both(name, extra));
      expect(Number.isFinite(value) && value > 0, name).toBe(true);
      if (name === "starts later" || name === "bulging") expect(value, name).toBeGreaterThan(base);
      if (name === "drawn in" || name === "to points") expect(value, name).toBeLessThan(base);
      if (name === "turned") expect(value, name).toBeCloseTo(base, 0);
    }
  });

  it("cuts its shape as a hole out of a plate", async () => {
    const plate = s("plate", { width: 80, depth: 80, height: 10, size: 80 });
    const hole = both("hole", { height: 10, hole: true });
    const built = (await buildGroupedShapeFromSelection([plate, hole], 1_000_000)).group;
    expect(built).toBeTruthy();
    expect(volume(built)).toBeCloseTo(80 * 80 * 10 - 40 * 20 * 10, -1);
  });

  it("splits across the middle into two equal halves", async () => {
    const result = await splitShapeIfCrossed(both("split"), { axis: "z", normal: [0, 0, 1], position: 0 });
    const pieces = (result as { parts: WorkplaneShape[] | null }).parts!;
    expect(pieces).toHaveLength(2);
    pieces.forEach((piece) => expect(volume(piece)).toBeCloseTo(40 * 20 * 20 / 2, -1));
  });

  it("is told apart from the one-ended narrowing when shapes are compared", () => {
    expect(workplaneShapesEqual(both("a"), both("a"))).toBe(true);
    expect(workplaneShapesEqual(both("a"), both("a", { narrowBoth: undefined }))).toBe(false);
  });
});
