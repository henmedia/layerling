import { describe, expect, it } from "vitest";
import { mcpStrokeParam } from "@/lib/editorMcpSummary";
import { DEFAULT_SKETCH_STROKE } from "@/lib/sketchStroke";

describe("audit gp39: the side of an open line over the AI bridge", () => {
  const base = { ...DEFAULT_SKETCH_STROKE, width: 2, side: "left" as const };

  it("sets a side, keeps it when left out and takes it off with null", () => {
    expect(mcpStrokeParam({ width: 2, side: "right" }, undefined).side).toBe("right");
    expect(mcpStrokeParam({ side: "right" }, base).side).toBe("right");
    expect(mcpStrokeParam({ width: 3 }, base)).toMatchObject({ width: 3, side: "left" });
    expect(mcpStrokeParam({ side: null }, base)).not.toHaveProperty("side");
  });

  it("refuses any other side, and gives a text none", () => {
    for (const side of ["both", "", 1, false]) expect(() => mcpStrokeParam({ side }, base)).toThrow(/stroke\.side/);
    expect(mcpStrokeParam({ width: 2, side: "left" }, undefined, { closedOnly: true })).not.toHaveProperty("side");
  });
});
