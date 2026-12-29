import { describe, expect, it } from "vitest";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { sketchEscapeAction } from "@/lib/sketchEscape";

describe("Esc in the sketch (#664)", () => {
  it("puts a drawing tool down and takes Select", () => {
    for (const tool of ["line", "arc", "bezier", "smooth", "rectangle", "circle", "refine", "erase", "measure"] as const) {
      expect(sketchEscapeAction(tool, false)).toBe("selectTool");
    }
  });

  it("ends a line being drawn first and keeps its tool for the next one (#3190)", () => {
    for (const tool of ["line", "bezier", "smooth"] as const) expect(sketchEscapeAction(tool, true)).toBe("endLine");
    // A point left over from a line says nothing to a tool that draws no chain.
    for (const tool of ["arc", "rectangle", "erase", "measure"] as const) expect(sketchEscapeAction(tool, true)).toBe("selectTool");
    expect(sketchEscapeAction("select", true)).toBe("clearSelection");
  });

  it("clears the selection only with Select in hand", () => {
    expect(sketchEscapeAction("select", false)).toBe("clearSelection");
  });

  it("leaves a key that a panel already used alone", () => {
    const event = new Event("keydown");
    expect(escapeWasHandled(event)).toBe(false);
    markEscapeHandled(event);
    expect(escapeWasHandled(event)).toBe(true);
  });
});
