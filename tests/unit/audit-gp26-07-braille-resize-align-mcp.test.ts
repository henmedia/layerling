import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { sizedShapesForSelection, withOwnSizeScaled } from "@/lib/alignSize";
import { brailleLayout, brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { brailleUpdatePatch } from "@/lib/brailleEdit";
import { brailleSizedPatch } from "@/lib/brailleResize";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBraille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return canonicalizeShape({
    ...base,
    id: "braille-1",
    x: 0,
    z: 0,
    elevation: 0,
    width: size.width,
    depth: size.depth,
    height: size.height,
    size: Math.max(size.width, size.depth),
    ...extra,
  });
}

describe("Audit gp26-07: Braille MCP size, alignSize clamping, and baked non-parametric resize", () => {
  it("excludes braille from the generic size->width/depth squaring in LayerlingEditor update_object so brailleUpdatePatch scales proportionally", () => {
    const source = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const anchor = 'if (patch.size !== undefined && target.kind !== "thread"';
    const start = source.indexOf(anchor);
    expect(start).toBeGreaterThan(-1);
    const header = source.slice(start, start + 220);
    expect(header).toContain('target.kind !== "braille"');

    // Verify brailleUpdatePatch scales a rectangular plate proportionally when only `size` is passed.
    const rect = makeBraille({ brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 2 });
    const patch = brailleUpdatePatch(rect, { size: 120 });
    expect(patch.braillePlateWidth).toBeCloseTo(120, 4);
    expect(patch.braillePlateDepth).toBeCloseTo(60, 4);
    expect(patch.width).toBeCloseTo(120, 4);
    expect(patch.depth).toBeCloseTo(60, 4);
  });

  it("clamps a Braille plate to its dot-grid minimum in alignSize instead of reverting to its pre-align size", () => {
    const plaque = makeBraille({ brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 2 }, { id: "plaque", x: 0, z: 0 });
    const gridWidth = brailleLayout(plaque).gridWidth; // 16 mm
    const smallRef = sceneShape({ id: "ref", name: "Small", kind: "box", color: "#888888", x: 50, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });

    // Direct withOwnSizeScaled below dot-grid width must clamp to gridWidth rather than falling back to old 60 mm.
    const scaled = withOwnSizeScaled(plaque, "width", 10 / 60);
    expect(shapeWidth(scaled)).toBeCloseTo(gridWidth, 4);
    expect(shapeDepth(scaled)).toBeCloseTo(30, 4);
    expect(scaled.braillePlateWidth).toBeCloseTo(gridWidth, 4);
    expect(scaled.braillePlateDepth).toBeCloseTo(30, 4);

    // Selection-level alignSize ("middle" on x to the 10 mm anchor box) shrinks plaque to gridWidth instead of leaving it at 60 mm.
    const aligned = sizedShapesForSelection([plaque, smallRef], ["plaque", "ref"], [plaque, smallRef], "ref", "x", "middle");
    const afterPlaque = aligned.nextShapes.find((s) => s.id === "plaque")!;
    expect(shapeWidth(afterPlaque)).toBeCloseTo(gridWidth, 4);
    expect(shapeDepth(afterPlaque)).toBeCloseTo(30, 4);

    // Unclamped alignSize (> gridWidth) still matches the target width cleanly.
    const wide = withOwnSizeScaled(plaque, "width", 90 / 60);
    expect(shapeWidth(wide)).toBeCloseTo(90, 4);
    expect(shapeDepth(wide)).toBeCloseTo(30, 4);
  });

  it("does not overwrite box dimensions or plate fields of baked/imported/grouped Braille in brailleSizedPatch or scaleSelectionByPercent", () => {
    const baked = makeBraille(
      { brailleText: "Hi", braillePlate: false },
      {
        id: "baked-braille",
        width: 20,
        depth: 10,
        height: 4,
        size: 20,
        cadBrep: "stub-brep",
      },
    );
    const patch = brailleSizedPatch(baked, { width: 40, depth: 20, height: 8, size: 40 });
    expect(patch.width).toBe(40);
    expect(patch.depth).toBe(20);
    expect(patch.height).toBe(8);
    expect("braillePlateWidth" in patch).toBe(false);
    expect("braillePlateThickness" in patch).toBe(false);

    // Same via pulleySizedPatch and scaleSelectionByPercent on an importedMesh Braille.
    const imported = makeBraille(
      { brailleText: "Hi", braillePlateWidth: 40, braillePlateDepth: 20, braillePlateThickness: 2 },
      {
        id: "imported-braille",
        importedMesh: {
          name: "baked",
          vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]],
          faces: [[0, 1, 2]],
          baseWidth: 40,
          baseDepth: 20,
          baseHeight: 2.6,
        },
      },
    );
    const viaPulley = pulleySizedPatch(imported, { width: 10, depth: 10, height: 1 });
    expect(viaPulley.width).toBe(10);
    expect(viaPulley.depth).toBe(10);
    expect(viaPulley.height).toBe(1);

    const scaled = scaleShapesByPercent([imported], 200, "each", () => 500);
    expect(scaled.ok).toBe(true);
    if (scaled.ok) {
      expect(scaled.patches[0].patch.width).toBeCloseTo(imported.width * 2, 4);
      expect(scaled.patches[0].patch.depth).toBeCloseTo(imported.depth * 2, 4);
      expect(scaled.patches[0].patch.height).toBeCloseTo(imported.height * 2, 4);
      expect("braillePlateWidth" in scaled.patches[0].patch).toBe(false);
    }

    // Parametric Braille (no importedMesh/cadBrep/groupedShapes) still clamps to dot-grid minimum as before.
    const parametric = makeBraille({ brailleText: "Hi", braillePlateWidth: 40, braillePlateDepth: 20, braillePlateThickness: 2 });
    const clamped = brailleSizedPatch(parametric, { width: 5, height: 0.1 });
    expect(clamped.width).toBeCloseTo(brailleLayout(parametric).gridWidth, 4);
    expect(clamped.braillePlateThickness).toBeCloseTo(0.4, 4);
  });
});
