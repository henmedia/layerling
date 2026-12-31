import { describe, expect, it } from "vitest";
import { patchWithUniformHeightScale } from "@/components/workplane/viewportResize";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { turningKnobMcpUpdatePatch, turningKnobScaledPatch, turningKnobSizedPatch } from "@/lib/turningKnob";
import type { WorkplaneShape } from "@/types/layerling";

const make = (id: string, settings = {}) => makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === id)!, { x: 0, z: 0 }, settings);
const mesh = { positions: [-0.5, 0, -0.5, 0.5, 0, -0.5, 0, 0, 0.5, -0.5, 0, -0.5, 0, 1, 0, 0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, 0, 0, 0, 0.5, 0, 0, 0.5, 0, 1, 0, -0.5, 0, -0.5] } as unknown as WorkplaneShape["importedMesh"];

describe("a worked turning knob or shelf connector is sized as the body it is now", () => {
  it("leaves half a turning knob at the size asked for", () => {
    const half: WorkplaneShape = { ...make("turningKnob"), width: 20, depth: 40, importedMesh: mesh };
    expect(turningKnobSizedPatch(half, { width: 30, depth: 60 })).toEqual({ width: 30, depth: 60 });
    expect(turningKnobScaledPatch(half, 1.5)).toEqual({});
    expect(turningKnobMcpUpdatePatch(half, { width: 30 }, { width: 30 })).toEqual({ width: 30 });
    const scaled = scaleShapesByPercent([half], 150, "each", () => 1000);
    expect(scaled.ok).toBe(true);
    if (scaled.ok) expect(scaled.patches[0].patch).toMatchObject({ width: 30, depth: 60 });
  });

  it("still sizes a knob built from its settings through them", () => {
    const knob = make("turningKnob");
    expect(turningKnobSizedPatch(knob, { width: knob.width! * 1.5 }).turningKnobDiameter ?? 0).toBeGreaterThan(0);
  });

  it("takes the height of a worked 3D corner along when it is dragged with kept proportions", () => {
    const corner: WorkplaneShape = { ...make("shelfConnector", { shelfConnectorType: "corner3d" }), importedMesh: mesh };
    const patch = patchWithUniformHeightScale(corner, { width: corner.width! * 2, depth: corner.depth! * 2 }, 2, 0);
    expect(patch.width).toBeCloseTo(corner.width! * 2, 3);
    expect(patch.height).toBeCloseTo(corner.height * 2, 3);
  });
});
