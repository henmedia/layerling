import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { PATTIES_PRESETS, type PattiesSettings } from "@/lib/pattiesPattern";
import { PATTIES_MAX_EDGES, PATTIES_MAX_FIGURES, pattiesCanBuild } from "@/lib/pattiesSolid";
import { ARCH_SOLID_MAX_IDS, archPartNaturalSize, archSolidPlan } from "@/lib/archPartShape";

function plate(options: Partial<PattiesSettings> = {}, changes: Partial<WorkplaneShape> = {}) {
  const asset = toolbarShapeAssets.find((a) => a.kind === "patties")!;
  const base = makeShapeFromAsset(asset);
  const shape = { ...base, patties: { ...base.patties, ...options }, hole: false, ...changes } as WorkplaneShape;
  return { patties: shape.patties, width: shape.width, height: shape.height, depth: shape.depth };
}

function building(archPartModel: string, options: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.id === "archPart")!);
  const fields = { archPartModel, ...options };
  return { ...base, ...archPartNaturalSize(fields), ...fields, hole: false };
}

describe("Audit gp15-13: pattiesCanBuild post-arc edge bound", () => {
  it("exports the expected figure and post-arc edge caps", () => {
    expect(PATTIES_MAX_FIGURES).toBe(250);
    expect(PATTIES_MAX_EDGES).toBe(1400);
  });

  it("accepts every default preset that prepares under ~4 s, including arc-collapsed patterns with >1400 raw points", () => {
    const fastPresets: (keyof typeof PATTIES_PRESETS)[] = [
      "pegboard",
      "rays",
      "dots",
      "warp",
      "diamonds",
      "petals",
      "bricks",
      "weave",
      "triangles",
      "cells",
      "scales",
    ];
    for (const pattern of fastPresets) {
      expect(pattiesCanBuild(plate({ pattern, ...PATTIES_PRESETS[pattern] })), pattern).toBe(true);
    }
  });

  it("rejects non-arc / over-cap plates while keeping smaller counts exact", () => {
    expect(pattiesCanBuild(plate({ pattern: "motif", ...PATTIES_PRESETS.motif, count: 4 }))).toBe(true);
    expect(pattiesCanBuild(plate({ pattern: "motif", ...PATTIES_PRESETS.motif, count: 5 }))).toBe(false);
    expect(pattiesCanBuild(plate({ pattern: "motif", ...PATTIES_PRESETS.motif }))).toBe(false);
    expect(pattiesCanBuild(plate({ pattern: "motif", ...PATTIES_PRESETS.motif, count: 8 }))).toBe(false);

    expect(pattiesCanBuild(plate({ pattern: "herringbone", ...PATTIES_PRESETS.herringbone, count: 6 }))).toBe(true);
    expect(pattiesCanBuild(plate({ pattern: "herringbone", ...PATTIES_PRESETS.herringbone }))).toBe(false);

    expect(pattiesCanBuild(plate({ pattern: "waves", ...PATTIES_PRESETS.waves, count: 3 }))).toBe(true);
    expect(pattiesCanBuild(plate({ pattern: "waves", ...PATTIES_PRESETS.waves }))).toBe(false);

    expect(pattiesCanBuild(plate({ pattern: "diamonds", ...PATTIES_PRESETS.diamonds, count: 11 }))).toBe(true);
    expect(pattiesCanBuild(plate({ pattern: "diamonds", ...PATTIES_PRESETS.diamonds, count: 12 }))).toBe(false);
  });
});

describe("Audit gp15-13: archSolidPlan raised id cap", () => {
  it("exports the raised 250-id cap", () => {
    expect(ARCH_SOLID_MAX_IDS).toBe(250);
  });

  it("accepts dense inscriptions and larger doors between 181 and 250 ids", () => {
    expect(archSolidPlan(building("nasenschild_zunft", { archPartText: "B".repeat(22) }))).not.toBeNull();
    expect(archSolidPlan(building("nasenschild_zunft", { archPartText: "B".repeat(24) }))).not.toBeNull();
    expect(archSolidPlan(building("nasenschild_zunft", { archPartText: "B".repeat(14), archPartTextBothSides: true }))).not.toBeNull();
    expect(archSolidPlan(building("cottage_eichentuer_guckfenster", { archPartWidth: 55, archPartHeight: 75 }))).not.toBeNull();
    expect(archSolidPlan(building("cottage_eichentuer_guckfenster", { archPartWidth: 70, archPartHeight: 90 }))).not.toBeNull();
  });

  it("returns null past the 250-id cap", () => {
    expect(archSolidPlan(building("nasenschild_zunft", { archPartText: "B".repeat(16), archPartTextBothSides: true }))).toBeNull();
    expect(archSolidPlan(building("cottage_eichentuer_guckfenster", { archPartWidth: 80, archPartHeight: 100 }))).toBeNull();
  });
});
