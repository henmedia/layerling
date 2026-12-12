import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cagedLadderNaturalSize, cagedLadderSettings } from "@/lib/cagedLadder";
import { createLoftGeometry, loftFittedTilt, loftMeasures, loftShapePatch, loftTiltLimit } from "@/lib/loftGeometry";
import { pipeClampPlan } from "@/lib/pipeClampPlan";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Antigravity round 39, points 16 and 26.

function loft(fields: Record<string, unknown>) {
  const base = { id: "loft", name: "loft", kind: "loft", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, width: 40, depth: 40, height: 40, size: 40,
    loftBottomOutline: "rect", loftTopOutline: "rect", ...fields } as unknown as WorkplaneShape;
  return base;
}

function meshFootprint(shape: WorkplaneShape) {
  const box = createLoftGeometry(shape).boundingBox!;
  return { width: box.max.x - box.min.x, depth: box.max.z - box.min.z };
}

describe("a tilted loft on a frame too low for its tilt", () => {
  it("fills its frame: the tilt that gives way is measured as it is built", () => {
    const base = loft({ loftBottomWidth: 20, loftBottomDepth: 20, loftTopWidth: 60, loftTopDepth: 60 });
    const tilted = { ...base, ...loftShapePatch(base, { tiltX: 30 }) } as WorkplaneShape;
    for (const height of [40, 10, 5]) {
      const shape = { ...tilted, height };
      const mesh = meshFootprint(shape);
      // Before, at 10 mm the mesh was 38.7 mm deep in a 34.6 mm frame.
      expect(mesh.width).toBeCloseTo(shape.width, 1);
      expect(Math.abs(mesh.depth - (shape.depth ?? 0))).toBeLessThan(0.1);
    }
  });

  it("offers no tilt that would give way", () => {
    // A wide bottom under a small top dips under the plate sooner: the slider went to 45 degrees, 13 were built.
    for (const [bottom, top, height] of [[80, 10, 10], [60, 20, 5], [20, 60, 20], [10, 80, 30]]) {
      const shape = loft({ loftBottomWidth: bottom, loftBottomDepth: bottom, loftTopWidth: top, loftTopDepth: top, width: Math.max(bottom, top), depth: Math.max(bottom, top), height });
      for (const axis of ["x", "z"] as const) {
        const key = axis === "x" ? "tiltX" : "tiltZ";
        const limit = loftTiltLimit(shape, axis);
        expect(loftFittedTilt({ ...loftMeasures(shape), [key]: limit }, height)[key]).toBeCloseTo(limit, 6);
        // Below the old limit, one degree more would give way.
        if (limit < 45 && bottom > top) expect(loftFittedTilt({ ...loftMeasures(shape), [key]: limit + 1 }, height)[key]).toBeLessThan(limit + 1 - 1e-6);
      }
    }
    expect(loftTiltLimit(loft({ loftBottomWidth: 80, loftBottomDepth: 80, loftTopWidth: 10, loftTopDepth: 10, width: 80, depth: 80, height: 10 }), "x")).toBe(13);
    // Where the old rule held, the limit is as it was.
    expect(loftTiltLimit(loft({ loftBottomWidth: 20, loftBottomDepth: 20, loftTopWidth: 60, loftTopDepth: 60, width: 60, depth: 60, height: 20 }), "x")).toBe(17);
  });
});

function made(kind: string, overrides: Partial<WorkplaneShape> = {}) {
  return canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!), id: kind, x: 0, z: 0, elevation: 0, ...overrides } as WorkplaneShape);
}

function scaled(shape: WorkplaneShape, percent: number) {
  const result = scaleShapesByPercent([shape], percent, "each", () => 10000);
  if (!result.ok) throw new Error(result.reason);
  return canonicalizeShape({ ...shape, ...result.patches[0].patch } as WorkplaneShape);
}

describe("Scale by percent on bodies built from their own measures", () => {
  it("scales a caged ladder's measures with its box", () => {
    const ladder = made("cagedLadder");
    const half = scaled(ladder, 50);
    const before = cagedLadderSettings(ladder);
    const after = cagedLadderSettings(half);
    expect(after.ladderRungSpacing).toBeCloseTo(before.ladderRungSpacing / 2, 6);
    expect(after.ladderRail).toBeCloseTo(before.ladderRail / 2, 6);
    expect(after.ladderCageStart).toBeCloseTo(before.ladderCageStart / 2, 6);
    expect(after.ladderBrackets).toBe(before.ladderBrackets);
    expect(half.width).toBeCloseTo(ladder.width / 2, 6);
    expect(half.height).toBeCloseTo(ladder.height / 2, 6);
    // Not stretched: the box is the settings' own, as before.
    expect(half.width / cagedLadderNaturalSize(half).width).toBeCloseTo(ladder.width / cagedLadderNaturalSize(ladder).width, 6);
  });

  it("grows a pipe clamp's pipe and wall, and a turned one stays on the plate", () => {
    const flat = made("pipeClamp");
    const turned = { ...flat, rotationX: 90 } as WorkplaneShape;
    const onPlate = { ...turned, elevation: (turned.elevation ?? 0) - worldBoxOfShapes([turned]).min.y } as WorkplaneShape;
    expect(worldBoxOfShapes([onPlate]).min.y).toBeCloseTo(0, 6);
    for (const percent of [50, 200]) {
      const next = scaled(onPlate, percent);
      expect(next.pipeClampDiameter).toBeCloseTo(pipeClampPlan(flat).rings[0].pipeDiameter * (percent / 100), 6);
      // Before, the clamp's box went back to its pipe's while it was placed for the scaled one: under the plate or in the air.
      expect(worldBoxOfShapes([next]).min.y).toBeCloseTo(0, 4);
      expect(next.width).toBeCloseTo(pipeClampPlan(next).width, 6);
    }
  });
});

describe("MCP update_object on a Nordic Hook", () => {
  const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
  it("keeps the plate when only the arm or the room changes", () => {
    expect(editor).toContain('normalizeSkadisPart(target.skadisPart) === "hook" && (typeof params.skadisHookStyle === "string" || typeof params.skadisArm === "number" || typeof params.skadisClearance === "number")');
    expect(editor).toContain("const plate = skadisPlateThickness(shapeDepth(target), target.skadisClearance ?? 0.2, skadisArmReach(target));");
  });
});
