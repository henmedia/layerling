import { describe, expect, it } from "vitest";
import { patchTouchesBodyParameters } from "@/lib/workplaneShapes";
import { describeHistoryStep } from "@/lib/historyStepDescription";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp50-03: settings missing from hand-kept lists", () => {
  it("patchTouchesBodyParameters recognizes body-shaping fields outside MCP_SHAPE_SETTING_KEYS", () => {
    // Editing any of these on a rotated/baked shape with parametricSource must trigger rebuiltParametricShape.
    expect(patchTouchesBodyParameters({ cornerFillets: [6, 2, 2, 2] })).toBe(true);
    expect(patchTouchesBodyParameters({ textSpacing: 2 })).toBe(true);
    expect(patchTouchesBodyParameters({ textKerning: false })).toBe(true);
    expect(patchTouchesBodyParameters({ textLetterWidth: 80 })).toBe(true);
    expect(patchTouchesBodyParameters({ textVertical: true })).toBe(true);
    expect(patchTouchesBodyParameters({ textFullCircle: true })).toBe(true);
    expect(patchTouchesBodyParameters({ textStretch: true })).toBe(true);
    expect(patchTouchesBodyParameters({ textEdge: { side: "top", style: "chamfer", size: 0.5 } })).toBe(true);
    expect(patchTouchesBodyParameters({ textStroke: { width: 1.5, align: "center", join: "round", cap: "round" } })).toBe(true);
    expect(patchTouchesBodyParameters({ textSilhouette: true })).toBe(true);
    expect(patchTouchesBodyParameters({ textFlush: 1 })).toBe(true);
    expect(patchTouchesBodyParameters({ textTwoLines: true })).toBe(true);
    expect(patchTouchesBodyParameters({ textPlate: true })).toBe(true);
    expect(patchTouchesBodyParameters({ textBackFill: true })).toBe(true);
    expect(patchTouchesBodyParameters({ washer: true })).toBe(true);
    // Non-body fields must still return false.
    expect(patchTouchesBodyParameters({ x: 10, color: "#ff0000", hidden: true })).toBe(false);
  });

  it("describeHistoryStep classifies edge treatment removal as edges even when edgeResizeMode or cadPrimitiveFrame clears", () => {
    const box = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === "box")!);
    const treated: WorkplaneShape = {
      ...box,
      edgeTreatments: [{ kind: "fillet", edgeIds: [0], amount: 2, quality: "standard" }],
      edgeResizeMode: "preserve",
      cadPrimitiveFrame: { kind: "box", width: 20, depth: 20, height: 20 },
    };
    const removed: WorkplaneShape = {
      ...box,
      edgeTreatments: undefined,
      edgeResizeMode: undefined,
      cadPrimitiveFrame: undefined,
    };
    const step = describeHistoryStep(editorHistoryEntry([treated], []), editorHistoryEntry([removed], []));
    expect(step.key).toBe("historyStep.edgesOne");
  });
});
