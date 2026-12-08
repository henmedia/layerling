import { describe, expect, it } from "vitest";
import { canPlaceKeyboardCursor, drawingOriginForKeyboard, stepDrawingCursor } from "../../apps/web/src/lib/sketchKeyboardDraw";

describe("sketchKeyboardDraw", () => {
  it("detects an in-progress drawing origin for line, bezier, smooth, arc, and measure tools", () => {
    const base = {
      activePoint: { x: 10, z: -5 },
      arcPicks: [] as Array<{ x: number; z: number }>,
      pendingMeasurementStart: null as { x: number; z: number } | null,
      hasPointerAction: false,
      hasTypedLine: false,
      hasCruisePrimitive: false,
    };

    expect(drawingOriginForKeyboard({ ...base, tool: "line" })).toEqual({ x: 10, z: -5 });
    expect(drawingOriginForKeyboard({ ...base, tool: "bezier" })).toEqual({ x: 10, z: -5 });
    expect(drawingOriginForKeyboard({ ...base, tool: "smooth" })).toEqual({ x: 10, z: -5 });
    expect(drawingOriginForKeyboard({ ...base, tool: "line", activePoint: null })).toBeNull();
    expect(drawingOriginForKeyboard({ ...base, tool: "select" })).toBeNull();
    expect(drawingOriginForKeyboard({ ...base, tool: "line", hasPointerAction: true })).toBeNull();
    expect(drawingOriginForKeyboard({ ...base, tool: "line", hasTypedLine: true })).toBeNull();
    expect(drawingOriginForKeyboard({ ...base, tool: "line", hasCruisePrimitive: true })).toBeNull();

    expect(
      drawingOriginForKeyboard({
        ...base,
        tool: "arc",
        activePoint: null,
        arcPicks: [{ x: 0, z: 0 }, { x: 20, z: 0 }],
      }),
    ).toEqual({ x: 20, z: 0 });
    expect(drawingOriginForKeyboard({ ...base, tool: "arc", activePoint: null, arcPicks: [] })).toBeNull();

    expect(
      drawingOriginForKeyboard({
        ...base,
        tool: "measure",
        activePoint: null,
        pendingMeasurementStart: { x: 3, z: 4 },
      }),
    ).toEqual({ x: 3, z: 4 });
  });

  it("steps from current cursor or origin, avoids float drift, and clamps to plate reach", () => {
    const origin = { x: 10, z: 20 };

    expect(stepDrawingCursor(null, origin, "ArrowRight", 1, 100, 100)).toEqual({ x: 11, z: 20 });
    expect(stepDrawingCursor({ x: 11, z: 20 }, origin, "ArrowUp", 5, 100, 100)).toEqual({ x: 11, z: 15 });
    expect(stepDrawingCursor({ x: 0.1, z: 0 }, origin, "ArrowRight", 0.2, 100, 100)).toEqual({ x: 0.3, z: 0 });
    expect(stepDrawingCursor({ x: -99, z: 99 }, origin, "ArrowLeft", 5, 100, 100)).toEqual({ x: -100, z: 99 });
    expect(stepDrawingCursor({ x: -99, z: 99 }, origin, "ArrowDown", 5, 100, 100)).toEqual({ x: -99, z: 100 });
    expect(stepDrawingCursor({ x: 10, z: 20 }, origin, "Enter", 1, 100, 100)).toBeNull();
  });

  it("only allows placing the keyboard cursor when it has moved off the origin", () => {
    expect(canPlaceKeyboardCursor(null, { x: 0, z: 0 })).toBe(false);
    expect(canPlaceKeyboardCursor({ x: 0, z: 0 }, { x: 0, z: 0 })).toBe(false);
    expect(canPlaceKeyboardCursor({ x: 1, z: 0 }, { x: 0, z: 0 })).toBe(true);
  });
});
