import { describe, expect, it } from "vitest";
import { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import { shellSolid } from "@/lib/cadShell";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { archPartNaturalSize } from "@/lib/archPartShape";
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
  it("matches mesh volume within 0.5% for hollow and solid cottage chimney pots", () => {
    exactWithinHalfPct(building("cottage_aussenkamin"));
    exactWithinHalfPct(building("cottage_aussenkamin", { archPartHollow: false }));
    exactWithinHalfPct(building("cottage_aussenkamin", { archPartWidth: 8, archPartHeight: 12 }));
  });
  it("keeps eyebrow thatch dormer valid at high relief", () => {
    exactWithinHalfPct(building("cottage_reetgaube_eyebrow", { archPartRelief: 12 }));
  });
  it("keeps flower-box window bevel valid at small heights and high relief", () => {
    exactWithinHalfPct(building("blumenkastenfenster", { archPartWidth: 8, archPartHeight: 12 }));
    exactWithinHalfPct(building("blumenkastenfenster", { archPartRelief: 12 }));
  });
  it("keeps bay window roof pyramid valid at small heights and high relief", () => {
    exactWithinHalfPct(building("erker", { archPartWidth: 8, archPartHeight: 12 }));
    exactWithinHalfPct(building("erker", { archPartRelief: 12 }));
  });
  it("splits self-intersecting bowtie quads in small arch parts cleanly", () => {
    exactWithinHalfPct(building("cottage_eichentuer_guckfenster", { archPartWidth: 4, archPartHeight: 6 }));
    exactWithinHalfPct(building("gotik_portal_wimperg", { archPartWidth: 8, archPartHeight: 12 }));
    exactWithinHalfPct(building("rundgaube", { archPartWidth: 4, archPartHeight: 6 }));
    exactWithinHalfPct(building("spitzgaube", { archPartWidth: 30, archPartHeight: 10 }));
  });
});
