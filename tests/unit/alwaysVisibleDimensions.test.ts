import { describe, expect, it } from "vitest";
import type { DimensionMark, TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
import { alwaysVisibleDimensionKeysFor, transformOverlayForDetail } from "@/components/workplane/viewportTransformOverlays";

const keys = { width: "right-mid", depth: "near-mid", height: "top-height", lift: "lift-shape" };

function mark(handleKey: string, axis: DimensionMark["axis"]): DimensionMark {
  return {
    key: `${handleKey}-${axis}`,
    handleKey,
    axis,
    label: "10.00",
    x1: 0, y1: 0, x2: 10, y2: 0,
    e1x1: 0, e1y1: 0, e1x2: 0, e1y2: 5,
    e2x1: 10, e2y1: 0, e2x2: 10, e2y2: 5,
    labelX: 5, labelY: 0,
  };
}

function overlayWithElevation(alwaysVisibleDimensionKeys: string[]): TransformOverlayState {
  const bore = mark("inner-bore", "width");
  return {
    id: "box-1",
    width: 800,
    height: 600,
    guides: [],
    handles: [],
    rotateHandles: [],
    slideHandles: [],
    dimensions: {
      "right-mid": [mark("right-mid", "width")],
      "near-mid": [mark("near-mid", "depth")],
      "top-height": [mark("top-height", "height")],
      "lift-shape": [mark("lift-shape", "elevation")],
    },
    alwaysVisibleDimensionKeys,
    pinnedDimensionKeys: ["right-mid"],
    boreMark: bore,
    rotationWheel: null,
    rotationWheels: {} as TransformOverlayState["rotationWheels"],
    rotationPlaneCenters: {} as TransformOverlayState["rotationPlaneCenters"],
    rotationPlanes: {} as TransformOverlayState["rotationPlanes"],
    pivotMarker: null,
  };
}

describe("the sizes a lone selection shows", () => {
  it("adds the height above the workplane when the body does not stand on it (#979)", () => {
    expect(alwaysVisibleDimensionKeysFor(false, 0, keys)).toEqual(["right-mid", "near-mid", "top-height"]);
    expect(alwaysVisibleDimensionKeysFor(false, 10, keys)).toEqual(["right-mid", "near-mid", "top-height", "lift-shape"]);
    // Below the workplane too, and a round body has no depth of its own.
    expect(alwaysVisibleDimensionKeysFor(true, -2.5, keys)).toEqual(["right-mid", "top-height", "lift-shape"]);
    // A rounding error on the workplane is no height.
    expect(alwaysVisibleDimensionKeysFor(false, 0.001, keys)).toEqual(["right-mid", "near-mid", "top-height"]);
  });

  it("hides only the height above the plate when Distances is off and Dimensions is on (Discussion #2673)", () => {
    const overlay = overlayWithElevation(["right-mid", "near-mid", "top-height", "lift-shape"]);

    const calm = transformOverlayForDetail(overlay, true, false);
    expect(calm.alwaysVisibleDimensionKeys).toEqual(["right-mid", "near-mid", "top-height"]);
    expect(calm.pinnedDimensionKeys).toEqual(["right-mid"]);
    expect(calm.boreMark).toBe(overlay.boreMark);
    // The elevation mark stays in `dimensions` so hovering or pinning the lift arrow still shows it.
    expect(calm.dimensions["lift-shape"]).toEqual(overlay.dimensions["lift-shape"]);

    // With both on, the overlay is returned unchanged.
    expect(transformOverlayForDetail(overlay, true, true)).toBe(overlay);

    // With Dimensions off, all automatic marks, pinned sizes and bore are hidden regardless of Distances.
    for (const showDistances of [false, true]) {
      const hidden = transformOverlayForDetail(overlay, false, showDistances);
      expect(hidden.alwaysVisibleDimensionKeys).toEqual([]);
      expect(hidden.pinnedDimensionKeys).toEqual([]);
      expect(hidden.boreMark).toBeNull();
      expect(hidden.dimensions["lift-shape"]).toEqual(overlay.dimensions["lift-shape"]);
    }

    // When the body sits on the plate (no elevation key in alwaysVisibleDimensionKeys), Distances off is a no-op.
    const onPlate = overlayWithElevation(["right-mid", "near-mid", "top-height"]);
    expect(transformOverlayForDetail(onPlate, true, false)).toBe(onPlate);
  });
});
