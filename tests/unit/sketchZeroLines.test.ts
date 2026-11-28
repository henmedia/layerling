import { describe, expect, it } from "vitest";
import { AXIS_ARROW_COLORS, sketchZeroLineStyle } from "@/lib/workplaneGrid";

describe("the sketch's zero lines", () => {
  it("take the axis arrows' colours, X across and Y up", () => {
    expect(sketchZeroLineStyle(0, "x", true)).toEqual({ stroke: AXIS_ARROW_COLORS.x });
    expect(sketchZeroLineStyle(0, "y", true)).toEqual({ stroke: AXIS_ARROW_COLORS.y });
  });

  it("leaves every other line, and all of them with the axis arrows off, to the stylesheet", () => {
    expect(sketchZeroLineStyle(10, "x", true)).toBeUndefined();
    expect(sketchZeroLineStyle(0, "x", false)).toBeUndefined();
  });
});
