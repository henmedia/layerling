import { describe, expect, it } from "vitest";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { discardLoneActiveSketchPoint, sketchEscapeAction } from "@/lib/sketchEscape";
import type { SketchProfile } from "@/types/layerling";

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

  it("discards a lone single active point on Escape while keeping chains of at least two points", () => {
    const singlePoint: SketchProfile = {
      points: [{ id: "p1", x: 0, z: 0, mode: "corner" }],
      segments: [],
    };
    const cleaned = discardLoneActiveSketchPoint(singlePoint, "p1");
    expect(cleaned).not.toBeNull();
    expect(cleaned!.points).toEqual([]);

    const openChain: SketchProfile = {
      points: [
        { id: "p1", x: 0, z: 0, mode: "corner" },
        { id: "p2", x: 10, z: 0, mode: "corner" },
      ],
      segments: [{ id: "s1", startId: "p1", endId: "p2", kind: "line" }],
    };
    expect(discardLoneActiveSketchPoint(openChain, "p2")).toBeNull();

    const lockedPoint: SketchProfile = {
      points: [{ id: "p1", x: 0, z: 0, mode: "corner", locked: true }],
      segments: [],
    };
    expect(discardLoneActiveSketchPoint(lockedPoint, "p1")).toBeNull();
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
