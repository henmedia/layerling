import { describe, expect, it } from "vitest";
import { textOffsetAsFill } from "@/lib/textFillChoice";
import type { WorkplaneShape } from "@/types/layerling";

function text(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "t1",
    name: "Text",
    kind: "text",
    color: "#333333",
    x: 0,
    z: 0,
    elevation: 0,
    size: 30,
    width: 30,
    depth: 16,
    height: 2,
    rotation: 0,
    text: "HI",
    ...overrides,
  } as WorkplaneShape;
}

describe("Audit gp35-76: textOffsetAsFill rejects shrinking a tall textEdge that would lose clearance", () => {
  it("returns null when shrinking cuts the built textEdge by more than 0.58 * distance", () => {
    // Chamfer 3 on 2 mm text shrunk 0.5: built=2, new max=1, loss=1 > 0.29 (before: room=0, overlap=0.001 mm³).
    expect(textOffsetAsFill(text({ height: 2, textEdge: { kind: "chamfer", size: 3 } }), 0.5, true, "round")).toBeNull();
    // Chamfer 1.5 on 2 mm text shrunk 0.5: built=1.5, new max=1, loss=0.5 > 0.29 (before: room=0.28).
    expect(textOffsetAsFill(text({ height: 2, textEdge: { kind: "chamfer", size: 1.5 } }), 0.5, true, "round")).toBeNull();
    // Both ends, 1 on 2 mm text shrunk 0.5: built=1, new max=0.5, loss=0.5 > 0.29 (before: room=0.35).
    expect(textOffsetAsFill(text({ height: 2, textEdge: { kind: "chamfer", size: 1, side: "both" } }), 0.5, true, "round")).toBeNull();
    // Round 3 on 2 mm text shrunk 0.5: built=2, new max=1, loss=1 > 0.29 (before: room=0.16).
    expect(textOffsetAsFill(text({ height: 2, textEdge: { kind: "round", size: 3 } }), 0.5, true, "round")).toBeNull();
  });

  it("still shrinks edged text when the new height keeps the built edge within 0.58 * distance, and still grows tall edges", () => {
    // Normal edge that fits comfortably in the shrunk height (built=0.8 <= new max=3).
    const normalShrunk = textOffsetAsFill(text({ height: 4, textEdge: { kind: "chamfer", size: 0.8 } }), 0.5, true, "round");
    expect(normalShrunk).not.toBeNull();
    expect(normalShrunk!.height).toBeCloseTo(3, 6);

    // Sideways shrink keeps height unchanged -> edge is not re-clamped.
    const sideways = textOffsetAsFill(text({ height: 2, textEdge: { kind: "chamfer", size: 3 } }), 0.5, true, "round", true);
    expect(sideways).not.toBeNull();
    expect(sideways!.textEdge?.size).toBe(2);

    // Growing still works and clamps to original built edge size.
    const grown = textOffsetAsFill(text({ height: 2, textEdge: { kind: "chamfer", size: 3 } }), 0.5, false, "round");
    expect(grown).not.toBeNull();
    expect(grown!.textEdge?.size).toBe(2);
  });
});
