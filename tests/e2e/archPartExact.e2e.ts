import { describe, expect, it } from "vitest";
import { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import { shellSolid } from "@/lib/cadShell";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { archPartNaturalSize, archSolidPlan } from "@/lib/archPartShape";
import { archPartSolid } from "@/lib/archPartSolid";
import { MODELS } from "@/lib/archParts/engine";

function building(archPartModel = "rundbogenfenster", options: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.id === "archPart")!);
  const fields = { archPartModel, ...options };
  return { ...base, ...archPartNaturalSize(fields), ...fields, hole: false };
}

function meshVolume(shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    if (!p0 || !p1 || !p2) continue;
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1]) + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2]) + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return Math.abs(vol6) / 6;
}

function exactWithinHalfPct(shape: WorkplaneShape) {
  const mark = cad.checkpoint();
  try {
    const solid = exact(shape);
    expect(cadHasSolidBody(cad, solid)).toBe(true);
    expect(Math.abs(cad.getVolume(solid) / meshVolume(shape) - 1)).toBeLessThan(0.005);
  } finally {
    cad.releaseSince(mark);
  }
}

function exactOrNullPlan(shape: WorkplaneShape) {
  if (!archSolidPlan(shape)) return;
  exactWithinHalfPct(shape);
}

describe("Building parts as CAD bodies", () => {
  it.each(MODELS.map((model) => model.id))("keeps all pieces of %s", (model) => {
    const mark = cad.checkpoint();
    try {
      exact(building(model));
    } finally {
      cad.releaseSince(mark);
    }
  });
  it.each(["nasenschild_zunft", "schornstein", "cottage_aussenkamin"])("respects the print pose of %s", (model) => {
    exact(building(model, { archPartPose: "print" }));
  });
  it("places stretched, turned and mirrored parts", () => {
    exact(building("kassettentuer", { rotation: 33, mirrorZ: true, height: 7, depth: 34, width: 23, elevation: 3 }));
    exact(building("satteldachgaube", { archPartRoofAngle: 52, archPartOpenPanes: false }));
    exact(building("rundbogenfenster", { archPartCutout: true }));
  });
  it("exports the arched window to STEP", async () => {
    const shape = building();
    expect(stepSourceForShape(shape)).toBe("enclosure");
    metricsMatch(await stepBody([shape]), shape, true);
  });
  it("uses the frame as a STEP hole", () => verifyCut(building()));
  it("cuts the opening through the wall", () => verifyCut(building("rundbogenfenster", { archPartCutout: true })));
  it("hollows a single extruded wall opening", () => {
    const solid = exact(building("rundbogenfenster", { archPartCutout: true }));
    const hollow = shellSolid(cad, solid, 0.4, "top");
    expect(cadHasSolidBody(cad, hollow)).toBe(true);
    expect(cad.getVolume(hollow)).toBeLessThan(cad.getVolume(solid));
  });
  it("can fillet, chamfer and grow an outward edge", () => checkEdges(exact(building())));
  it("keeps cottage chimney pots valid as exact solids for both upright and legacy meshes", () => {
    // New shapes (archPartPotUpright: true from makeShapeFromAsset): both hollow and solid match mesh volume and bounds.
    exact(building("cottage_aussenkamin"));
    exact(building("cottage_aussenkamin", { archPartHollow: false }));
    // Legacy saved shapes (without archPartPotUpright): hollow matches mesh; solid still yields a valid exact solid.
    exact(building("cottage_aussenkamin", { archPartPotUpright: undefined }));
    for (const opts of [{ archPartHollow: false, archPartPotUpright: undefined }, { archPartWidth: 8, archPartHeight: 12 }]) {
      const shape = building("cottage_aussenkamin", opts);
      const plan = archSolidPlan(shape);
      expect(plan).not.toBeNull();
      const mark = cad.checkpoint();
      try {
        const solid = archPartSolid(cad, plan!);
        expect(cadHasSolidBody(cad, solid)).toBe(true);
        expect(cad.isValid(solid)).toBe(true);
        expect(cad.getVolume(solid)).toBeGreaterThan(0);
      } finally {
        cad.releaseSince(mark);
      }
    }
  });
  it("keeps eyebrow thatch dormer valid at high relief or falls back to mesh", () => {
    exactOrNullPlan(building("cottage_reetgaube_eyebrow", { archPartRelief: 12 }));
    exactOrNullPlan(building("cottage_reetgaube_eyebrow", { archPartWidth: 30, archPartHeight: 6 }));
  });
  it("keeps flower-box window bevel valid at small heights and high relief or falls back to mesh", () => {
    exactOrNullPlan(building("blumenkastenfenster", { archPartWidth: 8, archPartHeight: 12 }));
    exactOrNullPlan(building("blumenkastenfenster", { archPartRelief: 12 }));
  });
  it("falls back to mesh when bay window roof pyramid is inverted", () => {
    expect(archSolidPlan(building("erker", { archPartWidth: 8, archPartHeight: 12 }))).toBeNull();
    expect(archSolidPlan(building("erker", { archPartRelief: 12 }))).toBeNull();
    expect(archSolidPlan(building("erker", { archPartHeight: 20, archPartRelief: 3 }))).toBeNull();
  });
  it("splits self-intersecting bowtie quads or falls back to mesh in small arch parts", () => {
    exactOrNullPlan(building("cottage_eichentuer_guckfenster", { archPartWidth: 4, archPartHeight: 6 }));
    exactOrNullPlan(building("gotik_portal_wimperg", { archPartWidth: 8, archPartHeight: 12 }));
    exactOrNullPlan(building("rundgaube", { archPartWidth: 4, archPartHeight: 6 }));
    expect(archSolidPlan(building("spitzgaube", { archPartWidth: 30, archPartHeight: 10 }))).toBeNull();
  });
});
