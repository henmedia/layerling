import { describe, expect, it } from "vitest";
import { sketchReferenceShapeOnWorkplane } from "@/lib/editorSketchCad";
import { REVOLVE_REFERENCE_WORKPLANE, revolveReferenceWorkplaneFor } from "@/lib/placementWorkplane";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

describe("a new revolve sketch on a later build plate (Discussion #2593)", () => {
  it("shows a body of that plate where it stands on the plate, once the reference follows the plate's middle", () => {
    const box = makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0, elevation: 0 });
    const onPlate = { ...box, x: 440, z: 30 } as WorkplaneShape;
    const plain = sketchReferenceShapeOnWorkplane(onPlate, REVOLVE_REFERENCE_WORKPLANE);
    const followed = sketchReferenceShapeOnWorkplane(onPlate, revolveReferenceWorkplaneFor({ x: 440, z: 30 }));
    // Round the first plate's middle it lies far off the sketch; round its own plate's middle it sits in the middle.
    expect(Math.abs(plain.x ?? 0)).toBeGreaterThan(300);
    expect(Math.abs(followed.x ?? 0)).toBeLessThan(5);
  });
});
