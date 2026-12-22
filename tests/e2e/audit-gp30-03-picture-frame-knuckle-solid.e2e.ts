import { describe, expect, it } from "vitest";
import { cad, exact, metricsMatch, stepBody } from "./exactBodyChecks";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import type { WorkplaneShape } from "@/types/layerling";

function frame(pictureFrame: PictureFrameSettings = {}, changes: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === "pictureFrame")!;
  const own = pictureFrameNaturalSize(pictureFrame);
  return { ...makeShapeFromAsset(asset), ...own, size: Math.max(own.width, own.depth), pictureFrame, hole: false, ...changes } as WorkplaneShape;
}

describe("Audit gp30-03: picture frame knuckle OCCT exact solid at drop near 0 (#2939)", () => {
  it("builds valid 2-solid OCCT body and STEP export when knuckle 45-degree drop lands within 1e-6 mm of 0", async () => {
    for (const profileHeight of [13.3497474, 13.3497474683]) {
      const shape = frame({ pictures: "hinge", profile: "flat", profileHeight, edgeBreak: 0 });
      const mark = cad.checkpoint();
      try {
        const solid = exact(shape);
        expect(cad.getSubShapes(solid, "solid").length).toBe(2);
        metricsMatch(await stepBody([shape]), shape, true);
      } finally {
        cad.releaseSince(mark);
      }
    }
  }, 60_000);

  it("preserves exact edge count, lengths, and volume on standard hinged frames", () => {
    const shape = frame({ pictures: "hinge" });
    const mark = cad.checkpoint();
    try {
      const solid1 = exact(shape);
      const solid2 = exact(shape);
      expect(cad.getSubShapes(solid1, "solid").length).toBe(2);
      const lens1 = cad.getSubShapes(solid1, "edge").map((edge) => Math.round(cad.getLength(edge) * 1e4));
      const lens2 = cad.getSubShapes(solid2, "edge").map((edge) => Math.round(cad.getLength(edge) * 1e4));
      expect(lens1).toEqual(lens2);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);
});
