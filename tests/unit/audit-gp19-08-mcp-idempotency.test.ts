import { describe, expect, it } from "vitest";
import { mcpEdgeTreatmentUnchanged } from "@/lib/layerlingMcpProtocol";

describe("Audit gp19-08: mcpEdgeTreatmentUnchanged", () => {
  it("uses MIN_EDGE_MODIFIER_AMOUNT (0.001) so small changes below 0.05 are not falsely skipped", () => {
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 0.05 }, { amount: 0.02 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 0.05, chamferAngle: 45 }, { amount: 0.001 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 1, endAmount: 0.05 }, { endAmount: 0.01 })).toBe(false);
    // Clamped at the real minimum 0.001
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 0.001 }, { amount: 0.0005 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 0.001 }, { amount: 0.001 })).toBe(true);
  });

  it("detects unchanged treatments and rejects any real change", () => {
    // Exact same chamfer
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2, chamferAngle: 45 }, { amount: 2 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2, chamferAngle: 45 }, { amount: 2, chamferAngle: 45 })).toBe(true);
    // Different amount or angle
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2, chamferAngle: 45 }, { amount: 3 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2, chamferAngle: 45 }, { chamferAngle: 30 })).toBe(false);
    // Outward flip (-2 vs +2)
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2, outward: true }, { amount: -2 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2, outward: true }, { amount: 2 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2 }, { amount: -2 })).toBe(false);
    // "largest" never treated as unchanged
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2 }, { amount: "largest" })).toBe(false);
    // Variable fillet endAmount
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2, endAmount: 4 }, { amount: 2, endAmount: 4 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2, endAmount: 4 }, { endAmount: 0 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2, endAmount: 4 }, { endAmount: null })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2 }, { amount: 2, endAmount: 0 })).toBe(true);
    // Bad non-numeric input must return false so validation throws
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2 }, { amount: "bad" })).toBe(false);
  });
});
