import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { latchBox, latchPartSwitch, latchPlan } from "@/lib/latchShape";
import { carryShapePivot, shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const latchAsset = toolbarShapeAssets.find((entry) => entry.kind === "latch")!;

describe("latchPartSwitch keeps a custom rotationPivot on the same world point (audit gp4-formen)", () => {
  it("preserves world pivot coordinates when switching between both and pins across orientations", () => {
    const cases: Array<Partial<WorkplaneShape>> = [
      { x: 5, z: -3, elevation: 10 },
      { x: 5, z: -3, elevation: 10, rotation: 90 },
      { x: 5, z: -3, elevation: 10, rotationX: 30, rotation: 45, rotationZ: -60 },
      { x: 5, z: -3, elevation: 10, rotation: 20, mirrorY: true, mirrorZ: true },
      { x: 0, z: 0, elevation: 0 },
    ];

    for (const placement of cases) {
      const base = { ...makeShapeFromAsset(latchAsset, { x: 0, z: 0 }), ...placement } as WorkplaneShape;
      const plan = latchPlan(base);
      const worldPivot = { x: base.x + 2, y: (base.elevation ?? 0) + plan.bodyPin, z: base.z - 1 };
      const withPivot: WorkplaneShape = { ...base, rotationPivot: shapePivotFromWorld(base, worldPivot) };

      const switched = latchPartSwitch({ ...withPivot, width: withPivot.width!, depth: withPivot.depth! }, { latchPart: "pins" });
      const afterWithoutCarry: WorkplaneShape = { ...withPivot, ...switched, ...latchBox({ ...withPivot, ...switched }) };
      const carried = carryShapePivot(withPivot, afterWithoutCarry);

      const carriedWorld = shapePivotWorld(carried)!;
      expect(carriedWorld.x).toBeCloseTo(worldPivot.x, 4);
      expect(carriedWorld.y).toBeCloseTo(worldPivot.y, 4);
      expect(carriedWorld.z).toBeCloseTo(worldPivot.z, 4);

      // Without carrying, the pivot drifted because box center and size changed.
      const uncarriedWorld = shapePivotWorld(afterWithoutCarry)!;
      const drift = Math.hypot(
        uncarriedWorld.x - worldPivot.x,
        uncarriedWorld.y - worldPivot.y,
        uncarriedWorld.z - worldPivot.z,
      );
      expect(drift).toBeGreaterThan(0.1);
    }
  });

  it("carries rotationPivot in both ShapeInspector and LayerlingEditor MCP update_object", () => {
    const root = path.resolve(__dirname, "../..");
    const inspector = readFileSync(path.join(root, "apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");
    const editor = readFileSync(path.join(root, "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

    const inspectorStart = inspector.indexOf("latchPartSwitch(");
    expect(inspectorStart).toBeGreaterThan(-1);
    expect(inspector.slice(inspectorStart, inspectorStart + 400)).toContain("carryShapePivot(");

    const editorStart = editor.indexOf("latchPartSwitch(");
    expect(editorStart).toBeGreaterThan(-1);
    expect(editor.slice(editorStart, editorStart + 900)).toContain("carryShapePivot(");
  });
});
