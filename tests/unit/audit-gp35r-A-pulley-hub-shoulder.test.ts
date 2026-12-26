import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { createPulleyGeometry, MIN_BEARING_SHOULDER, MIN_PULLEY_WALL, PULLEY_BEARING_SPECS, pulleyMeasures } from "@/lib/pulleyGeometry";
import { libraryShapeAssets, makeShapeFromAsset, type ShapeCustomization } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const pulleyAsset = libraryShapeAssets.find((entry) => entry.id === "pulley")!;
const ropeAsset = libraryShapeAssets.find((entry) => entry.id === "ropePulley")!;
const makePulley = (groove: "gt2" | "v" | "round", custom: ShapeCustomization) =>
  makeShapeFromAsset(groove === "round" ? ropeAsset : pulleyAsset, { x: 0, z: 0 }, custom);

function toManifold(shape: WorkplaneShape) {
  const geo = createPulleyGeometry(shape);
  const position = geo.getAttribute("position");
  const index = geo.getIndex();
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: Float32Array.from(position.array),
    triVerts: index ? new Uint32Array(index.array) : Uint32Array.from({ length: position.count }, (_, i) => i),
  });
  mesh.merge();
  geo.dispose();
  return runtime.Manifold.ofMesh(mesh);
}

describe("GP35-RA: new pulley widens hub when single bearing shoulder sits inside it", () => {
  it("never detaches the hub or leaves a sub-1 mm web across all 5 bearings and 3 grooves", () => {
    const cases: Array<[string, "gt2" | "v" | "round", ShapeCustomization]> = [
      ["623 GT2 fl=1 band=2 (exact depth)", "gt2", { teeth: 26, pulleyBeltWidth: 2, pulleyFlange: 1, pulleyHubHeight: 4, pulleyHubDiameter: 7, pulleyBearing: "623" }],
      ["623 GT2 fl=0 band=4 (exact depth)", "gt2", { teeth: 26, pulleyBeltWidth: 4, pulleyFlange: 0, pulleyHubHeight: 4, pulleyHubDiameter: 7, pulleyBearing: "623" }],
      ["625 V fl=0 band=5 (exact depth)", "v", { pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveWidth: 5, pulleyGrooveDepth: 2, pulleyFlange: 0, pulleyHubHeight: 4, pulleyHubDiameter: 10, pulleyBearing: "625" }],
      ["688 GT2 fl=0 band=5 (exact depth)", "gt2", { teeth: 32, pulleyBeltWidth: 5, pulleyFlange: 0, pulleyHubHeight: 4, pulleyHubDiameter: 12, pulleyBearing: "688" }],
      ["608 GT2 fl=1 band=5 (exact depth)", "gt2", { teeth: 44, pulleyBeltWidth: 5, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" }],
      ["608 GT2 fl=1 band=5.2 (0.2mm web)", "gt2", { teeth: 44, pulleyBeltWidth: 5.2, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" }],
      ["608 V fl=1 band=5 (exact depth)", "v", { pulleyGroove: "v", pulleyDiameter: 30, pulleyGrooveWidth: 5, pulleyGrooveDepth: 2, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" }],
      ["608 round fl=1 rope=5 (0.5mm web)", "round", { pulleyGroove: "round", pulleyDiameter: 30, pulleyRopeDiameter: 5, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" }],
      ["6001 GT2 fl=1 band=6 (exact depth)", "gt2", { teeth: 54, pulleyBeltWidth: 6, pulleyFlange: 1, pulleyHubHeight: 6, pulleyHubDiameter: 18, pulleyBearing: "6001" }],
    ];

    for (const [label, groove, custom] of cases) {
      const shape = makePulley(groove, custom);
      const m = pulleyMeasures(shape);
      expect(m.bearingFit, label).toBe("ok");
      expect(m.bearing?.hasShoulder, label).toBe(true);
      const yBodyTop = 2 * m.flange + m.beltWidth;
      expect(yBodyTop, label).toBeLessThan(m.bearing!.depth + MIN_BEARING_SHOULDER);
      // Hub must wrap the bearing seat with full radial wall when the shoulder lies inside the hub.
      expect(m.hubRadius, label).toBeGreaterThanOrEqual(m.bearing!.seatRadius + MIN_PULLEY_WALL - 1e-9);
      const mf = toManifold(shape);
      expect(mf.status(), label).toBe("NoError");
      const parts = mf.decompose();
      expect(parts.length, label).toBe(1);
      parts.forEach((p) => p.delete());
      mf.delete();
    }
  });

  it("keeps hub narrow when the body alone holds the full retaining shoulder, and leaves saved 1.214.0 pulleys unchanged", () => {
    const withBodyShoulder = makePulley("gt2", { teeth: 44, pulleyBeltWidth: 6, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" });
    const m = pulleyMeasures(withBodyShoulder);
    expect(m.bearingFit).toBe("ok");
    // yBodyTop = 8.0 === depth(7) + shoulder(1): body holds the full shoulder, so hub only needs wall around throughRadius (7.15 + 0.8 = 7.95).
    expect(m.hubRadius).toBeCloseTo(m.bearing!.throughRadius + MIN_PULLEY_WALL, 6);

    // Saved 1.214.0 pulley (no pulleyV2) with a thin web keeps its exact legacy hubRadius.
    const freshThinWeb = makePulley("gt2", { teeth: 44, pulleyBeltWidth: 5.5, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" });
    const { pulleyV2: _dropped, ...legacyRaw } = freshThinWeb;
    const legacy = canonicalizeShape(legacyRaw as WorkplaneShape);
    expect(pulleyMeasures(legacy).hubRadius).toBeCloseTo(7, 6);
    expect(pulleyMeasures(freshThinWeb).hubRadius).toBeCloseTo(11 + MIN_PULLEY_WALL, 6);
  });

  it("checks double seats across all 5 bearings keep full radial wall and >= 1 mm middle shoulder", () => {
    for (const spec of PULLEY_BEARING_SPECS) {
      const shape = makePulley("gt2", {
        teeth: Math.max(40, Math.ceil((Math.PI * (spec.od + 6)) / 2)),
        pulleyBeltWidth: spec.width + 2,
        pulleyFlange: 1,
        pulleyHubHeight: spec.width + 1,
        pulleyHubDiameter: 10,
        pulleyBearing: spec.id,
        pulleyBearingCount: 2,
      });
      const m = pulleyMeasures(shape);
      expect(m.bearingFit, spec.id).toBe("ok");
      expect(m.bearing?.bothEnds, spec.id).toBe(true);
      expect(m.height - 2 * m.bearing!.depth, spec.id).toBeGreaterThanOrEqual(MIN_BEARING_SHOULDER - 1e-9);
      expect(m.hubRadius, spec.id).toBeGreaterThanOrEqual(m.bearing!.seatRadius + MIN_PULLEY_WALL - 1e-9);
    }
  });
});
