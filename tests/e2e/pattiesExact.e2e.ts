import { describe, expect, it } from "vitest";
import { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { shellSolid } from "@/lib/cadShell";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { PATTIES_PRESETS, type PattiesSettings } from "@/lib/pattiesPattern";

function plate(options: Partial<PattiesSettings> = {}, changes: Partial<WorkplaneShape> = {}) {
  const asset = toolbarShapeAssets.find((a) => a.kind === "patties")!;
  const base = makeShapeFromAsset(asset);
  return { ...base, patties: { ...base.patties, ...options }, hole: false, ...changes } as WorkplaneShape;
}

describe("Patties as CAD bodies", () => {
  it.each<Partial<PattiesSettings>>([
    { mode: "sunk", count: 4 },
    { mode: "raised", count: 4 },
    { mode: "pieces", count: 4 },
    { mode: "stencil", tilt: 18, count: 4 },
    { mode: "pieces", count: 4, tilt: -15 },
    { outline: "round", pattern: "diamonds", count: 4 },
    { outline: "fan", pattern: "dots", count: 4 },
    { pattern: "motif", count: 2, layout: "polar" },
    { outline: "star", count: 3 },
  ])("matches the mesh for %j", (options) => {
    const mark = cad.checkpoint();
    try {
      exact(plate(options));
    } finally {
      cad.releaseSince(mark);
    }
  });

  const exactPresets = Object.keys(PATTIES_PRESETS).filter((k) => k !== "waves" && k !== "herringbone" && k !== "motif");
  it.each(exactPresets)("matches the %s preset", (key) => {
    const pattern = key as keyof typeof PATTIES_PRESETS;
    const mark = cad.checkpoint();
    try {
      exact(plate({ pattern, ...PATTIES_PRESETS[pattern] }));
    } finally {
      cad.releaseSince(mark);
    }
  });
  it.each<[keyof typeof PATTIES_PRESETS, number]>([
    ["waves", 3],
    ["herringbone", 6],
    ["motif", 4],
  ])("keeps the dense %s preset on the mesh path and builds count=%i exact", (pattern, count) => {
    expect(cadModifierEnclosureForShape(plate({ pattern, ...PATTIES_PRESETS[pattern] }))).toBeNull();
    const mark = cad.checkpoint();
    try {
      exact(plate({ pattern, ...PATTIES_PRESETS[pattern], count }));
    } finally {
      cad.releaseSince(mark);
    }
  });
  it("keeps an overly dense drawing on the mesh path", () => {
    const dense = plate({ pattern: "dots", count: 24, gap: 1, frame: 2 }, { width: 240, depth: 240 });
    expect(cadModifierEnclosureForShape(dense)).toBeNull();
  });
  it("places stretched and mirrored plates", () => {
    exact(plate({ pattern: "dots", count: 3 }, { rotation: 23, mirrorX: true, height: 7, width: 50, depth: 38, elevation: 3 }));
  });
  it("takes the default plate through STEP", async () => {
    const shape = plate();
    expect(stepSourceForShape(shape)).toBe("enclosure");
    metricsMatch(await stepBody([shape]), shape, true);
  });
  it("removes the material of the plate as a STEP hole", () => verifyCut(plate({ count: 3 })));
  it("can fillet, chamfer and grow an outward edge", () => checkEdges(exact(plate())));
  it("hollows a plate with room for walls", () => {
    const solid = exact(plate({ pattern: "dots", amount: 0, count: 2, gap: 6 }, { height: 8 }));
    const hollow = shellSolid(cad, solid, 0.6, "top");
    expect(cadHasSolidBody(cad, hollow)).toBe(true);
    expect(cad.getVolume(hollow)).toBeLessThan(cad.getVolume(solid));
  });
});
