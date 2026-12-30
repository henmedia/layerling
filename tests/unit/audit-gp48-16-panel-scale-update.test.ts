import { describe, expect, it } from "vitest";
import { transformMesh } from "@/lib/editorMeshCore";
import { panelScaleSettingsPatch, panelScaleUpdatePatch } from "@/lib/panelScaleEdit";
import { panelScaleResolvedLayout } from "@/lib/panelScaleText";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeDial(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "panelScale")!;
  return { ...makeShapeFromAsset(asset, { x: 10, z: -20 }), ...overrides };
}

function anchorWorld(shape: WorkplaneShape): [number, number, number] {
  const layout = panelScaleResolvedLayout(shape, shape.height);
  const sx = shapeWidth(shape) / layout.width;
  const sz = shapeDepth(shape) / layout.depth;
  return transformMesh({ name: "a", vertices: [[layout.anchor.x * sx, 0, layout.anchor.z * sz]], faces: [] }, shape).vertices[0];
}

describe("Audit gp48-16: panelScaleUpdatePatch with simultaneous rotation/mirror", () => {
  it("applies both panelScale fields and rotation and keeps anchor aligned to the rotated frame", () => {
    const dial = makeDial({ panelScaleAngle: 270, panelScaleDiameter: 24, panelScaleNumbers: "none" });
    // Two-step reference: rotate in place, then change panelScaleDiameter
    const rotated = { ...dial, rotation: 90 };
    const twoStep: WorkplaneShape = { ...rotated, ...panelScaleSettingsPatch(rotated, { panelScaleDiameter: 40 }) };
    // Combined MCP update_object call
    const combinedPatch = panelScaleUpdatePatch(dial, { panelScaleDiameter: 40, rotation: 90 });
    const combined: WorkplaneShape = { ...dial, ...combinedPatch };

    expect(combined.rotation).toBe(90);
    expect(combined.panelScaleDiameter).toBe(40);
    expect(combined.x).toBeCloseTo(twoStep.x, 6);
    expect(combined.z).toBeCloseTo(twoStep.z, 6);
    expect(combined.elevation ?? 0).toBeCloseTo(twoStep.elevation ?? 0, 6);

    const beforeRotAnchor = anchorWorld(rotated);
    const afterAnchor = anchorWorld(combined);
    expect(afterAnchor[0]).toBeCloseTo(beforeRotAnchor[0], 6);
    expect(afterAnchor[1]).toBeCloseTo(beforeRotAnchor[1], 6);
    expect(afterAnchor[2]).toBeCloseTo(beforeRotAnchor[2], 6);
  });

  it("shifts elevation rather than z when standing a dial upright with rotationX in one call", () => {
    const dial = makeDial({ panelScaleAngle: 270, panelScaleDiameter: 24, panelScaleNumbers: "none" });
    const upright = { ...dial, rotationX: 90 };
    const twoStep: WorkplaneShape = { ...upright, ...panelScaleSettingsPatch(upright, { panelScaleDiameter: 44 }) };
    const combined: WorkplaneShape = { ...dial, ...panelScaleUpdatePatch(dial, { panelScaleDiameter: 44, rotationX: 90 }) };

    expect(combined.rotationX).toBe(90);
    expect(combined.x).toBeCloseTo(twoStep.x, 6);
    expect(combined.z).toBeCloseTo(twoStep.z, 6);
    expect(combined.elevation ?? 0).toBeCloseTo(twoStep.elevation ?? 0, 6);
  });

  it("still lets explicit x, z, elevation in the same patch override anchor compensation", () => {
    const dial = makeDial({ panelScaleAngle: 270, panelScaleDiameter: 24, panelScaleNumbers: "none" });
    const combined: WorkplaneShape = { ...dial, ...panelScaleUpdatePatch(dial, { panelScaleDiameter: 40, rotation: 90, x: 50, z: 30, elevation: 12 }) };
    expect(combined.rotation).toBe(90);
    expect(combined.x).toBe(50);
    expect(combined.z).toBe(30);
    expect(combined.elevation).toBe(12);
  });
});
