import { describe, expect, it } from "vitest";
import { gridfinitySizeLabelArrows, gridfinitySizeLabelPlace } from "@/lib/gridfinitySizeLabel";

describe("a compartment's size clear of the move arrows (Discussion #1799)", () => {
  const label = { width: 56, height: 18 };
  const room = { top: 0, bottom: 200 };
  const at = { x: 100, y: 100 };

  it("stays where no arrow is within 22 px of it", () => {
    expect(gridfinitySizeLabelPlace(at, label, room, [])).toEqual(at);
    // Even where its own box reaches past the compartment's top on the screen, as before.
    expect(gridfinitySizeLabelPlace(at, label, { top: 95, bottom: 200 }, [])).toEqual(at);
    // 151 is 23 px past the label's right end at 128.
    expect(gridfinitySizeLabelPlace(at, label, room, [{ x: 151, y: 100 }])).toEqual(at);
  });

  it("moves straight up or down, the nearer way, 22 px from the arrow and half its own height", () => {
    expect(gridfinitySizeLabelPlace(at, label, room, [{ x: 100, y: 105 }])).toEqual({ x: 100, y: 74 });
    expect(gridfinitySizeLabelPlace(at, label, room, [{ x: 100, y: 95 }])).toEqual({ x: 100, y: 126 });
    // An arrow 25 px below its middle is 16 px under its bottom edge, so it moves up: 125 - 31.
    expect(gridfinitySizeLabelPlace(at, label, room, [{ x: 100, y: 125 }])).toEqual({ x: 100, y: 94 });
    // An arrow just past the end of the text, 21 px from it, moves it too.
    expect(gridfinitySizeLabelPlace(at, label, room, [{ x: 149, y: 103 }])).toEqual({ x: 100, y: 72 });
  });

  it("stays inside its compartment, and is left out where no place there is clear", () => {
    expect(gridfinitySizeLabelPlace(at, label, { top: 70, bottom: 200 }, [{ x: 100, y: 105 }])).toEqual({ x: 100, y: 136 });
    expect(gridfinitySizeLabelPlace(at, label, { top: 60, bottom: 150 }, [{ x: 100, y: 90 }, { x: 100, y: 120 }])).toBeNull();
  });

  it("keeps clear only of the move arrows that are drawn", () => {
    const overlay = { slideHandles: [{ key: "x", className: "axis-x", x: 1, y: 2, angle: 0, title: "" }], handles: [{ key: "lift", className: "height-lift", kind: "lift" as const, x: 3, y: 4, title: "" }, { key: "w", className: "", kind: "scale" as const, x: 5, y: 6, title: "" }] };
    const points = (arrows: { x: number; y: number }[]) => arrows.map(({ x, y }) => [x, y]);
    expect(points(gridfinitySizeLabelArrows(overlay, true, "all"))).toEqual([[1, 2], [3, 4]]);
    expect(points(gridfinitySizeLabelArrows(overlay, true, "move"))).toEqual([[1, 2], [3, 4]]);
    // The X and Y arrows switched off leave the lift arrow; size only, turn only and no handles on a touch screen, and Shift+Q, neither.
    expect(points(gridfinitySizeLabelArrows(overlay, false, "all"))).toEqual([[3, 4]]);
    for (const mode of ["size", "turn", "off", "none"] as const) expect(gridfinitySizeLabelArrows(overlay, true, mode)).toEqual([]);
    expect(gridfinitySizeLabelArrows(null, true, "all")).toEqual([]);
  });
});
