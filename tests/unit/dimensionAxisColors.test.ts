import { describe, expect, it } from "vitest";
import { sceneDimensionAxis, sizeDimensionAxis } from "@/lib/dimensionAxisColors";
import { moveDimensionAxisName } from "@/lib/moveDimensionLines";

describe("dimension boxes in axis colours (#1279)", () => {
  it("gives the size boxes the axis of their handles", () => {
    expect(sizeDimensionAxis("width")).toBe("x");
    expect(sizeDimensionAxis("depth")).toBe("y");
    expect(sizeDimensionAxis("height")).toBe("z");
    expect(sizeDimensionAxis("elevation")).toBe("z");
    // Turned by 90° the width runs along Y (Discussion #3013).
    expect((["width", "depth", "height", "elevation"] as const).map((axis) => sizeDimensionAxis(axis, true))).toEqual(["y", "x", "z", "z"]);
  });

  it("gives the move and origin distances the axis the user reads beside them", () => {
    for (const axis of ["x", "z", "lift"] as const) {
      expect(sceneDimensionAxis(axis).toUpperCase()).toBe(moveDimensionAxisName(axis));
    }
  });
});
