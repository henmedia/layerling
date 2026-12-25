import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { groupOpensAsDrawn, groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { HOUSE_ROOF_TYPES, type HouseRoofType } from "@/lib/houseRoof";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A house roof in a resized group (point A2 of 25.12.2026): opened, it kept its upright edge and its overhang in
 * millimetres, so a roof at half its size had twice the edge and a flatter pitch than the one that was drawn.
 */

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const asset = libraryShapeAssets.find((entry) => entry.kind === "houseRoof")!;
const box = (patch: Partial<WorkplaneShape>): WorkplaneShape => canonicalizeShape({ id: "box", name: "Box", kind: "box", color: "#3b82f6", x: 0, z: 0, elevation: 0, width: 80, depth: 56, height: 30, size: 80, rotation: 0, ...patch });
const roof = (fields: Partial<WorkplaneShape> = {}, place: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 30 }, { houseRoofEdge: 10, ...fields } as never), id: "roof", ...place });

/** The house and its roof as one group, stretched along its three sides. */
function stretched(parts: WorkplaneShape[], sx: number, sy: number, sz: number) {
  const group = groupedShape(parts)!;
  const width = shapeWidth(group) * sx;
  const depth = shapeDepth(group) * sz;
  return canonicalizeShape({ ...group, width, depth, height: group.height * sy, size: resizedShapeSize(width, depth) });
}

/** The part of the group as it is drawn, which is its own body stretched: every corner on a corner of the opened part, and back. */
function furthestCorner(part: WorkplaneShape, opened: WorkplaneShape, factors: [number, number, number]) {
  const alone = (shape: WorkplaneShape) => meshForShape({ ...shape, x: 0, z: 0, elevation: 0, rotation: 0 }).vertices;
  const drawn = alone(part).map(([x, y, z]) => [x * factors[0], y * factors[1], z * factors[2]]);
  const built = alone(opened);
  const reach = (from: number[][], to: number[][]) => Math.max(...from.map((p) => Math.min(...to.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))));
  return Math.max(reach(drawn, built), reach(built, drawn));
}

describe("a house roof in a resized group", () => {
  it("opens with its edge, its overhang and its pitch at the size the group gives it", () => {
    const group = stretched([box({}), roof({ houseRoofType: "gable" })], 0.5, 0.5, 0.5);
    const opened = restoreGroupedChildren(group)[1];
    expect(opened.houseRoofEdge).toBeCloseTo(5, 9);
    expect(opened.houseRoofOverhang).toBeCloseTo(2, 9);
    expect(opened.houseRoofPitch).toBeCloseTo(40, 6);
    expect(groupOpensAsDrawn(group)).toBe(true);
  });

  it("is the drawn body for every type when the group grows or shrinks evenly, or in height alone", () => {
    for (const houseRoofType of HOUSE_ROOF_TYPES) {
      const part = roof({ houseRoofType });
      for (const [sx, sy, sz] of [[0.5, 0.5, 0.5], [2.4, 2.4, 2.4], [1, 1.7, 1], [0.8, 0.3, 0.8]] as const) {
        const group = stretched([box({}), part], sx, sy, sz);
        const opened = restoreGroupedChildren(group)[1];
        expect(furthestCorner(part, opened, [sx, sy, sz]), `${houseRoofType} ${sx} ${sy} ${sz}`).toBeLessThan(1e-3);
        expect(groupOpensAsDrawn(group), `${houseRoofType} ${sx} ${sy} ${sz}`).toBe(true);
      }
    }
  });

  it("opens exactly under an uneven stretch only where the roof has no slopes at its ends", () => {
    const opens: Record<HouseRoofType, boolean> = { gable: true, gambrel: true, shed: true, hip: false, halfHip: false, mansard: false };
    for (const houseRoofType of HOUSE_ROOF_TYPES) {
      const part = roof({ houseRoofType });
      for (const factors of [[1.6, 1, 1], [1, 1, 0.7], [1.3, 0.8, 0.6]] as [number, number, number][]) {
        const group = stretched([box({}), part], ...factors);
        const opened = restoreGroupedChildren(group)[1];
        const drawn = furthestCorner(part, opened, factors) < 1e-3;
        expect(drawn, `${houseRoofType} ${factors}`).toBe(opens[houseRoofType]);
        expect(groupOpensAsDrawn(group), `${houseRoofType} ${factors}`).toBe(opens[houseRoofType]);
      }
    }
  });

  it("follows the group's axes when the roof is turned a quarter in it", () => {
    const part = roof({ houseRoofType: "gable" }, { rotation: 90 });
    const group = stretched([box({ width: 56, depth: 80 }), part], 1, 1, 1.5);
    const opened = restoreGroupedChildren(group)[1];
    // The group's depth is the turned roof's width, along its ridge: the slopes stay as they are.
    expect(shapeWidth(opened)).toBeCloseTo(88 * 1.5, 6);
    expect(opened.houseRoofPitch).toBeCloseTo(40, 6);
    expect(opened.houseRoofEdge).toBeCloseTo(10, 9);
    expect(groupOpensAsDrawn(group)).toBe(true);
  });

  it("stays whole where the edge would grow past what a roof may have, and comes out untouched when nothing is resized", () => {
    const part = roof({ houseRoofType: "gable", houseRoofEdge: 60 } as never);
    expect(groupOpensAsDrawn(stretched([box({}), part], 1.5, 1.5, 1.5))).toBe(true);
    expect(groupOpensAsDrawn(stretched([box({}), part], 3, 3, 3))).toBe(false);
    const { houseRoofType, houseRoofPitch, houseRoofLowerPitch, houseRoofBreak, houseRoofHip, houseRoofOverhang, houseRoofEdge } = part;
    expect(restoreGroupedChildren(groupedShape([box({}), part])!)[1]).toMatchObject({ houseRoofType, houseRoofPitch, houseRoofLowerPitch, houseRoofBreak, houseRoofHip, houseRoofOverhang, houseRoofEdge, height: part.height });
  });
});
