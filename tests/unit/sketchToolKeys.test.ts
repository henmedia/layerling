import { describe, expect, it } from "vitest";
import { SKETCH_EDIT_KEYS, SKETCH_SWITCH_KEYS, SKETCH_TOOL_KEYS } from "@/components/SketchWorkspace";
import { COMMAND_SHORTCUTS } from "@/lib/commandKeywords";

describe("sketch tool keys (#347, #2679)", () => {
  it("picks the drawing tools in the order of the Draw group, the Arc second", () => {
    expect(SKETCH_TOOL_KEYS).toEqual({ "1": "line", "2": "arc", "3": "bezier", "4": "smooth", "5": "freehand" });
  });

  it("goes on along the Draw group to its switches with 6 to 8", () => {
    expect(SKETCH_SWITCH_KEYS).toEqual({ "6": "construction", "7": "fromMiddle", "8": "bezierSplit" });
    for (const key of Object.keys(SKETCH_SWITCH_KEYS)) expect(SKETCH_TOOL_KEYS[key]).toBeUndefined();
  });

  it("shows the same keys in the command search and the tooltips, and none for Add or Remove Points any more", () => {
    expect(COMMAND_SHORTCUTS).toMatchObject({
      "sketch-line": "1",
      "sketch-arc": "2",
      "sketch-bezier": "3",
      "sketch-smooth": "4",
      "sketch-freehand": "5",
      "sketch-construction": "6",
      "sketch-from-middle": "7",
      "sketch-bezier-split": "8",
    });
    expect(COMMAND_SHORTCUTS["sketch-refine"]).toBeUndefined();
  });

  it("keeps 5 a tool key: Freehand (#1280) changes no selection", () => {
    expect(SKETCH_EDIT_KEYS["5"]).toBeUndefined();
  });

  it("changes a selection with the first three keys, the fourth stays a tool key", () => {
    expect(SKETCH_EDIT_KEYS).toEqual({ "1": "straight", "2": "curve", "3": "smooth" });
    expect(SKETCH_EDIT_KEYS["4"]).toBeUndefined();
  });
});
