import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import { GUIDE_SECTIONS } from "@/lib/guideLinks";

const viewport = readFileSync(join(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
const inspector = readFileSync(join(process.cwd(), "apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");
const overlayTypes = readFileSync(join(process.cwd(), "apps/web/src/components/workplane/transformOverlayTypes.ts"), "utf8");

function body(source: string, start: string, length = 6000) {
  const at = source.indexOf(start);
  expect(at, start).toBeGreaterThan(-1);
  return source.slice(at, at + length);
}

describe("Antigravity round 39, fork B", () => {
  it("2: a proportional size for several bodies is passed in millimetres, not read again in the workspace unit", () => {
    const apply = body(viewport, "const applyTypedSelectionSize = useCallback(");
    expect(apply).toContain("mm: (axis === \"width\" ? frame.width : axis === \"depth\" ? frame.depth : frame.height) * factor");
    expect(apply).toContain("const value = entry.mm ?? resolveMeasureMm(entry.text, extent);");
    expect(apply).not.toMatch(/text: String\(\(axis === "width"/);
  });

  it("3: a dimension box left as it opened applies nothing, and the height's formula is matched on the real height", () => {
    expect(overlayTypes).toMatch(/export type EditingDimension = \{[^}]*original: string;/);
    const commit = body(viewport, "const commitDimensionEdit = useCallback(", 1600);
    expect(commit).toContain("if (edit.value.trim() === edit.original.trim()) {");
    const begin = body(viewport, "const beginDimensionEdit = useCallback(", 1400);
    expect(begin).toContain("elevationFormulaFor(currentLiftElevation() ?? parseMeasureMm(mark.label))");
    expect(begin).toContain("value, original: value });");
    expect(body(viewport, "const beginLiftEdit = useCallback(", 1600)).toContain("original: value,");
  });

  it("17: the formula goes to and comes from the body's own side the mark stands for", () => {
    expect(body(viewport, "const formulaForDimensionMark = useCallback(", 900)).toContain("const axis = ownAxisForMark(shape, mark.axis);");
    expect(body(viewport, "const dimensionPatchFor = useCallback(", 1500)).toContain("DIMENSION_FORMULA_FIELDS[ownAxisForMark(shape, axis)]");
  });

  it("4: millimetre fields read and show the workspace unit", () => {
    [
      "topFillet", "bottomFillet", "cornerFillet-backLeft", "cornerFillet-backRight", "cornerFillet-frontRight", "cornerFillet-frontLeft",
      "slopeEnd", "sideDrop", "narrowEnd", "tagBackSize", "tagBackDepth", "nameTagLogoSize", "nameTagFinishedWidth", "letterEdgeSize",
      "coveRadius", "coveLand", "hingeConeSize", "hingeKnuckleWidth", "latchWidth", "latchGrip", "latchSpacing", "gearRim",
      "screwHoleHead", "portCorner", "cornerReliefDiameter",
    ].forEach((key) => expect(propertyUsesLengthUnit(key), key).toBe(true));
    // Counts, angles and ratios stay as they are.
    ["teeth", "slopeAngle", "slopeCurve", "narrowCurve"].forEach((key) => expect(propertyUsesLengthUnit(key), key).toBe(false));
  });

  it("28.1: the group holes card opens a guide section that exists", () => {
    const sections = [...inspector.matchAll(/data-help-section-all="([A-Za-z]+)"/g)].map((match) => match[1]);
    expect(sections).toContain("grouping");
    sections.forEach((section) => expect(Object.keys(GUIDE_SECTIONS), section).toContain(section));
  });
});
