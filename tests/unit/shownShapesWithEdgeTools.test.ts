import { describe, expect, it } from "vitest";
import { shownShapes } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

// Two boxes 20 x 20 x 200 stacked, as in #2234.
const low = { id: "low", elevation: 0, height: 200 } as WorkplaneShape;
const high = { id: "high", elevation: 200, height: 200 } as WorkplaneShape;

describe("the bodies the camera pivot reaches", () => {
  it("are the drawn records in the usual view", () => {
    const state = { shapeRecords: new Map([["low", { shape: low }], ["high", { shape: high }]]) as never, officialShapeLayerActive: false };
    expect(shownShapes(state).map((shape) => shape.id)).toEqual(["low", "high"]);
  });

  it("are the bodies the edge tools draw while the fillet or chamfer is open, though the records are empty (#2234)", () => {
    const state = { shapeRecords: new Map() as never, officialShapeLayerActive: true, officialShapes: [low, high] };
    expect(shownShapes(state).map((shape) => shape.id)).toEqual(["low", "high"]);
  });
});
