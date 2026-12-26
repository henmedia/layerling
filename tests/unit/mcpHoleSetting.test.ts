import { describe, expect, it } from "vitest";
import { mcpHoleSetting } from "@/lib/mcpShapeSettings";
import type { WorkplaneShape } from "@/types/layerling";

// The editor offers no hole for a ruler or a reference image; the AI bridge made them one, and the scale or the picture was gone.
describe("a hole asked for over the AI bridge", () => {
  const image = { kind: "box", imagePlate: { dataUrl: "" } } as unknown as WorkplaneShape;

  it("is refused for a ruler and a reference image, which cut nothing", () => {
    expect(() => mcpHoleSetting({ kind: "ruler" }, true)).toThrow("A ruler isn't a solid and can't be a hole");
    expect(() => mcpHoleSetting(image, true)).toThrow("A reference image isn't a solid and can't be a hole");
  });

  it("can be taken back on one that is a hole already, and is set on a solid as before", () => {
    expect(mcpHoleSetting({ kind: "ruler" }, false)).toBe(false);
    expect(mcpHoleSetting(image, false)).toBe(false);
    expect(mcpHoleSetting({ kind: "box" }, true)).toBe(true);
    expect(mcpHoleSetting({ kind: "box" }, false)).toBe(false);
  });
});
