import { describe, expect, it } from "vitest";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { meshForShape } from "@/lib/editorMeshCore";
import { mcpFootprintSizePatch } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
// @ts-expect-error plain JS MCP bridge module
import { lookupShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";
// @ts-expect-error plain JS MCP bridge module
import { creatableShapeKinds, lookupSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";

const coneAsset = libraryShapeAssets.find((entry) => entry.kind === "cone")!;

function makeCone(customization: Record<string, unknown> = {}): WorkplaneShape {
  return canonicalizeShape(makeShapeFromAsset(coneAsset, { x: 0, z: 0, elevation: 0 }, customization));
}

function updateCone(target: WorkplaneShape, params: Partial<WorkplaneShape>): WorkplaneShape {
  const patch: Partial<WorkplaneShape> = { ...params };
  if (patch.size !== undefined) {
    if (patch.width === undefined) patch.width = patch.size;
    if (patch.depth === undefined) patch.depth = patch.size;
  }
  Object.assign(patch, mcpFootprintSizePatch(target, patch, params as Record<string, unknown>));
  const merged = { ...target, ...patch } as WorkplaneShape;
  return canonicalizeShape({ ...merged, size: Math.max(shapeWidth(merged), shapeDepth(merged)) });
}

describe("Audit gp48-22: round cone baseRadius follows width/depth across AI bridge", () => {
  it("keeps width and depth at 2 * baseRadius in makeShapeFromAsset (create_shape), even when conflicting width/depth are also passed", () => {
    const baseOnly = makeCone({ baseRadius: 15 });
    expect([shapeWidth(baseOnly), shapeDepth(baseOnly), baseOnly.baseRadius]).toEqual([30, 30, 15]);

    const conflictingRound = makeCone({ width: 30, depth: 30, baseRadius: 5 });
    expect([shapeWidth(conflictingRound), shapeDepth(conflictingRound), conflictingRound.baseRadius]).toEqual([10, 10, 5]);

    const conflictingWidthOnly = makeCone({ width: 30, baseRadius: 5 });
    expect([shapeWidth(conflictingWidthOnly), shapeDepth(conflictingWidthOnly), conflictingWidthOnly.baseRadius]).toEqual([10, 10, 5]);

    const ovalWithBase = makeCone({ width: 30, depth: 40, baseRadius: 5 });
    expect([shapeWidth(ovalWithBase), shapeDepth(ovalWithBase), ovalWithBase.baseRadius]).toEqual([10, 40, 5]);

    const widerTop = makeCone({ baseRadius: 5, topRadius: 15 });
    expect([shapeWidth(widerTop), shapeDepth(widerTop), widerTop.baseRadius, widerTop.topRadius]).toEqual([10, 10, 5, 15]);

    const tipDown = makeCone({ baseRadius: 0, topRadius: 12 });
    expect([shapeWidth(tipDown), shapeDepth(tipDown), tipDown.baseRadius, tipDown.topRadius]).toEqual([24, 24, 0, 12]);

    // Display mesh and exact CAD analytic primitive agree on baseRadius and topRadius for all round cones.
    for (const cone of [baseOnly, conflictingRound, conflictingWidthOnly, widerTop, tipDown]) {
      const prim = cadModifierPrimitiveForAnalyticShape(cone);
      expect(prim?.kind).toBe("cone");
      if (prim?.kind === "cone") {
        expect(prim.baseRadius).toBeCloseTo(cone.baseRadius ?? 0, 6);
        expect(prim.topRadius).toBeCloseTo(cone.topRadius ?? 0, 6);
      }
      const mesh = meshForShape(cone);
      const maxX = Math.max(...mesh.vertices.map(([x]) => x));
      const maxR = Math.max(cone.baseRadius ?? 0, cone.topRadius ?? 0);
      expect(maxX).toBeCloseTo(maxR, 1);
    }
  });

  it("keeps baseRadius and width/depth consistent in mcpFootprintSizePatch (update_object)", () => {
    const start = makeCone({ width: 20, depth: 20, baseRadius: 10, topRadius: 4 });

    // Setting baseRadius alone sets width and depth to 2 * baseRadius (panel setBaseRadius).
    const byBase = updateCone(start, { baseRadius: 15 });
    expect([shapeWidth(byBase), shapeDepth(byBase), byBase.baseRadius, byBase.topRadius]).toEqual([30, 30, 15, 4]);

    // Setting baseRadius together with conflicting round width/depth follows baseRadius.
    const byBaseAndBox = updateCone(start, { width: 30, depth: 30, baseRadius: 5 });
    expect([shapeWidth(byBaseAndBox), shapeDepth(byBaseAndBox), byBaseAndBox.baseRadius]).toEqual([10, 10, 5]);

    const byBaseAndSameWidth = updateCone(start, { width: 20, baseRadius: 5 });
    expect([shapeWidth(byBaseAndSameWidth), shapeDepth(byBaseAndSameWidth), byBaseAndSameWidth.baseRadius]).toEqual([10, 10, 5]);

    // Setting baseRadius and an explicit oval depth keeps depth and sets width = 2 * baseRadius.
    const byBaseAndDepth = updateCone(start, { depth: 40, baseRadius: 15 });
    expect([shapeWidth(byBaseAndDepth), shapeDepth(byBaseAndDepth), byBaseAndDepth.baseRadius]).toEqual([30, 40, 15]);

    // Echoing unchanged baseRadius while changing width/depth updates baseRadius to width / 2.
    const echoedBase = updateCone(start, { width: 40, depth: 40, baseRadius: 10 });
    expect([shapeWidth(echoedBase), shapeDepth(echoedBase), echoedBase.baseRadius]).toEqual([40, 40, 20]);

    // Top radius larger than base radius keeps width/depth at 2 * baseRadius (matching panel).
    const widerTop = updateCone(start, { topRadius: 16 });
    expect([shapeWidth(widerTop), shapeDepth(widerTop), widerTop.baseRadius, widerTop.topRadius]).toEqual([20, 20, 10, 16]);

    // Tip-down cone (baseRadius 0) follows 2 * topRadius.
    const toTipDown = updateCone(start, { baseRadius: 0, topRadius: 12 });
    expect([shapeWidth(toTipDown), shapeDepth(toTipDown), toTipDown.baseRadius, toTipDown.topRadius]).toEqual([24, 24, 0, 12]);

    // Saved legacy cone with mismatched baseRadius stays untouched when unrelated fields change.
    const legacy = canonicalizeShape({ ...start, width: 20, depth: 20, baseRadius: 5 });
    const recolored = updateCone(legacy, { color: "#123456" });
    expect([shapeWidth(recolored), shapeDepth(recolored), recolored.baseRadius]).toEqual([20, 20, 5]);
  });

  it("documents cone baseRadius/width/depth and topRadius behaviour in layerling_shape_settings", () => {
    const answer = lookupShapeSettings(lookupSettingSchema, creatableShapeKinds, ["cone"]) as {
      notes?: Record<string, string>;
    };
    const note = answer.notes?.cone ?? "";
    expect(note).toContain("baseRadius");
    expect(note).toContain("topRadius");
    expect(note).toMatch(/width.*depth|2 \* baseRadius/);
  });
});
