import { describe, expect, it } from "vitest";
import { mcpPivotRequest } from "@/lib/editorMcpSummary";

describe("audit gp3-03: mcpPivotRequest rejects malformed rotationPivot values", () => {
  it("keeps undefined as no-op, null as clear, and valid coordinates as a world pivot", () => {
    expect(mcpPivotRequest(undefined)).toBeUndefined();
    expect(mcpPivotRequest(null)).toBeNull();
    expect(mcpPivotRequest({ x: 10, z: -5, elevation: 2.5 })).toEqual({ x: 10, y: 2.5, z: -5 });
  });

  it("throws on malformed or incomplete rotationPivot instead of silently ignoring it", () => {
    for (const bad of [
      "origin",
      123,
      true,
      [10, 0, -5],
      {},
      { x: 10, z: -5 },
      { x: 10, z: -5, elevation: Number.NaN },
      { x: Number.POSITIVE_INFINITY, z: 0, elevation: 0 },
      { x: "10", z: 0, elevation: 0 },
    ]) {
      expect(() => mcpPivotRequest(bad), `input ${JSON.stringify(bad)}`).toThrow(/rotationPivot must be/);
    }
  });
});
