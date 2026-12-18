import { describe, expect, it } from "vitest";
import { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shellSolid } from "@/lib/cadShell";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { archPartNaturalSize } from "@/lib/archPartShape";
import { MODELS } from "@/lib/archParts/engine";

function building(archPartModel = "rundbogenfenster", options: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.id === "archPart")!);
  const fields = { archPartModel, ...options };
  return { ...base, ...archPartNaturalSize(fields), ...fields, hole: false };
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
});
