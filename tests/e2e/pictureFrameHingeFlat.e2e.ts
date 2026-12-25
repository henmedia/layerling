import { describe, expect, it } from "vitest";
import { cad, exact, metricsMatch, stepBody } from "./exactBodyChecks";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import type { WorkplaneShape } from "@/types/layerling";

function frame(pictureFrame: PictureFrameSettings, stretch = 1): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const own = pictureFrameNaturalSize(pictureFrame);
  return { ...makeShapeFromAsset(asset), ...own, height: own.height * stretch, size: Math.max(own.width, own.depth), pictureFrame, hole: false } as WorkplaneShape;
}

describe("picture frame hinge that closes flat, as an exact body (Discussion #2883)", () => {
  it("is two solids that match the drawn frame, also stretched and with a low outer edge", async () => {
    const cases: [PictureFrameSettings, number][] = [
      [{}, 1],
      [{}, 1.5],
      [{ profile: "rising", profileHeight: 60, relief: 40 }, 1],
      [{ profileHeight: 5, glass: "none", artThickness: 0, backerThickness: 1.2 }, 1],
    ];
    for (const [settings, stretch] of cases) {
      const shape = frame({ ...settings, pictures: "hinge", hingeFlat: true }, stretch);
      const mark = cad.checkpoint();
      try {
        const solid = exact(shape);
        expect(cad.getSubShapes(solid, "solid").length, JSON.stringify(settings)).toBe(2);
        const box = cad.getBoundingBox(solid);
        expect(box.ymax - box.ymin, JSON.stringify(settings)).toBeCloseTo(shape.height, 2);
        metricsMatch(await stepBody([shape]), shape, true);
      } finally {
        cad.releaseSince(mark);
      }
    }
  }, 120_000);
});
