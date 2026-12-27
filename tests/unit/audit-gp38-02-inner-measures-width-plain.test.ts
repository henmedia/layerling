import { describe, expect, it } from "vitest";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { PROFILE_BAR_TYPES } from "@/lib/profileBar";
import { innerMeasuresScaledPatch, scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

const make = (kind: WorkplaneShape["kind"], id: string, fields: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    ...makeShapeFromAsset(shapeDefaultsAsset(kind)!),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...fields,
  } as WorkplaneShape);

describe("Audit gp38-02: inner-measure scaling uses shapeWidth/shapeDepth and plain guard", () => {
  it("innerMeasuresScaledPatch scales profileBar and arrow identically whether width/depth come from explicit fields or size", () => {
    for (const type of PROFILE_BAR_TYPES) {
      const explicit = {
        kind: "profileBar",
        id: "pb",
        name: "pb",
        color: "#fff",
        x: 0,
        z: 0,
        elevation: 0,
        size: 40,
        width: 40,
        depth: 60,
        height: 40,
        rotation: 0,
        profileBarType: type,
        profileBarWeb: 12,
        profileBarFlange: 8,
        profileBarSlot: 12,
      } as WorkplaneShape;
      const fromSize = { ...explicit, width: undefined } as unknown as WorkplaneShape;
      expect(innerMeasuresScaledPatch(fromSize, 2, 2, 2), `profileBar ${type}`).toEqual(
        innerMeasuresScaledPatch(explicit, 2, 2, 2),
      );
    }

    for (const style of ["straight", "curved"] as const) {
      const explicit = {
        kind: "arrow",
        id: "ar",
        name: "ar",
        color: "#fff",
        x: 0,
        z: 0,
        elevation: 0,
        size: 80,
        width: 80,
        depth: 80,
        height: 4,
        rotation: 0,
        arrowStyle: style,
        arrowShaft: 30,
        arrowHead: 30,
        arrowHeadWidth: 30,
      } as WorkplaneShape;
      const fromSize = { ...explicit, width: undefined, depth: undefined } as unknown as WorkplaneShape;
      expect(innerMeasuresScaledPatch(fromSize, 2, 2, 2), `arrow ${style}`).toEqual(
        innerMeasuresScaledPatch(explicit, 2, 2, 2),
      );
    }
  });

  it("restoreGroupedChildren and restoreShapeBeforeEdgeTreatment also resolve width/depth for profileBar and arrow", () => {
    const barExplicit = {
      kind: "profileBar",
      id: "pb",
      name: "pb",
      color: "#fff",
      x: 0,
      z: 0,
      elevation: 0,
      size: 40,
      width: 40,
      depth: 60,
      height: 40,
      rotation: 0,
      profileBarType: "slotted",
    } as WorkplaneShape;
    const barFromSize = { ...barExplicit, width: undefined } as unknown as WorkplaneShape;

    const arrowExplicit = {
      kind: "arrow",
      id: "ar",
      name: "ar",
      color: "#fff",
      x: 0,
      z: 0,
      elevation: 0,
      size: 80,
      width: 80,
      depth: 80,
      height: 4,
      rotation: 0,
      arrowStyle: "curved",
      arrowShaft: 30,
      arrowHead: 30,
      arrowHeadWidth: 30,
    } as WorkplaneShape;
    const arrowFromSize = { ...arrowExplicit, width: undefined, depth: undefined } as unknown as WorkplaneShape;

    const groupOf = (child: WorkplaneShape, baseW: number, baseD: number, baseH: number) => ({
      id: "g",
      name: "g",
      kind: "box",
      color: "#fff",
      x: 0,
      z: 0,
      elevation: 0,
      width: baseW * 2,
      depth: baseD * 2,
      height: baseH * 2,
      size: Math.max(baseW, baseD) * 2,
      rotation: 0,
      groupedShapes: [child],
      groupedBaseWidth: baseW,
      groupedBaseDepth: baseD,
      groupedBaseHeight: baseH,
    } as WorkplaneShape);

    const [restoredBarExplicit] = restoreGroupedChildren(groupOf(barExplicit, 40, 60, 40));
    const [restoredBarFromSize] = restoreGroupedChildren(groupOf(barFromSize, 40, 60, 40));
    expect(restoredBarFromSize.profileBarSlot).toBeCloseTo(restoredBarExplicit.profileBarSlot!, 6);
    expect(restoredBarFromSize.profileBarBore).toBeCloseTo(restoredBarExplicit.profileBarBore!, 6);

    const [restoredArrowExplicit] = restoreGroupedChildren(groupOf(arrowExplicit, 80, 80, 4));
    const [restoredArrowFromSize] = restoreGroupedChildren(groupOf(arrowFromSize, 80, 80, 4));
    expect(restoredArrowFromSize.arrowHead).toBeCloseTo(restoredArrowExplicit.arrowHead!, 6);
    expect(restoredArrowFromSize.arrowHeadWidth).toBeCloseTo(restoredArrowExplicit.arrowHeadWidth!, 6);

    const restoreEdge = (before: WorkplaneShape, w: number, d: number, h: number) => {
      const entry: EdgeTreatmentHistoryEntry = {
        id: "e1",
        feature: { id: "f1", kind: "fillet", radius: 1, edgeIds: [1] },
        before,
        appliedFrame: {
          x: 0, z: 0, elevation: 0, width: w, depth: d, height: h,
          rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false,
        },
      };
      const baked = {
        ...before,
        width: w * 2, depth: d * 2, height: h * 2, size: Math.max(w, d) * 2,
        importedMesh: { positions: [0, 0, 0], baseWidth: w, baseDepth: d, baseHeight: h, triangleCount: 0, sourceFormat: "json" as const },
        edgeTreatmentHistory: [entry],
      } as WorkplaneShape;
      return restoreShapeBeforeEdgeTreatment(baked, entry);
    };

    const edgeBarExplicit = restoreEdge(barExplicit, 40, 60, 40);
    const edgeBarFromSize = restoreEdge(barFromSize, 40, 60, 40);
    expect(edgeBarFromSize.profileBarSlot).toBeCloseTo(edgeBarExplicit.profileBarSlot!, 6);
    expect(edgeBarFromSize.profileBarBore).toBeCloseTo(edgeBarExplicit.profileBarBore!, 6);

    const edgeArrowExplicit = restoreEdge(arrowExplicit, 80, 80, 4);
    const edgeArrowFromSize = restoreEdge(arrowFromSize, 80, 80, 4);
    expect(edgeArrowFromSize.arrowHead).toBeCloseTo(edgeArrowExplicit.arrowHead!, 6);
    expect(edgeArrowFromSize.arrowHeadWidth).toBeCloseTo(edgeArrowExplicit.arrowHeadWidth!, 6);
  });

  it("scaleShapesByPercent does not write parametric inner-measure fields onto grouped or baked shapes", () => {
    const sheet = make("corrugatedSheet", "s", { width: 60, depth: 60, height: 3, corrugatedThickness: 0.8, corrugatedPitch: 7.5 });
    const grouped = { ...sheet, groupedShapes: [make("box", "b")] } as WorkplaneShape;
    const resGrouped = scaleShapesByPercent([grouped], 200, "each", () => 2000);
    expect(resGrouped.ok).toBe(true);
    if (resGrouped.ok) {
      expect(resGrouped.patches[0].patch).not.toHaveProperty("corrugatedPitch");
      expect(resGrouped.patches[0].patch).not.toHaveProperty("corrugatedThickness");
    }

    const bar = make("profileBar", "pb", { width: 20, depth: 60, height: 20 });
    const baked = { ...bar, cadBrep: "BREP" } as WorkplaneShape;
    const resBaked = scaleShapesByPercent([baked], 200, "each", () => 2000);
    expect(resBaked.ok).toBe(true);
    if (resBaked.ok) {
      expect(resBaked.patches[0].patch).not.toHaveProperty("profileBarWeb");
      expect(resBaked.patches[0].patch).not.toHaveProperty("profileBarFlange");
    }

    // Control: a plain shape still scales its inner measures as before.
    const resPlain = scaleShapesByPercent([sheet], 200, "each", () => 2000);
    expect(resPlain.ok).toBe(true);
    if (resPlain.ok) {
      expect(resPlain.patches[0].patch.corrugatedPitch).toBeCloseTo(15, 6);
      expect(resPlain.patches[0].patch.corrugatedThickness).toBeCloseTo(1.6, 6);
    }
  });
});
