import { describe, expect, it } from "vitest";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { PROFILE_BAR_TYPES, profileBarStartFields, profileBarStartSize } from "@/lib/profileBar";
import { CORRUGATED_TYPES, corrugatedStartFields } from "@/lib/corrugatedSheet";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

/*
 * Rounded, then resized: the body is drawn as its stretched mesh. Taken back, the shape under the rounding has to be the
 * one that is drawn, as it is when the plain shape is scaled by percent or stretched in a group. A profile bar, an
 * arrow, a house roof, a shaped cylinder and a star kept their walls, head, edge, bulges or points at the old size.
 */
const volume = (shape: WorkplaneShape) => {
  const { vertices, faces } = meshForShape(shape);
  return Math.abs(faces.reduce((sum, [a, b, c]) => {
    const [p, q, r] = [vertices[a], vertices[b], vertices[c]];
    return sum + (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }, 0));
};
const made = (kind: string, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset(kind as never)!), id: "body", x: 0, z: 0, elevation: 0, hole: false, ...more } as WorkplaneShape);

const BODIES: Array<[string, WorkplaneShape]> = [
  ...CORRUGATED_TYPES.map((type): [string, WorkplaneShape] => [`corrugated sheet ${type}`, made("corrugatedSheet", { width: 60, height: 3, depth: 60, size: 60, ...corrugatedStartFields(type, 3) })]),
  ...PROFILE_BAR_TYPES.map((type): [string, WorkplaneShape] => {
    const { width, height } = profileBarStartSize({ profileBarType: type });
    return [`profile bar ${type}`, made("profileBar", { width, height, depth: 60, size: 60, ...profileBarStartFields(type, width, height) })];
  }),
  ["arrow", made("arrow")],
  ["house roof", made("houseRoof")],
  ["shaped cylinder", made("shapedCylinder", { shapedWall: 2 })],
  ["star", made("star")],
];

type Factors = readonly [width: number, height: number, depth: number];

/** The body rounded, its mesh pulled to the new size, and the rounding taken back. */
function takenBack(shape: WorkplaneShape, [w, h, d]: Factors) {
  const [width, depth] = [shapeWidth(shape), shapeDepth(shape)];
  const baked = canonicalizeShape({
    ...shape, kind: "mesh",
    importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: width, baseDepth: depth, baseHeight: shape.height, triangleCount: 1, sourceFormat: "stl" },
  } as WorkplaneShape);
  const entry: EdgeTreatmentHistoryEntry = { id: "e", createdAt: 1, feature: { kind: "fillet", amount: 0.5, edgeCount: 1 }, before: shape, appliedFrame: edgeTreatmentAppliedFrame(baked) };
  const pulled = canonicalizeShape({ ...baked, edgeTreatmentHistory: [entry], width: width * w, height: shape.height * h, depth: depth * d, size: Math.max(width * w, depth * d) });
  return restoreShapeBeforeEdgeTreatment(pulled, entry);
}

function scaledAlike(shape: WorkplaneShape, percent: number) {
  const result = scaleShapesByPercentKeepingZones([shape], percent, "each", () => 10000, [shape]);
  if (!result.ok) throw new Error(result.reason);
  return canonicalizeShape({ ...shape, ...result.patches[0].patch } as WorkplaneShape);
}

function stretchedInGroup(shape: WorkplaneShape, [w, h, d]: Factors) {
  const group = groupedShape([shape, { ...shape, id: "twin" }])!;
  return restoreGroupedChildren({ ...group, width: shapeWidth(group) * w, height: group.height * h, depth: shapeDepth(group) * d } as WorkplaneShape)[0];
}

/** The box and the shape's own measures. */
const measures = (shape: WorkplaneShape) => Object.fromEntries(Object.entries({ ...shape, width: shapeWidth(shape), depth: shapeDepth(shape) })
  .filter(([key]) => /^(width|depth|height|profileBar|corrugated|arrow|houseRoof|shaped|star)/.test(key) && key !== "shapeLocked")
  .map(([key, value]) => [key, typeof value === "number" ? Number(value.toFixed(3)) : value]));

describe("a shape resized after a rounding comes back with its walls at the size it is drawn", () => {
  it.each(BODIES)("%s: larger and smaller all round, as by percent", (_, shape) => {
    for (const factor of [2, 0.5]) {
      const back = takenBack(shape, [factor, factor, factor]);
      const wanted = scaledAlike(shape, factor * 100);
      expect(measures(back)).toEqual(measures(wanted));
      expect(volume(back) / volume(wanted)).toBeCloseTo(1, 3);
    }
  });

  it.each(BODIES)("%s: pulled in one direction, as in a stretched group", (_, shape) => {
    for (const factors of [[2, 1, 1], [1, 2, 1], [1, 1, 2], [0.5, 1, 1], [1, 1, 0.5]] as const) {
      const back = takenBack(shape, factors);
      const wanted = stretchedInGroup(shape, factors);
      expect(measures(back), String(factors)).toEqual(measures(wanted));
      expect(volume(back) / volume(wanted), String(factors)).toBeCloseTo(1, 3);
    }
  });

  it.each(BODIES)("%s: not resized, exactly as it was", (_, shape) => {
    expect(measures(takenBack(shape, [1, 1, 1]))).toEqual(measures(shape));
  });
});
