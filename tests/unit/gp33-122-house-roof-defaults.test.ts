import { describe, expect, it } from "vitest";
import { HOUSE_ROOF_KEYS, HOUSE_ROOF_TYPES, houseRoofFaces, type HouseRoofBox } from "@/lib/houseRoof";
import { houseRoofSettingsPatch } from "@/lib/houseRoofEdit";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { ShapeCustomization, WorkplaneShape } from "@/types/layerling";

/*
 * "Save as default" on a house roof (point A1 of 25.12.2026): its settings were dropped, so a shed roof saved only its
 * height and the next roof was a steep hip roof, and a gable roof, as high as the hip roof, saved nothing at all.
 */

const asset = shapeDefaultsAsset("houseRoof")!;
const roof = (customization?: ShapeCustomization) => canonicalizeShape(makeShapeFromAsset(asset, undefined, customization));
const changed = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => canonicalizeShape({ ...shape, ...patch });
const boxOf = (shape: WorkplaneShape): HouseRoofBox => ({ width: shapeWidth(shape), depth: shapeDepth(shape), height: shape.height });

/** A new roof made with the defaults a roof saves, written into the workspace and read back as after a reload. */
function made(shape: WorkplaneShape) {
  const saved = shapeDefaultsFromShape(shape);
  const kept = normalizeWorkspaceSettings(JSON.parse(JSON.stringify({ shapeCustomizations: saved ? { houseRoof: saved } : {} })));
  return { saved, shape: roof(kept.shapeCustomizations.houseRoof) };
}

function expectSameRoof(next: WorkplaneShape, shape: WorkplaneShape) {
  for (const key of ["width", "depth", "height"] as const) expect(boxOf(next)[key], key).toBeCloseTo(boxOf(shape)[key], 6);
  for (const key of HOUSE_ROOF_KEYS) {
    if (key === "houseRoofType") expect(next[key]).toBe(shape[key]);
    else expect(next[key], key).toBeCloseTo(shape[key]!, 6);
  }
  const [was, is] = [houseRoofFaces(shape, boxOf(shape)).flat(), houseRoofFaces(next, boxOf(next)).flat()];
  expect(is).toHaveLength(was.length);
  is.forEach((p, i) => expect(Math.hypot(p.x - was[i].x, p.y - was[i].y, p.z - was[i].z)).toBeLessThan(1e-5));
}

describe("Save as default on a house roof", () => {
  it("makes the next roof the same, for every type of roof", () => {
    for (const houseRoofType of HOUSE_ROOF_TYPES) {
      const start = roof();
      const chosen = changed(start, houseRoofSettingsPatch(start, { houseRoofType }));
      const shapes = [
        chosen,
        changed(chosen, houseRoofSettingsPatch(chosen, { houseRoofPitch: 25, houseRoofLowerPitch: 60 })),
        changed(chosen, houseRoofSettingsPatch(chosen, { houseRoofOverhang: 9, houseRoofEdge: 2.5, houseRoofBreak: 40, houseRoofHip: 70 })),
        changed(chosen, houseRoofSettingsPatch(chosen, {}, { length: 120, width: 44 })),
        // Resized by its handles: the pitch follows the box, also where it is pressed flatter than twice its upright edge
        // (a broken roof only down to 1 degree, the flattest a setting may be: below, its two pitches would lose their proportion).
        changed(chosen, { width: 100, depth: 40, height: 33 }),
        changed(chosen, { height: houseRoofType === "gambrel" || houseRoofType === "mansard" ? 2.4 : 1.4 }),
      ];
      for (const shape of shapes) {
        const { saved, shape: next } = made(shape);
        if (houseRoofType !== "hip") expect(saved).toMatchObject({ houseRoofType });
        expectSameRoof(next, shape);
        // And saving the new one says the same: "Save as default" is no longer offered for it.
        expect(shapeDefaultsFromShape(next)).toEqual(saved);
      }
    }
  });

  it("saves a gable roof, which is as high as the hip roof it came from", () => {
    const start = roof();
    const gable = changed(start, houseRoofSettingsPatch(start, { houseRoofType: "gable" }));
    expect(gable.height).toBeCloseTo(start.height, 9);
    expect(shapeDefaultsFromShape(gable)).toEqual({ houseRoofType: "gable" });
    expect(shapeDefaultsFromShape(start)).toBeNull();
  });

  it("keeps the height of a roof stretched to a pitch beyond what a setting may be, even the app's own height", () => {
    // 27.85 mm high as a new roof, but over a depth of 4 mm: 85.7 degrees, more than the 80 a default may hold.
    const steep = changed(changed(roof(), houseRoofSettingsPatch(roof(), { houseRoofType: "gable" })), { depth: 4 });
    expect(steep.houseRoofPitch!).toBeGreaterThan(80);
    const { shape: next } = made(steep);
    expect(boxOf(next)).toEqual(boxOf(steep));
    expect(next.houseRoofPitch).toBeCloseTo(steep.houseRoofPitch!, 6);
  });

  it("still reads the defaults 1.214.0 saved, a height alone, as it did", () => {
    const next = roof({ height: 54.7023 });
    expect(next).toMatchObject({ houseRoofType: "hip", height: 54.7023 });
  });
});
